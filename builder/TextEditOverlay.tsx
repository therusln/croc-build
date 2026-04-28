"use client";

import * as React from "react";
import { useBuilder } from "./BuilderContext";

/**
 * Global click-capture overlay. When builder mode is on, intercepts clicks on
 * any text-leaf DOM element on the page, makes it contentEditable, and on blur
 * registers a pending source-mapped text edit. This works regardless of whether
 * the element lives inside a Slot — so headers, nav links, h1, etc. become
 * editable too, not just direct slot children.
 */
export function TextEditOverlay() {
  const builder = useBuilder();

  React.useEffect(() => {
    if (!builder.enabled) return;

    const onClickCapture = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Skip clicks on builder UI itself.
      if (target.closest('[data-builder-ui="true"]')) return;
      // Skip clicks on pending inserts (those use the right-panel flow).
      if (target.closest('[data-builder-pending="true"]')) return;

      // Find the deepest text leaf at the click site.
      const leaf = findTextLeaf(target);
      if (!leaf) return;

      e.preventDefault();
      e.stopPropagation();

      const tag = leaf.tagName.toLowerCase();
      const original = (leaf.textContent || "").replace(/\s+/g, " ").trim();
      if (!original) return;

      // Disambiguation hints.
      const slotEl = leaf.closest("[data-slot-id]") as HTMLElement | null;
      const ancestorSlotId = slotEl?.dataset.slotId;
      const pageRoute = window.location.pathname;

      enterEditMode(leaf, () => {
        const newText = (leaf.textContent || "").replace(/\s+/g, " ").trim();
        if (newText && newText !== original) {
          builder.addSourceTextEdit({
            tag,
            originalText: original,
            newText,
            pageRoute,
            ancestorSlotId,
          });
        }
      });
    };

    document.addEventListener("click", onClickCapture, true);
    return () => document.removeEventListener("click", onClickCapture, true);
  }, [builder.enabled, builder]);

  return null;
}

function findTextLeaf(start: HTMLElement): HTMLElement | null {
  // The deepest element under cursor (e.target) is usually the leaf already.
  // But if it's an inline child or nested span, climb up to the smallest
  // element whose only children are text nodes.
  let el: HTMLElement | null = start;
  while (el) {
    if (isTextLeaf(el)) return el;
    el = el.parentElement;
    // Don't escape past the body.
    if (el?.tagName === "BODY" || el?.tagName === "HTML") return null;
  }
  return null;
}

function isTextLeaf(el: HTMLElement): boolean {
  // No element children, has visible text content.
  if (el.children.length > 0) return false;
  const text = (el.textContent || "").trim();
  return text.length > 0;
}

function enterEditMode(el: HTMLElement, onCommit: () => void) {
  el.setAttribute("contenteditable", "true");
  const prevOutline = el.style.outline;
  const prevOffset = el.style.outlineOffset;
  el.style.outline = "2px solid rgb(99, 102, 241)";
  el.style.outlineOffset = "4px";
  el.style.borderRadius = el.style.borderRadius || "4px";

  el.focus();
  // Place caret at end.
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);

  const cleanup = () => {
    el.removeEventListener("blur", onBlur);
    el.removeEventListener("keydown", onKey);
    el.setAttribute("contenteditable", "false");
    el.style.outline = prevOutline;
    el.style.outlineOffset = prevOffset;
    onCommit();
  };
  const onBlur = () => cleanup();
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === "Enter" && !ev.shiftKey) {
      ev.preventDefault();
      el.blur();
    } else if (ev.key === "Escape") {
      ev.preventDefault();
      el.blur();
    }
  };
  el.addEventListener("blur", onBlur);
  el.addEventListener("keydown", onKey);
}
