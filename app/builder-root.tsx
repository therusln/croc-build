"use client";

import { BuilderProvider } from "@/builder/BuilderProvider";
import { componentRegistry } from "@/builder/registry";

export function BuilderRoot({ children }: { children: React.ReactNode }) {
  return (
    <BuilderProvider registry={componentRegistry}>{children}</BuilderProvider>
  );
}
