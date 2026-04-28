# Croc Build

A tiny in-browser visual builder for Next.js apps that use shadcn-style React component libraries. Toggle it on with `⌘B` (or `Ctrl+B`), drop components into designated slots, click any text on the page to edit it inline, change variants from a side panel, and save — your `.tsx` source files are mutated in place.

Dev-only. The builder is automatically disabled when `NODE_ENV === "production"`.

## Demo

Clone this repo and run it to play with the bundled `/`, `/marketing`, and `/dashboard` pages:

```bash
npm install
npm run dev
```

Open http://localhost:3000, hit `⌘B`.

## What you get

- **Drop components** — between any siblings of a `<Slot>` (or in an empty slot's centered drop zone). Picker at the bottom lists every component scanned from your design-system folder.
- **Drop sections** — `Section` is at the top of the picker; it generates a `<Slot id="section-...">` with a unique id so you can keep nesting drop zones.
- **Inline text editing** — click any text on the page (nav links, headers, button labels, badge text, paragraph copy). It becomes `contentEditable`. Type, then `Enter` or click away to commit. Works inside Slots and outside them (layout, nav, etc.).
- **Variants and props** — clicking a component opens a right-side panel with auto-generated controls for its `cva` variants (e.g., `variant`, `size`) and any directly-declared props.
- **Horizontal alignment** — Left/Center/Right buttons in the side panel that toggle `mr-auto` / `mx-auto` / `ml-auto` plus `text-{align}` on the element's `className`.
- **Pending changes** — bottom-right `Save` / `Cancel`. Save runs the codemod across all affected files, adds imports, and reloads the page. Cancel discards.

## How it works

```
┌─────────────────────────────────────────────────────────────┐
│  Browser (dev mode)                                         │
│                                                             │
│   <Slot id="...">             ← user-defined drop zones     │
│   <BuilderProvider>           ← mounts overlay UI           │
│   TextEditOverlay             ← global click → edit text    │
│                                                             │
│        │ POST /api/builder/save                             │
│        ▼                                                    │
│  ┌─────────────────────────────────────────────┐            │
│  │  Server route                               │            │
│  │   ├─ getFullManifest()      (scanner)       │            │
│  │   ├─ buildSlotIndex()       (slot → file)   │            │
│  │   ├─ applyChanges()         (ts-morph)      │            │
│  │   └─ applySourceTextEdits() (ts-morph)      │            │
│  └─────────────────────────────────────────────┘            │
│        │ writes .tsx files                                  │
│        ▼                                                    │
│  Source-controlled JSX                                      │
└─────────────────────────────────────────────────────────────┘
```

**Component scanner** walks your component folder, picks up named exports with capitalized names that look like components, and extracts:
- Props directly declared on the `${Name}Props` interface (skips inherited HTML attributes — keeps the panel clean).
- `cva()` variants discovered in the same file.

**Slot index** scans all pages for `<Slot id="...">` to map each id to its source file.

**Codemod** uses `ts-morph` to insert JSX children, set/remove attributes, manage imports, promote self-closing slots, and replace JSX text content.

**Source-mapped text editing** searches candidate files for the route (`app/layout.tsx` + nested layouts + `app/<route>/page.tsx`) for a JSX element matching `tag + normalized text`, with optional disambiguation by ancestor slot id.

## Installing in your own Next.js app

Croc Build is a code drop, not a published package. It's small enough that you'll want to read the bits you copy and adapt them — but here are the steps:

### 1. Install runtime dependencies

```bash
npm install ts-morph class-variance-authority clsx tailwind-merge
```

If your design system already uses shadcn, only `ts-morph` will be new.

### 2. Copy the builder code

From this repo into yours:

```
builder/                        → your project root (or wherever)
app/api/builder/                → your project's app/api/
builder.config.ts               → your project root
```

### 3. Create your config

Edit `builder.config.ts` to point at your component folder and import alias:

```ts
import path from "path";
import type { ScannerConfig } from "./builder/server/scanner";

const projectRoot = path.resolve(process.cwd());

export const builderConfig: ScannerConfig & { manifestPath: string } = {
  projectRoot,
  // Globs (relative to projectRoot) where your components live.
  include: ["src/components/ui/**/*.tsx"],
  // Path alias used in import statements.
  // For "@/components/ui/button", set prefix: "@", target: "src" (or "" if @/ resolves from root).
  importAlias: { prefix: "@", target: "src" },
  manifestPath: path.join(projectRoot, ".builder", "manifest.json"),
};
```

### 4. Create a registry

Map component names (matching what the scanner exports) to their actual React components. The builder needs this to render pending inserts before save.

```ts
// builder/registry.ts
import * as React from "react";
import { Slot } from "./Slot";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
// ...

function Section(props: { className?: string }) {
  return React.createElement(
    "div",
    {
      className: props.className,
      style: { /* placeholder styling for the green "new section" preview */ },
    },
    "new section · save to enable",
  );
}

export const componentRegistry = {
  Section,
  Slot,
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  // every component you want pickable
};
```

### 5. Mount the provider

Create a client wrapper that hosts the registry:

```tsx
// app/builder-root.tsx
"use client";

import { BuilderProvider } from "@/builder/BuilderProvider";
import { componentRegistry } from "@/builder/registry";

export function BuilderRoot({ children }: { children: React.ReactNode }) {
  return (
    <BuilderProvider registry={componentRegistry}>{children}</BuilderProvider>
  );
}
```

Wrap your root layout:

```tsx
// app/layout.tsx
import { BuilderRoot } from "./builder-root";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <BuilderRoot>{children}</BuilderRoot>
      </body>
    </html>
  );
}
```

In production builds the provider becomes a no-op pass-through.

### 6. Place drop zones

Wrap any region of any page in a `<Slot>`:

```tsx
import { Slot } from "@/builder/Slot";

export default function HomePage() {
  return (
    <main>
      <Slot id="home-page" className="space-y-12">
        <header>
          <h1>Welcome</h1>
        </header>

        <Slot id="home-hero" />
        <Slot id="home-body" className="space-y-4" />
      </Slot>
    </main>
  );
}
```

Slot ids must be unique across your project (the slot index uses them as the lookup key for the codemod).

### 7. Use it

Run dev, hit `⌘B`. You'll see drop zones around every `<Slot>` and a `Builder · ⌘B` toggle bottom-right when off.

## Repository layout

```
builder/
  index.ts              # public exports: BuilderProvider, Slot
  BuilderProvider.tsx   # registry context
  BuilderContext.tsx    # state: pending inserts/edits/source-edits, save
  Slot.tsx              # drop-zone marker
  InsertHandle.tsx      # the "+" between children + EmptyDropZone for empty slots
  EditableInstance.tsx  # wraps slot children for hover/select
  ComponentRenderer.tsx # renders pending inserts before save
  TextEditOverlay.tsx   # global click → contentEditable on text leaves
  Overlay.tsx           # picker, props panel, save toolbar, mode indicator
  ComponentPicker.tsx   # bottom-sheet search popup
  PropsPanel.tsx        # right-side prop/variant/alignment editor
  SaveToolbar.tsx       # bottom-right Save/Cancel
  registry.ts           # USER-EDITED: name -> React component map
  types.ts
  server/
    scanner.ts          # ts-morph manifest generator
    manifest.ts         # adds synthetic "Section" entry to manifest
    slot-index.ts       # scans pages for <Slot id="..."> -> file map
    codemod.ts          # inserts/edits in slot-keyed JSX
    text-codemod.ts     # source-mapped text edits via tag + text matching
app/
  api/builder/
    components/route.ts # GET manifest
    save/route.ts       # POST changes
  builder-root.tsx      # client wrapper hosting the registry
  layout.tsx            # mounts BuilderRoot
builder.config.ts       # scanner glob, project root, alias
```

## Limits to know about

- **Drop zones, not free placement.** You add a `<Slot>` where you want droppability. There is no DOM-coordinate-to-AST mapping.
- **Text-edit ambiguity.** Source-mapped text edits match on `tag + trimmed text` within the page route's candidate files. If the same exact text appears twice in the same file (e.g., two `<a>Submit</a>`), the save errors with "Ambiguous". Use the ancestor `<Slot id>` to disambiguate, or rename one occurrence first.
- **HTML-tag matching only.** The text overlay matches lowercase HTML tags (`<h1>`, `<a>`, `<p>`, native `<button>`). Editing text inside a custom React component (`<Button>Click</Button>`) goes through the slot-keyed `__children` path — that requires the component to be a direct child of a `<Slot>`. Buttons nested inside non-Slot containers won't be editable until you wrap them in a Slot.
- **Naive whitespace.** Inserted JSX uses minimal indentation; text replacements compact whitespace. Run Prettier after saves for clean diffs.
- **No undo** beyond the in-memory pending state. Once saved, you `git diff`.
- **Children**: only plain text children are supported in the picker for now. Nested components require a follow-up insert cycle inside the new component.
- **Server components only see `<Slot>` markers.** If your page is a client component or a custom layout, `<Slot>` still works; the codemod operates on source files, not on rendered output.

## Why "Croc"

It's just a name. No metaphor.

## License

MIT.
