-- Run this once in the Neon SQL Editor.
-- Table: members  (one row per member profile)

CREATE EXTENSION IF NOT EXISTS pg_trgm;   -- fast partial-text search (ILIKE '%abc%')

CREATE TABLE IF NOT EXISTS members (
  profile_id              TEXT PRIMARY KEY,          -- Profile ID (manual)
  member_name             TEXT,             -- Member Name (manual)
  primary_contact         TEXT,             -- Primary Contact (manual)
  nid_no                  TEXT,             -- NID No (manual)
  business_name           TEXT,             -- Business Name (manual)
  business_address        TEXT,             -- Business Address (manual)
  business_area           TEXT,                      -- dropdown (Lookup AI)
  zone_name               TEXT,                      -- dropdown
  business_category       TEXT,                      -- dropdown
  business_type           TEXT,                      -- dropdown
  no_of_portfolios        INTEGER,                   -- portfolio, not mandatory
  profile_date            DATE,                      -- Profile Date (manual)
  fathers_name            TEXT,
  mothers_name            TEXT,
  spouse_name             TEXT,
  spouse_contact          TEXT,
  present_address         TEXT,
  permanent_address       TEXT,
  last_portfolio          TEXT,                      -- portfolio, not mandatory
  pf_status               TEXT,                      -- portfolio, not mandatory
  gender                  TEXT,
  religion                TEXT,
  last_portfolio_status   TEXT,                      -- not mandatory
  credit_rating           TEXT,                      -- not mandatory
  interpretation          TEXT,                      -- not mandatory
  client_dob              DATE,                      -- Client DOB (manual)
  perm_thana              TEXT,
  off_day                 TEXT,
  old_mcl                 TEXT,                      -- not mandatory
  business_name_bn        TEXT,                      -- ব্যবসার নাম (data split), not mandatory
  profile_updated         TEXT,                      -- not mandatory
  member_id               TEXT,                      -- not mandatory
  sub_category_v2         TEXT,                      -- not mandatory
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Exact-match / filter indexes
CREATE INDEX IF NOT EXISTS members_nid_idx       ON members (nid_no);
CREATE INDEX IF NOT EXISTS members_zone_idx      ON members (zone_name);
CREATE INDEX IF NOT EXISTS members_category_idx  ON members (business_category);
CREATE INDEX IF NOT EXISTS members_type_idx      ON members (business_type);
CREATE INDEX IF NOT EXISTS members_area_idx      ON members (business_area);
CREATE INDEX IF NOT EXISTS members_member_id_idx ON members (member_id);

-- Partial-text search indexes
CREATE INDEX IF NOT EXISTS members_name_trgm     ON members USING gin (member_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS members_bizname_trgm  ON members USING gin (business_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS members_contact_trgm  ON members USING gin (primary_contact gin_trgm_ops);
CREATE INDEX IF NOT EXISTS members_nid_trgm      ON members USING gin (nid_no gin_trgm_ops);

-- If you ALREADY created the table with the earlier version, run this instead of re-creating it:
-- ALTER TABLE members ALTER COLUMN member_name DROP NOT NULL,
--   ALTER COLUMN primary_contact DROP NOT NULL, ALTER COLUMN nid_no DROP NOT NULL,
--   ALTER COLUMN business_name DROP NOT NULL, ALTER COLUMN business_address DROP NOT NULL;
-- ===== v2: categories & zones (also in migration-2.sql) =====
-- Run ONCE in the Neon SQL Editor (existing members data is untouched).
-- Adds the Category list and the Zone list (Zone ID + Zone Name), seeded from your current data.

CREATE TABLE IF NOT EXISTS categories (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS zones (
  id          SERIAL PRIMARY KEY,
  zone_id     TEXT,
  zone_name   TEXT NOT NULL,
  -- The text stored on a member: "0208-সানমার ওশান সিটি-মার্কেট" (same format as your existing data)
  label       TEXT GENERATED ALWAYS AS (CASE WHEN zone_id IS NULL OR zone_id = '' THEN zone_name ELSE zone_id || '-' || zone_name END) STORED UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed from existing members
INSERT INTO categories (name)
SELECT DISTINCT business_category FROM members
WHERE business_category IS NOT NULL AND business_category <> ''
ON CONFLICT DO NOTHING;

INSERT INTO zones (zone_id, zone_name)
SELECT DISTINCT
  substring(zone_name from '^(\d+)-'),
  CASE WHEN zone_name ~ '^\d+-' THEN substring(zone_name from '^\d+-(.*)$') ELSE zone_name END
FROM members
WHERE zone_name IS NOT NULL AND zone_name <> ''
ON CONFLICT DO NOTHING;
