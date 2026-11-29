-- Run as a PostgreSQL administrator on the OpenMU database.
-- The Breda.WebBridge plugin also creates these objects on startup; this script
-- prepares them before the CMS is allowed to publish listings.
CREATE SCHEMA IF NOT EXISTS breda_web;

CREATE TABLE IF NOT EXISTS breda_web.market_listing (
  id uuid PRIMARY KEY,
  account text NOT NULL,
  item_id uuid NOT NULL,
  item_json jsonb NOT NULL,
  price_components jsonb NOT NULL,
  accept_offers boolean NOT NULL DEFAULT false,
  offer_currencies text[] NOT NULL DEFAULT '{}',
  status text NOT NULL CHECK (status IN ('active', 'cancelled', 'expired', 'processing', 'sold')),
  idempotency_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (account, idempotency_key)
);

CREATE UNIQUE INDEX IF NOT EXISTS market_listing_active_item
  ON breda_web.market_listing (item_id)
  WHERE status IN ('active', 'processing');

CREATE INDEX IF NOT EXISTS market_listing_active_created
  ON breda_web.market_listing (created_at DESC)
  WHERE status = 'active';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'breda_web') THEN
    GRANT USAGE ON SCHEMA breda_web TO breda_web;
    REVOKE UPDATE ON breda_web.market_listing FROM breda_web;
    GRANT SELECT, INSERT ON breda_web.market_listing TO breda_web;
  ELSE
    RAISE NOTICE 'Role breda_web is not installed; grant schema/table access to the CMS PostgreSQL role before enabling OpenMU market mode.';
  END IF;
END $$;
