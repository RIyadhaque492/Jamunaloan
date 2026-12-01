import { NextResponse } from "next/server";
import { sql } from "../../../lib/db";
import { FILTER_COLUMNS } from "../../../lib/columns";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Dropdown values. Category and zone lists = managed lists + anything already on members.
export async function GET() {
  try {
    const out = {};
    await Promise.all(
      FILTER_COLUMNS.map(async (c) => {
        let q = `SELECT DISTINCT ${c} AS v FROM members WHERE ${c} IS NOT NULL AND ${c} <> ''`;
        if (c === "business_category") q = `SELECT name AS v FROM categories UNION ${q}`;
        if (c === "zone_name") q = `SELECT label AS v FROM zones UNION ${q}`;
        let rows;
        try { rows = await sql().query(q + " ORDER BY 1"); }
        catch { rows = await sql().query(`SELECT DISTINCT ${c} AS v FROM members WHERE ${c} IS NOT NULL AND ${c} <> '' ORDER BY 1`); } // migration-2 not run yet
        out[c] = rows.map((r) => r.v);
      })
    );
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
