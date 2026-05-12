import { NextResponse } from "next/server";
import { getMetrics } from "@/lib/metrics";
import { getIndexSize } from "@/lib/search/engine";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ...getMetrics(),
    indexSize: getIndexSize(),
  });
}
