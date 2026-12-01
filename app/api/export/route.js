import Papa from "papaparse";
import { sql } from "../../../lib/db";
import { COLUMNS, SELECT_LIST } from "../../../lib/columns";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Download every member as CSV (same headers as the upload template, so it can be re-uploaded)
export async function GET() {
  try {
    const rows = await sql().query(`SELECT ${SELECT_LIST} FROM members ORDER BY profile_id`);
    const data = rows.map((r) =>
      Object.fromEntries(COLUMNS.map((c) => [c.label, r[c.key] instanceof Date ? r[c.key].toISOString().slice(0, 10) : r[c.key] ?? ""]))
    );
    const csv = "﻿" + Papa.unparse({ fields: COLUMNS.map((c) => c.label), data: data.map((d) => COLUMNS.map((c) => d[c.label])) });
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="members-export.csv"',
      },
    });
  } catch (e) {
    return new Response("Export failed: " + e.message, { status: 500 });
  }
}
