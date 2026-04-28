import { NextResponse } from "next/server";
import { applyChanges } from "@/builder/server/codemod";
import { applySourceTextEdits } from "@/builder/server/text-codemod";
import { getFullManifest } from "@/builder/server/manifest";
import { buildSlotIndex } from "@/builder/server/slot-index";
import { builderConfig } from "@/builder.config";
import type {
  PendingInsert,
  PendingPropEdit,
  PendingSourceTextEdit,
} from "@/builder/types";

export const dynamic = "force-dynamic";

interface Body {
  inserts: PendingInsert[];
  edits: PendingPropEdit[];
  sourceEdits?: PendingSourceTextEdit[];
}

export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") {
    return new NextResponse("Builder disabled in production", { status: 403 });
  }
  try {
    const body = (await req.json()) as Body;
    const slotIndex = buildSlotIndex(builderConfig.projectRoot);
    const manifest = getFullManifest();

    const byFile: Record<
      string,
      { inserts: PendingInsert[]; edits: PendingPropEdit[] }
    > = {};
    for (const ins of body.inserts) {
      const f = slotIndex[ins.slotId];
      if (!f) {
        return new NextResponse(
          `Unknown slot id "${ins.slotId}" — no <Slot id="${ins.slotId}"> found in project.`,
          { status: 400 },
        );
      }
      byFile[f] ??= { inserts: [], edits: [] };
      byFile[f].inserts.push(ins);
    }
    for (const e of body.edits) {
      const f = slotIndex[e.slotId];
      if (!f) continue;
      byFile[f] ??= { inserts: [], edits: [] };
      byFile[f].edits.push(e);
    }

    const changedFiles: string[] = [];
    for (const [pageFile, group] of Object.entries(byFile)) {
      const r = applyChanges({
        pageFile,
        inserts: group.inserts,
        edits: group.edits,
        components: manifest.components,
        projectRoot: builderConfig.projectRoot,
      });
      changedFiles.push(r.changedFile);
    }

    // Source-mapped text edits (nav, headers, etc.).
    const sourceResults = body.sourceEdits?.length
      ? applySourceTextEdits(builderConfig.projectRoot, body.sourceEdits)
      : [];
    const failed = sourceResults.filter((r) => !r.ok);
    if (failed.length > 0) {
      const lines = failed
        .map(
          (r) =>
            `• <${r.edit.tag}> "${r.edit.originalText}" → "${r.edit.newText}": ${r.reason}`,
        )
        .join("\n");
      return new NextResponse(`Some text edits failed:\n${lines}`, {
        status: 422,
      });
    }
    for (const r of sourceResults) {
      if (r.file && !changedFiles.includes(r.file)) changedFiles.push(r.file);
    }

    return NextResponse.json({ ok: true, changedFiles });
  } catch (e) {
    console.error("Builder save failed:", e);
    return new NextResponse(
      `Save failed: ${e instanceof Error ? e.message : String(e)}`,
      { status: 500 },
    );
  }
}
