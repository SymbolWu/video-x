import {
  films, people, series, collections, categories, stats,
  filmById, personById, seriesById, personFilms, continueWatching, recentlyAdded,
} from "../assets/js/data.js";
import { icon, mountScene, parseHash, go, toast, menu, closeMenu, esc, fmtDate, upgradeImages } from "../assets/js/ui.js";
import { mountThemeDock } from "../assets/js/theme.js";

mountScene();
mountThemeDock();

const forcedParam = new URLSearchParams(location.search).get("state");

const state = {
  tab: "films",
  category: "全部",
  sort: "添加时间",
  dir: "desc",
  layout: "grid",
  seen: "全部",
  rating: "全部",
  editions: {},
  favs: new Set(films.filter((f) => f.favorite).map((f) => f.id)),
  player: null,
  timer: null,
  forced: ["loading", "error"].includes(forcedParam) ? forcedParam : null,
  collector: null,
};

const body = document.body;
const view = document.getElementById("view");
// 动画结束后移除类名，避免 fill 模式留下 transform 影响固定定位
view.addEventListener("animationend", () => view.classList.remove("view-enter"));
const topbar = document.getElementById("topbar");

/* ---------- 顶部导航 ---------- */
const NAV = [
  { key: "discover", label: "发现", href: "discover" },
  { key: "library", label: "片库", href: "library" },
  { key: "collections", label: "收藏", href: "collections" },
];
function renderTopbar(active) {
  topbar.innerHTML = `
    <div class="topbar-in">
    <a class="logo" href="#/discover" aria-label="video—x 首页">
      video<b>—</b>x<small>私人影院</small>
    </a>
    <nav class="nav" aria-label="主导航">
      ${NAV.map(
        (n) => `<a href="#/${n.href}" ${active === n.key ? 'aria-current="page"' : ""}>${n.label}</a>`,
      ).join("")}
    </nav>
    <div class="top-actions">
      <button class="search-trigger" data-act="cmdk" aria-label="搜索片库">
        ${icon("search")}<span>搜索片库、演员、系列</span><kbd class="kbd">⌘K</kbd>
      </button>
      <button class="icon-btn" data-act="cast" aria-label="投屏">${icon("cast", "ic-18")}</button>
      <a class="me" href="#/collections"><span>我的</span><i class="avatar">W</i></a>
    </div>
    </div>`;
}

/* ---------- 组件 ---------- */
const posterCard = (f) => {
  const p = state.player?.id === f.id ? 0 : (f.progress?.pct ?? 0);
  return `
  <article class="pcard" data-act="film" data-id="${f.id}" tabindex="0" aria-label="${esc(f.title)}">
    <div class="pcard-art">
      <img src="${f.poster}" alt="${esc(f.title)} 海报" loading="lazy" />
      ${f.rating ? `<span class="pcard-rating">★ ${f.rating}</span>` : ""}
      <button class="pcard-fav" data-act="fav" data-id="${f.id}" aria-pressed="${state.favs.has(f.id)}" aria-label="喜欢 ${esc(f.title)}">
        ${icon("heart", "ic-12")}
      </button>
      <div class="pcard-hover">
        <button class="mini-play" data-act="play" data-id="${f.id}" aria-label="播放">${icon("play", "ic-12")}</button>
        <button class="mini-more" data-act="collect" data-id="${f.id}" aria-label="加入收藏夹">${icon("bookmark", "ic-12")}</button>
        <button class="mini-more" data-act="film" data-id="${f.id}" aria-label="详情">${icon("info", "ic-12")}</button>
      </div>
      ${p > 0 ? `<div class="pcard-progress"><i style="width:${p}%"></i></div>` : ""}
    </div>
    <div class="pcard-meta">
      <h4 class="ellipsis">${esc(f.title)}</h4>
      <p>
        <span>${f.year}</span><i class="sep-dot"></i><span>${esc(f.category)}</span>
        ${f.seen ? '<i class="sep-dot"></i><span>已看</span>' : ""}
      </p>
    </div>
  </article>`;
};

const continueCard = (f) => `
  <a class="ccard" href="#/player/${f.id}" aria-label="继续观看 ${esc(f.title)}">
    <div class="art">
      <img src="${f.backdrop || f.poster}" alt="" loading="lazy" />
      <div class="play-dot"><i>${icon("play", "ic-12")}</i></div>
    </div>
    <div>
      <h4 class="ellipsis">${esc(f.title)}</h4>
      <p>${esc(f.category)} · ${f.year}</p>
      <div class="meter"><i style="width:${f.progress.pct}%"></i></div>
      <div class="left"><span>${f.progress.at}</span><span>剩余 ${f.progress.remain}</span></div>
    </div>
  </a>`;

const featureCard = (f, small = false) => `
  <a class="fcard ${small ? "small" : ""}" href="#/film/${f.id}">
    <img class="bd" src="${f.backdrop || f.poster}" alt="" loading="lazy" />
    <div class="tag">
      ${f.tags.slice(0, 2).map((t) => `<span class="badge ${t.includes("4K") || t.includes("杜比") ? "badge-ice" : ""}">${esc(t)}</span>`).join("")}
    </div>
    <div>
      <span class="eyebrow">${small ? "系列继续" : "今晚推荐"}</span>
      <h3>${esc(f.title)}</h3>
      <p class="ellipsis">${esc(f.synopsis)}</p>
      <div class="acts">
        <span class="btn btn-primary btn-sm">${icon("play", "ic-12")} ${f.progress ? "继续 " + f.progress.at : "从头播放"}</span>
        <span class="btn btn-sm">详情</span>
      </div>
    </div>
  </a>`;

/* ---------- 加入收藏夹 ---------- */
function collectorHTML() {
  const c = state.collector;
  const f = filmById(c.filmId);
  return `
  <div class="collector-scrim" data-act="collect-close"></div>
  <div class="collector mat mat-sheet" role="dialog" aria-modal="true" aria-label="加入收藏夹">
    <div class="collector-head">
      <img src="${f.poster}" alt="" />
      <div><strong>加入收藏夹</strong><span>${esc(f.title)} · ${f.year}</span></div>
      <button class="icon-btn" data-act="collect-close" aria-label="关闭">${icon("x", "ic-18")}</button>
    </div>
    <div class="collector-list">
      ${collections
        .map(
          (col) => `
        <button class="collector-row" data-act="collect-toggle" data-id="${col.id}" aria-checked="${c.selected.has(col.id)}">
          <span class="collector-covers">${col.films.slice(0, 2).map((id) => `<img src="${filmById(id).poster}" alt="" />`).join("")}</span>
          <span class="collector-meta"><strong>${esc(col.name)}</strong><span>${col.films.length} 部</span></span>
          <span class="collector-check">${icon("check", "ic-12")}</span>
        </button>`,
        )
        .join("")}
    </div>
    <div class="collector-new">
      ${icon("plus", "ic-12")}
      <input id="collector-name" placeholder="新建收藏夹…" aria-label="新建收藏夹名称" />
      <button class="btn btn-sm" data-act="collect-create">新建</button>
    </div>
    <div class="collector-foot">
      <span class="muted" style="font-size:10.5px">一部作品可以进多个收藏夹</span>
      <span class="spacer"></span>
      <button class="btn btn-sm" data-act="collect-close">取消</button>
      <button class="btn btn-sm btn-primary" data-act="collect-save">保存</button>
    </div>
  </div>`;
}
function paintCollector() {
  document.getElementById("collector-host")?.remove();
  if (!state.collector) return;
  const host = document.createElement("div");
  host.id = "collector-host";
  host.innerHTML = collectorHTML();
  document.body.append(host);
}
function openCollector(filmId) {
  if (!filmId) return;
  state.collector = {
    filmId,
    selected: new Set(collections.filter((c) => c.films.includes(filmId)).map((c) => c.id)),
  };
  paintCollector();
}

/* ---------- 骨架与失败态 ---------- */
const skCard = () => `
  <div>
    <div class="sk" style="aspect-ratio:2/3;border-radius:13px"></div>
    <div class="sk sk-line" style="width:72%;margin-top:9px"></div>
    <div class="sk sk-line" style="width:42%;height:8px;margin-top:6px"></div>
  </div>`;
const skPosterGrid = (n = 12) => `<div class="poster-grid">${Array.from({ length: n }, skCard).join("")}</div>`;
const errorBlock = (title, detail) => `
  <div class="state-error">
    ${icon("alert", "ic-20")}
    <strong>${title}</strong>
    <p>${detail}</p>
    <div class="row">
      <button class="btn btn-sm btn-primary" data-act="retry">重试</button>
      <a class="btn btn-sm" href="#/discover">回到发现</a>
    </div>
  </div>`;

/* ---------- 发现 ---------- */
function viewDiscover() {
  renderTopbar("discover");
  if (state.forced === "error") {
    view.innerHTML = errorBlock("片库读取失败", "连接媒体库超时。当前的筛选与位置都保留着，可以原位重试。");
    return;
  }
  if (state.forced === "loading") {
    view.innerHTML = `
      <div class="section-head"><h2>继续观看</h2></div>
      <div class="continue-row">${[0, 1, 2].map(() => '<div class="sk" style="height:100px;border-radius:13px"></div>').join("")}</div>
      <div class="section-head"><h2>最近添加</h2></div>
      ${skPosterGrid(12)}`;
    return;
  }
  const cont = continueWatching.map(filmById).filter(Boolean).slice(0, 3);
  const feat = filmById("dune2");
  const feat2 = filmById("dark-knight");
  const spider = seriesById("spider");
  const favPeople = people.filter((p) => p.favorite).slice(0, 4);
  view.innerHTML = `
  <div class="disc">
    <div class="disc-main">
      <div class="section-head">
        <h2>继续观看</h2>
        <span class="count">${continueWatching.length} 部</span>
        <a class="more" href="#/library">观看记录 ${icon("arrow-right", "ic-12")}</a>
      </div>
      <div class="continue-row">${cont.map(continueCard).join("")}</div>

      <div class="section-head">
        <h2>片库精选</h2>
        <span class="count">本周</span>
        <a class="more" href="#/library">全部影片 ${icon("arrow-right", "ic-12")}</a>
      </div>
      <div class="feature-row">
        ${featureCard(feat)}
        ${featureCard(feat2, true)}
      </div>

      <div class="section-head">
        <h2>最近添加</h2>
        <span class="count">${stats.films} 部</span>
        <a class="more" href="#/library">进入片库 ${icon("arrow-right", "ic-12")}</a>
      </div>
      <div class="poster-grid">${recentlyAdded.slice(0, 12).map(posterCard).join("")}</div>
    </div>

    <aside class="disc-side">
      <div class="side-card mat mat-panel">
        <h3>${icon("layers", "ic-12")} 接着看一个系列</h3>
        <a class="series-mini" href="#/series/${spider.id}">
          <div class="series-stack">
            <img src="${filmById(spider.films[0]).poster}" alt="" />
            <img src="${filmById(spider.films[1]).poster}" alt="" />
            <img src="${filmById(spider.films[1]).poster}" alt="" />
          </div>
          <div class="txt">
            <strong>${esc(spider.title)}</strong>
            <span>馆藏 ${spider.films.length} 部 · ${spider.year}</span>
            <div class="meter"><i style="width:50%"></i></div>
          </div>
        </a>
      </div>

      <div class="side-card mat mat-panel">
        <h3>${icon("users", "ic-12")} 最近收藏的演员</h3>
        <div class="people-list">
          ${favPeople.map((p) => `
            <a href="#/person/${p.id}">
              <img src="../assets/media/person-${p.id}-2x.webp" alt="" />
              <strong>${esc(p.name)}</strong>
              <span>${personFilms(p.id).length} 部</span>
            </a>`).join("")}
        </div>
      </div>

      <div class="side-card mat mat-panel">
        <h3>${icon("database", "ic-12")} 片库概览</h3>
        <div class="stat-row">
          <div><b>${stats.films}</b><span>影片</span></div>
          <div><b>${stats.people}</b><span>人物</span></div>
          <div><b>${stats.watchHours}</b><span>小时</span></div>
        </div>
        <div class="side-hint" style="margin-top:12px">
          ${icon("alert", "ic-12")}
          <span>暂存目录只剩 0.6 TB，录入队列里还有 <b>3</b> 个待发布文件。</span>
        </div>
      </div>
    </aside>
  </div>`;
}

/* ---------- 片库 ---------- */
function filteredFilms() {
  const q = state.query || "";
  let list = films.filter((f) => {
    if (state.category !== "全部" && f.category !== state.category) return false;
    if (state.seen === "未看" && f.seen) return false;
    if (state.seen === "已看" && !f.seen) return false;
    if (state.rating !== "全部" && f.rating !== Number(state.rating)) return false;
    if (q && !(f.title + f.original).toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });
  const dir = state.dir === "desc" ? -1 : 1;
  list = list.sort((a, b) => {
    if (state.sort === "发行年份") return (a.year - b.year) * dir;
    if (state.sort === "我的评分") return (a.rating - b.rating) * dir;
    if (state.sort === "片名") return a.title.localeCompare(b.title, "zh") * dir;
    return (a.added < b.added ? -1 : 1) * dir;
  });
  return list;
}

function tabHref(tab) {
  return tab === "films" ? "#/library" : "#/library/" + tab;
}

function viewLibrary(kind = "films") {
  state.tab = kind;
  renderTopbar("library");
  if (state.forced === "error") {
    view.innerHTML = `
      <div class="lib-head"><h1>片库</h1><span class="sub">影片 · 演员 · 系列</span></div>
      ${errorBlock("片库读取失败", "连接媒体库超时。分类与排序条件已保留，重试后从原位置继续。")}`;
    return;
  }
  if (state.forced === "loading") {
    view.innerHTML = `
      <div class="lib-head"><h1>片库</h1><span class="sub">影片 · 演员 · 系列</span></div>
      ${skPosterGrid(18)}`;
    return;
  }
  const list = filteredFilms();
  const catList = ["全部", ...categories.filter((c) => c.id !== "all" && !c.hidden).map((c) => c.name)];
  view.innerHTML = `
  <div class="lib-head">
    <h1>片库</h1>
    <span class="sub">${films.length} 部影片 · ${people.length} 位人物 · ${series.length} 个系列</span>
  </div>
  <div class="lib-toolbar mat">
    <div class="lib-row">
      <div class="tabs" role="tablist">
        <a href="${tabHref("films")}" role="tab" ${kind === "films" ? 'aria-current="page"' : ""}>影片</a>
        <a href="${tabHref("people")}" role="tab" ${kind === "people" ? 'aria-current="page"' : ""}>演员</a>
        <a href="${tabHref("series")}" role="tab" ${kind === "series" ? 'aria-current="page"' : ""}>系列</a>
      </div>
      <div class="cat-scroll" role="group" aria-label="分类范围">
        ${catList.map((c) => `<button class="chip" data-act="cat" data-cat="${c}" aria-pressed="${state.category === c}">${c}</button>`).join("")}
      </div>
      <span class="lib-spacer"></span>
      <span class="result-count">${kind === "films" ? list.length + " 个结果" : kind === "people" ? people.length + " 位" : series.length + " 个"}</span>
      <button class="btn btn-sm" data-act="sort">${icon("sort", "ic-12")} ${state.sort}</button>
      <button class="btn btn-sm" data-act="filter">${icon("filter", "ic-12")} 筛选${state.seen !== "全部" || state.rating !== "全部" ? " ·1" : ""}</button>
      <div class="view-toggle">
        <button data-act="layout" data-mode="grid" aria-pressed="${state.layout === "grid"}" aria-label="网格视图">${icon("grid", "ic-12")}</button>
        <button data-act="layout" data-mode="list" aria-pressed="${state.layout === "list"}" aria-label="列表视图">${icon("list", "ic-12")}</button>
      </div>
    </div>
  </div>
  ${kind === "films" ? renderFilmGrid(list) : kind === "people" ? renderPeople() : renderSeries()}`;
}

function renderFilmGrid(list) {
  if (!list.length) {
    return `<div class="empty">${icon("search", "ic-20")}<div>没有符合条件的影片<br /><button class="btn btn-sm" style="margin-top:8px" data-act="reset">清除筛选</button></div></div>`;
  }
  if (state.layout === "list") {
    return `<div class="row-list">${list.map((f) => `
      <a class="row-item" href="#/film/${f.id}">
        <img src="${f.poster}" alt="" />
        <span class="ellipsis strong" style="color:var(--text-1)">${esc(f.title)}<em style="color:var(--text-4);font-style:normal;font-size:10px;margin-left:8px">${esc(f.original)}</em></span>
        <span>${f.year}</span>
        <span>${esc(f.category)}</span>
        <span class="num">${`★ ${f.rating}`}</span>
      </a>`).join("")}</div>`;
  }
  return `<div class="poster-grid">${list.map(posterCard).join("")}</div><div style="height:28px"></div><div class="result-count" style="text-align:center">共 ${list.length} 部 · 已显示全部</div>`;
}

function renderPeople() {
  return `<div class="actor-grid">${people.map((p) => `
    <a class="actor-card" href="#/person/${p.id}">
      <img src="../assets/media/person-${p.id}-2x.webp" alt="${esc(p.name)}" loading="lazy" />
      <strong>${esc(p.name)}</strong>
      <span>${personFilms(p.id).length || "—"} 部作品</span>
    </a>`).join("")}</div>`;
}

function renderSeries() {
  return `<div class="series-grid">${series.map((s) => {
    const covers = s.films.length === 1
      ? `<img class="solo" src="${filmById(s.films[0]).poster}" alt="" loading="lazy" />`
      : s.films.slice(0, 3).map((id) => `<img src="${filmById(id).poster}" alt="" loading="lazy" />`).join("");
    return `
    <a class="scard" href="#/series/${s.id}">
      <div class="cover">${covers}</div>
      <div class="meta">
        <strong>${esc(s.title)}</strong>
        <span>${s.films.length} 部 · ${esc(s.category)} · ${s.year}</span>
      </div>
    </a>`;
  }).join("")}</div>`;
}

/* ---------- 影片详情 ---------- */
function viewFilm(id) {
  renderTopbar("library");
  const f = filmById(id);
  if (!f) return viewLibrary("films");
  const edition = state.editions[f.id] ?? f.editions[0].id;
  const ed = f.editions.find((e) => e.id === edition) ?? f.editions[0];
  const ser = f.series ? seriesById(f.series) : null;
  const cast = f.cast.map(personById).filter(Boolean);
  const related = films.filter((x) => x.id !== f.id && x.category === f.category).slice(0, 6);
  view.innerHTML = `
  <div class="detail">
    <div class="detail-band">
      ${f.backdrop || f.poster ? `<img src="${f.backdrop || f.poster}" alt="" />` : ""}
    </div>
    <div class="detail-inner">
      <div class="crumbs">
        <a href="#/library">片库</a>${icon("chevron-right", "ic-12")}
        <a href="#/library?cat=${encodeURIComponent(f.category)}">${esc(f.category)}</a>${icon("chevron-right", "ic-12")}
        <span>${esc(f.title)}</span>
      </div>
      <div class="detail-head">
        <div class="detail-poster">
          <div class="pcard-art"><img src="${f.poster}" alt="${esc(f.title)} 海报" /></div>
          <div class="under">
            <button class="btn btn-sm" data-act="fav" data-id="${f.id}" aria-pressed="${state.favs.has(f.id)}">${icon("heart", "ic-12")} ${state.favs.has(f.id) ? "已喜欢" : "喜欢"}</button>
            <button class="btn btn-sm" data-act="collect" data-id="${f.id}">${icon("bookmark", "ic-12")} 收藏夹</button>
          </div>
        </div>
        <div class="detail-info">
          <h1>${esc(f.title)}</h1>
          <div class="orig">${esc(f.original)}</div>
          <div class="meta-line">
            <span>${f.year}</span><i class="sep"></i>
            <span>${Math.floor(f.runtime / 60)} 小时 ${f.runtime % 60} 分</span><i class="sep"></i>
            <span>${esc(f.category)}</span><i class="sep"></i>
            <span style="color:var(--amber)">★ ${f.rating}</span><i class="sep"></i>
            <span>${f.seen ? "已看" : "未看"}</span>
            ${f.progress ? `<i class="sep"></i><span class="num">看到 ${f.progress.at}</span>` : ""}
          </div>
          <p class="syn">${esc(f.synopsis)}</p>
          <div class="detail-actions">
            <a class="btn btn-primary" href="#/player/${f.id}">${icon("play", "ic-12")} ${f.progress ? `继续播放 · ${f.progress.at}` : "从头播放"}</a>
            <button class="btn">${icon("queue", "ic-12")} 加入队列</button>
            <button class="btn btn-ghost" data-act="toast" data-text="已标记为已看">${icon("check", "ic-12")} 标记已看</button>
            <span class="spacer"></span>
            <button class="icon-btn" aria-label="更多">${icon("more-h")}</button>
          </div>
          <div class="tag-row">
            ${f.tags.map((t) => `<span class="badge">${esc(t)}</span>`).join("")}
            ${f.subtitles.map((s) => `<span class="badge badge-ice">${esc(s)} 字幕</span>`).join("")}
          </div>
        </div>
        <aside class="detail-side mat mat-panel">
          <h3>播放版本</h3>
          ${f.editions.map((e) => `
            <div class="edition" role="radio" aria-checked="${e.id === ed.id}" data-act="edition" data-id="${f.id}" data-ed="${e.id}" tabindex="0">
              <span class="radio"></span>
              <span><strong>${esc(e.label)}</strong><span>${esc(e.spec)} · ${esc(e.hdr)}</span></span>
              <span class="size">${esc(e.size)}</span>
            </div>`).join("")}
          <div class="file-block">
            <div class="row" style="justify-content:space-between"><span>文件 · ${esc(ed.audio)}</span><span>${esc(ed.size)}</span></div>
            <code>${esc(ed.file)}</code>
            <div class="row" style="gap:6px;margin-top:2px"><span class="badge badge-mint">${icon("check", "ic-12")} 可播</span><span class="badge">字幕 ${f.subtitles.length}</span></div>
          </div>
        </aside>
      </div>

      <div class="detail-cols">
        <div class="stack">
          <section class="panel-block">
            <h3>${icon("users", "ic-12")} 演员 ${cast.length ? '<span class="more">全部 ' + cast.length + ' 位</span>' : ""}</h3>
            ${cast.length ? `<div class="cast-row">${cast.map((p) => `
              <a class="cast-card" href="#/person/${p.id}">
                <img src="../assets/media/person-${p.id}-2x.webp" alt="" />
                <span><strong>${esc(p.name)}</strong><span>${personFilms(p.id).length} 部馆藏</span></span>
              </a>`).join("")}</div>` : `<div class="dim" style="font-size:12px">该片的演员资料待补全，可在管理端录入。</div>`}
          </section>
          <section class="panel-block">
            <h3>${icon("film", "ic-12")} 同分类${esc(f.category)} <a class="more" href="#/library">进入片库 →</a></h3>
            <div class="poster-grid" style="grid-template-columns:repeat(6,minmax(0,1fr))">${related.map(posterCard).join("")}</div>
          </section>
        </div>
        <div class="stack">
          ${ser ? `<section class="panel-block">
            <h3>${icon("layers", "ic-12")} 所属系列 <a class="more" href="#/series/${ser.id}">查看系列 →</a></h3>
            <a class="series-mini" href="#/series/${ser.id}">
              <div class="series-stack">${ser.films.slice(0, 3).map((x) => `<img src="${filmById(x).poster}" alt="" />`).join("")}</div>
              <div class="txt"><strong>${esc(ser.title)}</strong><span>${ser.films.length} 部馆藏 · ${ser.year}</span></div>
            </a>
          </section>` : ""}
          <section class="panel-block">
            <h3>${icon("info", "ic-12")} 资料</h3>
            <dl class="kv">
              <div><dt>导演</dt><dd>${esc(f.director)}</dd></div>
              <div><dt>分类</dt><dd>${esc(f.category)}</dd></div>
              <div><dt>入库</dt><dd>${fmtDate(f.added)}</dd></div>
              <div><dt>版本</dt><dd>${f.editions.length} 个</dd></div>
              <div><dt>语言</dt><dd>原声 · 简中</dd></div>
              <div><dt>最后修改</dt><dd>11.29 22:14</dd></div>
            </dl>
          </section>
          <section class="panel-block">
            <h3>${icon("bookmark", "ic-12")} 在收藏夹里</h3>
            <div class="tag-row">
              ${collections.filter((c) => c.films.includes(f.id)).map((c) => `<span class="badge badge-accent">${esc(c.name)}</span>`).join("") || '<span class="muted" style="font-size:11px">还没有放进收藏夹</span>'}
              <button class="chip" data-act="collect" data-id="${f.id}">+ 加入</button>
            </div>
          </section>
        </div>
      </div>
    </div>
  </div>`;
}

/* ---------- 系列 / 人物 ---------- */
function viewSeries(id) {
  renderTopbar("library");
  const s = seriesById(id) || series[0];
  const items = s.films.map(filmById);
  const next = items.find((f) => !f.seen) || items[0];
  view.innerHTML = `
  <div class="detail">
    <div class="detail-band"><img src="${filmById(s.films[0]).backdrop || filmById(s.films[0]).poster}" alt="" /></div>
    <div class="detail-inner">
      <div class="crumbs"><a href="#/library">片库</a>${icon("chevron-right", "ic-12")}<a href="#/library/series">系列</a>${icon("chevron-right", "ic-12")}<span>${esc(s.title)}</span></div>
      <div class="detail-head">
        <div class="detail-poster"><div class="pcard-art"><img src="${s.poster}" alt="" /></div></div>
        <div class="detail-info">
          <h1>${esc(s.title)}</h1>
          <div class="orig">COLLECTION · ${s.year}</div>
          <div class="meta-line"><span>${items.length} 部馆藏</span><i class="sep"></i><span>${esc(s.category)}</span><i class="sep"></i><span>${items.filter((f) => f.seen).length} 部已看</span></div>
          <p class="syn">${esc(s.description)}</p>
          <div class="detail-actions">
            <a class="btn btn-primary" href="#/player/${next.id}">${icon("play", "ic-12")} ${items.some((f) => f.progress) ? "继续这个系列" : "从头开始"}</a>
            <span class="btn btn-ghost">续播定位到《${esc(next.title)}》</span>
          </div>
        </div>
        <aside class="detail-side mat mat-panel">
          <h3>系列进度</h3>
          <div class="meter" style="height:5px"><i style="width:${(items.filter((f) => f.seen).length / items.length) * 100}%"></i></div>
          <div class="row" style="justify-content:space-between;margin-top:8px;font-size:11px;color:var(--text-3)">
            <span>已看 ${items.filter((f) => f.seen).length} / ${items.length}</span><span class="num">${Math.round((items.filter((f) => f.seen).length / items.length) * 100)}%</span>
          </div>
          <div class="file-block">
            <div>排序</div><code>按上映顺序 · 不可拖拽</code>
            <div>下一部</div><code>${esc(next.title)}</code>
          </div>
        </aside>
      </div>
      <div class="detail-cols">
        <section class="panel-block">
          <h3>${icon("list", "ic-12")} 系列内作品</h3>
          <div class="row-list">
            ${items.map((f, i) => `
              <a class="row-item" href="#/film/${f.id}" style="grid-template-columns:26px 34px minmax(0,1fr) 80px 72px">
                <span class="num" style="color:var(--text-4)">${String(i + 1).padStart(2, "0")}</span>
                <img src="${f.poster}" alt="" />
                <span class="ellipsis strong" style="color:var(--text-1)">${esc(f.title)}<em style="font-style:normal;color:var(--text-4);font-size:10px;margin-left:8px">${f.year}</em></span>
                <span>${f.progress ? "看到 " + f.progress.at : f.seen ? "已看" : "未看"}</span>
                <span class="num">★ ${f.rating}</span>
              </a>`).join("")}
          </div>
        </section>
        <aside class="panel-block">
          <h3>${icon("info", "ic-12")} 系列说明</h3>
          <p class="dim" style="font-size:12px;line-height:1.75">${esc(s.description)}</p>
          <div class="file-block"><div>成员维护</div><code>管理端 · 系列 → 排序与成员</code></div>
        </aside>
      </div>
    </div>
  </div>`;
}

function viewPerson(id) {
  renderTopbar("library");
  const p = personById(id) || people[0];
  const works = personFilms(p.id);
  view.innerHTML = `
  <div style="display:grid;gap:18px">
    <div class="row" style="gap:16px;align-items:flex-end">
      <img src="../assets/media/person-${p.id}-2x.webp" alt="" style="width:96px;height:96px;border-radius:50%;object-fit:cover;border:1px solid var(--line-2);box-shadow:0 20px 40px -20px #000" />
      <div style="display:grid;gap:4px">
        <span class="eyebrow">演员</span>
        <h1 style="font-size:var(--fs-28)">${esc(p.name)}</h1>
        <span class="muted" style="font-size:12px;letter-spacing:0.04em">${esc(p.en)}</span>
      </div>
      <span class="spacer"></span>
      <div class="row">
        <span class="badge badge-ice">馆藏 ${works.length} 部</span>
        <button class="btn btn-sm" data-act="toast" data-text="已收藏该演员">${icon("heart", "ic-12")} 收藏</button>
      </div>
    </div>
    <div class="section-head"><h2>参演作品</h2><span class="count">${works.length} 部</span><a class="more" href="#/library/people">全部演员 ${icon("arrow-right", "ic-12")}</a></div>
    ${works.length ? `<div class="poster-grid">${works.map(posterCard).join("")}</div>` : `<div class="empty">${icon("film", "ic-20")}<div>暂未关联片库作品<br /><span style="font-size:11px">可在管理端的人物页整理关联</span></div></div>`}
  </div>`;
}

/* ---------- 收藏 ---------- */
function viewCollections() {
  renderTopbar("collections");
  const favFilms = films.filter((f) => state.favs.has(f.id));
  const favPeople = people.filter((p) => p.favorite);
  view.innerHTML = `
  <div class="lib-head"><h1>收藏</h1><span class="sub">喜欢是快速标记，收藏夹是整理后的片单</span></div>
  <div class="col-tabs seg" style="margin-bottom:18px">
    <button aria-selected="true">喜欢的影片 · ${favFilms.length}</button>
    <button>喜欢的演员 · ${favPeople.length}</button>
    <button>收藏夹 · ${collections.length}</button>
  </div>
  <div class="col-grid">
    ${collections.map((c) => `
      <article class="col-card" draggable="true" data-col="${c.id}">
        <div class="col-covers">${c.films.slice(0, 3).map((id) => `<img src="${filmById(id).poster}" alt="" />`).join("")}</div>
        <strong>${esc(c.name)}</strong>
        <p class="ellipsis">${esc(c.description)}</p>
        <div class="row"><span>${c.films.length} 部</span><span class="spacer"></span><span class="badge">${c.pinned ? "置顶" : "片单"}</span><span class="col-grip" aria-hidden="true">${icon("grip", "ic-12")}</span></div>
      </article>`).join("")}
    <button class="col-card new-col" style="display:grid;place-items:center;color:var(--text-3)" data-act="toast" data-text="新建收藏夹">
      <span style="display:grid;gap:6px;place-items:center">${icon("plus", "ic-20")}<span style="font-size:12px">新建收藏夹</span></span>
    </button>
  </div>
  <div class="section-head"><h2>喜欢的影片</h2><span class="count">${favFilms.length} 部</span></div>
  <div class="poster-grid">${favFilms.slice(0, 12).map(posterCard).join("")}</div>
  <div class="section-head"><h2>喜欢的演员</h2><span class="count">${favPeople.length} 位</span></div>
  <div class="actor-grid" style="grid-template-columns:repeat(7,minmax(0,1fr))">
    ${favPeople.map((p) => `<a class="actor-card" href="#/person/${p.id}"><img src="../assets/media/person-${p.id}-2x.webp" alt="" /><strong>${esc(p.name)}</strong><span>${personFilms(p.id).length} 部作品</span></a>`).join("")}
  </div>`;
}

/* ---------- 播放器 ---------- */
function viewPlayer(id) {
  const f = filmById(id);
  if (!f) return go("/library");
  renderTopbar("library");
  body.classList.add("playing");
  state.player = {
    id: f.id,
    pct: f.progress?.pct ?? 0,
    playing: true,
    edition: f.editions[0].id,
    subtitle: f.subtitles[0],
    muted: false,
  };
  const total = f.runtime * 60;
  const now = Math.round((total * state.player.pct) / 100);
  const stamp = (s) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const queue = (f.series ? seriesById(f.series).films : films.slice(0, 4).map((x) => x.id)).map(filmById);
  view.innerHTML = `
  <div class="player">
    <div class="player-stage" style="background-image:url('${f.backdrop || f.poster}')"></div>
    <header class="p-top mat mat-chrome">
      <button class="icon-btn" data-act="back" aria-label="返回">${icon("arrow-left", "ic-18")}</button>
      <div class="title"><strong>${esc(f.title)}</strong><span id="p-meta">${esc(f.original)} · ${f.year} · ${esc(f.editions[0].label)}</span></div>
      <span class="badge badge-accent" style="margin-left:6px">继续播放</span>
      <span class="spacer"></span>
      <button class="btn btn-sm" id="p-quality">${icon("monitor", "ic-12")} ${esc(f.editions[0].label)}</button>
      <button class="icon-btn" id="p-sub" aria-label="字幕">${icon("subtitles", "ic-18")}</button>
      <button class="icon-btn" data-act="toast" data-text="投屏到客厅">${icon("cast", "ic-18")}</button>
    </header>

    <aside class="p-queue mat mat-panel" id="queue">
      <h4>播放队列 · ${queue.length}</h4>
      ${queue.map((q) => `<a class="queue-item" href="#/player/${q.id}" ${q.id === f.id ? 'aria-current="true"' : ""}><img src="${q.backdrop || q.poster}" alt="" /><span class="ellipsis">${esc(q.title)}</span></a>`).join("")}
    </aside>

    <div class="p-controls mat mat-sheet">
      <div class="p-seek" id="seek">
        <div class="track">
          <div class="buffered"></div>
          <div class="fill" id="fill" style="width:${state.player.pct}%"></div>
          <div class="chapters"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        </div>
      </div>
      <div class="p-row">
        <button class="p-play" id="toggle" aria-label="暂停">${icon("pause", "ic-18")}</button>
        <span class="time"><b id="now">${stamp(now)}</b> / ${stamp(total)}</span>
        <span class="badge badge-ice" id="p-hdr">HEVC · ${esc(f.editions[0].hdr)}</span>
        <span class="spacer"></span>
        <button class="p-btn" id="p-sub-2" aria-label="字幕">${icon("subtitles", "ic-18")}</button>
        <button class="p-btn" id="p-mute" aria-label="静音">${icon("volume", "ic-18")}</button>
        <button class="p-btn" data-act="queue" aria-label="队列">${icon("queue", "ic-18")}</button>
        <button class="p-btn" id="p-full" aria-label="全屏">${icon("maximize", "ic-18")}</button>
      </div>
    </div>
  </div>`;

  const playerRoot = document.querySelector(".player");
  const fill = document.getElementById("fill");
  const nowEl = document.getElementById("now");
  const toggle = document.getElementById("toggle");
  const seek = document.getElementById("seek");
  const stage = playerRoot.querySelector(".player-stage");
  const quality = document.getElementById("p-quality");
  const muteBtn = document.getElementById("p-mute");

  const edition = () => f.editions.find((e) => e.id === state.player.edition) || f.editions[0];
  const paintQuality = () => {
    if (quality) quality.innerHTML = `${icon("monitor", "ic-12")} ${esc(edition().label)}`;
  };
  const paintPct = () => {
    fill.style.width = state.player.pct + "%";
    nowEl.textContent = stamp(Math.round((total * state.player.pct) / 100));
  };
  const setPct = (pct) => {
    state.player.pct = Math.max(0, Math.min(100, pct));
    paintPct();
  };
  const togglePlay = () => {
    state.player.playing = !state.player.playing;
    toggle.innerHTML = icon(state.player.playing ? "pause" : "play", "ic-18");
    toggle.setAttribute("aria-label", state.player.playing ? "暂停" : "播放");
  };

  state.timer = setInterval(() => {
    if (!state.player?.playing) return;
    state.player.pct = Math.min(100, state.player.pct + 0.06);
    paintPct();
  }, 500);

  toggle.addEventListener("click", togglePlay);
  stage.addEventListener("click", togglePlay);

  // 进度条可点可拖
  let dragging = false;
  const seekTo = (clientX) => {
    const box = seek.getBoundingClientRect();
    setPct(((clientX - box.left) / box.width) * 100);
  };
  seek.addEventListener("pointerdown", (event) => {
    dragging = true;
    seek.setPointerCapture(event.pointerId);
    seekTo(event.clientX);
  });
  seek.addEventListener("pointermove", (event) => {
    if (dragging) seekTo(event.clientX);
  });
  seek.addEventListener("pointerup", () => {
    dragging = false;
  });

  quality?.addEventListener("click", () => {
    menu(
      quality,
      f.editions
        .map(
          (e) => `<div class="menu-item" data-act="set-quality" data-ed="${e.id}" aria-checked="${e.id === state.player.edition}">${esc(e.label)} · ${esc(e.hdr)}</div>`,
        )
        .join(""),
      { align: "end", width: "240px" },
    );
  });

  const openSubs = (trigger) =>
    menu(
      trigger,
      f.subtitles
        .map((s) => `<div class="menu-item" data-act="set-sub" data-sub="${esc(s)}" aria-checked="${s === state.player.subtitle}">${esc(s)}</div>`)
        .join(""),
      { align: "end", width: "150px" },
    );
  document.getElementById("p-sub")?.addEventListener("click", (e) => openSubs(e.currentTarget));
  document.getElementById("p-sub-2")?.addEventListener("click", (e) => openSubs(e.currentTarget));

  muteBtn?.addEventListener("click", () => {
    state.player.muted = !state.player.muted;
    muteBtn.innerHTML = icon(state.player.muted ? "volume-off" : "volume", "ic-18");
    toast(state.player.muted ? "已静音" : "已取消静音");
  });

  document.getElementById("p-full")?.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else playerRoot.requestFullscreen?.();
  });

  // 键盘：空格/K 播放暂停，左右 10%，F 全屏，M 静音
  const onKey = (event) => {
    if (event.target.closest?.("input, textarea, [contenteditable]")) return;
    const key = event.key.toLowerCase();
    if (event.code === "Space" || key === "k") {
      event.preventDefault();
      togglePlay();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setPct(state.player.pct + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setPct(state.player.pct - 1);
    } else if (key === "f") {
      if (document.fullscreenElement) document.exitFullscreen?.();
      else playerRoot.requestFullscreen?.();
    } else if (key === "m") {
      muteBtn?.click();
    }
  };
  document.addEventListener("keydown", onKey);
  playerKeyCleanup = () => document.removeEventListener("keydown", onKey);

  paintQuality();
  initPlayerIdle(playerRoot);
}

/* ---------- 搜索 ---------- */
let cmd = null;
function openCmdk() {
  if (cmd) return;
  cmd = document.createElement("div");
  cmd.className = "cmdk";
  cmd.innerHTML = `
    <div class="cmdk-panel mat mat-sheet">
      <div class="cmdk-input">${icon("search", "ic-18")}<input id="cmd-q" placeholder="搜索影片、演员、系列…" aria-label="搜索" /><kbd class="kbd">Esc</kbd></div>
      <div class="cmdk-body" id="cmd-body"></div>
      <div class="cmdk-foot"><span>↑↓ 选择</span><span>↵ 打开</span><span>⌘K 关闭</span><span class="spacer"></span><span>${films.length} 部影片 · ${people.length} 位人物</span></div>
    </div>`;
  document.body.append(cmd);
  const input = document.getElementById("cmd-q");
  const paint = (q = "") => {
    const kw = q.trim().toLowerCase();
    const match = (s) => !kw || s.toLowerCase().includes(kw);
    const fs = films.filter((f) => match(f.title + f.original)).slice(0, 5);
    const ps = people.filter((p) => match(p.name + p.en)).slice(0, 3);
    const ss = series.filter((s) => match(s.title)).slice(0, 2);
    document.getElementById("cmd-body").innerHTML = `
      ${fs.length ? `<div class="cmdk-group">影片</div>${fs.map((f) => `<a class="cmdk-item" href="#/film/${f.id}" data-cmd><img src="${f.poster}" alt="" /><span class="t"><b>${esc(f.title)}</b><span>${f.year} · ${esc(f.category)} · ${f.editions[0].label}</span></span><span class="go">${icon("arrow-up-right", "ic-12")}</span></a>`).join("")}` : ""}
      ${ps.length ? `<div class="cmdk-group">演员</div>${ps.map((p) => `<a class="cmdk-item" href="#/person/${p.id}" data-cmd><img src="../assets/media/person-${p.id}-2x.webp" alt="" style="border-radius:50%" /><span class="t"><b>${esc(p.name)}</b><span>${esc(p.en)} · ${personFilms(p.id).length} 部</span></span></a>`).join("")}` : ""}
      ${ss.length ? `<div class="cmdk-group">系列</div>${ss.map((s) => `<a class="cmdk-item" href="#/series/${s.id}" data-cmd><img src="${s.poster}" alt="" /><span class="t"><b>${esc(s.title)}</b><span>${s.films.length} 部馆藏</span></span></a>`).join("")}` : ""}
      ${!fs.length && !ps.length && !ss.length ? `<div class="empty" style="border:0">没有匹配结果</div>` : ""}`;
  };
  paint();
  input.addEventListener("input", () => paint(input.value));
  input.focus();
  const close = () => {
    cmd.remove();
    cmd = null;
    document.removeEventListener("keydown", onKey);
  };
  const onKey = (e) => {
    if (e.key === "Escape") close();
    if (e.key === "Enter") {
      const first = document.querySelector("[data-cmd]");
      if (first) {
        location.hash = first.getAttribute("href");
        close();
      }
    }
    if (e.key === "Tab") {
      const items = [...cmd.querySelectorAll("a[href], input, button")].filter(
        (el) => el.offsetParent !== null,
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  document.addEventListener("keydown", onKey);
  cmd.addEventListener("click", (e) => {
    if (e.target === cmd || e.target.closest("[data-cmd]")) close();
  });
}

/* ---------- 交互 ---------- */
const sortMenu = `
  <div class="menu-item" data-act="set-sort" data-value="添加时间" aria-checked="true">添加时间</div>
  <div class="menu-item" data-act="set-sort" data-value="发行年份">发行年份</div>
  <div class="menu-item" data-act="set-sort" data-value="我的评分">我的评分</div>
  <div class="menu-item" data-act="set-sort" data-value="片名">片名</div>
  <div class="menu-sep"></div>
  <div class="menu-item" data-act="set-dir" data-value="desc">降序 ↓</div>
  <div class="menu-item" data-act="set-dir" data-value="asc">升序 ↑</div>`;

const filterMenu = `
  <div style="padding:8px 9px 4px;font-size:10px;letter-spacing:.12em;color:var(--text-4)">观看状态</div>
  <div class="menu-item" data-act="set-seen" data-value="全部">全部</div>
  <div class="menu-item" data-act="set-seen" data-value="未看">未看</div>
  <div class="menu-item" data-act="set-seen" data-value="已看">已看</div>
  <div class="menu-sep"></div>
  <div style="padding:8px 9px 4px;font-size:10px;letter-spacing:.12em;color:var(--text-4)">我的评分</div>
  <div class="menu-item" data-act="set-rating" data-value="全部">全部</div>
  <div class="menu-item" data-act="set-rating" data-value="5">5 星</div>
  <div class="menu-item" data-act="set-rating" data-value="4">4 星</div>
  <div class="menu-item" data-act="set-rating" data-value="3">3 星</div>
  <div class="menu-sep"></div>
  <div class="menu-item" data-act="reset">清除筛选</div>`;

/* 收藏夹拖拽排序 */
let dragId = null;
view.addEventListener("dragstart", (event) => {
  const card = event.target.closest("[data-col]");
  if (!card) return;
  dragId = card.dataset.col;
  card.classList.add("dragging");
  event.dataTransfer.effectAllowed = "move";
});
view.addEventListener("dragend", () => {
  dragId = null;
  view.querySelectorAll(".col-card.dragging").forEach((el) => el.classList.remove("dragging"));
});
view.addEventListener("dragover", (event) => {
  if (!dragId) return;
  if (event.target.closest("[data-col]")) event.preventDefault();
});
view.addEventListener("drop", (event) => {
  const card = event.target.closest("[data-col]");
  if (!dragId || !card) return;
  event.preventDefault();
  const from = collections.findIndex((c) => c.id === dragId);
  const to = collections.findIndex((c) => c.id === card.dataset.col);
  if (from < 0 || to < 0 || from === to) return;
  const [moved] = collections.splice(from, 1);
  collections.splice(to, 0, moved);
  dragId = null;
  render();
  toast("收藏夹顺序已更新");
});

document.addEventListener("click", (event) => {
  const el = event.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act;
  if (act === "fav") {
    event.stopPropagation();
    const id = el.dataset.id;
    if (state.favs.has(id)) state.favs.delete(id);
    else state.favs.add(id);
    el.setAttribute("aria-pressed", state.favs.has(id));
    toast(state.favs.has(id) ? "已加入喜欢的影片" : "已取消喜欢");
    if (location.hash.includes("collections")) render();
    return;
  }
  if (act === "play") {
    event.stopPropagation();
    go("/player/" + el.dataset.id);
    return;
  }
  if (act === "film") {
    go("/film/" + el.dataset.id);
    return;
  }
  if (act === "cmdk") return openCmdk();
  if (act === "set-quality") {
    if (state.player) {
      state.player.edition = el.dataset.ed;
      const film = filmById(state.player.id);
      const ed = film.editions.find((e) => e.id === el.dataset.ed);
      const btn = document.getElementById("p-quality");
      if (btn && ed) btn.innerHTML = `${icon("monitor", "ic-12")} ${esc(ed.label)}`;
      const meta = document.getElementById("p-meta");
      if (meta) meta.textContent = `${film.original} · ${film.year} · ${ed?.label ?? ""}`;
      const hdr = document.getElementById("p-hdr");
      if (hdr && ed) hdr.textContent = `HEVC · ${ed.hdr}`;
      toast(`已切换到 ${ed?.label ?? ""}`);
    }
    closeMenu();
    return;
  }
  if (act === "set-sub") {
    if (state.player) state.player.subtitle = el.dataset.sub;
    toast("字幕：" + el.dataset.sub);
    closeMenu();
    return;
  }
  if (act === "collect") {
    event.stopPropagation();
    openCollector(el.dataset.id);
    return;
  }
  if (act === "collect-close") {
    state.collector = null;
    paintCollector();
    return;
  }
  if (act === "collect-toggle") {
    const id = el.dataset.id;
    if (state.collector.selected.has(id)) state.collector.selected.delete(id);
    else state.collector.selected.add(id);
    paintCollector();
    return;
  }
  if (act === "collect-create") {
    const input = document.getElementById("collector-name");
    const name = input?.value.trim();
    if (!name) {
      input?.focus();
      return;
    }
    const id = "c" + Date.now().toString(36);
    collections.push({ id, name, description: "新建的收藏夹", films: [state.collector.filmId] });
    state.collector.selected.add(id);
    paintCollector();
    return;
  }
  if (act === "collect-save") {
    const filmId = state.collector.filmId;
    let changed = 0;
    for (const col of collections) {
      const has = col.films.includes(filmId);
      const want = state.collector.selected.has(col.id);
      if (want && !has) {
        col.films.push(filmId);
        changed++;
      } else if (!want && has) {
        col.films = col.films.filter((id) => id !== filmId);
        changed++;
      }
    }
    state.collector = null;
    paintCollector();
    render();
    toast(changed ? `已更新 ${changed} 个收藏夹` : "收藏夹没有变化");
    return;
  }
  if (act === "retry") {
    state.forced = null;
    toast("已重新加载");
    return render();
  }
  if (act === "cast") return toast("已连接客厅 Apple TV");
  if (act === "toast") return toast(el.dataset.text || "已完成");
  if (act === "sort") return menu(el, sortMenu, { align: "end", width: "180px" });
  if (act === "filter") return menu(el, filterMenu, { align: "end", width: "180px" });
  if (act === "set-sort") {
    state.sort = el.dataset.value;
    closeMenu();
    return render();
  }
  if (act === "set-dir") {
    state.dir = el.dataset.value;
    closeMenu();
    return render();
  }
  if (act === "set-seen") {
    state.seen = el.dataset.value;
    closeMenu();
    return render();
  }
  if (act === "set-rating") {
    state.rating = el.dataset.value;
    closeMenu();
    return render();
  }
  if (act === "reset") {
    state.seen = "全部";
    state.rating = "全部";
    state.category = "全部";
    closeMenu();
    return render();
  }
  if (act === "layout") {
    state.layout = el.dataset.mode;
    return render();
  }
  if (act === "cat") {
    state.category = el.dataset.cat;
    return render();
  }
  if (act === "edition") {
    state.editions[el.dataset.id] = el.dataset.ed;
    return render();
  }
  if (act === "queue") {
    document.getElementById("queue")?.toggleAttribute("data-open");
    return;
  }
  if (act === "back") {
    history.length > 1 ? history.back() : go("/library");
    return;
  }
});

let chord = null;
let chordTimer;
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && state.collector) {
    state.collector = null;
    paintCollector();
    return;
  }
  const typing = event.target.closest?.("input, textarea, select, [contenteditable]");
  if (!typing && event.key === "g") {
    chord = "g";
    clearTimeout(chordTimer);
    chordTimer = setTimeout(() => (chord = null), 900);
    return;
  }
  if (!typing && chord === "g") {
    const map = { d: "/discover", l: "/library", c: "/collections" };
    if (map[event.key]) {
      event.preventDefault();
      go(map[event.key]);
    }
    chord = null;
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openCmdk();
  }
  if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    openCmdk();
  }
});

/* ---------- 路由 ---------- */
let idleCleanup = null;
let playerKeyCleanup = null;
function initPlayerIdle(root) {
  let timer;
  const hide = () => {
    if (root.querySelector(".p-queue[data-open]")) return;
    root.classList.add("idle");
  };
  const show = () => {
    root.classList.remove("idle");
    clearTimeout(timer);
    timer = setTimeout(hide, 2600);
  };
  const onMove = () => show();
  const onKey = () => show();
  root.addEventListener("pointermove", onMove);
  root.addEventListener("pointerdown", onMove);
  window.addEventListener("keydown", onKey);
  show();
  idleCleanup = () => {
    clearTimeout(timer);
    root.removeEventListener("pointermove", onMove);
    root.removeEventListener("pointerdown", onMove);
    window.removeEventListener("keydown", onKey);
  };
}

function cleanup() {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
  idleCleanup?.();
  idleCleanup = null;
  playerKeyCleanup?.();
  playerKeyCleanup = null;
  state.player = null;
  body.classList.remove("playing");
}
let lastRoute = "";
function render() {
  cleanup();
  if (state.collector) {
    state.collector = null;
    paintCollector();
  }
  const { name, id } = parseHash();
  const routeKey = name + "/" + id;
  const changed = routeKey !== lastRoute;
  lastRoute = routeKey;
  const scroll = document.getElementById("scroll");
  if (name === "discover" || name === "") viewDiscover();
  else if (name === "library") viewLibrary(id === "people" ? "people" : id === "series" ? "series" : "films");
  else if (name === "film") viewFilm(id);
  else if (name === "series") viewSeries(id);
  else if (name === "person") viewPerson(id);
  else if (name === "collections") viewCollections();
  else if (name === "player") viewPlayer(id);
  else viewDiscover();
  if (name !== "player") window.scrollTo({ top: 0, behavior: "instant" });
  
  upgradeImages();
  // 播放器是整屏固定层：不能让它落在带 transform 的容器里
  if (name === "player") {
    view.classList.remove("view-enter");
  } else if (changed) {
    view.classList.remove("view-enter");
    void view.offsetWidth;
    view.classList.add("view-enter");
  }
}
window.addEventListener("hashchange", render);
render();
