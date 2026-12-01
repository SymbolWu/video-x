import { selectedEdition, editionSpec, playbackBadges, normalizeCollectionName, applyCollectionMembership } from "../assets/js/film-detail-model.js";
import { favoriteActors, toggleFavoriteActor, recentSeries, rememberSeries, isViewingHistoryUpdate } from "../assets/js/viewing-history.js";
import { all, sortOptions, freshBrowse, clearFilters, filterFields, selectFilms, browseRows } from "../web/library-model.js";
import {
  films, libraryFilms, people, series, collections, continueWatching, recentlyAdded, stats,
  filmById, personById, seriesById, personFilms, viewer,
} from "../assets/js/data.js";
import { icon, mountScene, parseHash, go, toast, esc, fmtDate, upgradeImages, setToastHost } from "../assets/js/ui.js";
import { applyTheme, themeSwatchesHTML } from "../assets/js/theme.js";
import { parseServerAddress } from "../assets/js/server-address.js";

mountScene();
setToastHost(document.getElementById("screen"));

const forcedParam = new URLSearchParams(location.search).get("state");
const scroll = document.getElementById("scroll");
scroll.addEventListener("animationend", () => scroll.classList.remove("view-enter"));
const tabbar = document.getElementById("tabbar");
const list = document.getElementById("list");
const state = {
  tab: "films",
  filters: freshBrowse("films"),
  libraryQueries: { films: "", people: "", series: "" },
  librarySearchOpen: false,
  covers: { films: "poster", series: "poster" },
  collectionDraft: null,
  sheet: null,
  gallery: null,
  edition: {},
  favs: new Set(films.filter((f) => f.favorite).map((f) => f.id)),
  playing: true,
  pct: 38,
  timer: null,
  tick: 0,
  forced: ["loading", "error"].includes(forcedParam) ? forcedParam : null,
  selecting: null,
};

const SCREENS = [
  ["discover", "发现", "首页"],
  ["library", "片库", "影片 / 演员 / 系列"],
  ["film/dune2", "影片详情", "版本、剧照与收藏"],
  ["player/dune2", "播放器", "玻璃控件"],
  ["collections", "收藏", "收藏夹与喜欢的影片"],
  ["profile", "我的", "片库统计与个人收藏"],
];

function statusbar() {
  return `
  <div class="statusbar">
    <span>9:41</span>
    <span class="icons">
      ${icon("wifi", "ic-12")}
      <svg class="ic ic-12" viewBox="0 0 24 24"><path d="M6 19V13M12 19V8M18 19V4"/></svg>
      <span class="battery"><i></i></span>
    </span>
  </div>`;
}

function tabbarHTML(active) {
  const items = [
    ["discover", "发现", "compass"],
    ["library", "片库", "grid"],
    ["collections", "收藏", "heart"],
    ["profile", "我的", "user"],
  ];
  return items.map(([key, label, ic]) => `<a href="#/${key}" ${active === key ? 'aria-current="page"' : ""}>${icon(ic)}${label}</a>`).join("");
}

const mPoster = (f, wide = false, origin, originId) => `
  <a class="m-card ${state.selecting?.has(f.id) ? "selected" : ""}" href="#/film/${f.id}${origin ? `?${origin}=${encodeURIComponent(originId)}` : ""}" data-film="${f.id}">
    <div class="art">
      ${coverArt(wide ? f.backdrop || f.poster : f.poster || f.backdrop, wide || !f.poster)}
      ${state.selecting ? `<span class="pick">${state.selecting.has(f.id) ? icon("check", "ic-12") : ""}</span>` : ""}
      <button class="fav" data-act="fav" data-id="${f.id}" aria-pressed="${state.favs.has(f.id)}" aria-label="喜欢">${icon("heart", "ic-12")}</button>
      ${f.progress ? `<div class="prog"><i style="width:${f.progress.pct}%"></i></div>` : ""}
    </div>
    <div class="nm">${esc(f.title)}</div>
    <div class="mt">${f.year} · ${esc(f.category)}${f.seen ? " · 已看" : ""}</div>
  </a>`;

/* ---------- 骨架与失败态 ---------- */
const skCards = (n = 9) => `
  <div class="m-grid">
    ${Array.from({ length: n }).map(() => `
      <div>
        <div class="sk" style="aspect-ratio:2/3;border-radius:10px"></div>
        <div class="sk sk-line" style="width:72%;margin-top:7px"></div>
        <div class="sk sk-line" style="width:44%;height:8px;margin-top:5px"></div>
      </div>`).join("")}
  </div>`;
const mError = (title, detail) => `
  <div class="state-error" style="margin:24px 0">
    ${icon("alert", "ic-20")}
    <strong>${title}</strong>
    <p>${detail}</p>
    <div class="row">
      <button class="btn btn-sm btn-primary" data-act="retry">重试</button>
      <a class="btn btn-sm" href="#/discover">回到发现</a>
    </div>
  </div>`;

/* ---------- 发现 ---------- */
const resumableFilms = () => continueWatching.map(filmById).filter((film) => film?.progress && film.progress.pct > 0 && film.progress.pct < 100);

function recentSeriesCard() {
  const recent = recentSeries();
  const featured = filmById(recent.films[0]);
  const watched = recent.films.filter((id) => filmById(id)?.seen).length;
  return `<a class="m-recent-series" href="#/series/${recent.id}">
      ${coverArt(featured.backdrop || featured.poster)}
      <div><small>最近浏览</small><strong>${esc(recent.title)}</strong><span>${recent.films.length} 部馆藏 · 已看 ${watched} 部</span></div>
      ${icon("chevron-right", "ic-18")}
    </a>`;
}

function recentActors() {
  return favoriteActors().slice(0, 5).map(personById).map((p) => `
      <a class="cast-p" href="#/person/${p.id}"><img src="../assets/media/person-${p.id}-2x.webp" alt="" /><span>${esc(p.name)}</span></a>`).join("");
}

function viewDiscover() {
  if (state.forced === "error") {
    return `<div class="m-page">${mError("片库读取失败", "连接媒体库超时。筛选与滚动位置已保留，可以原位重试。")}</div>`;
  }
  if (state.forced === "loading") {
    return `<div class="m-page">
      <div class="m-head"><h2>继续观看</h2></div>
      <div class="sk" style="height:150px;border-radius:18px"></div>
      <div class="m-head"><h2>最近添加</h2></div>
      ${skCards(9)}
    </div>`;
  }
  const cont = resumableFilms();
  return `
  <div class="m-top">
    <div class="hello"><span>私人影院 · 11 月 30 日</span><strong>晚上好</strong></div>
    <div class="acts">
      <button class="m-btn" data-act="toast" data-text="搜索片库">${icon("search", "ic-18")}</button>
      <a class="m-avatar" href="#/profile" aria-label="我的">${esc(viewer.displayName.slice(0, 1))}</a>
    </div>
  </div>
  <div class="m-page">
    <div class="m-head"><h2>继续观看</h2><span class="count" id="resume-count">1 / ${cont.length}</span><button class="m-btn" data-act="resume-step" data-step="-1" aria-label="上一部">${icon("chevron-left", "ic-12")}</button><button class="m-btn" data-act="resume-step" data-step="1" aria-label="下一部">${icon("chevron-right", "ic-12")}</button></div>
  </div>
  <div class="hero-strip" tabindex="0" aria-label="继续观看影片">
    ${cont.map((f) => `
      <a class="hero-card" href="#/player/${f.id}">
        <img src="${f.backdrop || f.poster}" alt="" />
        <span class="chip-play">${icon("play", "ic-12")}</span>
        <div class="txt">
          <h3>${esc(f.title)}</h3>
          <div class="sub">${esc(f.editions[0].label)} · 看到 ${f.progress.at}</div>
          <div class="meter"><i style="width:${f.progress.pct}%"></i></div>
          <div class="rowx"><span>剩余 ${f.progress.remain}</span><span>${f.progress.pct}%</span></div>
        </div>
      </a>`).join("")}
  </div>

  <div class="m-page">
    <div class="m-head"><h2>最近添加</h2><span class="count">${stats.films} 部</span><a href="#/library">片库 ${icon("chevron-right", "ic-12")}</a></div>
    <div class="m-grid">${recentlyAdded.slice(0, 9).map((film) => mPoster(film)).join("")}</div>

    <div class="m-head"><h2>沿着系列看</h2><a href="#/library/series">全部系列 ${icon("chevron-right", "ic-12")}</a></div>
    <div id="m-recent-series">${recentSeriesCard()}</div>
  </div>
  <div class="m-page">
    <div class="m-head"><h2>最近收藏的演员</h2><a href="#/library/people">全部 ${icon("chevron-right", "ic-12")}</a></div>
  </div>
  <div class="cast-rail m-discover-cast">
    ${recentActors()}
  </div>`;
}

/* ---------- 片库 ---------- */
const libraryYears = [...new Set(libraryFilms.map((film) => film.year).filter(Boolean))].sort((a, b) => b - a).map(String);
const viewLabels = { films: "影片", people: "演员", series: "系列" };

const normalizeSearch = (value) => value.normalize("NFKC").toLowerCase().trim();

function libraryItems(kind, filters) {
  const terms = normalizeSearch(state.libraryQueries[kind]).split(/\s+/).filter(Boolean);
  let rows;
  if (kind === "films") {
    rows = selectFilms(libraryFilms, filters, state.favs);
  } else if (kind === "series") {
    rows = series.map((entry) => ({ ...entry, count: entry.films.length }));
  } else {
    const favorites = new Set(favoriteActors());
    rows = people.filter((person) => filters.favorite === all || favorites.has(person.id) === (filters.favorite === "已收藏"))
      .map((person) => ({ ...person, count: personFilms(person.id).length }));
  }
  return browseRows(terms.length ? rows.filter((row) => {
    const names = normalizeSearch([row.title, row.original, row.name, row.en].filter(Boolean).join(" "));
    return terms.every((term) => names.includes(term));
  }) : rows, filters);
}

function libraryWithoutFilters() {
  return { ...clearFilters(state.filters, state.tab), category: all, gender: all };
}

function coverArt(src, fill = false) {
  if (!src) return `<span class="m-no-cover">${icon("film", "ic-18")}</span>`;
  return `${fill ? `<img class="m-cover-wash" src="${esc(src)}" alt="" loading="lazy">` : ""}
    <img class="m-cover-img" src="${esc(src)}" alt="" loading="lazy">`;
}

function seriesArt(entry, mode) {
  const wide = mode === "backdrop";
  const sources = entry.films.slice(0, 3).map(filmById).filter(Boolean);
  return `<div class="m-cover-stack ${wide ? "wide" : ""}" aria-hidden="true">
    ${sources.map((film) => {
      const image = wide ? film.backdrop : film.poster;
      return `<div>${coverArt(image || (wide ? film.poster : film.backdrop), !image)}</div>`;
    }).join("")}
  </div>`;
}

function libraryResults(kind, items) {
  const wide = state.covers[kind] === "backdrop";
  if (items.length) {
    const contents = kind === "people"
      ? items.map((p) => `<a class="m-card" href="#/person/${p.id}"><div class="art">${coverArt(`../assets/media/person-${p.id}-2x.webp`)}</div><div class="nm">${esc(p.name)}</div><div class="mt">${p.count} 部作品</div></a>`).join("")
      : kind === "series"
        ? items.map((entry) => `<a class="m-card" href="#/series/${entry.id}">${seriesArt(entry, state.covers.series)}<div class="nm">${esc(entry.title)}</div><div class="mt">${entry.count} 部馆藏</div></a>`).join("")
        : items.map((film) => mPoster(film, wide)).join("");
    return `<div class="m-grid ${wide ? "m-grid-wide" : ""}">${contents}</div>`;
  }
  if (!normalizeSearch(state.libraryQueries[kind])) {
    return `<div class="empty"><span>没有符合条件的${viewLabels[kind]}</span><button class="btn btn-sm" data-act="library-reset">清除筛选</button></div>`;
  }
  const blocked = libraryItems(kind, libraryWithoutFilters()).length > 0;
  return `<div class="empty m-search-empty">
    ${icon("search", "ic-20")}
    <span>${blocked ? "当前筛选下没有匹配的" : "没有找到匹配的"}${viewLabels[kind]}</span>
    <div class="m-search-empty-actions">
      <button class="btn btn-sm" data-act="library-clear-query">清除搜索</button>
      ${blocked ? '<button class="btn btn-sm" data-act="library-search-all">查看全部匹配</button>' : ""}
    </div>
  </div>`;
}

function viewLibrary(kind = "films") {
  if (state.tab !== kind) state.filters = { ...freshBrowse(kind), category: state.filters.category };
  state.tab = kind;
  if (state.forced === "error") return `<div class="m-page">${mError("片库读取失败", "连接媒体库超时。可以原位重试。")}</div>`;
  if (state.forced === "loading") return `<div class="m-page">${skCards(9)}</div>`;
  const cats = [all, "科幻", "动画", "剧情", "犯罪", "动作", "纪录片"];
  const items = libraryItems(kind, state.filters);
  const wide = state.covers[kind] === "backdrop";
  const applied = filterFields(kind, libraryYears).filter(([key]) => state.filters[key] !== freshBrowse(kind)[key]).length;
  const sort = sortOptions[kind].find(([key]) => key === state.filters.sort)[1];
  const query = state.libraryQueries[kind];
  const searchLabel = kind === "people" ? "搜索演员姓名" : `搜索${viewLabels[kind]}名称`;
  return `<div class="m-page">
    <div class="m-sticky">
      <div class="m-library-toolbar">
        <div class="m-library-browse" ${state.librarySearchOpen ? "hidden" : ""}>
          <nav class="m-tabs" aria-label="片库导航">
            ${Object.entries(viewLabels).map(([key, title]) => `<a href="#/library${key === "films" ? "" : "/" + key}" ${kind === key ? 'aria-current="page"' : ""}>${title}</a>`).join("")}
          </nav>
          <button class="m-library-search-toggle" type="button" data-act="library-open-search" aria-controls="m-library-search" aria-expanded="${state.librarySearchOpen}" aria-label="${searchLabel}${query.trim() ? "，当前关键词 " + esc(query.trim()) : ""}">
            ${icon("search", "ic-18")}<span ${query.trim() ? "" : "hidden"}>${esc(query.trim())}</span>
          </button>
        </div>
        <form class="m-library-search" id="m-library-search" role="search" aria-label="片库搜索" ${state.librarySearchOpen ? "" : "hidden"}>
          ${icon("search", "ic-18")}
          <input type="search" id="m-library-query" aria-label="${searchLabel}" placeholder="${searchLabel}" value="${esc(query)}" enterkeyhint="search" autocomplete="off">
          <button type="button" data-act="library-clear-query" aria-label="清除搜索关键词" ${query ? "" : "hidden"}>${icon("x", "ic-16")}</button>
          <button type="submit" class="m-library-search-done">完成</button>
        </form>
      </div>
      <div class="m-cats">${cats.map((c) => `<button class="chip" data-act="cat" data-cat="${c}" aria-pressed="${state.filters.category === c}">${c}</button>`).join("")}</div>
      <div class="m-sortrow">
        <span class="num" id="m-library-count" role="status">${items.length} 个结果</span><span class="spacer"></span>
        <button data-act="sheet" data-sheet="sort">${icon("sort", "ic-12")} ${sort} ${state.filters.direction === "asc" ? "↑" : "↓"}</button>
        ${kind === "series" ? "" : `<button data-act="sheet" data-sheet="filter">${icon("filter", "ic-12")} 筛选${applied ? " " + applied : ""}</button>`}
        ${kind === "people" ? "" : `<button data-act="cover" aria-label="切换为${wide ? "海报" : "横图"}布局">${icon("grid", "ic-12")} ${wide ? "海报" : "横图"}</button>`}
      </div>
    </div>
    <div id="m-library-results">${libraryResults(kind, items)}</div>
  </div>`;
}

function showLibrarySearch(open) {
  state.librarySearchOpen = open;
  const toolbar = scroll.querySelector(".m-library-toolbar");
  const trigger = toolbar.querySelector(".m-library-search-toggle");
  toolbar.querySelector(".m-library-browse").hidden = open;
  toolbar.querySelector(".m-library-search").hidden = !open;
  trigger.setAttribute("aria-expanded", String(open));
  (open ? toolbar.querySelector("#m-library-query") : trigger).focus({ preventScroll: true });
}

function applyLibraryQuery(input) {
  const kind = state.tab;
  if (state.libraryQueries[kind] === input.value) return;
  state.libraryQueries[kind] = input.value;
  input.form.querySelector('[data-act="library-clear-query"]').hidden = !input.value;
  const trigger = scroll.querySelector(".m-library-search-toggle");
  const label = trigger.querySelector("span");
  label.textContent = input.value.trim();
  label.hidden = !label.textContent;
  trigger.setAttribute("aria-label", input.getAttribute("aria-label") + (label.hidden ? "" : "，当前关键词 " + label.textContent));
  const items = libraryItems(kind, state.filters);
  scroll.querySelector("#m-library-count").textContent = `${items.length} 个结果`;
  const results = scroll.querySelector("#m-library-results");
  results.innerHTML = libraryResults(kind, items);
  upgradeImages(results);
  scroll.scrollTop = 0;
}

scroll.addEventListener("input", (event) => {
  if (event.target.id === "m-library-query" && !event.isComposing) applyLibraryQuery(event.target);
});
scroll.addEventListener("compositionend", ({ target }) => {
  if (target.id === "m-library-query") applyLibraryQuery(target);
});
scroll.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || event.isComposing || !event.target.closest("#m-library-search")) return;
  event.preventDefault();
  showLibrarySearch(false);
});
scroll.addEventListener("submit", (event) => {
  if (event.target.id !== "m-library-search") return;
  event.preventDefault();
  showLibrarySearch(false);
});

function viewSeries(id) {
  const entry = seriesById(id);
  if (!entry) return viewLibrary("series");
  rememberSeries(id);
  const films = entry.films.map(filmById).filter(Boolean);
  return `<div class="m-page">
    <a class="btn btn-sm" href="#/library/series">${icon("chevron-left", "ic-12")} 返回系列</a>
    <div class="m-folder-head">${seriesArt(entry, "backdrop")}<div><h1>${esc(entry.title)}</h1><p>${films.length} 部馆藏 · ${esc(entry.year)}</p></div></div>
    <div class="m-grid">${films.map((film) => mPoster(film, false, "series", id)).join("")}</div>
  </div>`;
}

/* ---------- 详情 ---------- */
function filmBadges(film, edition) {
  return playbackBadges(film, edition).map((badge) => `<span class="badge">${esc(badge)}</span>`).join("") +
    (film.supportsChinese === true ? '<span class="badge badge-ice">支持中文</span>' : "");
}

function filmVersionFile(edition) {
  return `<code>${esc(edition.file)}</code>
    <div><span class="badge badge-mint">${icon("check", "ic-12")} 可播</span><span>${esc(edition.size)} · ${esc(edition.audio)}</span></div>`;
}

function filmMembership(id) {
  const folders = collections.filter((folder) => folder.films.includes(id));
  return folders.map((folder) => `<a class="chip" href="#/collections/${encodeURIComponent(folder.id)}">${esc(folder.name)}</a>`).join("") ||
    '<span>还没有放进收藏夹</span>';
}

function viewFilm(id) {
  const film = filmById(id);
  if (!film) return viewLibrary("films");
  const { query } = parseHash();
  const folder = query.get("collection");
  const seriesOrigin = query.get("series");
  const back = folder ? `#/collections/${encodeURIComponent(folder)}` : seriesOrigin ? `#/series/${encodeURIComponent(seriesOrigin)}` : "#/library";
  const player = `#/player/${film.id}${query.size ? "?" + query : ""}`;
  const edition = selectedEdition(film, state.edition[film.id]);
  const liked = state.favs.has(film.id);
  const cast = film.cast.map(personById).filter(Boolean);
  const series = film.series ? seriesById(film.series) : null;
  const artwork = film.backdrop || film.poster;
  return `
  <article class="m-film-detail">
    <div class="detail-hero">
      ${artwork ? `<img src="${esc(artwork)}" alt="" />` : ""}
      <a class="m-btn detail-back" href="${back}" aria-label="返回">${icon("arrow-left", "ic-18")}</a>
    </div>
    <div class="m-page detail-body">
      <header class="detail-title-row">
        <div class="d-poster">${coverArt(film.poster || film.backdrop, !film.poster)}</div>
        <div class="d-title">
          <h1>${esc(film.title)}</h1>
          ${film.original ? `<p class="orig">${esc(film.original)}</p>` : ""}
          <div class="d-meta">
            <span>${film.year}</span><span>${Math.floor(film.runtime / 60)} 小时 ${film.runtime % 60} 分</span>
            <span>${esc(film.category)}</span>
            ${film.rating == null ? "<span>未评分</span>" : `<span class="d-rating">★ ${film.rating}</span>`}
            <span data-watch-status>${film.seen ? "已看" : "未看"}</span>
          </div>
        </div>
      </header>

      <div class="d-actions">
        <a class="play-cta" href="${player}">${icon("play", "ic-18")} ${film.progress ? "继续播放 · " + film.progress.at : "从头播放"}</a>
        <button class="d-action" data-act="fav" data-id="${film.id}" aria-pressed="${liked}" aria-label="喜欢">${icon("heart", "ic-16")} <span data-favorite-label>${liked ? "已喜欢" : "喜欢"}</span></button>
        <button class="d-action" data-act="collect" data-id="${film.id}">${icon("bookmark", "ic-16")} 加入收藏夹</button>
        <button class="d-action" data-act="watch-toggle" data-id="${film.id}" aria-pressed="${film.seen}">${icon("check", "ic-16")} <span>${film.seen ? "已看过" : "标记已看"}</span></button>
      </div>
      <div class="d-tags">${filmBadges(film, edition)}</div>
      ${film.synopsis ? `<p class="d-syn">${esc(film.synopsis)}</p>` : ""}

      <section class="d-section d-versions mat mat-panel" aria-labelledby="m-film-versions">
        <h2 id="m-film-versions">${icon("monitor", "ic-16")} 播放版本 <span>${film.editions.length} 个</span></h2>
        <div class="d-version-list">
          ${film.editions.map((item) => `
            <button type="button" class="edition-row" data-act="film-edition" data-id="${film.id}" data-ed="${item.id}" aria-pressed="${item.id === edition.id}">
              <span class="radio" aria-hidden="true"></span>
              <span class="d-version-title"><strong>${esc(item.label)}</strong><small>${esc(editionSpec(item))}</small></span>
              ${icon("check", "ic-16")}
            </button>`).join("")}
        </div>
        <div class="d-version-file" aria-live="polite">${filmVersionFile(edition)}</div>
      </section>

      ${film.stills?.length ? `<section class="d-section d-stills">
        <h2>剧照 <span>${film.stills.length} 张</span></h2>
        <div class="d-still-strip">
          ${film.stills.map((src, index) => `<button type="button" data-act="film-still" data-id="${film.id}" data-index="${index}" aria-label="查看剧照 ${index + 1}"><img src="${esc(src)}" alt="" loading="lazy" decoding="async" /></button>`).join("")}
        </div>
      </section>` : ""}

      ${cast.length ? `<section class="d-section">
        <h2>${icon("users", "ic-16")} 演员 <span>${cast.length} 位</span></h2>
        <div class="cast-rail">
          ${cast.map((p) => `<a class="cast-p" href="#/person/${p.id}"><img src="../assets/media/person-${p.id}-2x.webp" alt="" /><span>${esc(p.name)}</span></a>`).join("")}
        </div>
      </section>` : ""}

      <section class="d-section d-collections">
        <h2>${icon("bookmark", "ic-16")} 在收藏夹里 <button type="button" class="d-add-folder" aria-label="添加到收藏夹" data-act="collect" data-id="${film.id}">${icon("plus", "ic-12")} 加入</button></h2>
        <div class="d-membership" aria-live="polite">${filmMembership(film.id)}</div>
      </section>

      ${series ? `<section class="d-section">
        <h2>${icon("layers", "ic-16")} 所属系列</h2>
        <a class="d-series-link" href="#/series/${series.id}">
          ${seriesArt(series, "backdrop")}
          <span><strong>${esc(series.title)}</strong><small>${series.films.length} 部馆藏 · ${esc(series.year)}</small></span>
          ${icon("chevron-right", "ic-16")}
        </a>
      </section>` : ""}

      <section class="d-section">
        <h2>${icon("info", "ic-16")} 资料</h2>
        <dl class="d-facts">
          <div><dt>导演</dt><dd>${esc(film.director)}</dd></div>
          <div><dt>分类</dt><dd>${esc(film.category)}</dd></div>
          <div><dt>入库</dt><dd>${fmtDate(film.added)}</dd></div>
        </dl>
      </section>
    </div>
  </article>`;
}

/* ---------- 播放器 ---------- */
const playerEditionText = (edition) => esc([edition.label, edition.hdr].filter(Boolean).join(" · "));

function viewPlayer(id) {
  const f = filmById(id) || films[0];
  state.playing = true;
  state.pct = f.progress?.pct ?? 0;
  const edition = selectedEdition(f, state.edition[f.id]);
  const { query } = parseHash();
  const back = `#/film/${f.id}${query.size ? "?" + query : ""}`;
  const total = f.runtime * 60;
  const stamp = (s) => {
    const v = Math.max(0, Math.floor(s));
    return `${Math.floor(v / 3600)}:${String(Math.floor((v % 3600) / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`;
  };
  const now = Math.round((total * state.pct) / 100);
  return `
  <div class="m-player">
    <div class="stage-img" style="background-image:url('${f.backdrop || f.poster}')"></div>
    <div class="m-player-top" style="position:absolute;top:0;left:0;right:0">
      <a class="m-btn" href="${back}" aria-label="返回">${icon("arrow-left", "ic-18")}</a>
      <div class="t"><strong>${esc(f.title)}</strong><span data-player-edition>${playerEditionText(edition)}</span></div>
      <span style="flex:1"></span>
      <button class="m-btn" data-act="toast" data-text="投屏到客厅">${icon("cast", "ic-18")}</button>
    </div>
    <div class="m-center">
      <button id="m-toggle" aria-label="${state.playing ? "暂停" : "播放"}">${icon(state.playing ? "pause" : "play", "ic-24")}</button>
    </div>
    <div class="m-controls mat mat-sheet">
      <div class="m-seek"><div class="track"><div class="fill" id="m-fill" style="width:${state.pct}%"></div></div></div>
      <div class="m-crow">
        <span class="tm"><b id="m-now">${stamp(now)}</b> / ${stamp(total)}</span>
        <span class="badge badge-ice" data-player-quality>${esc(edition.label)}</span>
        <span style="flex:1"></span>
        <button class="m-btn" style="width:28px;height:28px" data-act="sheet" data-sheet="versions" aria-label="版本">${icon("sliders", "ic-16")}</button>
        <button class="m-btn" style="width:28px;height:28px" data-act="toast" data-text="字幕：简中" aria-label="字幕">${icon("subtitles", "ic-16")}</button>
        <button class="m-btn" style="width:28px;height:28px" data-act="toast" data-text="全屏" aria-label="全屏">${icon("maximize", "ic-16")}</button>
      </div>
    </div>
  </div>`;
}

/* ---------- 收藏 ---------- */
function folderCovers(entry) {
  const films = entry.films.map(filmById).filter(Boolean);
  const first = films.find((film) => film.poster || film.backdrop);
  const wide = entry.coverPreview === "backdrop"
    ? films.find((film) => film.backdrop)?.backdrop
    : first && !first.poster ? first.backdrop : null;
  const covers = wide ? [{ backdrop: wide }] : films.filter((film) => film.poster || film.backdrop).slice(0, 3);
  const tiles = covers.map(({ poster, backdrop }) => `<span>${coverArt(poster || backdrop, !poster || covers.length < 3)}</span>`).join("");
  return `<span class="m-folder-covers" style="--covers:${covers.length || 1}" aria-hidden="true">${tiles || `<span>${coverArt(null)}</span>`}</span>`;
}

function viewCollections(tab) {
  const folder = collections.find((entry) => encodeURIComponent(entry.id) === tab);
  if (folder) {
    const members = folder.films.map(filmById).filter(Boolean);
    return `<div class="m-page">
      <a class="btn btn-sm" href="#/collections">${icon("chevron-left", "ic-12")} 返回收藏夹</a>
      <header class="m-folder-head">${folderCovers(folder)}<div><h1>${esc(folder.name)}</h1>${folder.description ? `<p>${esc(folder.description)}</p>` : ""}<p>${members.length} 部影片</p></div></header>
      ${members.length ? `<div class="m-grid">${members.map((film) => mPoster(film, false, "collection", folder.id)).join("")}</div>` : '<div class="empty">这个收藏夹还没有影片 <a class="btn btn-sm" href="#/library">浏览片库</a></div>'}
    </div>`;
  }
  const likes = tab === "likes";
  const liked = libraryFilms.filter((film) => state.favs.has(film.id));
  return `<div class="m-top"><div class="hello"><strong>收藏</strong></div>
    ${likes ? "" : '<div class="acts"><button class="btn btn-sm" data-act="sheet" data-sheet="new-folder">新建收藏夹</button></div>'}
  </div>
  <div class="m-page">
    <nav class="m-seg" aria-label="收藏导航">
      <a href="#/collections" ${likes ? "" : 'aria-current="page"'}>收藏夹 · ${collections.length}</a>
      <a href="#/collections/likes" ${likes ? 'aria-current="page"' : ""}>喜欢的影片 · ${liked.length}</a>
    </nav>
    ${likes ? (liked.length ? `<div class="m-grid">${liked.map((film) => mPoster(film, false, "collection", "likes")).join("")}</div>` : '<div class="empty">还没有喜欢的影片</div>')
      : `<div class="m-folder-grid">${collections.map((entry) => `<a class="m-folder-card" href="#/collections/${encodeURIComponent(entry.id)}">
        ${folderCovers(entry)}<strong>${esc(entry.name)}</strong>
        ${entry.description ? `<p>${esc(entry.description)}</p>` : ""}
        <small>${entry.films.length} 部影片 ${icon("chevron-right", "ic-12")}</small>
      </a>`).join("")}</div>`}
  </div>`;
}

/* ---------- 我的 ---------- */
const serverAddressKey = "vx-ultra-mobile-server";
let connectionCheck;
let serverAddress = "";
try {
  serverAddress = localStorage.getItem(serverAddressKey) ?? "";
} catch {
  // 隐私模式下仍可预览。
}

function viewProfile() {
  const watched = libraryFilms.filter((film) => film.seen).length;
  const liked = libraryFilms.filter((film) => state.favs.has(film.id)).length;
  return `
  <div class="m-page m-profile">
    <header class="profile-card mat mat-panel">
      <span class="big" aria-hidden="true">${esc(viewer.displayName.slice(0, 1))}</span>
      <h1>${esc(viewer.displayName)}</h1>
    </header>
    <div class="stat-mini" aria-label="片库统计">
      <div><b>${stats.films}</b><span>影片</span></div>
      <a href="#/collections/likes" aria-label="喜欢的影片，${liked} 部"><b>${liked}</b><span>已喜欢</span></a>
      <a href="#/library?watched=true" aria-label="看过的影片，${watched} 部"><b>${watched}</b><span>已看</span></a>
    </div>
    <section class="m-profile-section">
      <h2>观看与收藏</h2>
      <div class="set-list">
        <a class="set-row" href="#/discover">${icon("clock", "ic-18")} <span>继续观看</span><span class="v">${resumableFilms().length} 部</span>${icon("chevron-right", "ic-16")}</a>
        <a class="set-row" href="#/collections">${icon("bookmark", "ic-18")} <span>收藏夹</span><span class="v">${collections.length} 个</span>${icon("chevron-right", "ic-16")}</a>
      </div>
    </section>
    <section class="m-profile-section">
      <h2>外观</h2>
      <div class="m-profile-themes" role="group" aria-label="主题色">${themeSwatchesHTML()}</div>
    </section>
    <section class="m-profile-section">
      <h2>连接</h2>
      <div class="set-list">
        <button class="set-row" type="button" data-act="sheet" data-sheet="server">${icon("wifi", "ic-18")}
          <span>服务器地址</span><span class="v" data-server-address>${esc(serverAddress || "未配置")}</span>${icon("chevron-right", "ic-16")}
        </button>
      </div>
    </section>
  </div>`;
}

/* ---------- 人物 ---------- */
function viewPerson(id) {
  const p = personById(id) || people[0];
  const works = personFilms(p.id);
  return `
  <div class="m-page" style="padding-top:8px">
    <div class="m-top" style="padding-left:0;padding-right:0">
      <a class="m-btn" href="#/library/people" aria-label="返回">${icon("arrow-left", "ic-18")}</a>
      <span style="flex:1"></span>
      <button class="m-btn" data-act="person-fav" data-id="${p.id}" aria-label="收藏演员" aria-pressed="${favoriteActors().includes(p.id)}">${icon("heart", "ic-18")}</button>
    </div>
    <div style="display:flex;align-items:center;gap:14px;margin:6px 0 16px">
      <img src="../assets/media/person-${p.id}-2x.webp" alt="" style="width:74px;height:74px;border-radius:50%;object-fit:cover;border:1px solid var(--line-2);box-shadow:0 16px 30px -18px #000" />
      <div><h1 style="font-size:19px">${esc(p.name)}</h1><div style="font-size:10px;color:var(--text-4);letter-spacing:.04em">${esc(p.en)}</div><div style="margin-top:5px"><span class="badge badge-ice">馆藏 ${works.length} 部</span></div></div>
    </div>
    <div class="m-head" style="margin-top:0"><h2>参演作品</h2><span class="count">${works.length}</span></div>
    <div class="m-grid">${works.map((film) => mPoster(film)).join("")}</div>
  </div>`;
}

/* ---------- sheet ---------- */
function librarySheet() {
  const sorting = state.sheet === "sort";
  const fields = sorting ? [
    ["sort", "排序依据", sortOptions[state.tab]],
    ["direction", "排列方向", [["desc", "降序 ↓"], ["asc", "升序 ↑"]]],
  ] : filterFields(state.tab, libraryYears).map(([key, label, values]) => [
    key, label, values.map((value) => [value, key === "rating" && /^\d$/.test(value) ? value + " 星及以上" : value]),
  ]);
  return `<form id="m-library-form">
    ${fields.map(([key, label, options]) => `<fieldset class="m-field">
      <legend>${label}</legend>
      ${key === "year" ? `<select name="year" aria-label="发行年份">${options.map(([value, text]) => `<option value="${esc(value)}" ${state.draft[key] === value ? "selected" : ""}>${esc(text)}</option>`).join("")}</select>`
        : `<div class="m-picks">${options.map(([value, text]) => `<label><input type="radio" name="${key}" value="${esc(value)}" ${state.draft[key] === value ? "checked" : ""}><span>${esc(text)}</span></label>`).join("")}</div>`}
    </fieldset>`).join("")}
    <footer class="m-sheet-actions">
      <button type="button" class="btn" data-act="sheet-reset">重置</button>
      <button type="submit" class="btn btn-primary">${sorting ? "确认" : "查看 " + libraryItems(state.tab, state.draft).length + " 个结果"}</button>
    </footer>
  </form>`;
}

const folderRows = (draft) => [...draft.folders, ...collections].map((entry) => `
  <label class="m-collect-row" data-query="${esc(normalizeCollectionName(entry.name + " " + (entry.description || "")))}">
    ${folderCovers(entry)}<span><strong>${esc(entry.name)}</strong><small>${entry.films.length} 部影片</small></span>
    <input type="checkbox" value="${esc(entry.id)}" aria-label="${esc(entry.name)}" ${draft.selected.has(entry.id) ? "checked" : ""}>
  </label>`).join("");

function showCollectionPicker(ids, trigger) {
  if (!ids.length) return;
  state.collectionDraft = {
    ids, folders: [], selected: new Set(collections.filter((entry) => ids.every((id) => entry.films.includes(id))).map((entry) => entry.id)),
  };
  showSheet("collect", trigger);
}

function sheetHTML() {
  let heading;
  let content;
  let headerArtwork = "";
  let subtitle = "";
  let kindClass = "";
  if (state.sheet === "sort" || state.sheet === "filter") {
    heading = state.sheet === "sort" ? "排序方式" : "筛选" + viewLabels[state.tab];
    content = librarySheet();
  } else if (state.sheet === "new-folder") {
    heading = "新建收藏夹";
    content = `<form id="m-folder-form"><label for="m-folder-name">收藏夹名称</label><div class="m-sheet-actions">
      <input id="m-folder-name" name="name" required maxlength="120"><button class="btn btn-primary">创建</button>
      </div></form>`;
  } else if (state.sheet === "server") {
    heading = "服务器地址";
    content = `<form id="m-server-form" novalidate>
      <label for="m-server-address">服务器根地址</label>
      <input id="m-server-address" type="url" name="address" inputmode="url" spellcheck="false" autocomplete="off" maxlength="512"
        placeholder="https://media.example.com" value="${esc(serverAddress)}" aria-describedby="m-server-hint">
      <p id="m-server-hint">测试从预览所在的电脑发起，保存地址后仍使用原型片库。</p>
      <p id="m-server-error" role="alert" hidden></p>
      <p id="m-server-result" role="status"></p>
      <footer class="m-sheet-actions">
        <button type="button" class="btn" data-act="test-server">测试连接</button>
        <button type="button" class="btn" data-act="close-sheet">取消</button>
        <button type="submit" class="btn btn-primary">保存地址</button>
      </footer>
    </form>`;
  } else if (state.sheet === "collect") {
    const draft = state.collectionDraft;
    const film = draft.ids.length === 1 ? filmById(draft.ids[0]) : null;
    heading = "加入收藏夹";
    kindClass = "m-collector";
    headerArtwork = film ? `<div class="m-collector-poster">${coverArt(film.poster || film.backdrop, !film.poster)}</div>` : "";
    subtitle = film ? `${esc(film.title)} · ${film.year}` : `已选 ${draft.ids.length} 部影片`;
    content = `<div class="m-collect-tools"><label class="m-collector-search">${icon("search", "ic-16")}<input id="m-folder-search" type="search" aria-label="搜索收藏夹" placeholder="搜索收藏夹"></label>
      <button type="button" class="btn" data-act="show-folder-form" aria-controls="m-folder-form" aria-expanded="false">${icon("plus", "ic-12")} 新建</button></div>
      <form id="m-folder-form" class="m-sheet-actions" hidden><input name="name" aria-label="收藏夹名称" placeholder="输入收藏夹名称" required maxlength="120"><button class="btn">创建</button></form>
      <div class="m-collector-results">
        <div class="m-collect-list" role="group" aria-label="收藏夹">${folderRows(draft)}</div>
        <p id="m-folder-empty" role="status" hidden></p>
      </div>
      <footer class="m-sheet-actions"><span id="m-folder-count" role="status">已选 ${draft.selected.size} 个</span>
        <button type="button" class="btn" data-act="close-sheet">取消</button>
        <button type="button" class="btn btn-primary" data-act="save-folders">保存</button></footer>`;
  } else if (state.sheet === "stills") {
    const { film, index } = state.gallery;
    heading = `剧照 ${index + 1} / ${film.stills.length}`;
    kindClass = "m-still-dialog";
    content = `<div class="m-still-image"><img src="${esc(film.stills[index])}" alt="${esc(film.title)} · 剧照 ${index + 1}" draggable="false"></div>
      ${film.stills.length > 1 ? `<footer class="m-still-controls">
        <button type="button" class="btn" data-act="still-step" data-step="-1">${icon("chevron-left", "ic-16")} 上一张</button>
        <button type="button" class="btn" data-act="still-step" data-step="1">下一张 ${icon("chevron-right", "ic-16")}</button>
      </footer>` : ""}`;
  } else {
    heading = "播放版本";
    const film = filmById(parseHash().id) || films[0];
    const selected = selectedEdition(film, state.edition[film.id]);
    content = film.editions.map((edition) => `<button type="button" class="sheet-row" data-act="pick-edition" data-id="${edition.id}" aria-pressed="${edition.id === selected.id}">
      <strong>${esc(edition.label)}</strong><span class="val">${esc(editionSpec(edition))}${edition.id === selected.id ? " · 当前" : ""}</span></button>`).join("");
  }
  return `<div class="m-scrim" data-act="close-sheet"></div>
    <section class="m-sheet mat mat-sheet ${kindClass}" role="dialog" aria-modal="true" aria-labelledby="m-sheet-title" tabindex="-1">
      ${state.sheet === "stills" ? "" : '<div class="grip" aria-hidden="true"></div>'}
      <header>${headerArtwork}<div><h3 id="m-sheet-title" ${state.sheet === "stills" ? 'aria-live="polite"' : ""}>${heading}</h3>${subtitle ? `<p>${subtitle}</p>` : ""}</div>
        <button type="button" class="m-btn" data-act="close-sheet" aria-label="${state.sheet === "stills" ? "关闭剧照" : "关闭"}">${icon("x", "ic-18")}</button></header>
      ${content}
    </section>`;
}

const overlays = document.createElement("div");
overlays.className = "m-overlays";
document.getElementById("screen").append(overlays);
let sheetTrigger;
function showSheet(kind, trigger) {
  sheetTrigger = trigger;
  state.sheet = kind;
  state.draft = { ...state.filters };
  paintSheet();
  const focus = kind === "stills" ? '.m-sheet [data-act="close-sheet"]' : ".m-sheet";
  overlays.querySelector(focus)?.focus({ preventScroll: true });
}
function closeSheet() {
  connectionCheck?.abort();
  connectionCheck = null;
  state.sheet = null;
  state.collectionDraft = null;
  state.gallery = null;
  paintSheet();
  sheetTrigger?.focus({ preventScroll: true });
  sheetTrigger = null;
}
function paintSheet() {
  overlays.innerHTML = state.sheet ? sheetHTML() : "";
  const modal = Boolean(state.sheet);
  scroll.inert = tabbar.inert = modal;
  const selectBar = document.querySelector(".m-selectbar");
  if (selectBar) selectBar.inert = modal;
  const sheet = overlays.querySelector(".m-sheet");
  if (sheet?.querySelector(".grip")) attachSheetDrag(sheet);
  if (state.sheet === "collect") updateFolderSearch();
  if (state.sheet === "stills") attachGallerySwipe(sheet.querySelector(".m-still-image"));
  upgradeImages(overlays);
}

/* ---------- 路由 ---------- */
function attachSheetDrag(sheet) {
  let startY = null;
  let dy = 0;
  const handle = sheet.querySelector(".grip");
  handle.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    startY = event.clientY;
    dy = 0;
    sheet.style.transition = "none";
    handle.setPointerCapture?.(event.pointerId);
  });
  sheet.addEventListener("pointermove", (event) => {
    if (startY == null) return;
    dy = Math.max(0, event.clientY - startY);
    sheet.style.transform = `translateY(${dy}px)`;
  });
  const finish = () => {
    if (startY == null) return;
    sheet.style.transition = "";
    sheet.style.transform = "";
    startY = null;
    if (dy > 90) {
      closeSheet();
    }
    dy = 0;
  };
  sheet.addEventListener("pointerup", finish);
  sheet.addEventListener("pointercancel", finish);
}

function updateFolderSearch() {
  const query = normalizeCollectionName(overlays.querySelector("#m-folder-search").value);
  let matches = 0;
  for (const row of overlays.querySelectorAll(".m-collect-row")) {
    row.hidden = !row.dataset.query.includes(query);
    if (!row.hidden) matches += 1;
  }
  const empty = overlays.querySelector("#m-folder-empty");
  empty.hidden = matches > 0;
  empty.textContent = query ? "没有匹配的收藏夹" : "还没有收藏夹";
  overlays.querySelector(".m-collector-results").scrollTop = 0;
}

function serverFormAddress(form) {
  const input = form.elements.namedItem("address");
  const error = form.querySelector("#m-server-error");
  try {
    return parseServerAddress(input.value);
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", "m-server-hint m-server-error");
    input.focus();
    return null;
  }
}

async function testServerConnection(button) {
  const form = button.form;
  const address = serverFormAddress(form);
  if (!address) return;
  const pending = new AbortController();
  connectionCheck = pending;
  const result = form.querySelector("#m-server-result");
  button.disabled = true;
  result.dataset.state = "testing";
  result.textContent = "正在测试连接…";
  const start = performance.now();
  let status;
  try {
    const response = await fetch("/__preview/connection", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: address.href }),
      signal: pending.signal,
    });
    status = response.ok ? (await response.json()).status : "preview";
  } catch {
    status = "preview";
  }
  if (pending.signal.aborted) return;
  connectionCheck = null;
  button.disabled = false;
  result.dataset.state = status;
  const messages = {
    ready: `连接成功 · ${Math.round(performance.now() - start)} ms`,
    unavailable: "已连接，但 video-x 服务尚未就绪。",
    unexpected: "地址可达，但未识别到 video-x 健康检查。",
    timeout: "连接超时，请检查服务器地址和网络。",
    unreachable: "无法连接，请检查地址、网络和 HTTPS 证书。",
    preview: "当前预览服务无法执行连接测试。",
  };
  result.textContent = messages[status] ?? messages.preview;
}

overlays.addEventListener("input", ({ target }) => {
  if (target.id === "m-folder-search") updateFolderSearch();
  if (target.name === "name") target.setCustomValidity("");
  if (target.id === "m-server-address") {
    connectionCheck?.abort();
    connectionCheck = null;
    target.removeAttribute("aria-invalid");
    target.setAttribute("aria-describedby", "m-server-hint");
    const form = target.form;
    form.querySelector("#m-server-error").hidden = true;
    form.querySelector("#m-server-result").textContent = "";
    form.querySelector('[data-act="test-server"]').disabled = false;
  }
});

overlays.addEventListener("change", ({ target }) => {
  if (target.form?.id === "m-library-form") {
    state.draft[target.name] = target.value;
    if (state.sheet === "filter") {
      target.form.querySelector('[type="submit"]').textContent = "查看 " + libraryItems(state.tab, state.draft).length + " 个结果";
    }
  } else if (target.closest(".m-collect-row")) {
    const selected = state.collectionDraft.selected;
    if (target.checked) selected.add(target.value);
    else selected.delete(target.value);
    overlays.querySelector("#m-folder-count").textContent = "已选 " + selected.size + " 个";
  }
});

overlays.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  if (form.id === "m-server-form") {
    const address = serverFormAddress(form);
    if (!address) return;
    const error = form.querySelector("#m-server-error");
    try {
      localStorage.setItem(serverAddressKey, address.href);
    } catch {
      error.textContent = "当前浏览器无法保存服务器地址。";
      error.hidden = false;
      return;
    }
    serverAddress = address.href;
    scroll.querySelector("[data-server-address]").textContent = serverAddress;
    closeSheet();
    return toast("已保存原型地址");
  }
  if (form.id === "m-library-form") {
    const kind = state.sheet;
    const categoryScroll = scroll.querySelector(".m-cats")?.scrollLeft;
    state.filters = state.draft;
    closeSheet();
    render();
    if (categoryScroll) scroll.querySelector(".m-cats").scrollLeft = categoryScroll;
    scroll.querySelector(`[data-sheet="${kind}"]`)?.focus({ preventScroll: true });
    return;
  }
  const input = form.elements.namedItem("name");
  const name = input.value.trim();
  const existing = [...collections, ...(state.collectionDraft?.folders || [])];
  if (!name || existing.some((folder) => normalizeCollectionName(folder.name) === normalizeCollectionName(name))) {
    input.setCustomValidity(name ? "已有同名收藏夹" : "请输入收藏夹名称");
    input.reportValidity();
    return;
  }
  const folder = { id: "folder-" + crypto.randomUUID(), name, description: "", films: [] };
  if (state.collectionDraft) {
    state.collectionDraft.folders.unshift(folder);
    state.collectionDraft.selected.add(folder.id);
    paintSheet();
    overlays.querySelector(".m-collect-row input").focus({ preventScroll: true });
    return;
  }
  collections.unshift(folder);
  closeSheet();
  render();
  scroll.querySelector('[data-sheet="new-folder"]')?.focus({ preventScroll: true });
  toast("已新建收藏夹");
});

function moveGallery(step) {
  const gallery = state.gallery;
  const { film } = gallery;
  gallery.index = (gallery.index + step + film.stills.length) % film.stills.length;
  const number = gallery.index + 1;
  overlays.querySelector("#m-sheet-title").textContent = `剧照 ${number} / ${film.stills.length}`;
  const image = overlays.querySelector(".m-still-image img");
  image.src = film.stills[gallery.index];
  image.alt = `${film.title} · 剧照 ${number}`;
}

function attachGallerySwipe(stage) {
  let start;
  stage.addEventListener("touchstart", (event) => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  stage.addEventListener("touchend", (event) => {
    if (!start || event.touches.length) return;
    const end = event.changedTouches[0];
    const x = end.clientX - start.clientX;
    const y = end.clientY - start.clientY;
    start = null;
    if (Math.abs(x) > 36 && Math.abs(x) > Math.abs(y) * 1.25) moveGallery(x < 0 ? 1 : -1);
  }, { passive: true });
  stage.addEventListener("touchcancel", () => { start = null; });
}

document.addEventListener("keydown", (event) => {
  if (!state.sheet) return;
  if (state.sheet === "stills" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
    event.preventDefault();
    moveGallery(event.key === "ArrowLeft" ? -1 : 1);
    return;
  }
  if (event.key === "Escape") {
    event.preventDefault();
    closeSheet();
  }
  if (event.key !== "Tab") return;
  const sheet = overlays.querySelector(".m-sheet");
  const controls = [...sheet.querySelectorAll("button, input, select")].filter((control) =>
    control.getClientRects().length && !control.disabled && (control.type !== "radio" || control.checked));
  const first = controls[0], last = controls.at(-1);
  if (first && ((!event.shiftKey && (document.activeElement === last || document.activeElement === sheet)) ||
    (event.shiftKey && (document.activeElement === first || document.activeElement === sheet)))) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
});

function resumeStep(strip) {
  const first = strip.firstElementChild;
  return first.nextElementSibling ? first.nextElementSibling.offsetLeft - first.offsetLeft : first.offsetWidth;
}

function moveResumeRail(direction) {
  const strip = scroll.querySelector(".hero-strip");
  const step = resumeStep(strip);
  const index = Math.round(strip.scrollLeft / step);
  const target = direction < 0 && strip.scrollLeft < step ? 0 : (index + direction) * step;
  strip.scrollTo({ left: target, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}

function setupResumeRail() {
  const strip = scroll.querySelector(".hero-strip");
  if (!strip?.firstElementChild) return;
  const count = scroll.querySelector("#resume-count");
  const [previous, next] = scroll.querySelectorAll('[data-act="resume-step"]');
  const update = () => {
    const left = strip.scrollLeft;
    const atEnd = left >= strip.scrollWidth - strip.clientWidth - 1;
    const index = atEnd && left > 1 ? strip.children.length : Math.round(left / resumeStep(strip)) + 1;
    count.textContent = index + " / " + strip.children.length;
    previous.disabled = left <= 1;
    next.disabled = atEnd;
  };
  update();
  strip.addEventListener("scroll", update, { passive: true });
  strip.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    moveResumeRail(event.key === "ArrowLeft" ? -1 : 1);
  });
  strip.addEventListener("dragstart", (event) => event.preventDefault());

  let drag;
  let skipClick = false;
  strip.addEventListener("pointerdown", (event) => {
    skipClick = false;
    if (event.pointerType === "mouse" && event.button === 0) drag = { x: event.clientX, left: strip.scrollLeft };
  });
  strip.addEventListener("pointermove", (event) => {
    if (!drag || !event.buttons) return;
    const distance = event.clientX - drag.x;
    if (!skipClick && Math.abs(distance) <= 5) return;
    if (!skipClick) {
      skipClick = true;
      strip.setPointerCapture(event.pointerId);
      strip.classList.add("is-dragging");
    }
    strip.scrollLeft = drag.left - distance;
  });
  const finish = () => {
    drag = null;
    strip.classList.remove("is-dragging");
  };
  strip.addEventListener("pointerup", finish);
  strip.addEventListener("pointercancel", finish);
  strip.addEventListener("pointerleave", () => { if (!skipClick) finish(); });
  strip.addEventListener("click", (event) => {
    if (!skipClick || event.detail === 0) return;
    event.preventDefault();
    skipClick = false;
  }, true);
}

let idleCleanup = null;
function initPlayerIdle(root) {
  let timer;
  const hide = () => {
    if (state.playing && !state.sheet) root.classList.add("idle");
  };
  const show = () => {
    root.classList.remove("idle");
    clearTimeout(timer);
    timer = setTimeout(hide, 2600);
  };
  const onMove = () => show();
  root.addEventListener("pointermove", onMove);
  root.addEventListener("pointerdown", onMove);
  root.addEventListener("focusin", onMove);
  show();
  idleCleanup = () => {
    clearTimeout(timer);
    root.removeEventListener("pointermove", onMove);
    root.removeEventListener("pointerdown", onMove);
    root.removeEventListener("focusin", onMove);
  };
}

let lastRoute = "";
function render() {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
  idleCleanup?.();
  idleCleanup = null;
  const { name, id, query } = parseHash();
  if (name !== "library" || (id && id !== "films")) state.selecting = null;
  const routeKey = name + "/" + id + "?" + query;
  const changed = routeKey !== lastRoute;
  lastRoute = routeKey;
  if (changed) state.librarySearchOpen = false;
  if (changed && state.sheet) closeSheet();
  let content;
  let active = "discover";
  let immersive = false;
  let pageName = "discover";
  if (name === "discover" || name === "") { content = viewDiscover(); active = "discover"; pageName = "discover"; }
  else if (name === "library") {
    const kind = id === "people" ? "people" : id === "series" ? "series" : "films";
    if (changed && kind === "films" && query.get("watched") === "true") {
      state.tab = "films";
      state.filters = { ...freshBrowse("films"), seen: "已看" };
      state.libraryQueries.films = "";
    }
    content = viewLibrary(kind);
    active = "library";
    pageName = "library";
  }
  else if (name === "film") { content = viewFilm(id); active = query.has("collection") ? "collections" : "library"; pageName = "film"; }
  else if (name === "player") { content = viewPlayer(id); active = "library"; immersive = true; pageName = "player"; }
  else if (name === "collections") { content = viewCollections(id); active = "collections"; pageName = "collections"; }
  else if (name === "profile") { content = viewProfile(); active = "profile"; pageName = "profile"; }
  else if (name === "series") { content = viewSeries(id); active = "library"; pageName = "library"; }
  else if (name === "person") { content = viewPerson(id); active = "library"; pageName = "person"; }
  else { content = viewDiscover(); }

  scroll.innerHTML = content;
  paintSheet();
  setupResumeRail();
  document.querySelector(".m-selectbar")?.remove();
  if (state.selecting && name === "library") {
    const bar = document.createElement("div");
    bar.className = "m-selectbar mat mat-sheet";
    bar.innerHTML = `
      <strong>${state.selecting.size} 部</strong>
      <span style="flex:1"></span>
      <button class="btn btn-sm" data-act="select-all">全选</button>
      <button class="btn btn-sm btn-primary" data-act="select-add">加入收藏夹</button>
      <button class="btn btn-sm btn-ghost" data-act="select-done">完成</button>`;
    bar.inert = Boolean(state.sheet);
    document.getElementById("screen").append(bar);
  }
  if (changed) scroll.scrollTop = 0;
  upgradeImages();
  if (immersive) {
    scroll.classList.remove("view-enter");
  } else if (changed) {
    scroll.classList.remove("view-enter");
    void scroll.offsetWidth;
    scroll.classList.add("view-enter");
  }
  tabbar.innerHTML = tabbarHTML(active);
  tabbar.style.display = immersive ? "none" : "";
  document.getElementById("screen").classList.toggle("immersive", immersive);
  list.innerHTML = SCREENS.map(([path, label, note]) => `
    <a href="#/${path}" ${pageName === path.split("/")[0] ? 'aria-current="page"' : ""}>${label}<small>${note}</small></a>`).join("");

  if (immersive) {
    const fill = document.getElementById("m-fill");
    const nowEl = document.getElementById("m-now");
    const toggle = document.getElementById("m-toggle");
    const f = filmById(id) || films[0];
    const total = f.runtime * 60;
    const stamp = (s) => {
    const v = Math.max(0, Math.floor(s));
    return `${Math.floor(v / 3600)}:${String(Math.floor((v % 3600) / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`;
  };
    state.timer = setInterval(() => {
      if (!state.playing) return;
      state.pct = Math.min(100, state.pct + 0.1);
      if (fill) fill.style.width = state.pct + "%";
      if (nowEl) nowEl.textContent = stamp((total * state.pct) / 100);
    }, 500);
    toggle?.addEventListener("click", () => {
      state.playing = !state.playing;
      toggle.innerHTML = icon(state.playing ? "pause" : "play", "ic-24");
      toggle.setAttribute("aria-label", state.playing ? "暂停" : "播放");
    });
    initPlayerIdle(document.querySelector(".m-player"));
  }
}

document.addEventListener("click", (event) => {
  const pick = event.target.closest("[data-film]");
  if (state.selecting && pick) {
    event.preventDefault();
    const id = pick.dataset.film;
    if (state.selecting.has(id)) state.selecting.delete(id);
    else state.selecting.add(id);
    if (!state.selecting.size) state.selecting = null;
    return render();
  }
  const theme = event.target.closest(".m-profile [data-theme-id]");
  if (theme) {
    applyTheme(theme.dataset.themeId);
    return;
  }
  const el = event.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act;
  if (act === "fav") {
    event.preventDefault();
    event.stopPropagation();
    const id = el.dataset.id;
    const liked = !state.favs.has(id);
    if (liked) state.favs.add(id);
    else state.favs.delete(id);
    for (const button of scroll.querySelectorAll(`[data-act="fav"][data-id="${CSS.escape(id)}"]`)) {
      button.setAttribute("aria-pressed", String(liked));
      const label = button.querySelector("[data-favorite-label]");
      if (label) label.textContent = liked ? "已喜欢" : "喜欢";
    }
    toast(liked ? "已加入喜欢的影片" : "已取消喜欢");
    const route = parseHash();
    if ((route.name === "collections" && route.id === "likes") || (route.name === "library" && state.filters.favorite !== all)) render();
    return;
  }
  if (act === "cat") {
    const categoryScroll = el.parentElement.scrollLeft;
    state.filters.category = el.dataset.cat;
    render();
    const cats = scroll.querySelector(".m-cats");
    cats.scrollLeft = categoryScroll;
    cats.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    return;
  }
  if (act === "cover") {
    state.covers[state.tab] = state.covers[state.tab] === "poster" ? "backdrop" : "poster";
    return render();
  }
  if (act === "library-open-search") return showLibrarySearch(true);
  if (act === "library-clear-query") {
    const input = scroll.querySelector("#m-library-query");
    input.value = "";
    applyLibraryQuery(input);
    showLibrarySearch(state.librarySearchOpen);
    return;
  }
  if (act === "library-search-all") {
    state.filters = libraryWithoutFilters();
    render();
    showLibrarySearch(state.librarySearchOpen);
    return;
  }
  if (act === "library-reset") {
    state.filters = { ...clearFilters(state.filters, state.tab), category: all };
    return render();
  }
  if (act === "person-fav") {
    const saved = toggleFavoriteActor(el.dataset.id);
    el.setAttribute("aria-pressed", String(saved));
    return toast(saved ? "已收藏演员" : "已取消收藏演员");
  }
  if (act === "resume-step") return moveResumeRail(Number(el.dataset.step));
  if (act === "collect") return showCollectionPicker([el.dataset.id], el);
  if (act === "film-still") {
    const film = filmById(el.dataset.id);
    state.gallery = { film, index: Number(el.dataset.index) };
    return showSheet("stills", el);
  }
  if (act === "still-step") return moveGallery(Number(el.dataset.step));
  if (act === "film-edition") {
    const film = filmById(el.dataset.id);
    const edition = selectedEdition(film, el.dataset.ed);
    state.edition[film.id] = edition.id;
    for (const button of scroll.querySelectorAll('[data-act="film-edition"]')) {
      button.setAttribute("aria-pressed", String(button.dataset.ed === edition.id));
    }
    scroll.querySelector(".d-version-file").innerHTML = filmVersionFile(edition);
    scroll.querySelector(".d-tags").innerHTML = filmBadges(film, edition);
    return;
  }
  if (act === "watch-toggle") {
    const film = filmById(el.dataset.id);
    film.seen = !film.seen;
    el.setAttribute("aria-pressed", String(film.seen));
    el.querySelector("span").textContent = film.seen ? "已看过" : "标记已看";
    scroll.querySelector("[data-watch-status]").textContent = film.seen ? "已看" : "未看";
    return toast(film.seen ? "已标记为已看" : "已标记为未看");
  }
  if (act === "sheet") {
    event.preventDefault();
    return showSheet(el.dataset.sheet, el);
  }
  if (act === "close-sheet") return closeSheet();
  if (act === "test-server") return testServerConnection(el);
  if (act === "pick-edition") {
    const film = filmById(parseHash().id) || films[0];
    const edition = selectedEdition(film, el.dataset.id);
    state.edition[film.id] = edition.id;
    scroll.querySelector("[data-player-edition]").innerHTML = playerEditionText(edition);
    scroll.querySelector("[data-player-quality]").textContent = edition.label;
    closeSheet();
    return;
  }
  if (act === "sheet-reset") {
    const defaults = freshBrowse(state.tab);
    state.draft = state.sheet === "sort" ? { ...state.draft, sort: defaults.sort, direction: defaults.direction }
      : clearFilters(state.draft, state.tab);
    paintSheet();
    return overlays.querySelector('[data-act="sheet-reset"]').focus();
  }
  if (act === "show-folder-form") {
    const form = document.getElementById("m-folder-form");
    form.hidden = !form.hidden;
    el.setAttribute("aria-expanded", String(!form.hidden));
    if (!form.hidden) form.elements.namedItem("name").focus();
    return;
  }
  if (act === "save-folders") {
    const { ids, folders, selected } = state.collectionDraft;
    const changed = applyCollectionMembership(collections, folders, selected, ids);
    closeSheet();
    state.selecting = null;
    const membership = scroll.querySelector(".d-membership");
    if (membership) membership.innerHTML = filmMembership(ids[0]);
    else render();
    return toast(changed ? `已更新 ${changed} 个收藏夹` : folders.length ? "已创建收藏夹" : "收藏夹没有变化");
  }
  if (act === "select-all") {
    state.selecting = new Set(libraryItems("films", state.filters).map((f) => f.id));
    return render();
  }
  if (act === "select-add") {
    return showCollectionPicker([...state.selecting], el);
  }
  if (act === "select-done") {
    state.selecting = null;
    return render();
  }
  if (act === "retry") {
    state.forced = null;
    toast("已重新加载");
    return render();
  }
  if (act === "toast") {
    toast(el.dataset.text || "已完成");
    return;
  }
});

let pressTimer = null;
scroll.addEventListener("pointerdown", (event) => {
  const card = event.target.closest("[data-film]");
  if (!card || parseHash().name !== "library" || state.tab !== "films" || state.selecting || event.target.closest("button")) return;
  pressTimer = setTimeout(() => {
    state.selecting = new Set([card.dataset.film]);
    render();
    toast("已选择 1 部，点按继续选择");
  }, 450);
});
["pointerup", "pointercancel", "pointermove"].forEach((type) =>
  scroll.addEventListener(type, () => clearTimeout(pressTimer), { passive: true }),
);

window.addEventListener("storage", ({ key }) => {
  if (!isViewingHistoryUpdate(key)) return;
  const recent = scroll.querySelector("#m-recent-series");
  const actors = scroll.querySelector(".m-discover-cast");
  if (recent) recent.innerHTML = recentSeriesCard();
  if (actors) actors.innerHTML = recentActors();
  if (recent || actors) upgradeImages(scroll);
});
window.addEventListener("hashchange", render);
render();