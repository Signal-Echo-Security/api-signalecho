BEGIN;

SELECT pg_advisory_xact_lock(hashtext('signalecho_community.migration'));
CREATE SCHEMA IF NOT EXISTS signalecho_community;

CREATE TABLE IF NOT EXISTS signalecho_community.alerts (
  id text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('bank', 'delivery', 'other')),
  summary text,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'published', 'rejected')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  CHECK ((state = 'published') = (published_at IS NOT NULL)),
  CHECK ((state = 'rejected') = (summary IS NULL))
);

CREATE INDEX IF NOT EXISTS alerts_public_order ON signalecho_community.alerts
  (published_at DESC, id DESC) WHERE state = 'published';
CREATE INDEX IF NOT EXISTS alerts_moderation_order ON signalecho_community.alerts
  (submitted_at, id) WHERE state = 'pending';

COMMIT;
