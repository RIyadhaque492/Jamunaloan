import { COLUMNS } from "../../../lib/columns";

export const dynamic = "force-static";

// Blank CSV containing every column header (UTF-8 with BOM so Excel shows Bangla correctly)
export async function GET() {
  const csv = "﻿" + COLUMNS.map((c) => `"${c.label.replace(/"/g, '""')}"`).join(",") + "\n";
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="members-template.csv"',
    },
  });
}
