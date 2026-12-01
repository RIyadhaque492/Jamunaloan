"use client";
import { useState } from "react";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { COLUMNS } from "../../lib/columns";
import { mapHeaders, validateAll } from "../../lib/validate";

const BATCH = 500;

async function readFile(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv") || name.endsWith(".txt")) {
    const text = await file.text();
    const res = Papa.parse(text.replace(/^﻿/, ""), { header: true, skipEmptyLines: "greedy" });
    return { headers: res.meta.fields || [], rows: res.data };
  }
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { defval: "", raw: true });
  const headers = (XLSX.utils.sheet_to_json(ws, { header: 1 })[0] || []).map(String);
  return { headers, rows };
}

function downloadCsv(name, rows) {
  const blob = new Blob(["﻿" + Papa.unparse(rows)], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
}

export default function UploadPage() {
  const [fileName, setFileName] = useState("");
  const [raw, setRaw] = useState([]);
  const [hdr, setHdr] = useState(null);
  const [results, setResults] = useState([]);
  const [dbCheck, setDbCheck] = useState(null);
  const [filter, setFilter] = useState("problems");
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");

  async function onFile(file) {
    if (!file) return;
    setError(""); setDbCheck(null); setProgress(null); setBusy("Reading file…");
    try {
      const { headers, rows } = await readFile(file);
      setFileName(file.name);
      setRaw(rows);
      setHdr(mapHeaders(headers));
      setResults(validateAll(rows));
    } catch (e) { setError("Could not read file: " + e.message); }
    setBusy("");
  }

  const valid = results.filter((r) => !r.errors.length);
  const withErr = results.filter((r) => r.errors.length);
  const withWarn = results.filter((r) => !r.errors.length && r.warnings.length);

  async function checkDb() {
    setBusy("Checking against database…"); setError("");
    try {
      const items = valid.map((r) => ({ profile_id: r.values.profile_id, nid_no: r.values.nid_no }));
      const out = { existingIds: new Set(), nidConflicts: [] };
      for (let i = 0; i < items.length; i += 2000) {
        const res = await fetch("/api/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: items.slice(i, i + 2000) }) });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error);
        j.existingIds.forEach((x) => out.existingIds.add(x));
        out.nidConflicts.push(...j.nidConflicts);
      }
      setDbCheck(out);
    } catch (e) { setError(e.message); }
    setBusy("");
  }

  async function doImport() {
    setBusy("Importing…"); setError("");
    const tot = { inserted: 0, updated: 0, rejected: 0 };
    try {
      const rows = results.filter((r) => !r.errors.length).map((r) => raw[r.line - 2]);
      for (let i = 0; i < rows.length; i += BATCH) {
        const res = await fetch("/api/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: rows.slice(i, i + BATCH) }) });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error);
        tot.inserted += j.inserted; tot.updated += j.updated; tot.rejected += j.rejected;
        setProgress({ ...tot, done: Math.min(i + BATCH, rows.length), of: rows.length });
      }
    } catch (e) { setError(e.message + " (some batches may already be saved; re-importing is safe)"); }
    setBusy("");
  }

  function exportProblems() {
    downloadCsv("validation-report.csv", results.filter((r) => r.errors.length || r.warnings.length).map((r) => ({
      row: r.line, profile_id: r.values.profile_id ?? "", member_name: r.values.member_name ?? "",
      errors: r.errors.join("; "), warnings: r.warnings.join("; "),
    })));
  }

  const shown = results.filter((r) => filter === "all" ? true : filter === "errors" ? r.errors.length : r.errors.length || r.warnings.length).slice(0, 300);

  return (
    <>
      <h1>Upload &amp; check</h1>
      <div className="drop">
        <p>Choose a <b>.xlsx</b> or <b>.csv</b> file. Headers are matched by name (order doesn’t matter).</p>
        <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => onFile(e.target.files?.[0])} />
        <p className="muted">Nothing is saved until you press Import.</p>
      </div>
      {busy && <p>{busy}</p>}
      {error && <p className="bad">{error}</p>}

      {hdr && (
        <>
          <div className="card">
            <b>{fileName}</b>
            <div className="stats">
              <div className="stat"><b>{results.length.toLocaleString()}</b>rows</div>
              <div className="stat ok"><b>{valid.length.toLocaleString()}</b>ready to import</div>
              <div className="stat bad"><b>{withErr.length.toLocaleString()}</b>rejected (errors)</div>
              <div className="stat warn"><b>{withWarn.length.toLocaleString()}</b>importable with warnings</div>
            </div>
            {hdr.missingRequired.length > 0 && (
              <p className="bad">Missing required columns: {hdr.missingRequired.map((c) => c.label).join(", ")}. Every row will be rejected until these exist.</p>
            )}
            {hdr.missingOptional.length > 0 && <p className="muted">Optional columns not in file: {hdr.missingOptional.map((c) => c.label).join(", ")}</p>}
            {hdr.unknown.length > 0 && <p className="muted">Ignored unknown columns: {hdr.unknown.join(", ")}</p>}

            {dbCheck && (
              <p>
                Database: <b>{dbCheck.existingIds.size}</b> profile(s) already exist and will be <b>updated</b>; <b>{valid.length - dbCheck.existingIds.size}</b> are new.{" "}
                {dbCheck.nidConflicts.length > 0
                  ? <span className="warn">{dbCheck.nidConflicts.length} NID(s) already belong to a different profile (e.g. {dbCheck.nidConflicts[0].nid_no} → {dbCheck.nidConflicts[0].existing[0]}).</span>
                  : <span className="ok">No NID conflicts.</span>}
              </p>
            )}

            <div className="row">
              <button className="secondary" disabled={!!busy || !valid.length} onClick={checkDb}>Check against database</button>
              <button disabled={!!busy || !valid.length} onClick={doImport}>Import {valid.length.toLocaleString()} valid rows</button>
              <button className="secondary" disabled={!withErr.length && !withWarn.length} onClick={exportProblems}>Download problem report (CSV)</button>
            </div>
            {progress && <p className="ok">Imported {progress.done}/{progress.of}: {progress.inserted} new, {progress.updated} updated.</p>}
          </div>

          <div className="row" style={{ marginBottom: 8 }}>
            {["problems", "errors", "all"].map((f) => (
              <button key={f} className={filter === f ? "" : "secondary"} onClick={() => setFilter(f)}>{f}</button>
            ))}
            <span className="muted">showing first {shown.length} of the selected rows</span>
          </div>

          <div className="tablewrap">
            <table>
              <thead><tr><th>Row</th><th>Status</th><th>Issues</th>{COLUMNS.slice(0, 8).map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.line}>
                    <td>{r.line}</td>
                    <td>{r.errors.length ? <span className="pill bad">error</span> : r.warnings.length ? <span className="pill warn">warning</span> : <span className="ok">ok</span>}</td>
                    <td style={{ whiteSpace: "normal", minWidth: 280 }}>
                      {r.errors.map((e, i) => <div key={"e" + i} className="bad">✕ {e}</div>)}
                      {r.warnings.map((w, i) => <div key={"w" + i} className="warn">! {w}</div>)}
                    </td>
                    {COLUMNS.slice(0, 8).map((c) => <td key={c.key}>{r.values[c.key] ?? ""}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
