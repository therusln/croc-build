"use client";

import * as React from "react";
import { BuilderContextProvider } from "./BuilderContext";
import { Overlay } from "./Overlay";

type ComponentRegistry = Record<string, React.ComponentType<any>>;

const RegistryCtx = React.createContext<ComponentRegistry>({});

export function useComponentRegistry() {
  return React.useContext(RegistryCtx);
}

export interface BuilderProviderProps {
  /**
   * Mapping from component name (matching the manifest) to the actual React
   * component. The user supplies this once at the root of their app.
   */
  registry: ComponentRegistry;
  /**
   * Disable the builder entirely (e.g., in production). Defaults to NODE_ENV
   * check.
   */
  disabled?: boolean;
  children: React.ReactNode;
}

export function BuilderProvider({
  registry,
  disabled,
  children,
}: BuilderProviderProps) {
  const isProduction =
    typeof process !== "undefined" && process.env.NODE_ENV === "production";
  if (disabled ?? isProduction) {
    return <>{children}</>;
  }

  return (
    <RegistryCtx.Provider value={registry}>
      <BuilderContextProvider>
        {children}
        <Overlay />
      </BuilderContextProvider>
    </RegistryCtx.Provider>
  );
}
