"use client";
import { useCallback, useEffect, useState } from "react";
import { COLUMNS, FILTER_COLUMNS, PK } from "../lib/columns";
import MemberForm from "../components/MemberForm";

const labelOf = (k) => COLUMNS.find((c) => c.key === k)?.label ?? k;

export default function SearchPage() {
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState({});
  const [options, setOptions] = useState({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [data, setData] = useState({ rows: [], total: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null); // null | { initial: row | null }

  const loadOptions = useCallback(() => {
    fetch("/api/options").then((r) => r.json()).then((o) => !o.error && setOptions(o)).catch(() => {});
  }, []);
  useEffect(() => {
    loadOptions();
    if (new URLSearchParams(window.location.search).has("add")) setForm({ initial: null });
  }, [loadOptions]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const p = new URLSearchParams({ q, page, pageSize });
    for (const [k, v] of Object.entries(filters)) if (v) p.set(k, v);
    try {
      const res = await fetch("/api/members?" + p);
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Request failed");
      setData(j);
    } catch (e) { setError(e.message); }
    setLoading(false);
  }, [q, filters, page, pageSize]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  async function del(row) {
    if (!confirm(`Delete member ${row[PK]} (${row.member_name || "no name"})?\nThis cannot be undone.`)) return;
    const res = await fetch(`/api/members?id=${encodeURIComponent(row[PK])}`, { method: "DELETE" });
    const j = await res.json();
    if (!res.ok) return alert(j.error || "Delete failed");
    load();
  }

  const pages = Math.max(1, Math.ceil(data.total / pageSize));

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 16 }}>
        <h1 style={{ margin: 0 }}>Members</h1>
        <button onClick={() => setForm({ initial: null })}>＋ Add member</button>
      </div>

      <div className="card">
        <div className="row">
          <input type="search" placeholder="Name, Profile ID, NID, phone, business…" value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          {FILTER_COLUMNS.map((f) => (
            <select key={f} value={filters[f] || ""} onChange={(e) => { setFilters({ ...filters, [f]: e.target.value }); setPage(1); }}>
              <option value="">{labelOf(f)}: all</option>
              {(options[f] || []).map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          ))}
          <button className="secondary" onClick={() => { setQ(""); setFilters({}); setPage(1); }}>Clear</button>
        </div>
      </div>

      {error && <p className="bad">{error}</p>}
      <p className="muted">{loading ? "Loading…" : `${data.total.toLocaleString()} result${data.total === 1 ? "" : "s"}`}</p>

      <div className="tablewrap">
        <table>
          <thead><tr><th>Actions</th>{COLUMNS.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r[PK]}>
                <td className="actions-cell">
                  <button className="mini secondary" onClick={() => setForm({ initial: r })}>Edit</button>{" "}
                  <button className="mini danger" onClick={() => del(r)}>Delete</button>
                </td>
                {COLUMNS.map((c) => <td key={c.key}>{r[c.key] ?? ""}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="row" style={{ marginTop: 12 }}>
        <button className="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
        <span>Page {page} / {pages}</span>
        <button className="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
        <select value={pageSize} onChange={(e) => { setPageSize(+e.target.value); setPage(1); }}>
          {[25, 50, 100, 200].map((n) => <option key={n} value={n}>{n} / page</option>)}
        </select>
      </div>

      {form && (
        <MemberForm
          initial={form.initial}
          options={options}
          onClose={() => setForm(null)}
          onSaved={() => { setForm(null); load(); loadOptions(); }}
        />
      )}
    </>
  );
}
