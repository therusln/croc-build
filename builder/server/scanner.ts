import { Project, Node, SyntaxKind, type SourceFile, type Symbol as TsSymbol } from "ts-morph";
import path from "path";
import fs from "fs";
import type { ComponentManifest, ComponentMeta, PropKind, PropSchema } from "../types";

export interface ScannerConfig {
  /** Globs (relative to projectRoot) that contain component source files. */
  include: string[];
  /** Project root, used for resolving paths and tsconfig. */
  projectRoot: string;
  /** Path alias prefix used for imports, e.g. "@" -> "./". */
  importAlias?: { prefix: string; target: string };
}

export function scanComponents(config: ScannerConfig): ComponentManifest {
  const project = new Project({
    tsConfigFilePath: path.join(config.projectRoot, "tsconfig.json"),
    skipAddingFilesFromTsConfig: true,
  });

  const files: string[] = [];
  for (const glob of config.include) {
    const matches = project.addSourceFilesAtPaths(
      path.join(config.projectRoot, glob),
    );
    for (const m of matches) files.push(m.getFilePath());
  }

  const components: ComponentMeta[] = [];
  for (const file of files) {
    const sf = project.getSourceFile(file);
    if (!sf) continue;
    components.push(...extractComponents(sf, config));
  }

  return {
    generatedAt: new Date().toISOString(),
    components,
  };
}

function extractComponents(
  sf: SourceFile,
  config: ScannerConfig,
): ComponentMeta[] {
  const out: ComponentMeta[] = [];
  const filePath = sf.getFilePath();
  const importPath = toImportPath(filePath, config);

  // Collect cva variants by walking variable declarations.
  const variantsByVar: Record<string, Record<string, string[]>> = {};
  for (const v of sf.getVariableDeclarations()) {
    const init = v.getInitializer();
    if (!init) continue;
    if (init.getKind() === SyntaxKind.CallExpression) {
      const call = init.asKindOrThrow(SyntaxKind.CallExpression);
      const expr = call.getExpression();
      if (expr.getText() === "cva") {
        const args = call.getArguments();
        if (args.length >= 2) {
          const opts = args[1];
          if (opts.getKind() === SyntaxKind.ObjectLiteralExpression) {
            const variantsProp = opts
              .asKindOrThrow(SyntaxKind.ObjectLiteralExpression)
              .getProperty("variants");
            if (variantsProp && variantsProp.getKind() === SyntaxKind.PropertyAssignment) {
              const pa = variantsProp.asKindOrThrow(SyntaxKind.PropertyAssignment);
              const ovInit = pa.getInitializer();
              if (ovInit?.getKind() === SyntaxKind.ObjectLiteralExpression) {
                const obj = ovInit.asKindOrThrow(SyntaxKind.ObjectLiteralExpression);
                const variantMap: Record<string, string[]> = {};
                for (const prop of obj.getProperties()) {
                  if (prop.getKind() === SyntaxKind.PropertyAssignment) {
                    const p = prop.asKindOrThrow(SyntaxKind.PropertyAssignment);
                    const name = p.getName();
                    const value = p.getInitializer();
                    if (value?.getKind() === SyntaxKind.ObjectLiteralExpression) {
                      const valueObj = value.asKindOrThrow(SyntaxKind.ObjectLiteralExpression);
                      variantMap[name] = valueObj
                        .getProperties()
                        .filter((pp) => pp.getKind() === SyntaxKind.PropertyAssignment)
                        .map((pp) => pp.asKindOrThrow(SyntaxKind.PropertyAssignment).getName());
                    }
                  }
                }
                variantsByVar[v.getName()] = variantMap;
              }
            }
          }
        }
      }
    }
  }

  // Collect exports.
  const exportSymbols = sf.getExportSymbols();
  for (const sym of exportSymbols) {
    const name = sym.getName();
    if (name === "default") continue;

    // Resolve alias (e.g. `export { Button }` -> the original VariableDeclaration).
    let resolved = sym;
    try {
      resolved = sym.getAliasedSymbol() ?? sym;
    } catch {}

    const decls = resolved.getDeclarations();
    if (decls.length === 0) continue;

    // Pick the most informative declaration.
    const decl =
      decls.find(
        (d) =>
          d.getKind() === SyntaxKind.VariableDeclaration ||
          d.getKind() === SyntaxKind.FunctionDeclaration,
      ) ?? decls[0];

    if (!looksLikeComponent(name, decl)) continue;

    const props = extractProps(sym, sf);
    const variants = pickVariants(name, decl, variantsByVar);

    out.push({
      name,
      exportName: name,
      isDefaultExport: false,
      importPath,
      filePath,
      props: stripVariantProps(props, variants),
      variants,
      defaultChildren: defaultChildrenFor(name),
    });
  }

  return out;
}

function looksLikeComponent(name: string, decl: Node): boolean {
  if (!/^[A-Z]/.test(name)) return false;
  // Skip type/interface/enum declarations — those aren't components.
  const k = decl.getKind();
  if (
    k === SyntaxKind.InterfaceDeclaration ||
    k === SyntaxKind.TypeAliasDeclaration ||
    k === SyntaxKind.EnumDeclaration
  ) {
    return false;
  }
  const text = decl.getText();
  if (text.includes("forwardRef")) return true;
  if (k === SyntaxKind.FunctionDeclaration) return true;
  if (k === SyntaxKind.VariableDeclaration) return true;
  return false;
}

function extractProps(sym: TsSymbol, sf: SourceFile): PropSchema[] {
  // Find `${Name}Props` interface/type alias and only return its directly-
  // declared members (skip inherited HTMLAttributes spam).
  const componentName = sym.getName();
  const propsName = `${componentName}Props`;
  const iface = sf.getInterface(propsName);
  const alias = sf.getTypeAlias(propsName);

  const out: PropSchema[] = [];
  // Always include className as a useful default.
  out.push({ name: "className", type: { kind: "string" }, required: false });

  if (iface) {
    for (const member of iface.getMembers()) {
      if (member.getKind() !== SyntaxKind.PropertySignature) continue;
      const ps = member.asKindOrThrow(SyntaxKind.PropertySignature);
      const name = ps.getName();
      if (name === "key" || name === "ref" || name === "className") continue;
      if (/^on[A-Z]/.test(name)) continue;
      if (name === "children") {
        out.push({ name, type: { kind: "node" }, required: false });
        continue;
      }
      const typeNode = ps.getTypeNode();
      const kind = typeNode
        ? classifyType(typeNode.getText())
        : { kind: "unknown" as const, raw: "" };
      out.push({
        name,
        type: kind,
        required: !ps.hasQuestionToken(),
      });
    }
  } else if (alias) {
    // Type alias — best effort.
    const typeNode = alias.getTypeNode();
    if (typeNode?.getKind() === SyntaxKind.TypeLiteral) {
      const lit = typeNode.asKindOrThrow(SyntaxKind.TypeLiteral);
      for (const m of lit.getMembers()) {
        if (m.getKind() !== SyntaxKind.PropertySignature) continue;
        const ps = m.asKindOrThrow(SyntaxKind.PropertySignature);
        const name = ps.getName();
        if (name === "key" || name === "ref" || name === "className") continue;
        if (/^on[A-Z]/.test(name)) continue;
        if (name === "children") {
          out.push({ name, type: { kind: "node" }, required: false });
          continue;
        }
        const tn = ps.getTypeNode();
        out.push({
          name,
          type: tn ? classifyType(tn.getText()) : { kind: "unknown", raw: "" },
          required: !ps.hasQuestionToken(),
        });
      }
    }
  }

  return out;
}

function classifyType(text: string): PropKind {
  const t = text.trim();
  if (t === "string") return { kind: "string" };
  if (t === "number") return { kind: "number" };
  if (t === "boolean") return { kind: "boolean" };
  if (t === "React.ReactNode" || t === "ReactNode") return { kind: "node" };

  // String literal union: "a" | "b" | "c"
  const m = t.match(/^(?:"[^"]*"\s*\|\s*)*"[^"]*"$/);
  if (m) {
    const values = t
      .split("|")
      .map((s) => s.trim().replace(/^"|"$/g, ""))
      .filter(Boolean);
    return { kind: "enum", values };
  }
  return { kind: "unknown", raw: t };
}

function pickVariants(
  componentName: string,
  decl: Node,
  variantsByVar: Record<string, Record<string, string[]>>,
): Record<string, string[]> | undefined {
  // Naming convention: cva variable is usually `${camelName}Variants`.
  const camel = componentName.charAt(0).toLowerCase() + componentName.slice(1);
  const candidate =
    variantsByVar[`${camel}Variants`] ??
    variantsByVar[`${componentName}Variants`];
  return candidate;
}

function stripVariantProps(
  props: PropSchema[],
  variants?: Record<string, string[]>,
): PropSchema[] {
  if (!variants) return props;
  const variantNames = new Set(Object.keys(variants));
  return props.filter((p) => !variantNames.has(p.name));
}

function toImportPath(filePath: string, config: ScannerConfig): string {
  const rel = path.relative(config.projectRoot, filePath).replace(/\\/g, "/");
  const noExt = rel.replace(/\.tsx?$/, "");
  if (config.importAlias) {
    const target = config.importAlias.target.replace(/\/$/, "");
    if (rel.startsWith(target + "/")) {
      return `${config.importAlias.prefix}/${rel.slice(target.length + 1).replace(/\.tsx?$/, "")}`;
    }
    if (target === "" || target === ".") {
      return `${config.importAlias.prefix}/${noExt}`;
    }
  }
  return `./${noExt}`;
}

function defaultChildrenFor(name: string): string | undefined {
  const map: Record<string, string> = {
    Button: "Button",
    Badge: "Badge",
    AlertTitle: "Heads up!",
    AlertDescription: "Something happened.",
    CardTitle: "Card title",
    CardDescription: "Card description",
    CardContent: "Card content",
  };
  return map[name];
}

export function loadOrScan(config: ScannerConfig): ComponentManifest {
  return scanComponents(config);
}

export function writeManifest(
  manifest: ComponentManifest,
  outPath: string,
): void {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2));
}
