"use client";
import { useState } from "react";
import { COLUMNS, PK } from "../lib/columns";

const LISTS = new Set(["business_area", "business_type"]); // free text with suggestions
const SELECTS = new Set(["business_category", "zone_name"]); // choose from the managed lists

export default function MemberForm({ initial, options, onClose, onSaved }) {
  const editing = !!initial;
  const [v, setV] = useState(() => Object.fromEntries(COLUMNS.map((c) => [c.key, initial?.[c.key] ?? ""])));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k, val) => setV((p) => ({ ...p, [k]: val }));

  async function save(e) {
    e.preventDefault();
    if (!String(v[PK]).trim()) return setErr("Profile ID is required");
    setBusy(true); setErr("");
    try {
      const url = editing ? `/api/members?id=${encodeURIComponent(initial[PK])}` : "/api/members";
      const res = await fetch(url, { method: editing ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Save failed");
      onSaved();
    } catch (e2) { setErr(e2.message); }
    setBusy(false);
  }

  function field(c) {
    const val = v[c.key];
    const common = { id: "f-" + c.key, value: val, onChange: (e) => set(c.key, e.target.value) };
    if (c.key === PK) return <input {...common} readOnly={editing} autoFocus={!editing} />;
    if (SELECTS.has(c.key)) {
      const list = options[c.key] || [];
      return (
        <select {...common}>
          <option value="">—</option>
          {val && !list.includes(val) && <option value={val}>{val}</option>}
          {list.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
    }
    if (c.kind === "gender")
      return (
        <select {...common}>
          <option value="">—</option><option>Male</option><option>Female</option>
          {val && !["Male", "Female"].includes(val) && <option value={val}>{val}</option>}
        </select>
      );
    if (c.kind === "date") return <input type="date" {...common} />;
    if (c.kind === "int") return <input type="number" min="0" {...common} />;
    if (LISTS.has(c.key))
      return (
        <>
          <input list={"dl-" + c.key} {...common} />
          <datalist id={"dl-" + c.key}>{(options[c.key] || []).map((o) => <option key={o} value={o} />)}</datalist>
        </>
      );
    return <input {...common} />;
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={save}>
        <div className="modal-head">
          <h2>{editing ? `Edit member ${initial[PK]}` : "Add member"}</h2>
          <button type="button" className="secondary" onClick={onClose}>✕</button>
        </div>
        <div className="formgrid">
          {COLUMNS.map((c) => (
            <label key={c.key} htmlFor={"f-" + c.key}>
              <span>{c.label}{c.key === PK && " *"}</span>
              {field(c)}
            </label>
          ))}
        </div>
        {err && <p className="bad">{err}</p>}
        <div className="row modal-foot">
          <button disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Add member"}</button>
          <button type="button" className="secondary" onClick={onClose}>Cancel</button>
          <span className="muted">Only Profile ID is required; empty fields are saved blank.</span>
        </div>
      </form>
    </div>
  );
}
