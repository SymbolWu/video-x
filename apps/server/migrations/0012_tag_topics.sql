-- Old tags retain their original codes. Resolve the same aliases as the film editor.
CREATE FUNCTION video_x.tag_group_label(code text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT CASE btrim(code)
    WHEN 'years' THEN '年份' WHEN 'theme' THEN '主题' WHEN 'role' THEN '角色'
    WHEN 'behavior' THEN '行为' WHEN 'physique' THEN '体型' WHEN 'clothing' THEN '服装'
    WHEN 'tricks' THEN '玩法' WHEN 'category' THEN '类别' WHEN 'place' THEN '地点'
    WHEN 'other' THEN '其他' ELSE btrim(code) END
$$;
--> statement-breakpoint
CREATE TABLE video_x.tag_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES video_x.categories(id),
  group_key text NOT NULL,
  name text NOT NULL CHECK (length(btrim(name)) > 0),
  is_enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  revision bigint NOT NULL DEFAULT 1,
  UNIQUE (category_id, group_key),
  UNIQUE (category_id, name)
);
--> statement-breakpoint
CREATE TRIGGER tag_topics_touch BEFORE UPDATE ON video_x.tag_topics
FOR EACH ROW EXECUTE FUNCTION video_x.touch_revision();
--> statement-breakpoint
-- Preserve compatibility with publication jobs and older writers that only provide attribute_group.
CREATE FUNCTION video_x.ensure_tag_topic() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE k text := video_x.tag_group_label(NEW.attribute_group);
BEGIN
  IF NOT EXISTS (SELECT FROM video_x.tag_topics WHERE category_id=NEW.primary_category_id AND group_key=k) THEN
    INSERT INTO video_x.tag_topics(category_id,group_key,name)
    VALUES (NEW.primary_category_id,k,k) ON CONFLICT (category_id,group_key) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER tags_ensure_topic BEFORE INSERT OR UPDATE OF primary_category_id,attribute_group
ON video_x.tags FOR EACH ROW EXECUTE FUNCTION video_x.ensure_tag_topic();
--> statement-breakpoint
INSERT INTO video_x.tag_topics(category_id,group_key,name)
SELECT DISTINCT primary_category_id,video_x.tag_group_label(attribute_group),video_x.tag_group_label(attribute_group)
FROM video_x.tags;
