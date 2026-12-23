ALTER TABLE video_x.specials
  ADD COLUMN cover_asset_id uuid REFERENCES video_x.assets(id),
  ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision > 0);
