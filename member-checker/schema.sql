-- Run this once in the Neon SQL Editor.
-- Table: members  (one row per member profile)

CREATE EXTENSION IF NOT EXISTS pg_trgm;   -- fast partial-text search (ILIKE '%abc%')

CREATE TABLE IF NOT EXISTS members (
  profile_id              TEXT PRIMARY KEY,          -- Profile ID (manual)
  member_name             TEXT NOT NULL,             -- Member Name (manual)
  primary_contact         TEXT NOT NULL,             -- Primary Contact (manual)
  nid_no                  TEXT NOT NULL,             -- NID No (manual)
  business_name           TEXT NOT NULL,             -- Business Name (manual)
  business_address        TEXT NOT NULL,             -- Business Address (manual)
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
