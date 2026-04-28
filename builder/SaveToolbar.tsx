"use client";

import * as React from "react";
import { useBuilder } from "./BuilderContext";

export function SaveToolbar() {
  const builder = useBuilder();
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const totalChanges =
    builder.pendingInserts.length +
    builder.pendingEdits.length +
    builder.pendingSourceEdits.length;
  const panelOpen = !!builder.selection;
  // Props panel is 320px wide on the right — push toolbar left to clear it.
  const rightOffset = panelOpen ? 336 : 16;

  return (
    <div
      style={{
        position: "fixed",
        bottom: 16,
        right: rightOffset,
        transition: "right 160ms ease",
        zIndex: 9998,
        background: "rgb(20, 20, 23)",
        color: "white",
        borderRadius: 10,
        padding: "10px 12px",
        boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
        display: "flex",
        gap: 8,
        alignItems: "center",
        fontFamily: "system-ui, sans-serif",
        border: "1px solid rgb(40, 40, 45)",
      }}
    >
      <div style={{ fontSize: 12, marginRight: 8 }}>
        {totalChanges} pending {totalChanges === 1 ? "change" : "changes"}
      </div>
      <button
        onClick={builder.reset}
        disabled={saving}
        style={{
          background: "transparent",
          color: "rgba(255,255,255,0.7)",
          border: "1px solid rgb(60, 60, 65)",
          borderRadius: 6,
          padding: "6px 12px",
          fontSize: 12,
          cursor: saving ? "not-allowed" : "pointer",
        }}
      >
        Cancel
      </button>
      <button
        onClick={async () => {
          setSaving(true);
          setError(null);
          try {
            await builder.save();
          } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
            setSaving(false);
          }
        }}
        disabled={saving}
        style={{
          background: "rgb(34, 197, 94)",
          color: "white",
          border: "none",
          borderRadius: 6,
          padding: "6px 14px",
          fontSize: 12,
          fontWeight: 600,
          cursor: saving ? "not-allowed" : "pointer",
        }}
      >
        {saving ? "Saving..." : "Save"}
      </button>
      {error && (
        <div
          style={{
            position: "absolute",
            bottom: "100%",
            right: 0,
            marginBottom: 8,
            background: "rgb(40, 20, 22)",
            color: "rgb(248, 113, 113)",
            padding: "6px 10px",
            borderRadius: 6,
            fontSize: 11,
            maxWidth: 320,
            border: "1px solid rgb(80, 30, 32)",
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}
