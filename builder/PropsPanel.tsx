"use client";

import * as React from "react";
import { useBuilder } from "./BuilderContext";
import type { ComponentMeta, PropSchema } from "./types";

export function PropsPanel() {
  const builder = useBuilder();
  const sel = builder.selection;
  if (!sel) return null;

  // Pending insert?
  const pendingId = (sel as any).pendingId as string | undefined;
  const pending = pendingId
    ? builder.pendingInserts.find((p) => p.id === pendingId)
    : null;

  let componentName: string | null = null;
  let currentProps: Record<string, unknown> = {};
  let onChange: (prop: string, value: unknown) => void = () => {};
  let onDelete: (() => void) | null = null;
  let isPending = false;

  if (pending) {
    componentName = pending.componentName;
    currentProps = pending.props;
    onChange = (prop, value) =>
      builder.updateInsertProp(pending.id, prop, value);
    onDelete = () => builder.removeInsert(pending.id);
    isPending = true;
  } else {
    // Existing instance — we don't know its component name from runtime alone.
    // We rely on the manifest path or the user editing freeform overrides.
    // For v1: show generic editor + variants if we can detect from DOM.
    const override = builder.getEditOverride(sel.slotId, sel.index) ?? {};
    currentProps = override;
    onChange = (prop, value) =>
      builder.updateEditProp(sel.slotId, sel.index, prop, value);
  }

  const meta: ComponentMeta | undefined = componentName
    ? builder.manifest?.components.find((c) => c.name === componentName)
    : undefined;

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        bottom: 0,
        width: 320,
        background: "rgb(20, 20, 23)",
        color: "white",
        zIndex: 9997,
        boxShadow: "-4px 0 20px rgba(0,0,0,0.3)",
        display: "flex",
        flexDirection: "column",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div
        style={{
          padding: 16,
          borderBottom: "1px solid rgb(40, 40, 45)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.5)" }}>
            {isPending ? "PENDING · slot " : "EDITING · slot "}
            {sel.slotId}
          </div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>
            {componentName ?? "Existing element"}
          </div>
        </div>
        <button
          onClick={() => builder.setSelection(null)}
          style={{
            background: "transparent",
            color: "rgba(255,255,255,0.6)",
            border: "1px solid rgb(60, 60, 65)",
            borderRadius: 6,
            padding: "4px 10px",
            fontSize: 11,
            cursor: "pointer",
          }}
        >
          Close
        </button>
      </div>

      <div style={{ flex: 1, overflow: "auto", padding: 16 }}>
        <Section title="Layout">
          <AlignmentControl
            value={(currentProps.className as string) ?? ""}
            onChange={(next) => onChange("className", next || undefined)}
          />
        </Section>
        {meta ? (
          <>
            {meta.variants && Object.keys(meta.variants).length > 0 && (
              <Section title="Variants">
                {Object.entries(meta.variants).map(([variantName, values]) => (
                  <SelectField
                    key={variantName}
                    label={variantName}
                    value={(currentProps[variantName] as string) ?? ""}
                    options={["", ...values]}
                    onChange={(v) => onChange(variantName, v || undefined)}
                  />
                ))}
              </Section>
            )}
            <Section title="Props">
              {meta.props.length === 0 && (
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>
                  No editable props detected.
                </div>
              )}
              {meta.props.map((p) => (
                <PropField
                  key={p.name}
                  schema={p}
                  value={currentProps[p.name]}
                  onChange={(v) => onChange(p.name, v)}
                />
              ))}
            </Section>
            {isPending && (
              <Section title="Children (text)">
                <textarea
                  value={(pending?.children as string) ?? ""}
                  onChange={(e) => {
                    if (!pending) return;
                    builder.updateInsertProp(
                      pending.id,
                      "__children",
                      e.target.value,
                    );
                    // Persist as `children` field on the insert directly.
                    pending.children = e.target.value;
                  }}
                  rows={3}
                  style={fieldStyle}
                />
              </Section>
            )}
          </>
        ) : (
          <div style={{ fontSize: 12, color: "rgba(255,255,255,0.5)" }}>
            Generic editing of existing instances coming soon. Add a key/value
            override below:
            <RawOverrideEditor
              value={currentProps}
              onChange={(k, v) => onChange(k, v)}
            />
          </div>
        )}
      </div>

      {onDelete && (
        <div
          style={{
            padding: 12,
            borderTop: "1px solid rgb(40, 40, 45)",
          }}
        >
          <button
            onClick={onDelete}
            style={{
              width: "100%",
              background: "rgb(40, 20, 22)",
              color: "rgb(248, 113, 113)",
              border: "1px solid rgb(80, 30, 32)",
              borderRadius: 6,
              padding: "8px 12px",
              fontSize: 12,
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            Discard pending insert
          </button>
        </div>
      )}
    </div>
  );
}

const fieldStyle: React.CSSProperties = {
  width: "100%",
  background: "rgb(35, 35, 40)",
  color: "white",
  border: "1px solid rgb(60, 60, 65)",
  borderRadius: 6,
  padding: "6px 10px",
  fontSize: 12,
  outline: "none",
  fontFamily: "inherit",
};

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div
        style={{
          fontSize: 10,
          color: "rgba(255,255,255,0.4)",
          letterSpacing: 0.6,
          marginBottom: 8,
          fontWeight: 600,
        }}
      >
        {title.toUpperCase()}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {children}
      </div>
    </div>
  );
}

function PropField({
  schema,
  value,
  onChange,
}: {
  schema: PropSchema;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  if (schema.type.kind === "boolean") {
    return (
      <label
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          fontSize: 12,
        }}
      >
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
        />
        {schema.name}
      </label>
    );
  }
  if (schema.type.kind === "enum") {
    return (
      <SelectField
        label={schema.name}
        value={(value as string) ?? ""}
        options={["", ...schema.type.values]}
        onChange={(v) => onChange(v || undefined)}
      />
    );
  }
  if (schema.type.kind === "number") {
    return (
      <FieldRow label={schema.name}>
        <input
          type="number"
          value={(value as number) ?? ""}
          onChange={(e) =>
            onChange(e.target.value === "" ? undefined : Number(e.target.value))
          }
          style={fieldStyle}
        />
      </FieldRow>
    );
  }
  return (
    <FieldRow label={schema.name}>
      <input
        type="text"
        value={(value as string) ?? ""}
        onChange={(e) => onChange(e.target.value || undefined)}
        style={fieldStyle}
      />
    </FieldRow>
  );
}

function FieldRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span style={{ fontSize: 11, color: "rgba(255,255,255,0.6)" }}>
        {label}
      </span>
      {children}
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <FieldRow label={label}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={fieldStyle}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o === "" ? "— default —" : o}
          </option>
        ))}
      </select>
    </FieldRow>
  );
}

const ALIGN_TOKENS = ["mr-auto", "mx-auto", "ml-auto"];
const TEXT_ALIGN_TOKENS = ["text-left", "text-center", "text-right"];

function AlignmentControl({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const tokens = value.split(/\s+/).filter(Boolean);
  const current: "left" | "center" | "right" | null = tokens.includes("mx-auto")
    ? "center"
    : tokens.includes("ml-auto") || tokens.includes("text-right")
      ? "right"
      : tokens.includes("mr-auto") || tokens.includes("text-left")
        ? "left"
        : null;

  const setAlign = (align: "left" | "center" | "right" | null) => {
    const stripped = tokens.filter(
      (t) => !ALIGN_TOKENS.includes(t) && !TEXT_ALIGN_TOKENS.includes(t),
    );
    if (align === "left") stripped.push("mr-auto", "text-left");
    else if (align === "center") stripped.push("mx-auto", "text-center");
    else if (align === "right") stripped.push("ml-auto", "text-right");
    onChange(stripped.join(" "));
  };

  const Btn = ({
    label,
    align,
    icon,
  }: {
    label: string;
    align: "left" | "center" | "right";
    icon: string;
  }) => (
    <button
      onClick={() => setAlign(current === align ? null : align)}
      title={label}
      style={{
        flex: 1,
        background:
          current === align ? "rgb(99, 102, 241)" : "rgb(35, 35, 40)",
        color: "white",
        border: "1px solid rgb(60, 60, 65)",
        borderRadius: 6,
        padding: "8px 0",
        fontSize: 14,
        cursor: "pointer",
        transition: "background 100ms ease",
      }}
    >
      {icon}
    </button>
  );

  return (
    <FieldRow label="Horizontal align">
      <div style={{ display: "flex", gap: 4 }}>
        <Btn label="Left" align="left" icon="⇤" />
        <Btn label="Center" align="center" icon="↔" />
        <Btn label="Right" align="right" icon="⇥" />
      </div>
    </FieldRow>
  );
}

function RawOverrideEditor({
  value,
  onChange,
}: {
  value: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
}) {
  const [k, setK] = React.useState("");
  const [v, setV] = React.useState("");
  return (
    <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
      {Object.entries(value).map(([key, val]) => (
        <div key={key} style={{ fontSize: 11 }}>
          <strong>{key}</strong>: {String(val)}
        </div>
      ))}
      <div style={{ display: "flex", gap: 4 }}>
        <input
          placeholder="prop"
          value={k}
          onChange={(e) => setK(e.target.value)}
          style={{ ...fieldStyle, flex: 1 }}
        />
        <input
          placeholder="value"
          value={v}
          onChange={(e) => setV(e.target.value)}
          style={{ ...fieldStyle, flex: 1 }}
        />
        <button
          onClick={() => {
            if (k) {
              onChange(k, v);
              setK("");
              setV("");
            }
          }}
          style={{
            background: "rgb(99, 102, 241)",
            color: "white",
            border: "none",
            borderRadius: 6,
            padding: "6px 10px",
            fontSize: 11,
            cursor: "pointer",
          }}
        >
          Set
        </button>
      </div>
    </div>
  );
}
