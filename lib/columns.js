// Single source of truth for the members table.
// key      = DB column name
// label    = header shown in the sheet / UI
// pg       = Postgres type used in the bulk upsert
// required = must be filled (row is rejected if empty). Change freely.
// aliases  = extra header spellings accepted in uploaded files

export const COLUMNS = [
  { key: "profile_id", label: "Profile ID", pg: "text", required: true },
  { key: "member_name", label: "Member Name", pg: "text", required: true },
  { key: "primary_contact", label: "Primary Contact", pg: "text", required: true, kind: "phone" },
  { key: "nid_no", label: "NID No", pg: "text", required: true, kind: "nid" },
  { key: "business_name", label: "Business Name", pg: "text", required: true },
  { key: "business_address", label: "Business Address", pg: "text", required: true },
  { key: "business_area", label: "Business Area", pg: "text", required: true },
  { key: "zone_name", label: "Zone Name", pg: "text", required: true },
  { key: "business_category", label: "Business Category", pg: "text", required: true },
  { key: "business_type", label: "Business Type", pg: "text", required: true },
  { key: "no_of_portfolios", label: "No of Portfolios", pg: "int", kind: "int" },
  { key: "profile_date", label: "Profile Date", pg: "date", required: true, kind: "date" },
  { key: "fathers_name", label: "Father's Name", pg: "text", required: true, aliases: ["Fathers Name"] },
  { key: "mothers_name", label: "Mother's Name", pg: "text", required: true, aliases: ["Mothers Name"] },
  { key: "spouse_name", label: "Spouse Name", pg: "text" },
  { key: "spouse_contact", label: "Spouse Contact", pg: "text", kind: "phone" },
  { key: "present_address", label: "Present Address", pg: "text", required: true },
  { key: "permanent_address", label: "Permanent Address", pg: "text", required: true },
  { key: "last_portfolio", label: "Last Portfolio", pg: "text" },
  { key: "pf_status", label: "Pf Status", pg: "text" },
  { key: "gender", label: "Gender", pg: "text", required: true, kind: "gender" },
  { key: "religion", label: "Religion", pg: "text", required: true },
  { key: "last_portfolio_status", label: "Last Portfolio Status", pg: "text" },
  { key: "credit_rating", label: "Credit Rating", pg: "text" },
  { key: "interpretation", label: "Interpretation", pg: "text" },
  { key: "client_dob", label: "Client DOB", pg: "date", required: true, kind: "date" },
  { key: "perm_thana", label: "Perm Thana", pg: "text", required: true },
  { key: "off_day", label: "Off Day", pg: "text", required: true },
  { key: "old_mcl", label: "Old MCL", pg: "text" },
  { key: "business_name_bn", label: "ব্যবসার নাম", pg: "text", aliases: ["Business Name BN", "Business Name Bangla"] },
  { key: "profile_updated", label: "Profile Updated", pg: "text" },
  { key: "member_id", label: "MemberID", pg: "text", aliases: ["Member ID"] },
  { key: "sub_category_v2", label: "Sub-Category-V2", pg: "text", aliases: ["Sub Category V2"] },
];

export const PK = "profile_id";

// Lower-case and drop everything except letters, marks (Bengali vowel signs) and digits.
export const normHeader = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]/gu, "");

// normalised header -> column key
export const HEADER_MAP = (() => {
  const m = new Map();
  for (const c of COLUMNS) {
    m.set(normHeader(c.label), c.key);
    m.set(normHeader(c.key), c.key);
    for (const a of c.aliases ?? []) m.set(normHeader(a), c.key);
  }
  return m;
})();

// Dropdown columns exposed as filters in the search page
export const FILTER_COLUMNS = ["zone_name", "business_category", "business_type", "business_area", "gender"];

// SELECT list that returns dates as plain 'YYYY-MM-DD' text (no timezone surprises)
export const SELECT_LIST = COLUMNS.map((c) => (c.pg === "date" ? `to_char(${c.key}, 'YYYY-MM-DD') AS ${c.key}` : c.key)).join(", ");
