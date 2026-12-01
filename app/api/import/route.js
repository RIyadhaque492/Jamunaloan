import { NextResponse } from "next/server";
import { sql } from "../../../lib/db";
import { COLUMNS, PK } from "../../../lib/columns";
import { validateRow } from "../../../lib/validate";

export const runtime = "nodejs";
export const maxDuration = 60;

// Body: { rows: [ {raw sheet row}, ... ] }   (send ~500 rows per request)
// The server re-validates everything: only valid rows are written.
export async function POST(req) {
  try {
    const { rows } = await req.json();
    if (!Array.isArray(rows) || rows.length === 0) return NextResponse.json({ error: "No rows" }, { status: 400 });

    const byId = new Map();
    let rejected = 0;
    for (const raw of rows) {
      const { values, errors } = validateRow(raw);
      if (errors.length) { rejected++; continue; }
      byId.set(values[PK], values); // last one wins inside a batch
    }
    const good = [...byId.values()];
    if (good.length === 0) return NextResponse.json({ inserted: 0, updated: 0, rejected });

    const names = COLUMNS.map((c) => c.key).join(", ");
    const arrays = COLUMNS.map((c, i) => `$${i + 1}::${c.pg}[]`).join(", ");
    const updates = COLUMNS.filter((c) => c.key !== PK)
      .map((c) => `${c.key} = EXCLUDED.${c.key}`)
      .join(", ");
    const text = `
      INSERT INTO members (${names})
      SELECT * FROM unnest(${arrays}) AS t(${names})
      ON CONFLICT (${PK}) DO UPDATE SET ${updates}, updated_at = now()
      RETURNING (xmax = 0) AS inserted`;
    const params = COLUMNS.map((c) => good.map((r) => r[c.key] ?? null));

    const res = await sql().query(text, params);
    const inserted = res.filter((r) => r.inserted).length;
    return NextResponse.json({ inserted, updated: res.length - inserted, rejected });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
