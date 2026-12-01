import { NextResponse } from "next/server";
import { sql } from "../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (e, status = 500) => NextResponse.json({ error: e.message || String(e) }, { status });
const dup = (e) => e.code === "23505" || /duplicate key/i.test(e.message);

// GET -> [{ id, name, members }]
export async function GET() {
  try {
    const rows = await sql().query(
      `SELECT c.id, c.name, (SELECT count(*)::int FROM members m WHERE m.business_category = c.name) AS members
       FROM categories c ORDER BY c.name`
    );
    return NextResponse.json({ rows });
  } catch (e) { return fail(e); }
}

// POST { name }
export async function POST(req) {
  try {
    const name = String((await req.json()).name ?? "").trim();
    if (!name) return fail(new Error("Category name is required"), 400);
    await sql().query("INSERT INTO categories (name) VALUES ($1)", [name]);
    return NextResponse.json({ ok: true });
  } catch (e) { return dup(e) ? fail(new Error("That category already exists"), 409) : fail(e); }
}

// PUT ?id=  { name }   (members using the old name are renamed too)
export async function PUT(req) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    const name = String((await req.json()).name ?? "").trim();
    if (!id || !name) return fail(new Error("Category name is required"), 400);
    const old = await sql().query("SELECT name FROM categories WHERE id = $1", [id]);
    if (!old.length) return fail(new Error("Category not found"), 404);
    await sql().query("UPDATE categories SET name = $1 WHERE id = $2", [name, id]);
    await sql().query("UPDATE members SET business_category = $1 WHERE business_category = $2", [name, old[0].name]);
    return NextResponse.json({ ok: true });
  } catch (e) { return dup(e) ? fail(new Error("That category already exists"), 409) : fail(e); }
}

// DELETE ?id=   (removes it from the list; members keep their saved text)
export async function DELETE(req) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return fail(new Error("Missing id"), 400);
    await sql().query("DELETE FROM categories WHERE id = $1", [id]);
    return NextResponse.json({ ok: true });
  } catch (e) { return fail(e); }
}
