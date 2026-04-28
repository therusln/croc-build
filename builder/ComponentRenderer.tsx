"use client";

import * as React from "react";
import { useBuilder } from "./BuilderContext";
import { useComponentRegistry } from "./BuilderProvider";
import type { PendingInsert } from "./types";

export function ComponentRenderer({
  insert,
  slotId,
  displayIndex,
}: {
  insert: PendingInsert;
  slotId: string;
  displayIndex: number;
}) {
  const builder = useBuilder();
  const registry = useComponentRegistry();
  const Comp = registry[insert.componentName];

  const isSelected =
    builder.selection?.kind === "instance" &&
    builder.selection.slotId === insert.slotId &&
    builder.selection.index === -1 &&
    (builder.selection as any).pendingId === insert.id;

  const onClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    builder.setSelection({
      kind: "instance",
      slotId: insert.slotId,
      index: -1,
      ...({ pendingId: insert.id } as any),
    });
  };

  if (!Comp) {
    return (
      <div
        onClick={onClick}
        style={{
          padding: 8,
          border: "1px dashed red",
          color: "red",
          fontSize: 12,
        }}
      >
        Unknown component: {insert.componentName}
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      data-builder-pending="true"
      style={{
        position: "relative",
        outline: isSelected
          ? "2px solid rgb(34, 197, 94)"
          : "1px dashed rgba(34,197,94,0.5)",
        outlineOffset: 2,
        borderRadius: 4,
        cursor: "pointer",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: -10,
          left: 4,
          background: "rgb(34, 197, 94)",
          color: "white",
          fontSize: 10,
          padding: "1px 6px",
          borderRadius: 4,
          zIndex: 10,
          fontWeight: 600,
        }}
      >
        new
      </div>
      <Comp {...(insert.props as any)}>{insert.children ?? null}</Comp>
    </div>
  );
}
