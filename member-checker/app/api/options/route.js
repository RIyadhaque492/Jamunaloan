import { NextResponse } from "next/server";
import { sql } from "../../../lib/db";
import { FILTER_COLUMNS } from "../../../lib/columns";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Distinct values for the dropdown filters
export async function GET() {
  try {
    const out = {};
    await Promise.all(
      FILTER_COLUMNS.map(async (c) => {
        const rows = await sql().query(`SELECT DISTINCT ${c} AS v FROM members WHERE ${c} IS NOT NULL AND ${c} <> '' ORDER BY 1`);
        out[c] = rows.map((r) => r.v);
      })
    );
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
