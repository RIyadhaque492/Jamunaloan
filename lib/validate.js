import { COLUMNS, HEADER_MAP, normHeader, PK } from "./columns";

// Placeholder junk that should be treated as "blank": Excel errors (#REF!, #N/A ...),
// dashes, na / n/a, null, none, nil, dots
const JUNK = /^(#(ref!|n\/a|value!|div\/0!|name\?|null!|num!|spill!|calc!)|[-–—_]+|n\/?a|nil|null|none|\.+|0000-00-00)$/i;

const clean = (v) => {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return isNaN(v) ? "" : v.toISOString().slice(0, 10);
  const s = String(v).replace(/\s+/g, " ").trim();
  return JUNK.test(s) ? "" : s;
};

// Map one raw sheet row ({ "Member Name": "...", ... }) to { db_key: value }
export function mapRow(raw) {
  const out = {};
  for (const [h, v] of Object.entries(raw)) {
    const key = HEADER_MAP.get(normHeader(h));
    if (key && (out[key] === undefined || clean(out[key]) === "")) out[key] = v;
  }
  return out;
}

// Which known columns are present in the uploaded header row
export function mapHeaders(headers) {
  const found = new Set();
  const unknown = [];
  for (const h of headers) {
    const key = HEADER_MAP.get(normHeader(h));
    if (key) found.add(key);
    else if (clean(h)) unknown.push(h);
  }
  const missing = COLUMNS.filter((c) => !found.has(c.key));
  return { found, unknown, missingRequired: missing.filter((c) => c.required), missingOptional: missing.filter((c) => !c.required) };
}

function toDate(v) {
  if (v instanceof Date) return isNaN(v) ? null : v.toISOString().slice(0, 10);
  const s = clean(v);
  if (!s) return "";
  if (/^\d{4,6}(\.\d+)?$/.test(s) && Number(s) > 1000 && Number(s) < 80000) {
    // Excel serial date
    const d = new Date(Math.round((Number(s) - 25569) * 86400 * 1000));
    return isNaN(d) ? null : d.toISOString().slice(0, 10);
  }
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  let y, mo, d;
  if (m) [, y, mo, d] = m;
  else if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) [, d, mo, y] = m; // dd/mm/yyyy (Bangladesh)
  else return null;
  y = +y; mo = +mo; d = +d;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

function normPhone(s) {
  let d = s.replace(/[^\d+]/g, "");
  d = d.replace(/^\+?880/, "0");
  if (/^1\d{9}$/.test(d)) d = "0" + d; // Excel dropped the leading zero
  return d;
}

/**
 * Validate and normalise one raw row.
 * returns { values, errors: string[], warnings: string[] }
 */
export function validateRow(raw) {
  const r = mapRow(raw);
  const values = {};
  const errors = [];
  const warnings = [];

  for (const c of COLUMNS) {
    let val = clean(r[c.key]);

    if (!val) {
      // Only the Profile ID is a hard requirement (it is the key). Everything else
      // is stored as blank and just reported as a warning.
      if (c.key === PK) errors.push(`${c.label} is empty`);
      else if (c.required) warnings.push(`${c.label} is empty`);
      values[c.key] = null;
      continue;
    }

    switch (c.kind) {
      case "date": {
        const d = toDate(r[c.key]);
        if (d === null) { warnings.push(`${c.label} "${val}" is not a valid date (saved blank)`); val = null; }
        else {
          val = d;
          const y = +d.slice(0, 4);
          if (y < 1900 || y > new Date().getFullYear() + 1) warnings.push(`${c.label} year ${y} looks odd`);
        }
        break;
      }
      case "int": {
        if (!/^\d+(\.0+)?$/.test(val)) { warnings.push(`${c.label} "${val}" is not a whole number (saved blank)`); val = null; }
        else val = String(parseInt(val, 10));
        break;
      }
      case "nid": {
        const digits = val.replace(/\D/g, "");
        if (![10, 13, 17].includes(digits.length)) warnings.push(`NID "${val}" is not 10, 13 or 17 digits`);
        val = digits || val;
        break;
      }
      case "phone": {
        const p = normPhone(val);
        if (!/^01[3-9]\d{8}$/.test(p)) warnings.push(`${c.label} "${val}" is not a valid BD mobile number`);
        val = p;
        break;
      }
      case "gender": {
        const g = val.toLowerCase();
        if (["m", "male", "পুরুষ"].includes(g)) val = "Male";
        else if (["f", "female", "মহিলা", "নারী"].includes(g)) val = "Female";
        else warnings.push(`Gender "${val}" is not Male/Female`);
        break;
      }
    }
    values[c.key] = val;
  }

  if (values.client_dob && values.profile_date && values.client_dob > values.profile_date)
    warnings.push("Client DOB is after Profile Date");

  return { values, errors, warnings };
}

/**
 * Validate a whole sheet. Adds in-file duplicate detection on Profile ID (error)
 * and NID (warning when it belongs to a different profile).
 * returns [{ line, values, errors, warnings }]
 */
export function validateAll(rawRows) {
  const seenId = new Map();
  const seenNid = new Map();
  return rawRows.map((raw, i) => {
    const line = i + 2; // header is row 1
    // No Profile ID? Fall back to MemberID, else a placeholder, so the row is never rejected.
    let fallback = "";
    if (!clean(mapRow(raw)[PK])) {
      const mid = clean(mapRow(raw).member_id);
      raw[PK] = mid || `NOID-${line}`;
      fallback = mid ? "Profile ID was empty: used MemberID instead" : `Profile ID was empty: saved as NOID-${line}`;
    }
    const res = validateRow(raw);
    if (fallback) res.warnings.push(fallback);
    const id = res.values[PK];
    if (id) {
      // Later row with the same Profile ID overwrites the earlier one (warning, not error)
      if (seenId.has(id)) res.warnings.push(`Duplicate Profile ID (also on row ${seenId.get(id)}); this row replaces it`);
      else seenId.set(id, line);
    }
    const nid = res.values.nid_no;
    if (nid) {
      const prev = seenNid.get(nid);
      if (prev && prev.id !== id) res.warnings.push(`NID also used by ${prev.id} (row ${prev.line})`);
      else if (!prev) seenNid.set(nid, { id, line });
    }
    return { line, ...res };
  });
}
