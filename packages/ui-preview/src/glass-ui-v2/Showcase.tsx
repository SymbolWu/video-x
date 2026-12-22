import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  Button,
  Empty,
  Icon,
  SearchField,
  Segmented,
  Table,
  Tag,
} from "@video-x/glass-ui";
import { GlassSurface } from "@video-x/glass-ui/v2";
import { useSamples } from "./useSamples";
import { ActorTile, FilmTile } from "./SampleCards";
import { PlayerDemo } from "./PlayerDemo";

function Section({
  id,
  title,
  controls,
  children,
}: {
  id?: string;
  title: string;
  controls?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="studio-section">
      <header>
        <h2>
          {id ? (
            <a href={"#" + id}>
              {title}
              <Icon name="chevronRight" size={15} />
            </a>
          ) : (
            title
          )}
        </h2>
        {controls}
      </header>
      {children}
    </section>
  );
}

export function Showcase({ cinema = false }: { cinema?: boolean }) {
  const { movies, actors, current, favorites } = useSamples();
  const [mode, setMode] = useState<"viewer" | "admin">("viewer");
  const [filter, setFilter] = useState<"all" | "favorites">("all");
  const admin = mode === "admin";
  const shelf = cinema
    ? movies.filter((movie) =>
        filter === "favorites"
          ? favorites.includes(movie.id)
          : movie.id !== current.id,
      )
    : movies.slice(1);
  return (
    <>
      <PlayerDemo showDetails={cinema} />
      <Section
        title={cinema ? "我的片库" : "影视卡片"}
        id={cinema ? undefined : "media"}
        controls={
          cinema ? (
            <Segmented
              label="片库筛选"
              options={[
                { value: "all", label: "更多影片" },
                { value: "favorites", label: "已收藏" },
              ]}
              value={filter}
              onValueChange={setFilter}
            />
          ) : (
            <Segmented
              label="卡片样式"
              options={[
                { value: "viewer", label: "观看端" },
                { value: "admin", label: "管理端" },
              ]}
              value={mode}
              onValueChange={setMode}
            />
          )
        }
      >
        {shelf.length ? (
          <div className="studio-grid">
            {shelf.map((item) => (
              <FilmTile
                item={item}
                variant={admin ? "admin" : cinema ? "poster" : "landscape"}
                key={item.id}
              />
            ))}
          </div>
        ) : (
          <Empty
            title="还没有收藏"
            action={<Button onClick={() => setFilter("all")}>浏览影片</Button>}
          />
        )}
      </Section>
      <Section
        title={cinema ? "演职人员" : "演员卡片"}
        id={cinema ? undefined : "cast"}
      >
        <div className="studio-grid">
          {actors
            .filter((item) => !cinema || item.films.includes(current.id))
            .map((item) => (
              <ActorTile
                item={item}
                variant={cinema ? "portrait" : mode}
                key={item.id}
              />
            ))}
        </div>
      </Section>
      {!cinema && (
        <Section title="组合案例">
          <div className="studio-pair">
            {(
              [
                ["cinema", "家庭影院", "播放队列、收藏与影片详情", "play"],
                [
                  "library",
                  "资料管理",
                  "检索、筛选与资料编辑",
                  "folderRounded",
                ],
              ] as const
            ).map(([id, title, description, icon]) => (
              <a key={id} className="studio-case" href={"#" + id}>
                <Icon name={icon} size={20} />
                <span>
                  <strong>{title}</strong>
                  <small>{description}</small>
                </span>
                <Icon name="arrowRight" />
              </a>
            ))}
          </div>
        </Section>
      )}
    </>
  );
}

export function Library() {
  const [layout, setLayout] = useState<"cards" | "list">("cards");
  const [kind, setKind] = useState<"film" | "actor">("film");
  const [query, setQuery] = useState("");
  const { movies, actors, select, saved, setSaved } = useSamples();
  const tools = useRef<HTMLDivElement>(null);
  const reveal = useRef<HTMLButtonElement>(null);
  function search(value: string) {
    setQuery(value);
    setSaved(undefined);
  }
  function changeFilter(value: string) {
    search(value);
    tools.current?.querySelector("input")?.focus();
  }
  useEffect(() => {
    reveal.current?.focus();
  }, [saved]);
  const match = (name: string) =>
    name.toLowerCase().includes(query.trim().toLowerCase());
  const hidden = !!saved && !match(saved);
  const filtered = movies.filter((item) => match(item.title));
  const results =
    kind === "film"
      ? filtered.map((item) => (
          <FilmTile item={item} key={item.id} variant="admin" />
        ))
      : actors
          .filter((item) => match(item.name))
          .map((item) => (
            <ActorTile item={item} key={item.id} variant="admin" />
          ));
  return (
    <>
      <GlassSurface className="studio-filters">
        <Segmented
          label="资料类型"
          value={kind}
          onValueChange={(next) => {
            setKind(next);
            search("");
          }}
          options={[
            { value: "film", label: "影片" },
            { value: "actor", label: "演员" },
          ]}
        />
        <div className="studio-tools" ref={tools}>
          <SearchField
            label="搜索资料"
            placeholder={kind === "film" ? "搜索片名" : "搜索演员"}
            value={query}
            onValueChange={search}
            onSearch={search}
          />
          {kind === "film" && (
            <Segmented
              label="资料视图"
              value={layout}
              onValueChange={setLayout}
              options={[
                { value: "cards", label: "卡片" },
                { value: "list", label: "列表" },
              ]}
            />
          )}
        </div>
      </GlassSurface>
      {saved && (
        <GlassSurface className="studio-saved" role="status">
          <Icon name="check" size={19} />
          <div>
            已保存「{saved}」
            {hidden && <small>新名称与当前搜索不匹配，原筛选已保留。</small>}
          </div>
          {hidden && (
            <Button ref={reveal} onClick={() => changeFilter(saved)}>
              查看新名称
            </Button>
          )}
        </GlassSurface>
      )}
      <Section
        title={
          (kind === "film" ? "影片资料" : "演员资料") + " · " + results.length
        }
        controls={<span className="studio-note">仅编辑本地样例</span>}
      >
        {results.length ? (
          kind === "film" && layout === "list" ? (
            <Table
              rows={filtered}
              label="影片列表"
              rowKey={(item) => item.id}
              minWidth={640}
              columns={[
                {
                  key: "title",
                  title: "片名",
                  render: (item) => (
                    <div className="studio-row">
                      <img src={item.cover} alt="" />
                      <strong>{item.title}</strong>
                    </div>
                  ),
                },
                {
                  key: "genre",
                  title: "类型",
                  width: 100,
                  render: (item) => item.genre,
                },
                {
                  key: "year",
                  title: "发行年份",
                  width: 100,
                  render: (item) => item.year,
                },
                {
                  key: "quality",
                  title: "版本",
                  width: 100,
                  render: (item) => item.quality,
                },
                {
                  key: "status",
                  title: "状态",
                  width: 96,
                  render: () => (
                    <Tag variant="status" tone="success" dot>
                      已发布
                    </Tag>
                  ),
                },
                {
                  key: "edit",
                  title: "操作",
                  width: 76,
                  fixed: "right",
                  align: "center",
                  render: (item) => (
                    <Button
                      icon={<Icon name="edit" size={16} />}
                      tooltip=""
                      title={"编辑" + item.title}
                      aria-label={"编辑" + item.title}
                      onClick={() => select({ kind: "film", item, edit: true })}
                    />
                  ),
                },
              ]}
            />
          ) : (
            <div className="studio-grid">{results}</div>
          )
        ) : (
          <Empty
            title="没有匹配的资料"
            action={<Button onClick={() => changeFilter("")}>清除搜索</Button>}
          />
        )}
      </Section>
    </>
  );
}
