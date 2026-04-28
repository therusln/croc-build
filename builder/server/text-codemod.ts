import { Project, SyntaxKind, type JsxElement, type JsxSelfClosingElement, type SourceFile } from "ts-morph";
import path from "path";
import fs from "fs";
import type { PendingSourceTextEdit } from "../types";

interface ApplyResult {
  ok: boolean;
  file?: string;
  reason?: string;
  edit: PendingSourceTextEdit;
}

export function applySourceTextEdits(
  projectRoot: string,
  edits: PendingSourceTextEdit[],
): ApplyResult[] {
  const project = new Project({
    tsConfigFilePath: path.join(projectRoot, "tsconfig.json"),
    skipAddingFilesFromTsConfig: true,
  });

  const results: ApplyResult[] = [];
  // Group edits by file (resolved per edit) to minimize disk writes.
  const dirty = new Set<string>();

  for (const edit of edits) {
    const candidates = candidateFilesForRoute(projectRoot, edit.pageRoute);
    let applied: ApplyResult = {
      ok: false,
      reason: `No <${edit.tag}> with text "${edit.originalText}" found in ${candidates.join(", ")}`,
      edit,
    };

    for (const file of candidates) {
      let sf = project.getSourceFile(file);
      if (!sf) sf = project.addSourceFileAtPath(file);
      const matches = findMatchingTextLeaves(sf, edit.tag, edit.originalText);
      if (matches.length === 0) continue;

      let target: JsxLikeChild | undefined;
      if (matches.length === 1) {
        target = matches[0];
      } else if (edit.ancestorSlotId) {
        const narrowed = matches.filter((m) =>
          isInsideSlotWithId(m, edit.ancestorSlotId!),
        );
        if (narrowed.length === 1) target = narrowed[0];
      }

      if (!target) {
        applied = {
          ok: false,
          file,
          reason: `Ambiguous: ${matches.length} matches for <${edit.tag}>${edit.originalText}</${edit.tag}> in ${file}`,
          edit,
        };
        continue;
      }

      replaceJsxText(target, edit.newText);
      dirty.add(file);
      applied = { ok: true, file, edit };
      break;
    }
    results.push(applied);
  }

  // Save all dirty files.
  for (const file of dirty) {
    const sf = project.getSourceFile(file);
    sf?.saveSync();
  }
  return results;
}

type JsxLikeChild = JsxElement | JsxSelfClosingElement;

function candidateFilesForRoute(projectRoot: string, route: string): string[] {
  const segments = route.split("/").filter(Boolean);
  const candidates: string[] = [];
  // app/layout.tsx (always)
  candidates.push(path.join(projectRoot, "app", "layout.tsx"));
  // Any nested layouts on the way to the page
  for (let i = 1; i <= segments.length; i++) {
    candidates.push(
      path.join(projectRoot, "app", ...segments.slice(0, i), "layout.tsx"),
    );
  }
  // app/(.../)page.tsx for the route
  candidates.push(path.join(projectRoot, "app", ...segments, "page.tsx"));
  return candidates.filter((p) => fs.existsSync(p));
}

function findMatchingTextLeaves(
  sf: SourceFile,
  tag: string,
  text: string,
): JsxLikeChild[] {
  const out: JsxLikeChild[] = [];
  sf.forEachDescendant((n) => {
    if (n.getKind() === SyntaxKind.JsxElement) {
      const el = n.asKindOrThrow(SyntaxKind.JsxElement);
      const tagName = el.getOpeningElement().getTagNameNode().getText();
      if (tagName.toLowerCase() !== tag) return;
      const inner = (el.getJsxChildren() ?? [])
        .map((c) => extractJsxText(c))
        .join("")
        .replace(/\s+/g, " ")
        .trim();
      if (inner === text.replace(/\s+/g, " ").trim()) out.push(el);
    } else if (n.getKind() === SyntaxKind.JsxSelfClosingElement) {
      // Self-closing has no children; can't match text.
    }
  });
  return out;
}

function extractJsxText(node: any): string {
  const k = node.getKind();
  if (k === SyntaxKind.JsxText) {
    return node.getText();
  }
  if (k === SyntaxKind.JsxExpression) {
    // {"text"} — extract string literal.
    const expr = node.getExpression();
    if (expr?.getKind() === SyntaxKind.StringLiteral) {
      return expr.getLiteralText();
    }
  }
  return "";
}

function isInsideSlotWithId(node: any, slotId: string): boolean {
  let cur = node.getParent();
  while (cur) {
    if (cur.getKind() === SyntaxKind.JsxElement) {
      const el = cur;
      const tag = el.getOpeningElement().getTagNameNode().getText();
      if (tag === "Slot") {
        for (const a of el.getOpeningElement().getAttributes()) {
          if (a.getKind() !== SyntaxKind.JsxAttribute) continue;
          const ja = a.asKindOrThrow(SyntaxKind.JsxAttribute);
          if (ja.getNameNode().getText() !== "id") continue;
          const init = ja.getInitializer();
          if (!init) continue;
          let value: string | undefined;
          if (init.getKind() === SyntaxKind.StringLiteral) {
            value = init.asKindOrThrow(SyntaxKind.StringLiteral).getLiteralText();
          } else if (init.getKind() === SyntaxKind.JsxExpression) {
            const inner = init
              .asKindOrThrow(SyntaxKind.JsxExpression)
              .getExpression();
            if (inner?.getKind() === SyntaxKind.StringLiteral) {
              value = inner.asKindOrThrow(SyntaxKind.StringLiteral).getLiteralText();
            }
          }
          if (value === slotId) return true;
        }
      }
    }
    cur = cur.getParent();
  }
  return false;
}

function replaceJsxText(el: JsxLikeChild, text: string): void {
  if (el.getKind() === SyntaxKind.JsxSelfClosingElement) {
    return; // shouldn't happen — finder excludes these
  }
  const open = (el as JsxElement).getOpeningElement();
  const close = (el as JsxElement).getClosingElement();
  const sf = el.getSourceFile();
  sf.replaceText([open.getEnd(), close.getStart()], escapeJsxText(text));
}

function escapeJsxText(s: string): string {
  return s.replace(/[<>{}]/g, (c) => `{${JSON.stringify(c)}}`);
}
