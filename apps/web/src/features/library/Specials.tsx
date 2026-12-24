import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Button,
  Empty,
  Segmented,
  SearchField,
  Icon,
  Spinner,
} from "@video-x/glass-ui";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Art, DetailArtwork, type CoverView } from "../../shared/Art";
import { playTime, runtime } from "../../shared/mediaText";
import type { OpenLibraryScope } from "./libraryModel";
import "./work-profile.css";
import "./specials.css";

const statuses = [
  { value: "all", label: "全部" },
  { value: "unwatched", label: "未看" },
  { value: "watching", label: "观看中" },
  { value: "watched", label: "已看" },
] as const;

function metadata(s: Schemas["Special"]) {
  return [
    s.categoryName,
    s.workCount + " 条",
    runtime(s.durationMs),
    "已看 " + s.watchedCount + "/" + s.workCount,
  ]
    .filter(Boolean)
    .join(" · ");
}
export function SpecialCards({
  items,
  explore,
}: {
  items: Schemas["Special"][];
  explore: OpenLibraryScope;
}) {
  return (
    <div className="special-cards">
      {items.map((s) => (
        <button
          className="vx-plain-button"
          key={s.id}
          data-library-origin={"special:" + s.id}
          onClick={(e) => explore(s.title, "special", s.id, e.currentTarget)}
        >
          <span className="special-cover">
            <Art id={s.coverId} alt="" />
            <span>{s.workCount} 条</span>
          </span>
          <strong>{s.title}</strong>
          <small>
            {[
              s.categoryName,
              runtime(s.durationMs),
              "已看 " + s.watchedCount + "/" + s.workCount,
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </button>
      ))}
    </div>
  );
}
export function SpecialDirectory({
  id,
  detailCover,
  back,
  open,
  query,
  search,
}: {
  id: string;
  detailCover: CoverView;
  back: () => void;
  open: (m: Schemas["Media"], play?: boolean) => void;
  query: string;
  search: (q: string) => void;
}) {
  const [status, setStatus] =
    useState<(typeof statuses)[number]["value"]>("all");
  const result = useQuery({
    queryKey: ["specials", id],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/api/specials/{id}", { signal, params: { path: { id } } }),
      ),
  });
  const up = (
    <Button
      variant="ghost"
      className="work-text-back"
      size="sm"
      icon={<Icon name="arrow" size={16} />}
      onClick={back}
    >
      返回上一页
    </Button>
  );
  if (!result.data)
    return (
      <>
        {up}
        {result.isError ? (
          <Empty
            variant="page"
            icon={null}
            role="alert"
            title="特辑加载失败"
            description={result.error.message}
            action={
              <Button onClick={() => void result.refetch()}>重新加载</Button>
            }
          />
        ) : (
          <Empty
            variant="page"
            icon={null}
            title={<Spinner label="正在读取特辑…" />}
          />
        )}
      </>
    );
  const { record, clips, startId } = result.data;
  const next = clips.find((c) => c.media.id === startId)!.media;
  const keyword = query.trim().toLowerCase();
  const visible = clips.filter(
    ({ media: m, people, seen }) =>
      [m.title, ...people].some((value) =>
        value.toLowerCase().includes(keyword),
      ) &&
      (status === "all" ||
        status === (m.resumeMs ? "watching" : seen ? "watched" : "unwatched")),
  );
  const label = next.resumeMs
    ? "继续观看"
    : record.watchedCount === clips.length
      ? "从头播放"
      : "播放首条未看";
  return (
    <section className="special-directory">
      <header
        className="work-profile"
        data-kind="special"
        data-detail-cover={detailCover}
      >
        {record.coverId && (
          <div className="series-profile-band" aria-hidden="true">
            <Art id={record.coverId} alt="" />
          </div>
        )}
        {up}
        <div className="work-identity">
          <div className="work-profile-art">
            <DetailArtwork
              view={detailCover}
              backdropId={record.coverId}
              posterId={
                record.customCoverId ??
                clips.find((clip) => clip.media.posterId)?.media.posterId
              }
            />
          </div>
          <div className="work-profile-copy">
            <small>特辑</small>
            <h1>{record.title}</h1>
            <p className="series-profile-meta">{metadata(record)}</p>
            {record.description && <p>{record.description}</p>}
          </div>
          <div className="special-start">
            <Button
              variant="primary"
              size="sm"
              icon={<Icon name="play" size={13} />}
              onClick={() => open(next, true)}
            >
              {label}
            </Button>
            <span>
              {next.title}
              {next.resumeMs ? " · " + playTime(next.resumeMs) : ""}
            </span>
          </div>
        </div>
      </header>
      {(clips.length > 2 || query) && (
        <div className="special-tools">
          <SearchField
            label="搜索本特辑"
            placeholder="搜索短片标题或人物"
            value={query}
            onValueChange={search}
          />
          <Segmented
            label="观看状态"
            value={status}
            onValueChange={setStatus}
            options={[...statuses]}
          />
        </div>
      )}
      {!visible.length ? (
        <Empty
          variant="page"
          icon={null}
          title="没有匹配的短片"
          action={
            <Button
              onClick={() => {
                setStatus("all");
                search("");
              }}
            >
              清除搜索与筛选
            </Button>
          }
        />
      ) : (
        <ul className="special-clips">
          {visible.map(({ media: m, seen, people }) => (
            <li key={m.id}>
              <button
                className="vx-plain-button special-open"
                onClick={() => open(m)}
              >
                <span className="special-thumb">
                  <Art id={m.backdropId ?? m.posterId} alt="" />
                  {m.resumeMs && m.durationMs ? (
                    <i
                      style={{
                        width:
                          Math.min(100, (100 * m.resumeMs) / m.durationMs) +
                          "%",
                      }}
                    />
                  ) : null}
                </span>
                <span>
                  <strong>{m.title}</strong>
                  {people.length > 0 && <small>{people.join("、")}</small>}
                  <small>
                    {[
                      runtime(m.durationMs),
                      m.resumeMs
                        ? "看到 " + playTime(m.resumeMs)
                        : seen
                          ? "已看"
                          : "未看",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
              </button>
              <Button
                variant="ghost"
                aria-label={"播放 " + m.title}
                icon={<Icon name="play" size={16} />}
                onClick={() => open(m, true)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
