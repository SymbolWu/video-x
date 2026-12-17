CREATE TABLE video_x.daily_picks (
  profile_id uuid NOT NULL REFERENCES video_x.profiles(id) ON DELETE CASCADE,
  period date NOT NULL,
  media_ids uuid[] NOT NULL,
  PRIMARY KEY (profile_id, period)
);
--> statement-breakpoint
CREATE TABLE video_x.pick_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES video_x.profiles(id) ON DELETE CASCADE,
  filters jsonb NOT NULL,
  amount integer NOT NULL CHECK (amount IN (1,10,20)),
  seen uuid[] NOT NULL DEFAULT '{}',
  current_ids uuid[] NOT NULL DEFAULT '{}',
  batch integer NOT NULL DEFAULT 0,
  total integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '2 hours'
);
--> statement-breakpoint
CREATE INDEX pick_sessions_expiry ON video_x.pick_sessions(expires_at);
