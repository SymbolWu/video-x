import { sql, type Transaction } from "../../platform/db.js";

export const ownCollections = (profileId: string) =>
  sql`c.profile_id=${profileId} AND c.archived_at IS NULL`;

export function collectionsForMedia(
  db: Pick<Transaction, "query">,
  profileId: string,
  mediaId: string,
) {
  return db.query<{ id: string; name: string }>(
    sql`SELECT c.id,c.name FROM video_x.collections c
      JOIN video_x.collection_items ci ON ci.collection_id=c.id
      WHERE ${ownCollections(profileId)} AND ci.media_id=${mediaId}
      ORDER BY c.created_at DESC,c.id`,
  );
}
