import type { Schemas } from "@video-x/sdk-ts";
import { Icon, Button, Table, Tag, type TableColumn } from "@video-x/glass-ui";
import { CatalogCover } from "./CatalogCover";

type Rows = { type: "media"; items: Schemas["ManagementMedia"][] };

type Film = Schemas["ManagementMedia"];

function editionLabel(film: Film) {
  return film.kind === "group" ? "分集容器" : film.editionCount + " 版";
}

function FilmFileStatus({ film }: { film: Film }) {
  const group = film.kind === "group";
  const state = group
    ? "group"
    : !film.fileCount
      ? "unbound"
      : film.needsFileCheck
        ? "check"
        : "ready";
  const labels = {
    group: "由各集管理",
    unbound: "未绑定",
    check: "待检查",
    ready: "记录正常",
  };
  const tone =
    state === "ready" ? "success" : state === "group" ? "neutral" : "warning";
  return (
    <span
      title={group ? "文件挂在各集上" : "按最近记录的挂载、文件和探测状态汇总"}
    >
      <Tag variant="status" tone={tone} dot>
        {labels[state]}
      </Tag>
    </span>
  );
}

function FilmCast({ names }: { names: string[] }) {
  return (
    <>
      <span className="catalog-cast" title={names.join("、")}>
        {names.slice(0, 2).join("、") || "—"}
      </span>
      {names.length > 2 && (
        <small className="catalog-more">+{names.length - 2}</small>
      )}
    </>
  );
}

export function FilmCards({
  films,
  edit,
}: {
  films: Film[];
  edit: (id: string) => void;
}) {
  return (
    <ul className="catalog-film-grid" aria-label="影片资料卡片">
      {films.map((film) => (
        <li key={film.id}>
          <button
            type="button"
            className="catalog-film-card"
            id={"catalog-" + film.id}
            aria-label={"编辑资料：" + film.title}
            aria-describedby={`film-art-${film.id} film-info-${film.id}`}
            onClick={() => edit(film.id)}
          >
            <span className="film-cover" id={"film-art-" + film.id}>
              <CatalogCover film={film} />
              {film.identifier && (
                <span
                  className="film-id glass-media-badge"
                  title={film.identifier}
                >
                  {film.identifier}
                </span>
              )}
              {film.rating != null && (
                <span
                  className="film-rating glass-media-badge"
                  title={`我的评分：${film.rating} / 5`}
                >
                  <span aria-hidden="true">★</span>
                  <span className="film-rating-label">我的评分 </span>
                  {film.rating.toFixed(1)}
                </span>
              )}
            </span>
            <span className="film-body" id={"film-info-" + film.id}>
              <span className="film-title" title={film.title}>
                {film.title}
              </span>
              {film.actorNames.length > 0 && (
                <span className="film-cast" title={film.actorNames.join("、")}>
                  {film.actorNames.slice(0, 2).map((name, index) => (
                    <span className="film-cast-chip" key={index}>
                      {name}
                    </span>
                  ))}
                  {film.actorNames.length > 2 && (
                    <span className="film-cast-more">
                      +{film.actorNames.length - 2}
                    </span>
                  )}
                </span>
              )}
              <span className="film-meta">
                <span>
                  {[
                    film.special && "特辑 · " + film.special.title,
                    film.releaseYear,
                    film.categoryName,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {film.supportsChinese && (
                  <span
                    className="film-language"
                    aria-label="支持中文"
                    title="支持中文"
                  >
                    中
                  </span>
                )}
              </span>
              <span className="film-footer">
                <FilmFileStatus film={film} />
                <span className="film-edition">{editionLabel(film)}</span>
                <span className="film-edit">
                  <Icon size={16} name="edit" />
                  编辑
                </span>
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function CatalogTable({
  rows,
  edit,
}: {
  rows: Rows;
  edit: (id: string) => void;
}) {
  const columns: TableColumn<Film>[] = [
    {
      key: "name",
      title: "作品",
      render: (m) => (
        <div className="catalog-identity">
          <span className="catalog-art">
            <CatalogCover film={m} compact />
          </span>
          <div className="catalog-name">
            <strong title={m.title}>{m.title}</strong>
            {m.special && <small>特辑 · {m.special.title}</small>}
            {m.identifier && <small title={m.identifier}>{m.identifier}</small>}
          </div>
        </div>
      ),
    },
    {
      key: "category",
      title: "分类",
      width: 100,
      render: (m) => m.categoryName,
    },
    {
      key: "year",
      title: "年份",
      width: 68,
      render: (m) => m.releaseYear ?? "—",
    },
    {
      key: "cast",
      title: "参演演员",
      width: 164,
      render: (m) => <FilmCast names={m.actorNames} />,
    },
    { key: "editions", title: "播放版本", width: 88, render: editionLabel },
    {
      key: "files",
      title: "文件状态",
      width: 116,
      render: (m) => <FilmFileStatus film={m} />,
    },
    {
      key: "edit",
      title: "操作",
      width: 96,
      align: "right",
      render: (m) => (
        <Button
          id={"catalog-" + m.id}
          size="sm"
          variant="ghost"
          onClick={() => edit(m.id)}
        >
          编辑资料
        </Button>
      ),
    },
  ];
  return (
    <div className="catalog-film-table glass-ui-controls">
      <Table
        label="影片资料"
        columns={columns}
        rows={rows.items}
        rowKey={(film) => film.id}
        minWidth={850}
      />
    </div>
  );
}
