import { NextResponse } from "next/server";
import { sql } from "../../../lib/db";
import { COLUMNS, FILTER_COLUMNS } from "../../../lib/columns";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SEARCH_COLS = ["profile_id", "member_name", "primary_contact", "nid_no", "business_name", "business_name_bn", "member_id"];
const SORTABLE = new Set(["profile_id", "member_name", "profile_date", "updated_at", "zone_name"]);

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

    const cols = COLUMNS.map((c) => c.key).join(", ");
    params.push(pageSize, (page - 1) * pageSize);
    const [rows, count] = await Promise.all([
      sql().query(`SELECT ${cols} FROM members ${w} ORDER BY ${sort} ${dir}, profile_id LIMIT $${params.length - 1} OFFSET $${params.length}`, params),
      sql().query(`SELECT count(*)::int AS n FROM members ${w}`, params.slice(0, params.length - 2)),
    ]);
    return NextResponse.json({ rows, total: count[0].n, page, pageSize });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
