"use client";

import * as React from "react";
import { useBuilder } from "./BuilderContext";

export function EditableInstance({
  slotId,
  index,
  displayIndex,
  children,
}: {
  slotId: string;
  index: number;
  displayIndex: number;
  children: React.ReactNode;
}) {
  const builder = useBuilder();
  const isSelected =
    builder.selection?.kind === "instance" &&
    builder.selection.slotId === slotId &&
    builder.selection.index === index;

  const overrides = builder.getEditOverride(slotId, index);
  const [hover, setHover] = React.useState(false);

  // Apply non-children prop overrides via cloneElement; preserve original children.
  let rendered: React.ReactNode = children;
  if (overrides && React.isValidElement(children)) {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(overrides)) {
      if (k === "__children") continue;
      clean[k] = v;
    }
    rendered = React.cloneElement(children as React.ReactElement, clean);
  }

  const onClick = (e: React.MouseEvent) => {
    // The global TextEditOverlay handles text leaves first (capture phase).
    // If we get here, the click target wasn't a text leaf — open the right panel.
    e.stopPropagation();
    builder.setSelection({ kind: "instance", slotId, index });
  };

  const showOutline = hover || isSelected;
  const outlineColor = isSelected
    ? "rgb(99, 102, 241)"
    : "rgba(99, 102, 241, 0.4)";

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      data-builder-instance="true"
      data-slot-id={slotId}
      data-instance-index={index}
      style={{
        position: "relative",
        outline: showOutline
          ? `${isSelected ? 2 : 1}px solid ${outlineColor}`
          : "1px solid transparent",
        outlineOffset: 2,
        borderRadius: 4,
        cursor: "pointer",
        transition: "outline-color 100ms ease",
      }}
    >
      {rendered}
    </div>
  );
}
