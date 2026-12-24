import type { Static } from "@sinclair/typebox";
import type {
  SubtitleChoice,
  SubtitleWrite,
  SubtitleRemove,
  SubtitleTrack,
} from "@video-x/contracts";
import {
  sql,
  AppError,
  notFound,
  conflict,
  type Transaction,
  type Database,
} from "../../platform/db.js";
import { readSubtitle, parseSubtitles } from "./subtitle-text.js";

type Reader = Pick<Transaction, "query">;
type Track = Static<typeof SubtitleTrack>;

async function published(tx: Reader, id: string, lock = false) {
  const [edition] =
    await tx.query(sql`SELECT e.id FROM video_x.editions e JOIN video_x.media_items m ON m.id=e.media_id
    WHERE e.id=${id} AND e.archived_at IS NULL AND m.archived_at IS NULL AND m.published_at IS NOT NULL
    ${lock ? sql`FOR UPDATE OF e` : sql``}`);
  if (!edition) throw notFound();
}

export async function subtitleList(tx: Reader, id: string) {
  await published(tx, id);
  return readList(tx, id);
}

async function readList(tx: Reader, id: string) {
  const rows = await tx.query<
    Track & { revision: number }
  >(sql`SELECT s.revision,t.id,t.label,t.language,t.is_default AS "isDefault",t.format,t.cue_count AS "cueCount",0 AS "offsetMs"
    FROM video_x.edition_subtitle_sets s LEFT JOIN video_x.edition_subtitles t ON t.edition_id=s.edition_id AND t.archived_at IS NULL
    WHERE s.edition_id=${id} ORDER BY t.created_at,t.id`);
  return {
    revision: rows[0]?.revision ?? 0,
    tracks: rows.filter((row) => row.id),
  };
}

export async function subtitleContent(
  tx: Reader,
  id: string,
  subtitleId: string,
) {
  const [track] =
    await tx.query(sql`SELECT t.webvtt,t.encoding FROM video_x.edition_subtitles t JOIN video_x.editions e ON e.id=t.edition_id
    JOIN video_x.media_items m ON m.id=e.media_id WHERE t.edition_id=${id} AND t.id=${subtitleId} AND t.archived_at IS NULL
    AND e.archived_at IS NULL AND m.published_at IS NOT NULL AND m.archived_at IS NULL`);
  if (!track) throw notFound();
  return {
    encoding: track.encoding,
    cues: parseSubtitles(track.webvtt, "vtt"),
  };
}

export async function changeSubtitle(
  db: Database,
  id: string,
  input: Static<typeof SubtitleWrite> | Static<typeof SubtitleRemove>,
) {
  const file = "file" in input ? input.file : undefined;
  const parsed = file ? readSubtitle(file) : undefined;
  return db.transaction(async (tx) => {
    await published(tx, id, true);
    const list = await readList(tx, id);
    if (list.revision !== input.expectedRevision) throw conflict();
    const target = input.subtitleId;
    if (target && !list.tracks.some((t) => t.id === target)) throw notFound();
    await tx.query(sql`INSERT INTO video_x.edition_subtitle_sets AS s(edition_id,revision) VALUES(${id},1)
     ON CONFLICT(edition_id) DO UPDATE SET revision=s.revision+1`);
    if (target && (file || !("label" in input))) {
      await retireSubtitle(tx, id, target);
    }
    if ("label" in input) {
      const label = input.label.trim(),
        language = input.language.trim();
      if (!label || !language)
        throw new AppError(400, "INVALID_SUBTITLE", "请填写字幕名称和语言。");
      if (input.isDefault)
        await tx.query(
          sql`UPDATE video_x.edition_subtitles SET is_default=false WHERE edition_id=${id} AND is_default AND archived_at IS NULL`,
        );
      if (parsed && file) {
        await tx.query(sql`INSERT INTO video_x.edition_subtitles(edition_id,label,language,is_default,format,encoding,original,webvtt,cue_count)
       VALUES(${id},${label},${language},${input.isDefault},${file.format},${parsed.encoding},decode(${file.base64},'base64'),${parsed.vtt},${parsed.cues.length})`);
      } else if (target) {
        await tx.query(sql`UPDATE video_x.edition_subtitles SET label=${label},language=${language},is_default=${input.isDefault}
       WHERE edition_id=${id} AND id=${target} AND archived_at IS NULL`);
      } else throw new AppError(400, "INVALID_SUBTITLE", "请选择字幕文件。");
    }
    return readList(tx, id);
  });
}

async function retireSubtitle(tx: Transaction, id: string, target: string) {
  await tx.query(
    sql`UPDATE video_x.edition_subtitles SET archived_at=now() WHERE edition_id=${id} AND id=${target} AND archived_at IS NULL`,
  );
}

export async function playbackSubtitles(
  tx: Reader,
  editionId: string,
  profile: string,
) {
  const rows = await tx.query<
    Track & { hasChoice: boolean; choice: string | null }
  >(sql`SELECT t.id,t.label,t.language,t.is_default AS "isDefault",t.format,t.cue_count AS "cueCount",
     coalesce(o.offset_ms,0) AS "offsetMs",c.profile_id IS NOT NULL AS "hasChoice",c.subtitle_id AS choice
   FROM video_x.edition_subtitles t
   LEFT JOIN video_x.subtitle_choices c ON c.edition_id=t.edition_id AND c.profile_id=${profile}
   LEFT JOIN video_x.subtitle_offsets o ON o.subtitle_id=t.id AND o.profile_id=${profile}
   WHERE t.edition_id=${editionId} AND t.archived_at IS NULL ORDER BY t.created_at,t.id`);
  const first = rows[0];
  if (!first) return undefined;
  // No choice or a retired track follows the default. An explicit off stays off.
  const selectedId =
    first.hasChoice &&
    (first.choice === null || rows.some((t) => t.id === first.choice))
      ? first.choice
      : (rows.find((t) => t.isDefault)?.id ?? null);
  return { tracks: rows, selectedId };
}

export async function saveSubtitleChoice(
  tx: Transaction,
  edition: string,
  profile: string,
  input: Static<typeof SubtitleChoice>,
) {
  const { subtitleId, offsetMs } = input;
  const [available] =
    await tx.query(sql`SELECT t.id FROM video_x.edition_subtitles t JOIN video_x.editions e ON t.edition_id=e.id
    WHERE e.id=${edition} AND e.archived_at IS NULL AND t.archived_at IS NULL
    ${subtitleId ? sql`AND t.id=${subtitleId}` : sql``} LIMIT 1 FOR SHARE OF t`);
  if (!available) throw notFound();
  if (!subtitleId && offsetMs != null)
    throw new AppError(400, "INVALID_SUBTITLE", "请选择要调整的字幕。");
  await tx.query(sql`INSERT INTO video_x.subtitle_choices(profile_id,edition_id,subtitle_id) VALUES(${profile},${edition},${subtitleId})
   ON CONFLICT(profile_id,edition_id) DO UPDATE SET subtitle_id=excluded.subtitle_id`);
  if (subtitleId && offsetMs != null)
    await tx.query(sql`INSERT INTO video_x.subtitle_offsets(profile_id,subtitle_id,offset_ms) VALUES(${profile},${subtitleId},${offsetMs})
    ON CONFLICT(profile_id,subtitle_id) DO UPDATE SET offset_ms=excluded.offset_ms`);
  return { status: "saved" };
}
