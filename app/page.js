"use client";
import { useCallback, useEffect, useState } from "react";
import { COLUMNS, FILTER_COLUMNS } from "../lib/columns";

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

  useEffect(() => {
    fetch("/api/options").then((r) => r.json()).then((o) => !o.error && setOptions(o)).catch(() => {});
  }, []);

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

  // debounce typing
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const pages = Math.max(1, Math.ceil(data.total / pageSize));

  return (
    <>
      <h1>Search members</h1>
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
          <thead><tr>{COLUMNS.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.profile_id}>{COLUMNS.map((c) => <td key={c.key}>{r[c.key] ?? ""}</td>)}</tr>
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
    </>
  );
}
