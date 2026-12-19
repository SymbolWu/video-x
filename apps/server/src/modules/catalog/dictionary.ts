import {
  sql,
  Database,
  AppError,
  conflict,
  type Transaction,
} from "../../platform/db.js";
import type { Static } from "@sinclair/typebox";
import type {
  TagTopicCreate,
  TagTopicEdit,
  DictionaryWrite,
  DictionaryChoiceQuery,
  ManagementStudioListQuery,
} from "@video-x/contracts";
const topicFields = sql`id,category_id AS "categoryId",name,is_enabled AS "isEnabled",revision::int`;
const tagFrom = sql`video_x.tags t JOIN video_x.tag_topics g ON g.category_id=t.primary_category_id AND g.group_key=video_x.tag_group_label(t.attribute_group)`;
function searchPattern(term?: string) {
  return "%" + (term ?? "").replace(/[\\%_]/g, "\\$&") + "%";
}
function topicName(input: string) {
  const value = input.trim();
  if (!value) throw new AppError(400, "EMPTY_NAME", "请填写主题名称。");
  return value;
}

export class Dictionary {
  constructor(private db: Database) {}
  topics() {
    return this.db.query(
      sql`SELECT ${topicFields} FROM video_x.tag_topics ORDER BY name,id`,
    );
  }
  async createTopic(input: Static<typeof TagTopicCreate>) {
    const name = topicName(input.name);
    const [topic] = await this.db
      .query(sql`INSERT INTO video_x.tag_topics(category_id,group_key,name)
      SELECT id,CASE WHEN EXISTS(SELECT FROM video_x.tag_topics WHERE category_id=c.id AND group_key=video_x.tag_group_label(${name}))
        THEN gen_random_uuid()::text ELSE video_x.tag_group_label(${name}) END,${name}
      FROM video_x.categories c WHERE id=${input.categoryId} AND archived_at IS NULL RETURNING ${topicFields}`);
    if (!topic) throw new AppError(400, "INVALID_CATEGORY", "请选择有效分类。");
    return topic;
  }
  async editTopic(id: string, input: Static<typeof TagTopicEdit>) {
    const [topic] = await this.db
      .query(sql`UPDATE video_x.tag_topics SET name=${topicName(input.name)},is_enabled=${input.isEnabled}
      WHERE id=${id} AND revision=${input.expectedRevision} RETURNING ${topicFields}`);
    if (!topic) throw conflict();
    return topic;
  }
  list() {
    return this.db
      .query(sql`SELECT t.id,t.name,'tag' kind,t.primary_category_id AS "categoryId",g.name detail,g.id AS "topicId",g.is_enabled AS "topicEnabled",t.is_visible AS "isVisible",t.revision::int,(SELECT count(*)::int FROM video_x.media_tags l WHERE l.tag_id=t.id) AS "workCount" FROM ${tagFrom} WHERE t.archived_at IS NULL
 UNION ALL SELECT o.id,o.name,'studio',null,o.description,null,true,true,o.revision::int,(SELECT count(DISTINCT m.media_id)::int FROM video_x.media_organizations m WHERE m.organization_id=o.id) FROM video_x.organizations o WHERE o.archived_at IS NULL ORDER BY name,id`);
  }
  async studios(q: Static<typeof ManagementStudioListQuery>) {
    const page = q.page ?? 1,
      pageSize = q.pageSize ?? 24;
    const term = q.q?.trim();
    const pattern = searchPattern(term);
    const matches = term
      ? sql`(o.name ILIKE ${pattern} OR o.description ILIKE ${pattern})`
      : sql`true`;
    const links = sql`FROM video_x.media_organizations m WHERE m.organization_id=o.id`;
    const related =
      q.hasWorks === undefined
        ? sql`true`
        : sql`EXISTS(SELECT 1 ${links})=${q.hasWorks}`;
    const from = sql`FROM video_x.organizations o WHERE o.archived_at IS NULL AND ${matches} AND ${related}`;
    const column = q.sort === "count" ? sql`"workCount"` : sql`o.created_at`;
    const direction = q.direction === "asc" ? sql`ASC` : sql`DESC`;
    const [count] = await this.db.query(
      sql`SELECT count(*)::int total ${from}`,
    );
    const items = await this.db
      .query(sql`SELECT o.id,o.name,o.description AS detail,o.created_at AS "createdAt",o.revision::int,
      (SELECT count(DISTINCT m.media_id)::int ${links}) AS "workCount"
      ${from} ORDER BY ${column} ${direction}, o.id LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`);
    return { items, total: count!.total, page, pageSize };
  }
  async choices(q: Static<typeof DictionaryChoiceQuery>) {
    const tag = q.kind === "tag",
      page = q.page ?? 1,
      pageSize = q.pageSize ?? 24;
    const selected = q.ids?.split(",") ?? [];
    const from = tag
      ? sql`(SELECT t.id,t.name,t.archived_at,t.primary_category_id,g.name AS attribute_group,t.is_visible AND g.is_enabled AS is_visible FROM ${tagFrom}) choices`
      : sql`video_x.organizations`;
    const pattern = searchPattern(q.q);
    const where = sql`archived_at IS NULL AND ${selected.length ? sql`id::text IN (SELECT jsonb_array_elements_text(${JSON.stringify(selected)}::jsonb))` : tag ? sql`is_visible` : sql`true`} AND ${tag && q.categoryId ? sql`primary_category_id=${q.categoryId}` : sql`true`} AND name ILIKE ${pattern}`;
    const [count] = await this.db.query(
      sql`SELECT count(*)::int total FROM ${from} WHERE ${where}`,
    );
    const items = await this.db.query(
      sql`SELECT id,name,${tag ? sql`attribute_group` : sql`description`} AS detail FROM ${from} WHERE ${where} ORDER BY name,id LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    );
    return { items, page, pageSize, total: count!.total };
  }
  async save(
    x: Static<typeof DictionaryWrite>,
    id?: string,
    revision?: number,
  ) {
    const name = x.name.trim();
    if (!name) throw new AppError(400, "EMPTY_NAME", "请填写名称。");
    let result;
    if (x.kind === "tag") {
      if (!x.categoryId || name.length > 120)
        throw new AppError(
          400,
          "INVALID_TAG",
          "标签需选择分类，名称最多 120 字。",
        );
      return this.db.transaction(async (tx) => {
        const normalized = name.normalize("NFKC").toLocaleLowerCase("en-US");
        const legacy = x.detail?.trim() || "other";
        const [topic] =
          await tx.query(sql`SELECT id,group_key,is_enabled FROM video_x.tag_topics
          WHERE category_id=${x.categoryId} AND ${x.topicId ? sql`id=${x.topicId}` : sql`(name=${legacy} OR group_key=video_x.tag_group_label(${legacy}))`}
          ORDER BY (name=${legacy}) DESC LIMIT 1 FOR UPDATE`);
        if (x.topicId && !topic)
          throw new AppError(400, "INVALID_TOPIC", "请选择该分类下的主题。");
        const [existing] = id
          ? await tx.query(sql`SELECT t.attribute_group,g.id FROM ${tagFrom}
          WHERE t.id=${id} AND t.revision=${revision} AND t.archived_at IS NULL FOR UPDATE OF t`)
          : [];
        if (id && !existing) throw conflict();
        const sameTopic = topic && existing?.id === topic.id;
        if (topic && !topic.is_enabled && !sameTopic)
          throw new AppError(
            400,
            "DISABLED_TOPIC",
            "主题已禁用，请先启用主题。",
          );
        if (
          topic &&
          (
            await tx.query(sql`SELECT t.id FROM ${tagFrom} WHERE g.id=${topic.id}
          AND t.normalized_name=${normalized} AND t.archived_at IS NULL AND t.id IS DISTINCT FROM ${id ?? null}`)
          ).length
        )
          throw new AppError(409, "DUPLICATE_TAG", "该主题下已有同名标签。");
        const group = sameTopic
          ? existing!.attribute_group
          : (topic?.group_key ?? legacy);
        const [saved] = await tx.query(
          id
            ? sql`UPDATE video_x.tags SET name=${name},normalized_name=${normalized},primary_category_id=${x.categoryId},attribute_group=${group},is_visible=COALESCE(${x.isVisible ?? null},is_visible) WHERE id=${id} AND revision=${revision} AND archived_at IS NULL RETURNING id`
            : sql`INSERT INTO video_x.tags(name,normalized_name,primary_category_id,attribute_group,is_visible) VALUES(${name},${normalized},${x.categoryId},${group},${x.isVisible ?? true}) RETURNING id`,
        );
        if (!saved) throw conflict();
        return { id: saved.id as string };
      });
    } else
      result = await this.db.query(
        id
          ? sql`UPDATE video_x.organizations SET name=${name},description=${x.detail ?? null} WHERE id=${id} AND revision=${revision} AND archived_at IS NULL RETURNING id`
          : sql`INSERT INTO video_x.organizations(name,description) VALUES(${name},${x.detail ?? null}) RETURNING id`,
      );
    if (!result[0]) throw conflict();
    return { id: result[0].id as string };
  }
}
export async function checkAvailableTags(tx: Transaction, ids: string[]) {
  if (!ids.length) return;
  const rows = await tx.query(sql`SELECT t.id FROM ${tagFrom}
    WHERE t.id IN (SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)::uuid)
    AND t.archived_at IS NULL AND t.is_visible AND g.is_enabled FOR SHARE OF t,g`);
  if (rows.length !== new Set(ids).size) {
    const unavailable = ids.filter((id) => !rows.some((r) => r.id === id));
    const details =
      await tx.query(sql`SELECT t.name, g.name AS topic, g.is_enabled
      FROM video_x.tags t LEFT JOIN video_x.tag_topics g
      ON g.category_id=t.primary_category_id AND g.group_key=video_x.tag_group_label(t.attribute_group)
      WHERE t.id IN (SELECT jsonb_array_elements_text(${JSON.stringify(unavailable)}::jsonb)::uuid)`);
    const names = details
      .map((t) =>
        t.is_enabled === false
          ? `「${t.name}」（主题「${t.topic}」已禁用）`
          : `「${t.name}」`,
      )
      .join("、");
    throw new AppError(
      400,
      "INVALID_TAG",
      `标签${names}已禁用或不可用，请移除或重新选择。`,
    );
  }
}

export async function replaceDictionaryLinks(
  tx: Transaction,
  media: string,
  fields: { tagIds?: string[]; studioIds?: string[] },
) {
  if (fields.tagIds !== undefined) {
    const linked = await tx.query(
      sql`SELECT tag_id FROM video_x.media_tags WHERE media_id=${media}`,
    );
    const current = new Set(linked.map((row) => row.tag_id));
    const added = [...new Set(fields.tagIds)].filter((id) => !current.has(id));
    await checkAvailableTags(tx, added);
    await tx.query(sql`DELETE FROM video_x.media_tags WHERE media_id=${media}
      AND tag_id NOT IN (SELECT jsonb_array_elements_text(${JSON.stringify(fields.tagIds)}::jsonb)::uuid)`);
    if (added.length)
      await tx.query(sql`INSERT INTO video_x.media_tags(media_id,tag_id,is_manual)
      SELECT ${media},jsonb_array_elements_text(${JSON.stringify(added)}::jsonb)::uuid,true`);
  }
  if (fields.studioIds !== undefined) {
    await tx.query(
      sql`DELETE FROM video_x.media_organizations WHERE media_id=${media} AND role='studio'`,
    );
    for (const id of fields.studioIds) {
      const inserted = await tx.query(
        sql`INSERT INTO video_x.media_organizations(media_id,organization_id,role,is_manual) SELECT ${media},id,'studio',true FROM video_x.organizations WHERE id=${id} AND archived_at IS NULL RETURNING id`,
      );
      if (!inserted.length)
        throw new AppError(400, "INVALID_STUDIO", "片商已不可用。");
    }
  }
}
