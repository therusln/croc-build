import { Project, SyntaxKind } from "ts-morph";
import path from "path";
import fs from "fs";

/**
 * Build a map slotId -> absolute file path by scanning the app directory
 * for `<Slot id="..." />` JSX usages.
 */
export function buildSlotIndex(projectRoot: string): Record<string, string> {
  const project = new Project({
    tsConfigFilePath: path.join(projectRoot, "tsconfig.json"),
    skipAddingFilesFromTsConfig: true,
  });

  // Scan likely page locations.
  const globs = [
    path.join(projectRoot, "app", "**/*.tsx"),
    path.join(projectRoot, "pages", "**/*.tsx"),
    path.join(projectRoot, "src", "app", "**/*.tsx"),
    path.join(projectRoot, "src", "pages", "**/*.tsx"),
  ];
  for (const g of globs) {
    try {
      project.addSourceFilesAtPaths(g);
    } catch {}
  }

  const map: Record<string, string> = {};

  for (const sf of project.getSourceFiles()) {
    const file = sf.getFilePath();
    sf.forEachDescendant((n) => {
      const k = n.getKind();
      let openingTag: string | undefined;
      let attrs: ReturnType<typeof getAttrs> = [];
      if (k === SyntaxKind.JsxElement) {
        const el = n.asKindOrThrow(SyntaxKind.JsxElement);
        openingTag = el.getOpeningElement().getTagNameNode().getText();
        attrs = getAttrs(el.getOpeningElement());
      } else if (k === SyntaxKind.JsxSelfClosingElement) {
        const el = n.asKindOrThrow(SyntaxKind.JsxSelfClosingElement);
        openingTag = el.getTagNameNode().getText();
        attrs = getAttrs(el);
      } else {
        return;
      }
      if (openingTag !== "Slot") return;
      const idAttr = attrs.find((a) => a.name === "id");
      if (idAttr?.value) map[idAttr.value] = file;
    });
  }
  return map;
}

function getAttrs(opening: any): { name: string; value?: string }[] {
  return opening.getAttributes().flatMap((a: any) => {
    if (a.getKind() !== SyntaxKind.JsxAttribute) return [];
    const ja = a.asKindOrThrow(SyntaxKind.JsxAttribute);
    const name = ja.getNameNode().getText();
    const init = ja.getInitializer();
    if (!init) return [{ name }];
    if (init.getKind() === SyntaxKind.StringLiteral) {
      return [
        { name, value: init.asKindOrThrow(SyntaxKind.StringLiteral).getLiteralText() },
      ];
    }
    if (init.getKind() === SyntaxKind.JsxExpression) {
      const inner = init.asKindOrThrow(SyntaxKind.JsxExpression).getExpression();
      if (inner?.getKind() === SyntaxKind.StringLiteral) {
        return [
          { name, value: inner.asKindOrThrow(SyntaxKind.StringLiteral).getLiteralText() },
        ];
      }
    }
    return [{ name }];
  });
}
