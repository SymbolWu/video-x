-- Drafts keep their individual directory positions so ungrouping is reversible.
ALTER TABLE video_x.import_items
  DROP CONSTRAINT special_draft,
  ADD CONSTRAINT special_draft CHECK (
    (special_id IS NULL AND special_position IS NULL) OR
    (special_id IS NOT NULL AND special_position IS NOT NULL AND special_position > 0
      AND NOT (draft ? 'editionTarget'))
  );
--> statement-breakpoint
-- Only a top-level work takes a position. Episodes inherit the parent's scope
-- so all existing catalog filters also exclude them from ordinary film lists.
ALTER TABLE video_x.media_items
  DROP CONSTRAINT special_video,
  ADD COLUMN episode_format text CHECK (kind='group' AND episode_format IN ('halves','thirds') OR episode_format IS NULL),
  ADD CONSTRAINT special_video CHECK (
    (special_id IS NULL AND special_position IS NULL) OR
    (special_id IS NOT NULL AND (
      (kind IN ('video','group') AND special_position IS NOT NULL AND special_position > 0) OR
      (kind='episode' AND special_position IS NULL AND parent_id IS NOT NULL)
    ))
  ),
  ADD CONSTRAINT special_work_key UNIQUE (id, special_id),
  ADD CONSTRAINT special_episode_parent FOREIGN KEY (parent_id,special_id)
    REFERENCES video_x.media_items(id,special_id);
