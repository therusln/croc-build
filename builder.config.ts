import path from "path";
import type { ScannerConfig } from "./builder/server/scanner";

const projectRoot = path.resolve(process.cwd());

export const builderConfig: ScannerConfig & { manifestPath: string } = {
  projectRoot,
  include: ["components/ui/**/*.tsx"],
  importAlias: { prefix: "@", target: "" },
  manifestPath: path.join(projectRoot, ".builder", "manifest.json"),
};
