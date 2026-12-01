# Member Checker

Next.js (App Router) + Neon Postgres. Upload an Excel/CSV of member profiles, validate every row in the browser, check against the database, import, then search.

## Setup

1. **Neon** – create a project, open the SQL Editor, paste and run `schema.sql`.
2. **Local** – `npm install`, copy `.env.example` to `.env.local`, paste your Neon connection string, then `npm run dev`.
3. **GitHub** – push this folder (`.env.local` is git-ignored).
4. **Vercel** – Import the repo, add the `DATABASE_URL` environment variable, deploy.

## Pages

- `/` – search by name, Profile ID, NID, phone, business name or MemberID, plus dropdown filters (zone, category, type, area, gender), paging.
- `/upload` – pick a file → see errors/warnings per row → "Check against database" (existing profiles, NID conflicts) → Import. Re-uploading the same Profile ID updates the existing row.

## What gets checked

- Required fields (set `required: true/false` per column in `lib/columns.js`)
- Dates (dd/mm/yyyy, yyyy-mm-dd, Excel serials), whole numbers
- Duplicate Profile ID inside the file (error); NID shared by different profiles (warning)
- NID length 10/13/17, BD mobile format, gender Male/Female (warnings)
- Client DOB must not be after Profile Date

The server re-validates every row on import, so bad rows can never be written.

## Notes

- Column headers in the file are matched by name, any order (`Member Name`, `member_name`, `MemberID`, `Member ID` all work).
- The blank column in your sheet list was skipped. Add it to `schema.sql` and `lib/columns.js` if it is a real field.
- Spouse Name/Contact are optional (unmarried clients); Last Portfolio, Pf Status, Credit Rating etc. are optional as marked "Not Mandatory".
- Vercel limits request bodies to ~4.5 MB; the upload page already sends 500 rows per request.
