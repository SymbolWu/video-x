import type { Static } from "@sinclair/typebox";
import type {
  DrawInput,
  HistoryItem,
  PlaybackVisit,
  HistoryQuery,
  MediaDto,
  PickFilters,
} from "@video-x/contracts";
import {
  sql,
  AppError,
  type Database,
  type Transaction,
} from "../../platform/db.js";
import { mediaSelect, mediaWhere, stateJoin, live, paging } from "./service.js";

type Candidate = {
  id: string;
  category: string;
  series: string[];
  watched: boolean;
  recent: boolean;
};
type Session = {
  id: string;
  filters: Static<typeof PickFilters>;
  amount: number;
  seen: string[];
  current_ids: string[];
  total: number;
  batch: number;
};
const uuidArray = (ids: string[]) =>
  sql`ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)::uuid)`;
function loadFilms(tx: Transaction, profile: string, ids: string[]) {
  return tx.query<MediaDto>(sql`${mediaSelect(profile)}
 JOIN unnest(${uuidArray(ids)}) WITH ORDINALITY picks(id,position) ON picks.id=m.id
 WHERE ${live} ORDER BY picks.position`);
}

// A Shanghai day starting at 04:00 begins at 20:00 UTC the previous day.
export function pickPeriod(now: Date) {
  const offset = 4 * 3600000;
  const period = new Date(now.getTime() + offset).toISOString().slice(0, 10);
  return {
    period,
    nextUpdate: new Date(Date.parse(period) + 86400000 - offset).toISOString(),
  };
}

export function selectDaily(pool: Candidate[]) {
  const picked = new Set<string>(),
    series = new Set<string>(),
    categories = new Set<string>();
  // Preserve randomized preference order within each pass.
  for (const stage of [0, 1, 2, 3, 4]) {
    for (const film of pool) {
      if (
        picked.has(film.id) ||
        (stage < 4 && film.watched) ||
        (stage < 3 && film.recent) ||
        (stage < 2 && film.series.some((id) => series.has(id)))
      )
        continue;
      if (stage === 0 && categories.has(film.category)) continue;
      picked.add(film.id);
      categories.add(film.category);
      for (const id of film.series) series.add(id);
      if (picked.size === 10) return [...picked];
    }
  }
  return [...picked];
}

// The input is shuffled once by PostgreSQL. On wrap, finish the old cycle
// before choosing previously seen titles, avoiding the last batch if possible.
export function drawBatch(
  pool: string[],
  amount: number,
  seen: string[],
  previous: string[],
) {
  const used = new Set(seen);
  const fresh = pool.filter((id) => !used.has(id));
  if (fresh.length >= amount) {
    const items = fresh.slice(0, amount);
    return { items, seen: [...seen, ...items] };
  }
  const last = new Set(previous);
  const refill = pool
    .filter((id) => used.has(id))
    .sort((a, b) => Number(last.has(a)) - Number(last.has(b)))
    .slice(0, amount - fresh.length);
  return { items: [...fresh, ...refill], seen: refill };
}

export class Discovery {
  constructor(private db: Database) {}
  async daily(profile: string) {
    return this.db.transaction(async (tx) => {
      await tx.query(
        sql`SELECT pg_advisory_xact_lock(hashtextextended(${profile}, 431))`,
      );
      const time = pickPeriod(new Date());
      const [saved] = await tx.query<{ media_ids: string[] }>(
        sql`SELECT media_ids FROM video_x.daily_picks WHERE profile_id=${profile} AND period=${time.period}`,
      );
      let ids = saved?.media_ids;
      if (!ids) {
        const candidates = await tx.query<Candidate>(sql`
    WITH recent AS (
      SELECT unnest(media_ids) id FROM video_x.daily_picks
      WHERE profile_id=${profile} AND period >= ${time.period}::date - 7 AND period < ${time.period}
    ), favorites AS (
      SELECT DISTINCT liked.primary_category_id FROM video_x.user_media_state s JOIN video_x.media_items liked ON liked.id=s.media_id
       WHERE s.profile_id=${profile} AND s.is_favorite AND liked.archived_at IS NULL AND liked.special_id IS NULL
    )
    SELECT m.id,m.primary_category_id AS category,u.watched_at IS NOT NULL AS watched,
    ARRAY(SELECT fi.franchise_id FROM video_x.franchise_items fi WHERE fi.media_id=m.id) AS series,
    m.id IN (SELECT id FROM recent) AS recent
    FROM video_x.media_items m ${stateJoin(profile)}
    WHERE ${live} AND m.parent_id IS NULL AND m.special_id IS NULL
    ORDER BY random() * CASE WHEN m.primary_category_id IN (SELECT primary_category_id FROM favorites)
      OR EXISTS(SELECT 1 FROM video_x.credits cr JOIN video_x.user_person_state ps ON ps.person_id=cr.person_id
       WHERE cr.media_id=m.id AND cr.job='actor' AND ps.profile_id=${profile} AND ps.is_favorite)
      THEN 1.5 ELSE 1 END DESC`);
        ids = selectDaily(candidates);
        if (ids.length)
          await tx.query(
            sql`INSERT INTO video_x.daily_picks(profile_id,period,media_ids) VALUES(${profile},${time.period},${uuidArray(ids)})`,
          );
      }
      return { ...time, items: await loadFilms(tx, profile, ids) };
    });
  }
  async history(profile: string, q: Static<typeof HistoryQuery>) {
    const { page, pageSize, offset } = paging(q);
    const recent = sql`JOIN (SELECT DISTINCT ON (media_id) media_id,last_received_at,end_reason FROM video_x.playback_sessions WHERE profile_id=${profile} AND has_started ORDER BY media_id,last_received_at DESC,id DESC) h ON h.media_id=m.id WHERE ${live}`;
    const [count] = await this.db.query(
      sql`SELECT count(*)::int AS total FROM video_x.media_items m ${recent}`,
    );
    const items = await this.db.query<
      Static<typeof HistoryItem>
    >(sql`${mediaSelect(profile, sql`h.last_received_at AS "playedAt",coalesce(h.end_reason='ended',false) AS completed,`)}
   ${recent} ORDER BY h.last_received_at DESC,m.id LIMIT ${pageSize} OFFSET ${offset}`);
    return { items, page, pageSize, total: count!.total };
  }
  async visits(profile: string, id: string, q: Static<typeof HistoryQuery>) {
    const { page, pageSize, offset } = paging(q);
    const visits = sql`FROM video_x.playback_sessions s
      JOIN video_x.media_items m ON m.id=s.media_id
      JOIN video_x.editions ed ON ed.id=s.edition_id
      JOIN video_x.playback_events e ON e.session_id=s.id AND e.seq=s.last_seq
      WHERE s.profile_id=${profile} AND s.media_id=${id} AND s.has_started AND ${live}`;
    const [count] = await this.db.query(
      sql`SELECT count(*)::int AS total ${visits}`,
    );
    const items = await this.db.query<
      Static<typeof PlaybackVisit>
    >(sql`SELECT s.id,ed.name AS edition,s.last_received_at AS "playedAt",e.position_ms::float8 AS "positionMs",e.kind='ended' AS completed
      ${visits} ORDER BY s.last_received_at DESC,s.id DESC LIMIT ${pageSize} OFFSET ${offset}`);
    return { items, total: count!.total, page, pageSize };
  }
  private async session(tx: Transaction, profile: string, id: string) {
    const [session] = await tx.query<Session>(
      sql`SELECT * FROM video_x.pick_sessions WHERE id=${id} AND profile_id=${profile} AND expires_at>now() FOR UPDATE`,
    );
    if (!session)
      throw new AppError(410, "PICKS_EXPIRED", "本轮选片已过期，请重新抽取。");
    return session;
  }
  private async result(tx: Transaction, profile: string, s: Session) {
    return {
      sessionId: s.id,
      total: s.total,
      batch: s.batch,
      items: await loadFilms(tx, profile, s.current_ids),
    };
  }
  current(profile: string, id: string) {
    return this.db.transaction(async (tx) =>
      this.result(tx, profile, await this.session(tx, profile, id)),
    );
  }
  draw(profile: string, input: Static<typeof DrawInput>) {
    return this.db.transaction(async (tx) => {
      if (Boolean(input.sessionId) !== Boolean(input.batch))
        throw new AppError(400, "DRAW_INPUT", "换批需要当前选片记录和批次。");
      await tx.query(
        sql`DELETE FROM video_x.pick_sessions WHERE expires_at<=now()`,
      );
      const session = input.sessionId
        ? await this.session(tx, profile, input.sessionId)
        : (
            await tx.query<Session>(
              sql`INSERT INTO video_x.pick_sessions(profile_id,filters,amount) VALUES(${profile},${JSON.stringify(input.filters)}::jsonb,${input.amount}) RETURNING *`,
            )
          )[0]!;
      if (input.batch !== undefined && session.batch !== input.batch)
        return this.result(tx, profile, session);
      const pool = await tx.query<{ id: string }>(
        sql`SELECT m.id FROM video_x.media_items m ${stateJoin(profile)} WHERE m.special_id IS NULL AND ${mediaWhere(profile, session.filters)} ORDER BY random()`,
      );
      const batch = drawBatch(
        pool.map((r) => r.id),
        session.amount,
        session.seen,
        session.current_ids,
      );
      const [saved] = await tx.query<Session>(
        sql`UPDATE video_x.pick_sessions SET current_ids=${uuidArray(batch.items)},seen=${uuidArray(batch.seen)},batch=batch+1,total=${pool.length},expires_at=now()+interval '2 hours' WHERE id=${session.id} RETURNING *`,
      );
      return this.result(tx, profile, saved!);
    });
  }
}
