import { NextResponse } from "next/server";
import { getFullManifest } from "@/builder/server/manifest";

export const dynamic = "force-dynamic";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return new NextResponse("Builder disabled in production", { status: 403 });
  }
  try {
    return NextResponse.json(getFullManifest());
  } catch (e) {
    return new NextResponse(
      `Scan failed: ${e instanceof Error ? e.message : String(e)}`,
      { status: 500 },
    );
  }
}
