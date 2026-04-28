import { scanComponents } from "./scanner";
import type { ComponentManifest, ComponentMeta } from "../types";
import { builderConfig } from "@/builder.config";

const SECTION_ENTRY: ComponentMeta = {
  name: "Section",
  exportName: "Slot",
  isDefaultExport: false,
  importPath: "@/builder/Slot",
  filePath: "",
  props: [{ name: "className", type: { kind: "string" }, required: false }],
};

export function getFullManifest(): ComponentManifest {
  const m = scanComponents(builderConfig);
  return {
    ...m,
    components: [SECTION_ENTRY, ...m.components],
  };
}
