"use client";

import * as React from "react";
import type {
  ComponentManifest,
  ComponentMeta,
  PendingInsert,
  PendingPropEdit,
  PendingSourceTextEdit,
} from "./types";

interface Selection {
  kind: "instance";
  slotId: string;
  index: number;
}

interface BuilderState {
  enabled: boolean;
  manifest: ComponentManifest | null;
  pendingInserts: PendingInsert[];
  pendingEdits: PendingPropEdit[];
  pendingSourceEdits: PendingSourceTextEdit[];
  selection: Selection | null;
  pickerSlot: { slotId: string; insertIndex: number } | null;
  slotFiles: Record<string, string>; // slotId -> absolute file path
}

interface BuilderActions {
  toggle: () => void;
  setManifest: (m: ComponentManifest) => void;
  registerSlotFile: (slotId: string, file: string) => void;
  openPicker: (slotId: string, insertIndex: number) => void;
  closePicker: () => void;
  addInsert: (component: ComponentMeta) => void;
  removeInsert: (id: string) => void;
  setSelection: (s: Selection | null) => void;
  updateInsertProp: (id: string, prop: string, value: unknown) => void;
  updateEditProp: (slotId: string, index: number, prop: string, value: unknown) => void;
  getEditOverride: (slotId: string, index: number) => Record<string, unknown> | undefined;
  getPendingInsertsForSlot: (slotId: string) => PendingInsert[];
  addSourceTextEdit: (e: Omit<PendingSourceTextEdit, "id">) => void;
  reset: () => void;
  hasPending: () => boolean;
  save: () => Promise<void>;
}

type Ctx = BuilderState & BuilderActions;

const BuilderCtx = React.createContext<Ctx | null>(null);

export function useBuilder(): Ctx {
  const ctx = React.useContext(BuilderCtx);
  if (!ctx) throw new Error("useBuilder must be used within BuilderProvider");
  return ctx;
}

export function BuilderContextProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [enabled, setEnabled] = React.useState(false);
  const [manifest, setManifest] = React.useState<ComponentManifest | null>(null);
  const [pendingInserts, setPendingInserts] = React.useState<PendingInsert[]>([]);
  const [pendingEdits, setPendingEdits] = React.useState<PendingPropEdit[]>([]);
  const [pendingSourceEdits, setPendingSourceEdits] = React.useState<
    PendingSourceTextEdit[]
  >([]);
  const [selection, setSelectionState] = React.useState<Selection | null>(null);
  const [pickerSlot, setPickerSlot] = React.useState<{
    slotId: string;
    insertIndex: number;
  } | null>(null);
  const slotFilesRef = React.useRef<Record<string, string>>({});

  // Load manifest on mount.
  React.useEffect(() => {
    fetch("/api/builder/components")
      .then((r) => r.json())
      .then((m) => setManifest(m))
      .catch(() => {});
  }, []);

  // Keyboard shortcut: Cmd/Ctrl + B
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setEnabled((v) => !v);
      }
      if (e.key === "Escape") {
        setSelectionState(null);
        setPickerSlot(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const registerSlotFile = React.useCallback((slotId: string, file: string) => {
    slotFilesRef.current[slotId] = file;
  }, []);

  const toggle = React.useCallback(() => setEnabled((v) => !v), []);

  const openPicker = React.useCallback(
    (slotId: string, insertIndex: number) =>
      setPickerSlot({ slotId, insertIndex }),
    [],
  );
  const closePicker = React.useCallback(() => setPickerSlot(null), []);

  const addInsert = React.useCallback(
    (component: ComponentMeta) => {
      if (!pickerSlot) return;
      const id = `ins_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const defaults: Record<string, unknown> = {};
      for (const p of component.props) {
        if (p.defaultValue !== undefined) defaults[p.name] = p.defaultValue;
      }
      setPendingInserts((prev) => [
        ...prev,
        {
          id,
          slotId: pickerSlot.slotId,
          index: pickerSlot.insertIndex,
          componentName: component.name,
          props: defaults,
          children: component.defaultChildren,
        },
      ]);
      setPickerSlot(null);
      setSelectionState(null);
    },
    [pickerSlot],
  );

  const removeInsert = React.useCallback((id: string) => {
    setPendingInserts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const updateInsertProp = React.useCallback(
    (id: string, prop: string, value: unknown) => {
      setPendingInserts((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, props: { ...p.props, [prop]: value } } : p,
        ),
      );
    },
    [],
  );

  const updateEditProp = React.useCallback(
    (slotId: string, index: number, prop: string, value: unknown) => {
      setPendingEdits((prev) => {
        const existing = prev.find(
          (e) => e.slotId === slotId && e.index === index,
        );
        if (existing) {
          return prev.map((e) =>
            e === existing
              ? { ...e, props: { ...e.props, [prop]: value } }
              : e,
          );
        }
        return [...prev, { slotId, index, props: { [prop]: value } }];
      });
    },
    [],
  );

  const getEditOverride = React.useCallback(
    (slotId: string, index: number) => {
      return pendingEdits.find((e) => e.slotId === slotId && e.index === index)
        ?.props;
    },
    [pendingEdits],
  );

  const getPendingInsertsForSlot = React.useCallback(
    (slotId: string) => pendingInserts.filter((p) => p.slotId === slotId),
    [pendingInserts],
  );

  const setSelection = React.useCallback(
    (s: Selection | null) => setSelectionState(s),
    [],
  );

  const addSourceTextEdit = React.useCallback(
    (e: Omit<PendingSourceTextEdit, "id">) => {
      setPendingSourceEdits((prev) => {
        // If an edit already exists for the same (route, tag, originalText, slot)
        // — replace its newText.
        const idx = prev.findIndex(
          (p) =>
            p.tag === e.tag &&
            p.originalText === e.originalText &&
            p.pageRoute === e.pageRoute &&
            p.ancestorSlotId === e.ancestorSlotId,
        );
        const id = `src_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...prev[idx], newText: e.newText };
          return next;
        }
        return [...prev, { ...e, id }];
      });
    },
    [],
  );

  const reset = React.useCallback(() => {
    setPendingInserts([]);
    setPendingEdits([]);
    setPendingSourceEdits([]);
    setSelectionState(null);
    setPickerSlot(null);
  }, []);

  const hasPending = React.useCallback(
    () =>
      pendingInserts.length > 0 ||
      pendingEdits.length > 0 ||
      pendingSourceEdits.length > 0,
    [pendingInserts, pendingEdits, pendingSourceEdits],
  );

  const save = React.useCallback(async () => {
    const res = await fetch("/api/builder/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        inserts: pendingInserts,
        edits: pendingEdits,
        sourceEdits: pendingSourceEdits,
      }),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(t);
    }
    reset();
    window.location.reload();
  }, [pendingInserts, pendingEdits, pendingSourceEdits, reset]);

  const value: Ctx = {
    enabled,
    manifest,
    pendingInserts,
    pendingEdits,
    pendingSourceEdits,
    selection,
    pickerSlot,
    slotFiles: slotFilesRef.current,
    toggle,
    setManifest,
    registerSlotFile,
    openPicker,
    closePicker,
    addInsert,
    removeInsert,
    setSelection,
    updateInsertProp,
    updateEditProp,
    getEditOverride,
    getPendingInsertsForSlot,
    addSourceTextEdit,
    reset,
    hasPending,
    save,
  };

  return <BuilderCtx.Provider value={value}>{children}</BuilderCtx.Provider>;
}
