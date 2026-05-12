/**
 * POST /api/ingest
 * Accepts a new RawMediaItem (or array) and adds it to the live index.
 *
 * This demonstrates the incremental ingestion path documented in engine.ts.
 * In production this would be an internal endpoint secured with an API key,
 * called by a queue consumer or a webhook from the media upload service.
 */

import { NextRequest, NextResponse } from "next/server";
import { addItemToIndex } from "@/lib/search/engine";
import type { RawMediaItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawItems: RawMediaItem[] = Array.isArray(body) ? body : [body];

    if (!rawItems.length) {
      return NextResponse.json({ error: "No items provided" }, { status: 400 });
    }

    const added = rawItems.map(addItemToIndex);

    return NextResponse.json({
      message: `Ingested ${added.length} item(s)`,
      items: added.map((i) => i.id),
    });
  } catch (err) {
    console.error("[/api/ingest]", err);
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}
