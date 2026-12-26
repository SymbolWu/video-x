CREATE TABLE video_x.edition_subtitle_sets (
  edition_id uuid PRIMARY KEY REFERENCES video_x.editions(id),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0)
);
--> statement-breakpoint
CREATE TABLE video_x.edition_subtitles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id uuid NOT NULL REFERENCES video_x.edition_subtitle_sets(edition_id),
  label text NOT NULL CHECK (length(btrim(label)) BETWEEN 1 AND 80),
  language text NOT NULL CHECK (length(btrim(language)) BETWEEN 1 AND 32),
  is_default boolean NOT NULL DEFAULT false,
  format text NOT NULL CHECK (format IN ('srt','vtt')),
  encoding text NOT NULL,
  original bytea NOT NULL CHECK (octet_length(original) BETWEEN 1 AND 2097152),
  webvtt text NOT NULL,
  cue_count integer NOT NULL CHECK (cue_count BETWEEN 1 AND 30000),
  created_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  UNIQUE (edition_id,id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX edition_subtitles_default ON video_x.edition_subtitles(edition_id) WHERE is_default AND archived_at IS NULL;
--> statement-breakpoint
CREATE TABLE video_x.subtitle_choices (
  profile_id uuid NOT NULL REFERENCES video_x.profiles(id),
  edition_id uuid NOT NULL REFERENCES video_x.edition_subtitle_sets(edition_id),
  subtitle_id uuid,
  PRIMARY KEY(profile_id,edition_id),
  FOREIGN KEY(edition_id,subtitle_id) REFERENCES video_x.edition_subtitles(edition_id,id)
);
--> statement-breakpoint
CREATE TABLE video_x.subtitle_offsets (
  profile_id uuid NOT NULL REFERENCES video_x.profiles(id),
  subtitle_id uuid NOT NULL REFERENCES video_x.edition_subtitles(id),
  offset_ms integer NOT NULL CHECK (offset_ms BETWEEN -60000 AND 60000),
  PRIMARY KEY(profile_id,subtitle_id)
);
