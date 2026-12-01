"use client";
import { useCallback, useEffect, useState } from "react";

// Generic add / edit / delete table for a simple list
function ListManager({ title, hint, endpoint, fields, nameOf }) {
  const empty = Object.fromEntries(fields.map((f) => [f.key, ""]));
  const [rows, setRows] = useState([]);
  const [draft, setDraft] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [edit, setEdit] = useState(empty);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(endpoint);
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      setRows(j.rows);
    } catch (e) { setMsg({ type: "bad", text: e.message + " — did you run migration-2.sql in Neon?" }); }
    setLoading(false);
  }, [endpoint]);
  useEffect(() => { load(); }, [load]);

  async function call(method, body, id) {
    const res = await fetch(endpoint + (id ? `?id=${id}` : ""), { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error || "Failed");
  }
  const run = async (fn, ok) => {
    setMsg({ type: "", text: "" });
    try { await fn(); setMsg({ type: "ok", text: ok }); await load(); } catch (e) { setMsg({ type: "bad", text: e.message }); }
  };

  const add = (e) => { e.preventDefault(); run(async () => { await call("POST", draft); setDraft(empty); }, "Added"); };
  const save = () => run(async () => { await call("PUT", edit, editId); setEditId(null); }, "Saved (members using it were updated too)");
  const del = (r) => {
    const n = r.members ? `\n${r.members} member(s) use it; they keep their current value.` : "";
    if (confirm(`Delete "${nameOf(r)}"?${n}`)) run(() => call("DELETE", null, r.id), "Deleted");
  };

  return (
    <div className="card">
      <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>{title}</h2>
      <p className="muted" style={{ marginTop: 0 }}>{hint}</p>

      <form className="row" onSubmit={add} style={{ marginBottom: 12 }}>
        {fields.map((f) => (
          <input key={f.key} placeholder={f.label} value={draft[f.key]} required={f.required}
            onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} style={{ width: f.width }} />
        ))}
        <button>＋ Add</button>
      </form>
      {msg.text && <p className={msg.type}>{msg.text}</p>}

      <div className="tablewrap" style={{ maxHeight: "45vh" }}>
        <table>
          <thead><tr>{fields.map((f) => <th key={f.key}>{f.label}</th>)}<th>Members</th><th>Actions</th></tr></thead>
          <tbody>
            {loading && <tr><td colSpan={fields.length + 2}>Loading…</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                {fields.map((f) => (
                  <td key={f.key}>
                    {editId === r.id
                      ? <input value={edit[f.key]} onChange={(e) => setEdit({ ...edit, [f.key]: e.target.value })} style={{ width: f.width }} />
                      : r[f.key] ?? ""}
                  </td>
                ))}
                <td>{r.members}</td>
                <td>
                  {editId === r.id ? (
                    <>
                      <button className="mini" onClick={save}>Save</button>{" "}
                      <button className="mini secondary" onClick={() => setEditId(null)}>Cancel</button>
                    </>
                  ) : (
                    <>
                      <button className="mini secondary" onClick={() => { setEditId(r.id); setEdit(Object.fromEntries(fields.map((f) => [f.key, r[f.key] ?? ""]))); }}>Edit</button>{" "}
                      <button className="mini danger" onClick={() => del(r)}>Delete</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ManagePage() {
  return (
    <>
      <h1>Categories &amp; Zones</h1>
      <ListManager
        title="Business categories"
        hint="These appear in the Business Category dropdown when adding or editing a member. Renaming also updates existing members."
        endpoint="/api/categories"
        fields={[{ key: "name", label: "Category name", required: true, width: 280 }]}
        nameOf={(r) => r.name}
      />
      <ListManager
        title="Zones"
        hint="Zone ID + Zone Name. Members store them as “ID-Name” (e.g. 0208-সানমার ওশান সিটি-মার্কেট). Renaming also updates existing members."
        endpoint="/api/zones"
        fields={[
          { key: "zone_id", label: "Zone ID", width: 110 },
          { key: "zone_name", label: "Zone name", required: true, width: 320 },
        ]}
        nameOf={(r) => r.label}
      />
    </>
  );
}
