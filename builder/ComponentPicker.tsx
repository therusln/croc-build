"use client";

import * as React from "react";
import { useBuilder } from "./BuilderContext";
import type { ComponentMeta } from "./types";

export function ComponentPicker() {
  const builder = useBuilder();
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const components = builder.manifest?.components ?? [];
  const filtered = components.filter((c) =>
    c.name.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) builder.closePicker();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        background: "rgba(0,0,0,0.4)",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div
        style={{
          width: "min(720px, 92vw)",
          maxHeight: "60vh",
          background: "rgb(20, 20, 23)",
          color: "white",
          borderRadius: "12px 12px 0 0",
          padding: 16,
          boxShadow: "0 -8px 32px rgba(0,0,0,0.4)",
          marginBottom: 0,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Search components — e.g. "button"'
            style={{
              flex: 1,
              background: "rgb(35, 35, 40)",
              color: "white",
              border: "1px solid rgb(60, 60, 65)",
              borderRadius: 8,
              padding: "10px 12px",
              fontSize: 14,
              outline: "none",
            }}
          />
          <button
            onClick={builder.closePicker}
            style={{
              background: "transparent",
              color: "rgba(255,255,255,0.6)",
              border: "1px solid rgb(60, 60, 65)",
              borderRadius: 6,
              padding: "8px 12px",
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            Esc
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
            gap: 8,
            overflowY: "auto",
            flex: 1,
          }}
        >
          {filtered.length === 0 && (
            <div
              style={{
                gridColumn: "1 / -1",
                color: "rgba(255,255,255,0.4)",
                fontSize: 13,
                padding: "24px 8px",
                textAlign: "center",
              }}
            >
              {components.length === 0
                ? "No manifest loaded. Make sure the dev server scanned your components folder."
                : "No matches."}
            </div>
          )}
          {filtered.map((c) => (
            <ComponentTile
              key={c.name}
              comp={c}
              onClick={() => builder.addInsert(c)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ComponentTile({
  comp,
  onClick,
}: {
  comp: ComponentMeta;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        background: "rgb(35, 35, 40)",
        color: "white",
        border: "1px solid rgb(60, 60, 65)",
        borderRadius: 8,
        padding: 12,
        textAlign: "left",
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        gap: 4,
        transition: "all 100ms ease",
      }}
      onMouseEnter={(e) =>
        (e.currentTarget.style.borderColor = "rgb(99, 102, 241)")
      }
      onMouseLeave={(e) =>
        (e.currentTarget.style.borderColor = "rgb(60, 60, 65)")
      }
    >
      <div style={{ fontSize: 13, fontWeight: 600 }}>{comp.name}</div>
      <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>
        {comp.importPath}
      </div>
    </button>
  );
}
