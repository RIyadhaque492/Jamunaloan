import { NextResponse } from "next/server";
import { sql } from "../../../lib/db";
import { COLUMNS, FILTER_COLUMNS, PK, SELECT_LIST } from "../../../lib/columns";
import { validateRow } from "../../../lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SEARCH_COLS = ["profile_id", "member_name", "primary_contact", "nid_no", "business_name", "business_name_bn", "member_id"];
const SORTABLE = new Set(["profile_id", "member_name", "profile_date", "updated_at", "zone_name"]);

const fail = (e, status = 500) => NextResponse.json({ error: e.message || String(e) }, { status });

// GET /api/members?q=rahim&zone_name=Dhaka&page=1&pageSize=25&sort=member_name&dir=asc
export async function GET(req) {
  try {
    const sp = new URL(req.url).searchParams;
    const page = Math.max(1, parseInt(sp.get("page") || "1", 10));
    const pageSize = Math.min(200, Math.max(1, parseInt(sp.get("pageSize") || "25", 10)));
    const sort = SORTABLE.has(sp.get("sort")) ? sp.get("sort") : "updated_at";
    const dir = sp.get("dir") === "asc" ? "ASC" : "DESC";

    const where = [];
    const params = [];
    const q = (sp.get("q") || "").trim();
    if (q) {
      params.push(`%${q.replace(/[%_\\]/g, "\\$&")}%`);
      where.push("(" + SEARCH_COLS.map((c) => `${c} ILIKE $${params.length}`).join(" OR ") + ")");
    }
    for (const f of FILTER_COLUMNS) {
      const v = sp.get(f);
      if (v) { params.push(v); where.push(`${f} = $${params.length}`); }
    }
    const w = where.length ? "WHERE " + where.join(" AND ") : "";

    params.push(pageSize, (page - 1) * pageSize);
    const [rows, count] = await Promise.all([
      sql().query(`SELECT ${SELECT_LIST} FROM members ${w} ORDER BY ${sort} ${dir}, profile_id LIMIT $${params.length - 1} OFFSET $${params.length}`, params),
      sql().query(`SELECT count(*)::int AS n FROM members ${w}`, params.slice(0, params.length - 2)),
    ]);
    return NextResponse.json({ rows, total: count[0].n, page, pageSize });
  } catch (e) {
    console.error(e);
    return fail(e);
  }
}

// POST /api/members   body: { profile_id, member_name, ... }   -> add a member
export async function POST(req) {
  try {
    const { values, errors, warnings } = validateRow(await req.json());
    if (errors.length) return fail(new Error(errors.join("; ")), 400);
    const cols = COLUMNS.map((c) => c.key);
    try {
      await sql().query(
        `INSERT INTO members (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})`,
        cols.map((k) => values[k] ?? null)
      );
    } catch (e) {
      if (e.code === "23505" || /duplicate key/i.test(e.message)) return fail(new Error(`Profile ID ${values[PK]} already exists`), 409);
      throw e;
    }
    return NextResponse.json({ ok: true, warnings });
  } catch (e) {
    console.error(e);
    return fail(e);
  }
}

// PUT /api/members?id=PROFILE_ID   body: all fields   -> edit a member
export async function PUT(req) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return fail(new Error("Missing id"), 400);
    const body = await req.json();
    body[PK] = id; // Profile ID cannot be changed
    const { values, errors, warnings } = validateRow(body);
    if (errors.length) return fail(new Error(errors.join("; ")), 400);
    const cols = COLUMNS.filter((c) => c.key !== PK).map((c) => c.key);
    const res = await sql().query(
      `UPDATE members SET ${cols.map((k, i) => `${k} = $${i + 1}`).join(", ")}, updated_at = now() WHERE ${PK} = $${cols.length + 1} RETURNING ${PK}`,
      [...cols.map((k) => values[k] ?? null), id]
    );
    if (!res.length) return fail(new Error("Member not found"), 404);
    return NextResponse.json({ ok: true, warnings });
  } catch (e) {
    console.error(e);
    return fail(e);
  }
}

// DELETE /api/members?id=PROFILE_ID
export async function DELETE(req) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return fail(new Error("Missing id"), 400);
    const res = await sql().query(`DELETE FROM members WHERE ${PK} = $1 RETURNING ${PK}`, [id]);
    if (!res.length) return fail(new Error("Member not found"), 404);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return fail(e);
  }
}
