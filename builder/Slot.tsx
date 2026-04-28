"use client";

import * as React from "react";
import { useBuilder } from "./BuilderContext";
import { ComponentRenderer } from "./ComponentRenderer";
import { InsertHandle, EmptyDropZone } from "./InsertHandle";
import { EditableInstance } from "./EditableInstance";

export interface SlotProps {
  /** Stable identifier for this drop zone within the page file. */
  id: string;
  /** Absolute path of the page source file. Optional — falls back to __source from Next.js dev. */
  __sourceFile?: string;
  /** Auto-injected by Babel/SWC in dev. */
  __source?: { fileName: string; lineNumber: number; columnNumber: number };
  children?: React.ReactNode;
  className?: string;
}

/**
 * Drop-zone marker. In production, renders children directly. In builder mode,
 * exposes insert handles between children and wraps each child for selection
 * and prop overrides.
 */
export function Slot({
  id,
  __sourceFile,
  __source,
  children,
  className,
}: SlotProps) {
  const builder = useBuilder();
  const file = __sourceFile ?? __source?.fileName;

  React.useEffect(() => {
    if (file) builder.registerSlotFile(id, file);
  }, [id, file, builder]);

  const childArray = React.Children.toArray(children);
  const pending = builder.getPendingInsertsForSlot(id);

  if (!builder.enabled) {
    return (
      <div className={className} data-slot-id={id}>
        {children}
      </div>
    );
  }

  // Compose the rendered list: existing children plus pending inserts at their indices.
  const totalSlots = childArray.length + pending.length;
  const merged: React.ReactNode[] = [];
  const sortedPending = [...pending].sort((a, b) => a.index - b.index);
  let pIdx = 0;
  let cIdx = 0;
  let displayIdx = 0;
  while (cIdx < childArray.length || pIdx < sortedPending.length) {
    if (
      pIdx < sortedPending.length &&
      sortedPending[pIdx].index <= displayIdx
    ) {
      const ins = sortedPending[pIdx];
      merged.push(
        <ComponentRenderer
          key={`pending-${ins.id}`}
          insert={ins}
          slotId={id}
          displayIndex={displayIdx}
        />,
      );
      pIdx++;
      displayIdx++;
    } else if (cIdx < childArray.length) {
      merged.push(
        <EditableInstance
          key={`child-${cIdx}`}
          slotId={id}
          index={cIdx}
          displayIndex={displayIdx}
        >
          {childArray[cIdx]}
        </EditableInstance>,
      );
      cIdx++;
      displayIdx++;
    } else {
      break;
    }
  }

  // Wrap with insert handles between every position.
  const withHandles: React.ReactNode[] = [];
  for (let i = 0; i <= merged.length; i++) {
    withHandles.push(
      <InsertHandle key={`handle-${i}`} slotId={id} insertIndex={i} />,
    );
    if (i < merged.length) withHandles.push(merged[i]);
  }

  return (
    <div
      className={className}
      data-slot-id={id}
      data-builder-slot="true"
      style={{
        position: "relative",
        minHeight: 40,
      }}
    >
      {merged.length === 0 ? (
        <EmptyDropZone slotId={id} insertIndex={0} label={`empty slot · ${id}`} />
      ) : (
        withHandles
      )}
    </div>
  );
}
