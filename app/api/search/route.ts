import { NextRequest, NextResponse } from "next/server";
import { search, getAllFotografen, getAllRestrictions } from "@/lib/search/engine";
import type { SearchParams } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;

    const params: SearchParams = {
      q: sp.get("q") ?? undefined,
      fotografen: sp.get("fotografen") ?? undefined,
      dateFrom: sp.get("dateFrom") ?? undefined,
      dateTo: sp.get("dateTo") ?? undefined,
      restrictions: sp.getAll("restrictions").length
        ? sp.getAll("restrictions")
        : sp.get("restrictions") ?? undefined,
      sortBy:
        (sp.get("sortBy") as SearchParams["sortBy"]) ?? "datum_desc",
      page: sp.has("page") ? parseInt(sp.get("page")!, 10) : 1,
      pageSize: sp.has("pageSize")
        ? Math.min(100, parseInt(sp.get("pageSize")!, 10))
        : 20,
    };

    const result = search(params);

    return NextResponse.json(result, {
      headers: {
        "X-Query-Time-Ms": String(result.queryTimeMs),
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[/api/search]", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/** Return available filter options (fotografen + restrictions) */
export async function POST(_req: NextRequest) {
  return NextResponse.json({
    fotografen: getAllFotografen(),
    restrictions: getAllRestrictions(),
  });
}
