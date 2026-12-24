CREATE TABLE video_x.specials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  library_id uuid NOT NULL REFERENCES video_x.libraries(id),
  title text NOT NULL CHECK (btrim(title) <> ''),
  category_id uuid NOT NULL REFERENCES video_x.categories(id),
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(id,library_id)
);
--> statement-breakpoint
ALTER TABLE video_x.import_items
  ADD COLUMN special_id uuid REFERENCES video_x.specials(id),
  ADD COLUMN special_position integer,
  ADD COLUMN local_identifier text UNIQUE,
  ADD CONSTRAINT special_draft CHECK (
    (special_id IS NULL AND special_position IS NULL) OR
    (special_id IS NOT NULL AND special_position IS NOT NULL AND special_position > 0
      AND NOT (draft ?| ARRAY['group','editionTarget']))
  );
--> statement-breakpoint
CREATE UNIQUE INDEX special_draft_position ON video_x.import_items(special_id,special_position) WHERE special_id IS NOT NULL;
--> statement-breakpoint
ALTER TABLE video_x.media_items
  ADD COLUMN special_id uuid,
  ADD COLUMN special_position integer,
  ADD FOREIGN KEY (special_id,library_id) REFERENCES video_x.specials(id,library_id),
  ADD CONSTRAINT special_video CHECK (
    (special_id IS NULL AND special_position IS NULL) OR
    (special_id IS NOT NULL AND special_position IS NOT NULL AND special_position > 0 AND kind='video')
  );
--> statement-breakpoint
CREATE UNIQUE INDEX special_video_position ON video_x.media_items(special_id,special_position) WHERE special_id IS NOT NULL;
