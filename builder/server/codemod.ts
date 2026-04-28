import { Project, SyntaxKind, Node, type JsxElement, type JsxSelfClosingElement } from "ts-morph";
import path from "path";
import type { PendingInsert, PendingPropEdit, ComponentMeta } from "../types";

export interface CodemodInput {
  pageFile: string; // absolute path to .tsx page
  inserts: PendingInsert[];
  edits: PendingPropEdit[];
  components: ComponentMeta[]; // manifest, used to resolve import paths
  projectRoot: string;
}

export function applyChanges(input: CodemodInput): { changedFile: string } {
  const project = new Project({
    tsConfigFilePath: path.join(input.projectRoot, "tsconfig.json"),
    skipAddingFilesFromTsConfig: true,
  });
  const sf = project.addSourceFileAtPath(input.pageFile);

  // Apply inserts grouped by slotId, sorted descending so each insert
  // doesn't shift later targets.
  const insertsBySlot: Record<string, PendingInsert[]> = {};
  for (const ins of input.inserts) {
    insertsBySlot[ins.slotId] ??= [];
    insertsBySlot[ins.slotId].push(ins);
  }

  const newImports = new Set<string>();

  for (const [slotId, group] of Object.entries(insertsBySlot)) {
    const sorted = [...group].sort((a, b) => b.index - a.index);
    for (const ins of sorted) {
      const slotElements = findSlotElements(sf);
      const slot = slotElements.get(slotId);
      if (!slot) {
        throw new Error(`Slot id "${slotId}" not found in ${input.pageFile}`);
      }
      const meta = input.components.find((c) => c.name === ins.componentName);
      if (!meta) {
        throw new Error(`Component "${ins.componentName}" not in manifest`);
      }
      insertChild(slot, ins, meta);
      newImports.add(`${meta.exportName}::${meta.importPath}`);
    }
  }

  // Apply prop edits — re-find each iteration too.
  for (const edit of input.edits) {
    const slotElements = findSlotElements(sf);
    const slot = slotElements.get(edit.slotId);
    if (!slot) continue;
    const child = nthJsxChild(slot, edit.index);
    if (!child) continue;
    for (const [k, v] of Object.entries(edit.props)) {
      if (k === "__children") {
        setJsxChildrenText(child, slot, edit.index, String(v ?? ""));
        continue;
      }
      setJsxAttribute(child, k, v);
    }
  }

  // Add imports.
  for (const key of newImports) {
    const [exportName, importPath] = key.split("::");
    addNamedImport(sf, importPath, exportName);
  }

  sf.saveSync();
  return { changedFile: input.pageFile };
}

type JsxLikeChild = JsxElement | JsxSelfClosingElement;

function findSlotElements(sf: Node): Map<string, JsxElement> {
  const map = new Map<string, JsxElement>();
  // First pass: promote self-closing <Slot ... /> to <Slot ...></Slot>.
  promoteSelfClosingSlots(sf);
  sf.forEachDescendant((n) => {
    if (n.getKind() !== SyntaxKind.JsxElement) return;
    const el = n.asKindOrThrow(SyntaxKind.JsxElement);
    const tag = el.getOpeningElement().getTagNameNode().getText();
    if (tag !== "Slot") return;
    const id = readIdAttr(el.getOpeningElement().getAttributes());
    if (id) map.set(id, el);
  });
  return map;
}

function readIdAttr(attrs: any[]): string | undefined {
  for (const a of attrs) {
    if (a.getKind() !== SyntaxKind.JsxAttribute) continue;
    const ja = a.asKindOrThrow(SyntaxKind.JsxAttribute);
    if (ja.getNameNode().getText() !== "id") continue;
    const init = ja.getInitializer();
    if (!init) continue;
    if (init.getKind() === SyntaxKind.StringLiteral) {
      return init.asKindOrThrow(SyntaxKind.StringLiteral).getLiteralText();
    }
    if (init.getKind() === SyntaxKind.JsxExpression) {
      const inner = init
        .asKindOrThrow(SyntaxKind.JsxExpression)
        .getExpression();
      if (inner?.getKind() === SyntaxKind.StringLiteral) {
        return inner.asKindOrThrow(SyntaxKind.StringLiteral).getLiteralText();
      }
    }
  }
  return undefined;
}

function promoteSelfClosingSlots(sf: Node): void {
  // Re-iterate until no more self-closing Slots remain (each promotion mutates the tree).
  while (true) {
    let changed = false;
    sf.forEachDescendant((n, traversal) => {
      if (n.getKind() !== SyntaxKind.JsxSelfClosingElement) return;
      const el = n.asKindOrThrow(SyntaxKind.JsxSelfClosingElement);
      const tag = el.getTagNameNode().getText();
      if (tag !== "Slot") return;
      // Build attribute string from existing.
      const attrText = el
        .getAttributes()
        .map((a) => a.getText())
        .join(" ");
      const replacement = `<${tag}${attrText ? " " + attrText : ""}>\n      </${tag}>`;
      el.replaceWithText(replacement);
      changed = true;
      traversal.stop();
    });
    if (!changed) break;
  }
}

function jsxChildren(slot: JsxElement): JsxLikeChild[] {
  return slot
    .getJsxChildren()
    .filter(
      (c): c is JsxLikeChild =>
        c.getKind() === SyntaxKind.JsxElement ||
        c.getKind() === SyntaxKind.JsxSelfClosingElement,
    );
}

function nthJsxChild(slot: JsxElement, index: number): JsxLikeChild | undefined {
  return jsxChildren(slot)[index];
}

let slotIdCounter = 0;

function insertChild(
  slot: JsxElement,
  ins: PendingInsert,
  meta: ComponentMeta,
): void {
  const tag = meta.exportName;

  // Special case: when inserting a Slot/Section, auto-generate a unique id
  // unless the user already supplied one.
  let propsToRender: Record<string, unknown> = { ...ins.props };
  if (tag === "Slot" && !propsToRender.id) {
    slotIdCounter += 1;
    propsToRender.id = `section-${Date.now().toString(36)}-${slotIdCounter}`;
  }

  const propsStr = renderPropsString(propsToRender);
  const childrenStr = ins.children ?? "";
  const newJsx =
    tag === "Slot"
      ? `<${tag}${propsStr}>\n      </${tag}>`
      : childrenStr.length > 0
        ? `<${tag}${propsStr}>${escapeJsxText(childrenStr)}</${tag}>`
        : `<${tag}${propsStr} />`;

  const sf = slot.getSourceFile();
  const jsxKids = jsxChildren(slot);

  if (ins.index >= jsxKids.length) {
    // Insert before the closing element.
    const closingStart = slot.getClosingElement().getStart();
    sf.insertText(closingStart, `${newJsx}\n      `);
  } else {
    const target = jsxKids[ins.index];
    sf.insertText(target.getStart(), `${newJsx}\n      `);
  }
}

function renderPropsString(props: Record<string, unknown>): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(props)) {
    if (k === "__children") continue;
    if (v === undefined || v === null || v === "") continue;
    if (typeof v === "boolean") {
      if (v) parts.push(k);
    } else if (typeof v === "number") {
      parts.push(`${k}={${v}}`);
    } else if (typeof v === "string") {
      parts.push(`${k}=${JSON.stringify(v)}`);
    } else {
      parts.push(`${k}={${JSON.stringify(v)}}`);
    }
  }
  return parts.length ? " " + parts.join(" ") : "";
}

function escapeJsxText(s: string): string {
  return s.replace(/[<>{}]/g, (c) => `{${JSON.stringify(c)}}`);
}

function setJsxChildrenText(
  el: JsxLikeChild,
  slot: JsxElement,
  index: number,
  text: string,
): void {
  if (el.getKind() === SyntaxKind.JsxSelfClosingElement) {
    // Convert <Tag /> to <Tag>text</Tag>.
    const sc = el as JsxSelfClosingElement;
    const tag = sc.getTagNameNode().getText();
    const attrs = sc
      .getAttributes()
      .map((a) => a.getText())
      .join(" ");
    const replacement = `<${tag}${attrs ? " " + attrs : ""}>${escapeJsxText(text)}</${tag}>`;
    sc.replaceWithText(replacement);
    return;
  }
  const open = (el as JsxElement).getOpeningElement();
  const close = (el as JsxElement).getClosingElement();
  const sf = el.getSourceFile();
  const start = open.getEnd();
  const end = close.getStart();
  sf.replaceText([start, end], escapeJsxText(text));
}

function setJsxAttribute(
  el: JsxLikeChild,
  name: string,
  value: unknown,
): void {
  const opening =
    el.getKind() === SyntaxKind.JsxElement
      ? (el as JsxElement).getOpeningElement()
      : (el as JsxSelfClosingElement);
  const existing = opening
    .getAttributes()
    .find(
      (a) =>
        a.getKind() === SyntaxKind.JsxAttribute &&
        a.asKindOrThrow(SyntaxKind.JsxAttribute).getNameNode().getText() ===
          name,
    );

  if (value === undefined || value === null || value === "") {
    if (existing) existing.remove();
    return;
  }

  const literal =
    typeof value === "boolean"
      ? value
        ? ""
        : null
      : typeof value === "number"
        ? `{${value}}`
        : typeof value === "string"
          ? JSON.stringify(value)
          : `{${JSON.stringify(value)}}`;

  if (literal === null) {
    if (existing) existing.remove();
    return;
  }

  if (existing) {
    const ja = existing.asKindOrThrow(SyntaxKind.JsxAttribute);
    if (literal === "") {
      const init = ja.getInitializer();
      if (init) init.replaceWithText("");
    } else {
      ja.setInitializer(literal);
    }
  } else {
    if (literal === "") {
      opening.addAttribute({ name });
    } else {
      opening.addAttribute({ name, initializer: literal });
    }
  }
}

function addNamedImport(
  sf: ReturnType<Project["addSourceFileAtPath"]>,
  modulePath: string,
  exportName: string,
): void {
  // Find an existing import declaration for this module.
  const existing = sf
    .getImportDeclarations()
    .find((d) => d.getModuleSpecifierValue() === modulePath);
  if (existing) {
    const already = existing
      .getNamedImports()
      .some((ni) => ni.getName() === exportName);
    if (!already) existing.addNamedImport(exportName);
    return;
  }
  sf.addImportDeclaration({
    moduleSpecifier: modulePath,
    namedImports: [exportName],
  });
}
