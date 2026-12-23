import { checkWholeWorks } from "../imports/draft-selection.js";
import { randomInt } from "node:crypto";
import type { Static } from "@sinclair/typebox";
import type {
  Query,
  SpecialInput,
  RemoveSpecialDrafts,
  Special,
  MediaDto,
  ImportFields,
} from "@video-x/contracts";
import {
  sql,
  Database,
  AppError,
  conflict,
  notFound,
  type Transaction,
} from "../../platform/db.js";
import { UNSORTED_CATEGORY_ID } from "@video-x/contracts/category";
import {
  specialSeen as seen,
  live,
  mediaSelect,
  preferredEpisode,
  categoryScope,
  textQuery,
  paging,
  order,
  stateJoin,
} from "./service.js";

// Older clients request a flat directory. Only playable items contribute duration and history.
const available = sql`${live} AND (m.parent_id IS NULL OR EXISTS(SELECT 1 FROM video_x.media_items g
  WHERE g.id=m.parent_id AND g.archived_at IS NULL AND g.published_at IS NOT NULL))
  AND (m.kind<>'group' OR EXISTS(SELECT 1 FROM video_x.media_items e WHERE e.parent_id=m.id AND e.archived_at IS NULL AND e.published_at IS NOT NULL))`;
const summary = (
  profile: string,
  grouped: boolean,
) => sql`SELECT s.id,s.title,s.category_id AS "categoryId",c.name AS "categoryName",s.description,
  stats.*,
  (SELECT mi.asset_id FROM video_x.media_items m JOIN video_x.media_images mi ON mi.media_id=m.id
    JOIN video_x.assets a ON a.id=mi.asset_id AND a.state='ready'
    WHERE m.special_id=s.id AND ${available} AND mi.purpose IN ('backdrop','poster')
    ORDER BY (mi.purpose='backdrop') DESC,m.special_position,m.episode_number,mi.position LIMIT 1) AS "coverId"
  FROM video_x.specials s JOIN video_x.categories c ON c.id=s.category_id
  CROSS JOIN LATERAL (SELECT count(*)::int AS "workCount",count(*) FILTER(WHERE finished)::int AS "watchedCount",
    sum(duration)::float8 AS "durationMs" FROM (
      SELECT bool_and(${seen}) AS finished,
        sum((SELECT sum(f.duration_ms) FROM video_x.editions e JOIN video_x.edition_parts ep ON ep.edition_id=e.id
        JOIN video_x.media_files f ON f.id=ep.file_id WHERE e.media_id=m.id AND e.is_default AND e.archived_at IS NULL)) AS duration
      FROM video_x.media_items m ${stateJoin(profile)}
      WHERE m.special_id=s.id AND ${available} AND m.kind<>'group'
      GROUP BY ${grouped ? sql`coalesce(m.parent_id,m.id)` : sql`m.id`}
    ) works) stats`;

type DirectoryRow = MediaDto & {
  people: string[];
  specialSeen: boolean;
  played: Date | null;
  parent: string | null;
};
function clip({
  people,
  specialSeen,
  played: _played,
  parent: _parent,
  ...media
}: DirectoryRow) {
  return { media, people, seen: specialSeen };
}

function directory(rows: DirectoryRow[], grouped: boolean) {
  const children = new Map<string, DirectoryRow[]>();
  let recent: DirectoryRow | undefined;
  for (const row of rows) {
    if (row.parent) {
      const items = children.get(row.parent) ?? [];
      items.push(row);
      children.set(row.parent, items);
    }
    if (row.resumeMs && (!recent || Number(row.played) > Number(recent.played)))
      recent = row;
  }
  const clips = rows
    .filter((row) => (grouped ? !row.parent : row.kind !== "group"))
    .map((row) => {
      const episodes = children.get(row.id);
      if (!episodes) return clip(row);
      const next = preferredEpisode(episodes)!;
      const work = clip(row);
      work.media.durationMs =
        episodes.reduce((sum, e) => sum + (e.durationMs ?? 0), 0) || null;
      return {
        ...work,
        seen: episodes.every((item) => item.specialSeen),
        playId: next.id,
        episodes: episodes.map(clip),
      };
    });
  const startId =
    (grouped ? recent?.parent : null) ??
    recent?.id ??
    (clips.find((c) => !c.seen) ?? clips[0]!).media.id;
  return { clips, startId };
}

const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
async function allocate(tx: Transaction) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code =
      "VX-" +
      Array.from(
        { length: 8 },
        () => alphabet[randomInt(alphabet.length)],
      ).join("");
    const [taken] =
      await tx.query(sql`SELECT 1 FROM video_x.import_items WHERE local_identifier=${code}
      OR upper(btrim(draft->>'identifier'))=${code} UNION ALL
      SELECT 1 FROM video_x.media_identifiers WHERE normalized_value=${code} LIMIT 1`);
    if (!taken) return code;
  }
  throw new AppError(409, "NUMBER_BUSY", "未能分配唯一编号，请重试。");
}

export class Specials {
  constructor(private db: Database) {}
  async list(
    profile: string,
    q: Query & { grouped?: boolean },
    manage: boolean,
  ) {
    const { page, pageSize, offset } = paging(q);
    const where = sql`${categoryScope(sql`s.category_id`, q.categoryId)}
     AND ${q.q ? sql`(s.title ILIKE ${textQuery(q.q)} OR s.description ILIKE ${textQuery(q.q)})` : sql`true`}
     AND ${manage ? sql`true` : sql`EXISTS (SELECT 1 FROM video_x.media_items m WHERE m.special_id=s.id AND ${available})`}`;
    const sort = order(
      q,
      {
        createdAt: sql`s.created_at`,
        name: sql`s.title`,
        count: sql`stats."workCount"`,
      },
      "createdAt",
    );
    const items = await this.db.query<Static<typeof Special>>(
      sql`${summary(profile, manage || !!q.grouped)} WHERE ${where} ORDER BY ${sort},s.id LIMIT ${pageSize} OFFSET ${offset}`,
    );
    const [count] = await this.db.query(
      sql`SELECT count(*)::int total FROM video_x.specials s WHERE ${where}`,
    );
    return { items, total: count!.total, page, pageSize };
  }
  async detail(profile: string, id: string, grouped = false) {
    return this.db.transaction(async (tx) => {
      await tx.query(
        sql`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY`,
      );
      const [record] = await tx.query<Static<typeof Special>>(
        sql`${summary(profile, grouped)} WHERE s.id=${id}`,
      );
      if (!record?.workCount) throw notFound();
      const rows = await tx.query<DirectoryRow>(sql`${mediaSelect(
        profile,
        sql`m.parent_id AS parent,${seen} AS "specialSeen",u.last_played_at AS played,
       ARRAY(SELECT p.full_name FROM video_x.credits cr JOIN video_x.people p ON p.id=cr.person_id
         WHERE cr.media_id=m.id AND p.archived_at IS NULL ORDER BY cr.job,cr.position) AS people,`,
      )}
       WHERE m.special_id=${id} AND ${available}
       ORDER BY coalesce(m.special_position,(SELECT parent.special_position FROM video_x.media_items parent
         WHERE parent.id=m.parent_id)), m.episode_number NULLS FIRST`);
      return { record, ...directory(rows, grouped) };
    });
  }
  async number(id: string, revision: number) {
    return this.db.transaction(async (tx) => {
      await tx.query(sql`SELECT pg_advisory_xact_lock(72649009)`);
      const [row] =
        await tx.query(sql`SELECT revision::int,local_identifier,draft->>'identifier' AS identifier FROM video_x.import_items
       WHERE id=${id} AND special_id IS NOT NULL AND stage<>'published' AND merged_into_id IS NULL FOR UPDATE`);
      if (!row || row.revision !== revision) throw conflict();
      if (row.identifier?.trim()) {
        if (row.identifier === row.local_identifier) return;
        throw new AppError(
          409,
          "HAS_IDENTIFIER",
          "草稿已有编号，请保留原编号。",
        );
      }

      const identifier = row.local_identifier ?? (await allocate(tx));
      await tx.query(sql`UPDATE video_x.import_items SET local_identifier=${identifier},draft=jsonb_set(draft,'{identifier}',to_jsonb(${identifier}::text)),
       draft_revision=draft_revision+1,reviewed_revision=null,reviewed_at=null,reviewed_by=null,stage=CASE WHEN stage='ready' THEN 'probed' ELSE stage END WHERE id=${id}`);
    });
  }
  async removeDrafts({ members }: Static<typeof RemoveSpecialDrafts>) {
    return this.db.transaction(async (tx) => {
      await tx.query(sql`SELECT pg_advisory_xact_lock(72649009)`);
      await checkWholeWorks(tx, members);
      const rows =
        await tx.query(sql`UPDATE video_x.import_items i SET special_id=null,special_position=null,
        draft_revision=draft_revision+1,reviewed_revision=null,reviewed_at=null,reviewed_by=null,
        stage=CASE WHEN stage='ready' THEN 'probed' ELSE stage END
        FROM jsonb_to_recordset(${JSON.stringify(members)}::jsonb) picked(id uuid, revision int)
        WHERE picked.id=i.id AND picked.revision=i.revision AND i.special_id IS NOT NULL
          AND i.stage<>'published' AND i.merged_into_id IS NULL
          AND NOT EXISTS(SELECT 1 FROM video_x.import_lookups l WHERE l.item_id=i.id AND l.state IN ('queued','running'))
        RETURNING i.id`);
      if (rows.length !== members.length) throw conflict();
      return { count: rows.length };
    });
  }
  async assign(input: Static<typeof SpecialInput>) {
    const members = input.members;
    if (
      new Set(members.map((m) => m.id)).size !== members.length ||
      members.some((m) => !m.title.trim())
    )
      throw new AppError(
        400,
        "INVALID_SPECIAL",
        "检查重复项并填写每条短片的标题。",
      );
    return this.db.transaction(async (tx) => {
      // Serialize membership, allocation, grouping and publication. Draft order is independent of release order.
      await tx.query(sql`SELECT pg_advisory_xact_lock(72649009)`);
      await checkWholeWorks(tx, members);
      const rows = await tx.query<{
        id: string;
        library_id: string;
        revision: number;
        special_id: string | null;
        local_identifier: string | null;
        draft: Static<typeof ImportFields>;
      }>(sql`
       SELECT i.id,b.library_id,i.revision::int,i.special_id,i.local_identifier,i.draft FROM video_x.import_items i
       JOIN video_x.import_batches b ON i.batch_id=b.id
       WHERE i.id IN (${sql.join(
         members.map((m) => sql`${m.id}`),
         sql`,`,
       )})
         AND i.stage <> 'published' AND i.merged_into_id IS NULL AND NOT(i.draft ? 'editionTarget')
         AND NOT EXISTS (SELECT 1 FROM video_x.import_lookups l WHERE l.item_id=i.id AND l.state IN ('queued','running'))
       ORDER BY i.id FOR UPDATE OF i`);
      const byId = new Map(rows.map((r) => [r.id, r]));
      if (
        members.some((m) => byId.get(m.id)?.revision !== m.revision) ||
        rows.some((r) => r.library_id !== rows[0]!.library_id)
      )
        throw conflict();
      const library = rows[0]!.library_id;
      if (!input.specialId && (!input.title?.trim() || !input.categoryId))
        throw new AppError(
          400,
          "INVALID_SPECIAL",
          "请填写特辑标题并选择分类。",
        );
      const [special] = await tx.query<{
        id: string;
        title: string;
        category_id: string;
      }>(
        input.specialId
          ? sql`SELECT id,title,category_id FROM video_x.specials WHERE id=${input.specialId} AND library_id=${library} FOR UPDATE`
          : sql`INSERT INTO video_x.specials(library_id,title,category_id,description)
         SELECT ${library},${input.title!.trim()},id,${input.description?.trim() || null} FROM video_x.categories WHERE id=${input.categoryId} AND archived_at IS NULL RETURNING id,title,category_id`,
      );
      if (!special) throw notFound();
      const [last] = await tx.query(
        sql`SELECT coalesce(max(special_position),0) AS n FROM video_x.import_items WHERE special_id=${special.id}`,
      );
      let position = Number(last!.n);
      for (const m of members) {
        const row = byId.get(m.id)!;
        const fields = row.draft;
        const same = row.special_id === special.id;
        const title = m.title.trim();
        const generate = input.generateMissing && !fields.identifier?.trim();
        if (same && !generate && title === fields.title) continue;
        const local = generate
          ? (row.local_identifier ?? (await allocate(tx)))
          : row.local_identifier;
        const patch = {
          title,
          ...(generate ? { identifier: local } : {}),
          ...(!same && fields.categoryId === UNSORTED_CATEGORY_ID
            ? { categoryId: special.category_id }
            : {}),
        };
        await tx.query(sql`UPDATE video_x.import_items SET special_id=${special.id},special_position=${same ? sql`special_position` : sql`${++position}`},
         draft=draft || ${JSON.stringify(patch)}::jsonb,local_identifier=${local},draft_revision=draft_revision+1,
         reviewed_revision=null,reviewed_at=null,reviewed_by=null,stage=CASE WHEN stage='ready' THEN 'probed' ELSE stage END WHERE id=${m.id}`);
      }
      return { id: special.id, title: special.title };
    });
  }
}
