import { NextResponse } from "next/server";
import { sql } from "../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (e, status = 500) => NextResponse.json({ error: e.message || String(e) }, { status });
const dup = (e) => e.code === "23505" || /duplicate key/i.test(e.message);

const read = async (req) => {
  const b = await req.json();
  return { zone_id: String(b.zone_id ?? "").trim(), zone_name: String(b.zone_name ?? "").trim() };
};

// GET -> [{ id, zone_id, zone_name, label, members }]
export async function GET() {
  try {
    const rows = await sql().query(
      `SELECT z.id, z.zone_id, z.zone_name, z.label, (SELECT count(*)::int FROM members m WHERE m.zone_name = z.label) AS members
       FROM zones z ORDER BY z.zone_id NULLS LAST, z.zone_name`
    );
    return NextResponse.json({ rows });
  } catch (e) { return fail(e); }
}

// POST { zone_id, zone_name }
export async function POST(req) {
  try {
    const { zone_id, zone_name } = await read(req);
    if (!zone_name) return fail(new Error("Zone name is required"), 400);
    await sql().query("INSERT INTO zones (zone_id, zone_name) VALUES ($1, $2)", [zone_id || null, zone_name]);
    return NextResponse.json({ ok: true });
  } catch (e) { return dup(e) ? fail(new Error("That zone already exists"), 409) : fail(e); }
}

// PUT ?id= { zone_id, zone_name }   (members using the old label are updated too)
export async function PUT(req) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    const { zone_id, zone_name } = await read(req);
    if (!id || !zone_name) return fail(new Error("Zone name is required"), 400);
    const old = await sql().query("SELECT label FROM zones WHERE id = $1", [id]);
    if (!old.length) return fail(new Error("Zone not found"), 404);
    const upd = await sql().query("UPDATE zones SET zone_id = $1, zone_name = $2 WHERE id = $3 RETURNING label", [zone_id || null, zone_name, id]);
    await sql().query("UPDATE members SET zone_name = $1 WHERE zone_name = $2", [upd[0].label, old[0].label]);
    return NextResponse.json({ ok: true });
  } catch (e) { return dup(e) ? fail(new Error("That zone already exists"), 409) : fail(e); }
}

// DELETE ?id=   (removes it from the list; members keep their saved text)
export async function DELETE(req) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return fail(new Error("Missing id"), 400);
    await sql().query("DELETE FROM zones WHERE id = $1", [id]);
    return NextResponse.json({ ok: true });
  } catch (e) { return fail(e); }
}
