CREATE INDEX import_unfinished_items ON video_x.import_items(id) INCLUDE (batch_id)
  WHERE merged_into_id IS NULL AND stage <> 'published';
--> statement-breakpoint
CREATE INDEX import_batch_queue ON video_x.import_items(batch_id,created_at DESC,id)
  WHERE merged_into_id IS NULL;
--> statement-breakpoint
CREATE INDEX import_move_members ON video_x.import_move_runs USING gin(members)
  WHERE state <> 'cancelled';
