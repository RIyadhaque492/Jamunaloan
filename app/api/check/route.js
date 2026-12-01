import { NextResponse } from "next/server";
import { sql } from "../../../lib/db";

export const runtime = "nodejs";

// Body: { items: [{ profile_id, nid_no }, ...] }
// Returns which profile_ids already exist (will be updated) and which NIDs
// already belong to a *different* profile in the database.
export async function POST(req) {
  try {
    const { items } = await req.json();
    const ids = [...new Set(items.map((i) => i.profile_id).filter(Boolean))];
    const nids = [...new Set(items.map((i) => i.nid_no).filter(Boolean))];

    const [existing, nidRows] = await Promise.all([
      ids.length ? sql().query("SELECT profile_id FROM members WHERE profile_id = ANY($1::text[])", [ids]) : [],
      nids.length ? sql().query("SELECT profile_id, nid_no FROM members WHERE nid_no = ANY($1::text[])", [nids]) : [],
    ]);

    const nidOwner = new Map();
    for (const r of nidRows) {
      if (!nidOwner.has(r.nid_no)) nidOwner.set(r.nid_no, []);
      nidOwner.get(r.nid_no).push(r.profile_id);
    }
    const nidConflicts = items
      .filter((i) => i.nid_no && nidOwner.has(i.nid_no) && nidOwner.get(i.nid_no).some((p) => p !== i.profile_id))
      .map((i) => ({ profile_id: i.profile_id, nid_no: i.nid_no, existing: nidOwner.get(i.nid_no).filter((p) => p !== i.profile_id) }));

    return NextResponse.json({ existingIds: existing.map((r) => r.profile_id), nidConflicts });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
