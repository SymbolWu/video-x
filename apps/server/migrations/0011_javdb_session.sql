CREATE TABLE video_x.javdb_sessions (
  origin text PRIMARY KEY,
  sealed text NOT NULL,
  state text NOT NULL CHECK (state IN (
    'authenticated', 'login_required', 'blocked', 'rate_limited', 'unavailable', 'unrecognized'
  )),
  checked_at timestamptz NOT NULL
);
