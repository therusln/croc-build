"use client";

import * as React from "react";
import { useBuilder } from "./BuilderContext";

export function EmptyDropZone({
  slotId,
  insertIndex,
  label,
}: {
  slotId: string;
  insertIndex: number;
  label: string;
}) {
  const builder = useBuilder();
  const [hover, setHover] = React.useState(false);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        builder.openPicker(slotId, insertIndex);
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        width: "100%",
        minHeight: 80,
        background: hover ? "rgba(99, 102, 241, 0.08)" : "transparent",
        border: "none",
        borderRadius: 6,
        padding: "20px 16px",
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        color: "rgba(99, 102, 241, 0.85)",
        fontFamily: "system-ui, sans-serif",
        fontSize: 12,
        transition: "background 120ms ease",
      }}
    >
      <span
        style={{
          width: 32,
          height: 32,
          borderRadius: 16,
          background: "rgb(99, 102, 241)",
          color: "white",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 20,
          fontWeight: 600,
          lineHeight: 1,
          boxShadow: hover ? "0 4px 12px rgba(99,102,241,0.4)" : "none",
          transform: hover ? "scale(1.05)" : "scale(1)",
          transition: "all 120ms ease",
        }}
      >
        +
      </span>
      <span style={{ opacity: 0.6 }}>{label}</span>
    </button>
  );
}

export function InsertHandle({
  slotId,
  insertIndex,
}: {
  slotId: string;
  insertIndex: number;
}) {
  const builder = useBuilder();
  const [hover, setHover] = React.useState(false);

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={(e) => {
        e.stopPropagation();
        builder.openPicker(slotId, insertIndex);
      }}
      style={{
        height: 14,
        margin: "2px 0",
        position: "relative",
        cursor: "pointer",
      }}
    >
      <div
        aria-hidden
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: "50%",
          height: 1,
          background: "rgb(99, 102, 241)",
          opacity: hover ? 1 : 0,
          transition: "opacity 100ms ease",
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label="Insert component"
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: `translate(-50%, -50%) scale(${hover ? 1 : 0.7})`,
          width: 22,
          height: 22,
          borderRadius: 11,
          background: "rgb(99, 102, 241)",
          color: "white",
          border: "none",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 14,
          lineHeight: 1,
          fontWeight: 600,
          opacity: hover ? 1 : 0,
          transition: "opacity 100ms ease, transform 100ms ease",
          cursor: "pointer",
          boxShadow: "0 2px 8px rgba(99,102,241,0.35)",
          padding: 0,
        }}
      >
        +
      </button>
    </div>
  );
}
