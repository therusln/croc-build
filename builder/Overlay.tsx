"use client";

import * as React from "react";
import { useBuilder } from "./BuilderContext";
import { ComponentPicker } from "./ComponentPicker";
import { PropsPanel } from "./PropsPanel";
import { SaveToolbar } from "./SaveToolbar";
import { TextEditOverlay } from "./TextEditOverlay";

export function Overlay() {
  const builder = useBuilder();

  return (
    <div data-builder-ui="true">
      <ToggleButton />
      {builder.enabled && (
        <>
          <TextEditOverlay />
          {builder.pickerSlot && <ComponentPicker />}
          {builder.selection && <PropsPanel />}
          {builder.hasPending() && <SaveToolbar />}
          <ModeIndicator />
        </>
      )}
    </div>
  );
}

function ToggleButton() {
  const builder = useBuilder();
  // When builder is on, the ModeIndicator already shows status — hide the toggle pill
  // so it doesn't compete with SaveToolbar on the bottom-right.
  if (builder.enabled) return null;
  return (
    <button
      onClick={builder.toggle}
      style={{
        position: "fixed",
        bottom: 16,
        right: 16,
        zIndex: 9999,
        background: "rgb(20, 20, 23)",
        color: "white",
        border: "1px solid rgb(40, 40, 45)",
        borderRadius: 999,
        padding: "8px 14px",
        fontSize: 12,
        fontWeight: 600,
        boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
        cursor: "pointer",
        fontFamily: "system-ui, sans-serif",
      }}
      title="Toggle builder (⌘B)"
    >
      Builder · ⌘B
    </button>
  );
}

function ModeIndicator() {
  const builder = useBuilder();
  return (
    <button
      onClick={builder.toggle}
      style={{
        position: "fixed",
        top: 12,
        right: 12,
        zIndex: 9998,
        background: "rgb(99, 102, 241)",
        color: "white",
        padding: "5px 10px",
        borderRadius: 999,
        fontSize: 10.5,
        fontWeight: 600,
        fontFamily: "system-ui, sans-serif",
        letterSpacing: 0.4,
        border: "none",
        boxShadow: "0 2px 8px rgba(99,102,241,0.3)",
        cursor: "pointer",
      }}
      title="Exit builder mode (⌘B)"
    >
      ● BUILDER · ⌘B to exit
    </button>
  );
}
