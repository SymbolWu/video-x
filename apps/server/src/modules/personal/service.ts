import type { Static } from "@sinclair/typebox";
import {
  MediaStatePatch,
  CollectionCreate,
  CollectionItems,
  type CollectionDto,
  type ManagementCollectionQuery,
  type ManagementCollection,
  type CollectionOption,
  type MembershipPatch,
} from "@video-x/contracts";
import {
  Database,
  sql,
  conflict,
  notFound,
  AppError,
  requireChanged,
} from "../../platform/db.js";
import {
  checkActive,
  live,
  order,
  paging,
  textQuery,
} from "../catalog/service.js";

import { collectionsForMedia, ownCollections } from "./collections.js";

type CollectionSummary = Static<typeof ManagementCollection>;
const visibleMembers = sql`FROM video_x.collection_items ci
  JOIN video_x.media_items m ON m.id=ci.media_id AND ${live}`;
const collectionFields = sql`c.id,c.name,c.description,c.revision::int,
  (SELECT count(*)::int ${visibleMembers} WHERE ci.collection_id=c.id) AS "workCount",
  ARRAY(SELECT mi.asset_id ${visibleMembers}
    JOIN video_x.media_images mi ON mi.media_id=m.id AND mi.purpose='poster' AND mi.position=1
    JOIN video_x.assets a ON a.id=mi.asset_id AND a.state='ready'
    WHERE ci.collection_id=c.id ORDER BY ci.position,ci.id LIMIT 3) AS "coverIds"`;
const collectionSelect = sql`SELECT ${collectionFields} FROM video_x.collections c`;

export class Personal {
  constructor(private db: Database) {}
  async state(
    profileId: string,
    mediaId: string,
    input: Static<typeof MediaStatePatch>,
  ) {
    if (
      input.isFavorite === undefined &&
      input.rating === undefined &&
      input.watched === undefined
    )
      throw new AppError(400, "EMPTY_PATCH", "请提交需要修改的内容");
    await this.db.transaction(async (tx) => {
      await checkActive(tx, "media_items", [mediaId]);
      if (input.expectedRevision === 0) {
        const row = await tx.query(
          sql`INSERT INTO video_x.user_media_state(profile_id,media_id,is_favorite,favorited_at,rating,watched_at) VALUES(${profileId},${mediaId},${input.isFavorite ?? false},${input.isFavorite ? new Date() : null},${input.rating ?? null},${input.watched ? new Date() : null}) ON CONFLICT(profile_id,media_id) DO NOTHING RETURNING media_id`,
        );
        if (!row.length) throw conflict();
      } else {
        const updates = [];
        if (input.isFavorite !== undefined)
          updates.push(
            sql`is_favorite=${input.isFavorite},favorited_at=CASE WHEN ${input.isFavorite}=false THEN NULL WHEN is_favorite=true THEN favorited_at ELSE now() END`,
          );
        if (input.rating !== undefined)
          updates.push(sql`rating=${input.rating}`);
        if (input.watched !== undefined)
          updates.push(
            sql`watched_at=${input.watched ? sql`COALESCE(watched_at,now())` : sql`NULL`}`,
          );
        const rows = await tx.query(
          sql`UPDATE video_x.user_media_state SET ${sql.join(updates, sql`, `)} WHERE profile_id=${profileId} AND media_id=${mediaId} AND revision=${input.expectedRevision} RETURNING media_id`,
        );
        if (!rows.length) throw conflict();
      }
    });
  }
  async favoritePerson(profileId: string, personId: string, favorite: boolean) {
    await this.db.transaction(async (tx) => {
      await checkActive(tx, "people", [personId]);
      await tx.query(sql`INSERT INTO video_x.user_person_state AS u(profile_id,person_id,is_favorite,favorited_at)
        VALUES(${profileId},${personId},${favorite},${favorite ? sql`now()` : sql`NULL`})
        ON CONFLICT(profile_id,person_id) DO UPDATE
        SET is_favorite=excluded.is_favorite, favorited_at=excluded.favorited_at
        WHERE u.is_favorite IS DISTINCT FROM excluded.is_favorite`);
    });
  }

  async rememberFranchise(profileId: string, franchiseId: string) {
    await this.db.transaction(async (tx) => {
      await checkActive(tx, "franchises", [franchiseId]);
      await tx.query(sql`UPDATE video_x.profiles
        SET preferences=jsonb_set(preferences,'{recentFranchiseId}',to_jsonb(${franchiseId}::text))
        WHERE id=${profileId}`);
    });
  }

  async managementCollections(profileId: string, q: ManagementCollectionQuery) {
    const { page, pageSize, offset } = paging(q);
    const term = q.q?.trim();
    const where = sql`${ownCollections(profileId)} AND ${term ? sql`(c.name ILIKE ${textQuery(term)} OR c.description ILIKE ${textQuery(term)})` : sql`true`}`;
    const sort = order(
      q,
      { createdAt: sql`c.created_at`, count: sql`"workCount"` },
      "createdAt",
    );
    const [total] = await this.db.query<{ total: number }>(
      sql`SELECT count(*)::int AS total FROM video_x.collections c WHERE ${where}`,
    );
    const items = await this.db.query<CollectionSummary>(
      sql`${collectionSelect} WHERE ${where} ORDER BY ${sort},c.id LIMIT ${pageSize} OFFSET ${offset}`,
    );
    return { items, total: total!.total, page, pageSize };
  }

  async managementCollection(profileId: string, id: string) {
    const [record] = await this.db.query<CollectionSummary>(
      sql`${collectionSelect} WHERE ${ownCollections(profileId)} AND c.id=${id}`,
    );
    if (!record) throw notFound();
    return record;
  }

  async collectionOptions(profileId: string, mediaId: string) {
    await checkActive(this.db, "media_items", [mediaId]);
    return this.db.query<Static<typeof CollectionOption>>(
      sql`SELECT ${collectionFields}, EXISTS(SELECT 1 FROM video_x.collection_items ci
        WHERE ci.collection_id=c.id AND ci.media_id=${mediaId}) AS included
        FROM video_x.collections c WHERE ${ownCollections(profileId)} ORDER BY c.created_at DESC,c.id`,
    );
  }

  async updateMediaCollections(
    profileId: string,
    mediaId: string,
    input: Static<typeof MembershipPatch>,
  ) {
    const changes = new Map(
      input.changes.map((change) => [
        change.collectionId.toLowerCase(),
        change,
      ]),
    );
    if (changes.size !== input.changes.length)
      throw new AppError(
        400,
        "DUPLICATE_COLLECTION",
        "不能重复提交同一个收藏夹",
      );
    return this.db.transaction(async (tx) => {
      await checkActive(tx, "media_items", [mediaId]);
      const ids = sql.join(
        [...changes.keys()].map((id) => sql`${id}`),
        sql`,`,
      );
      // Lock all affected folders in a consistent order before reading membership.
      const locked = await tx.query<{ id: string; revision: number }>(
        sql`SELECT c.id,c.revision::int FROM video_x.collections c
          WHERE ${ownCollections(profileId)} AND c.id IN (${ids}) ORDER BY c.id FOR UPDATE`,
      );
      if (locked.length !== changes.size) throw notFound();
      const members = await tx.query<{
        id: string;
        included: boolean;
        size: number;
        last: number;
      }>(
        sql`SELECT collection_id AS id,bool_or(media_id=${mediaId}) AS included,
          count(*)::int AS size,max(position) AS last FROM video_x.collection_items
          WHERE collection_id IN (${ids}) GROUP BY collection_id`,
      );
      const byId = new Map(members.map((item) => [item.id, item]));
      const additions = [],
        removals = [],
        changed = [];
      for (const folder of locked) {
        const change = changes.get(folder.id)!;
        const current = byId.get(folder.id);
        if ((current?.included ?? false) === change.included) continue;
        if (folder.revision !== change.expectedRevision) throw conflict();
        changed.push(sql`${folder.id}`);
        if (change.included) {
          if ((current?.size ?? 0) >= 1000)
            throw new AppError(
              409,
              "COLLECTION_FULL",
              "收藏夹已达到 1000 部影片上限",
            );
          additions.push(
            sql`(${folder.id},${mediaId},${(current?.last ?? 0) + 1})`,
          );
        } else removals.push(sql`${folder.id}`);
      }
      if (removals.length)
        await tx.query(sql`DELETE FROM video_x.collection_items WHERE media_id=${mediaId}
        AND collection_id IN (${sql.join(removals, sql`,`)})`);
      if (additions.length)
        await tx.query(sql`INSERT INTO video_x.collection_items(collection_id,media_id,position)
        VALUES ${sql.join(additions, sql`,`)}`);
      if (changed.length)
        await tx.query(sql`UPDATE video_x.collections SET name=name
        WHERE id IN (${sql.join(changed, sql`,`)})`);
      return collectionsForMedia(tx, profileId, mediaId);
    });
  }

  async collections(profileId: string, id?: string) {
    return this.db.query<CollectionDto>(
      sql`SELECT c.id,c.name,c.description,ARRAY(SELECT mi.asset_id FROM video_x.collection_items ci JOIN video_x.media_images mi ON mi.media_id=ci.media_id AND mi.purpose='poster' AND mi.position=1 WHERE ci.collection_id=c.id ORDER BY ci.position LIMIT 3) AS "coverIds",(SELECT mi.asset_id FROM video_x.collection_items ci JOIN video_x.media_images mi ON mi.media_id=ci.media_id AND mi.purpose='poster' WHERE ci.collection_id=c.id ORDER BY ci.position,mi.position LIMIT 1) AS "coverId",c.revision::int,COALESCE((SELECT json_agg(ci.media_id ORDER BY ci.position,ci.id) FROM video_x.collection_items ci WHERE ci.collection_id=c.id),'[]'::json) AS "mediaIds" FROM video_x.collections c WHERE ${ownCollections(profileId)} AND ${id ? sql`c.id=${id}` : sql`true`} ORDER BY c.created_at DESC,c.id`,
    );
  }
  async createCollection(
    profileId: string,
    input: Static<typeof CollectionCreate>,
  ) {
    const name = input.name.trim(),
      normalized = name.normalize("NFKC").toLocaleLowerCase("en-US");
    const [row] = await this.db.query<{ id: string }>(
      sql`INSERT INTO video_x.collections(profile_id,name,normalized_name,description) VALUES(${profileId},${name},${normalized},${input.description ?? null}) RETURNING id`,
    );
    return (await this.collections(profileId, row!.id))[0]!;
  }
  async renameCollection(
    profile: string,
    id: string,
    input: {
      name: string;
      description?: string | null;
      expectedRevision: number;
    },
  ) {
    const name = input.name.trim();
    const changed = await this.db.query(
      sql`UPDATE video_x.collections SET name=${name},normalized_name=${name.normalize("NFKC").toLocaleLowerCase("en-US")},description=${input.description ?? null} WHERE profile_id=${profile} AND id=${id} AND archived_at IS NULL AND revision=${input.expectedRevision} RETURNING id`,
    );
    await requireChanged(changed, () =>
      this.db.query(
        sql`SELECT id FROM video_x.collections WHERE id=${id} AND profile_id=${profile} AND archived_at IS NULL`,
      ),
    );
  }
  async setCollectionItems(
    profileId: string,
    id: string,
    input: Static<typeof CollectionItems>,
  ) {
    await this.db.transaction(async (tx) => {
      const rows = await tx.query(
        sql`UPDATE video_x.collections SET name=name WHERE id=${id} AND profile_id=${profileId} AND archived_at IS NULL AND revision=${input.expectedRevision} RETURNING id`,
      );
      await requireChanged(rows, () =>
        tx.query(
          sql`SELECT id FROM video_x.collections WHERE id=${id} AND profile_id=${profileId} AND archived_at IS NULL`,
        ),
      );
      await checkActive(tx, "media_items", input.mediaIds);
      await tx.query(
        sql`DELETE FROM video_x.collection_items WHERE collection_id=${id}`,
      );
      for (const [n, mediaId] of input.mediaIds.entries())
        await tx.query(
          sql`INSERT INTO video_x.collection_items(collection_id,media_id,position) VALUES(${id},${mediaId},${n + 1})`,
        );
    });
    const result = (await this.collections(profileId, id))[0];
    if (!result) throw notFound();
    return result;
  }
}
