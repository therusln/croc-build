export type PropKind =
  | { kind: "string" }
  | { kind: "number" }
  | { kind: "boolean" }
  | { kind: "enum"; values: string[] }
  | { kind: "node" } // children / ReactNode
  | { kind: "unknown"; raw: string };

export interface PropSchema {
  name: string;
  type: PropKind;
  required: boolean;
  defaultValue?: string;
}

export interface ComponentMeta {
  name: string;
  exportName: string; // named export, may differ from `name`
  isDefaultExport: boolean;
  importPath: string; // module path used in import statement, e.g. "@/components/ui/button"
  filePath: string; // absolute path on disk, used for codemods
  props: PropSchema[];
  variants?: Record<string, string[]>; // from cva
  defaultChildren?: string;
}

export interface ComponentManifest {
  generatedAt: string;
  components: ComponentMeta[];
}

export interface PendingInsert {
  id: string;
  slotId: string;
  index: number; // insert position among slot children
  componentName: string; // ComponentMeta.name
  props: Record<string, unknown>;
  children?: string;
}

export interface PendingPropEdit {
  slotId: string;
  index: number; // index of existing child
  props: Record<string, unknown>;
}

export interface PendingSourceTextEdit {
  id: string;
  tag: string; // lowercase HTML tag, e.g. "h1"
  originalText: string;
  newText: string;
  pageRoute: string; // window.location.pathname when clicked
  ancestorSlotId?: string; // disambiguation hint
}

export interface SaveRequest {
  pageFile: string; // absolute path of the page being edited
  inserts: PendingInsert[];
  edits: PendingPropEdit[];
}
