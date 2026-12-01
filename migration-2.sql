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
