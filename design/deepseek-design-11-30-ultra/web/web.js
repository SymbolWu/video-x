import { selectedEdition, versionCodec, editionSpec, playbackBadges, normalizeCollectionName, applyCollectionMembership } from "../assets/js/film-detail-model.js";
import { favoriteActors, toggleFavoriteActor, recentSeries, rememberSeries, isViewingHistoryUpdate } from "../assets/js/viewing-history.js";
import {
  films, libraryFilms, people, series, collections, categories, stats,
  filmById, personById, seriesById, personFilms, continueWatching, recentlyAdded,
} from "../assets/js/data.js";
import { icon, mountScene, parseHash, go, toast, menu, closeMenu, esc, fmtDate, upgradeImages } from "../assets/js/ui.js";
import { THEMES, applyTheme, currentTheme } from "../assets/js/theme.js";
import { closePanel, panelOpen, togglePanel } from "./anchor-panel.js";
import { all, sortOptions, freshBrowse, clearFilters, filterFields, selectFilms, browseRows } from "./library-model.js";

mountScene();

const forcedParam = new URLSearchParams(location.search).get("state");

if (new URLSearchParams(location.search).get("demo") === "collections") {
  const themes = ["周末", "夜场", "假日", "重温"];
  const genres = ["科幻", "动画", "犯罪", "剧情", "动作"];
  for (const theme of themes) {
    for (const genre of genres) {
      const matches = films.filter((film) => film.category === genre);
      const offset = themes.indexOf(theme) % matches.length;
      const previews = [...matches.slice(offset), ...matches.slice(0, offset)].slice(0, 3);
      collections.push({ id: `demo-${theme}-${genre}`, name: `${theme} · ${genre}`, films: previews.map((film) => film.id) });
    }
  }
}

const state = {
  editions: {},
  favs: new Set(films.filter((f) => f.favorite).map((f) => f.id)),
  player: null,
  timer: null,
  forced: ["loading", "error"].includes(forcedParam) ? forcedParam : null,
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
function syncNav(nav, active) {
  for (const link of nav.querySelectorAll("a")) {
    if (link.dataset.nav === active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  positionNavLine(nav);
}

function positionNavLine(nav) {
  const selected = nav.querySelector('[aria-current="page"]');
  const line = nav.querySelector(".nav-line");
  if (!selected || !line) return;
  line.style.setProperty("--line-x", `${selected.offsetLeft + (selected.offsetWidth - 22) / 2}px`);
  line.dataset.ready = "true";
}

function renderTopbar(active) {
  if (!topbar.firstElementChild) {
    topbar.innerHTML = `
      <div class="topbar-in">
        <a class="logo" href="#/discover" aria-label="video-x 首页">
          <span class="logo-mark" aria-hidden="true"></span>
          <span class="logo-wordmark">video<b>×</b></span>
        </a>
        <nav class="nav" aria-label="主导航">
          ${NAV.map((n) => `<a href="#/${n.href}" data-nav="${n.key}">${n.label}</a>`).join("")}
          <span class="nav-line" aria-hidden="true"></span>
        </nav>
        <div class="top-actions">
          <button class="search-trigger" data-act="cmdk" aria-label="搜索片库">
            ${icon("search")}<span>搜索片库、演员、系列</span><kbd class="kbd">⌘K</kbd>
          </button>
          <button class="icon-btn" data-act="cast" aria-label="投屏">${icon("cast", "ic-18")}</button>
          <button class="me" type="button" data-act="settings" aria-label="我的" aria-controls="my-settings" aria-expanded="false">
            <span>我的</span><i class="avatar" aria-hidden="true">W</i>
          </button>
        </div>
      </div>`;
  }
  syncNav(topbar.querySelector(".nav"), active);
}

function openSettings(trigger) {
  const panel = togglePanel(trigger, "settings", "我的设置", `
    <div class="settings-heading"><span class="avatar">W</span><strong>我的设置</strong></div>
    <div class="settings-theme">
      <div class="settings-label">主题配色</div>
      <div class="settings-colors" role="group" aria-label="主题配色">
        ${THEMES.map((theme) => `<button class="theme-chip" type="button" data-theme-id="${theme.id}" aria-pressed="${currentTheme().id === theme.id}">
          <i style="--c: ${theme.accent}" aria-hidden="true"></i><span>${theme.name}</span>
        </button>`).join("")}
      </div>
    </div>
    <a class="settings-admin menu-item" href="../admin/index.html#/ingest">
      ${icon("settings", "ic-18")}<span>进入管理端</span>${icon("chevron-right", "ic-12")}
    </a>`);
  panel?.addEventListener("click", ({ target }) => {
    const choice = target.closest("[data-theme-id]");
    if (choice) applyTheme(choice.dataset.themeId);
  });
}

function repositionNavLines() {
  for (const nav of document.querySelectorAll(".nav, .lib-tabs")) positionNavLine(nav);
}
window.addEventListener("resize", repositionNavLines);
document.fonts.ready.then(repositionNavLines);

/* ---------- 组件 ---------- */
const posterCard = (f, cover) => {
  const landscape = cover === "backdrop";
  const src = coverSource(f, cover);
  const p = state.player?.id === f.id ? 0 : (f.progress?.pct ?? 0);
  return `
  <article class="pcard" data-act="film" data-id="${f.id}" tabindex="0" aria-label="${esc(f.title)}">
    <div class="pcard-art${landscape ? " pcard-landscape" : ""}">
      ${coverContents(src, `${f.title} ${landscape ? "封面" : "海报"}`, landscape || !f.poster)}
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
function openCollector(trigger) {
  const film = filmById(trigger.dataset.id);
  if (!film) return;
  closePanel();
  const selected = new Set(collections.filter((entry) => entry.films.includes(film.id)).map((entry) => entry.id));
  const drafts = [];
  const dialog = document.createElement("dialog");
  dialog.className = "collector mat mat-panel";
  dialog.setAttribute("aria-labelledby", "collector-title");
  dialog.innerHTML = `
    <header class="collector-head">
      <div class="collector-thumb" aria-hidden="true">${coverContents(film.poster || film.backdrop)}</div>
      <div><h2 id="collector-title">加入收藏夹</h2><p>${esc(film.title)} · ${film.year}</p></div>
      <button type="button" class="icon-btn" data-close aria-label="关闭">${icon("x", "ic-18")}</button>
    </header>
    <div class="collector-tools">
      <label class="collector-search">${icon("search", "ic-18")}<input type="search" placeholder="搜索收藏夹" aria-label="搜索收藏夹" autofocus></label>
      <button type="button" class="btn btn-sm" data-new aria-controls="collector-new" aria-expanded="false">${icon("plus", "ic-12")} 新建收藏夹</button>
    </div>
    <form class="collector-new" id="collector-new" hidden>
      <input name="name" placeholder="输入收藏夹名称" aria-label="新建收藏夹名称" required maxlength="120">
      <button type="submit" class="btn btn-sm">创建</button>
    </form>
    <div class="collector-list">
      <div class="collector-grid" role="group" aria-label="收藏夹"></div>
      <p class="collector-empty" role="status" hidden></p>
    </div>
    <footer class="collector-foot">
      <span role="status" data-selected></span>
      <button type="button" class="btn btn-sm" data-close>取消</button>
      <button type="button" class="btn btn-sm btn-primary" data-save>保存</button>
    </footer>`;

  const search = dialog.querySelector('input[type="search"]');
  const grid = dialog.querySelector(".collector-grid");
  const empty = dialog.querySelector(".collector-empty");
  const creation = dialog.querySelector(".collector-new");
  const nameInput = creation.elements.namedItem("name");
  const newButton = dialog.querySelector("[data-new]");
  const updateCount = () => {
    dialog.querySelector("[data-selected]").textContent = `已选 ${selected.size} 个收藏夹`;
  };
  const filterRows = () => {
    const query = normalizeCollectionName(search.value);
    let visible = 0;
    for (const row of grid.children) {
      row.hidden = !row.dataset.search.includes(query);
      if (!row.hidden) visible++;
    }
    empty.hidden = visible > 0;
    empty.textContent = query ? "没有匹配的收藏夹" : "还没有收藏夹";
    dialog.querySelector(".collector-list").scrollTop = 0;
  };
  const drawRows = () => {
    grid.innerHTML = [...drafts, ...collections].map((entry) => `
      <label class="collector-row" data-search="${esc(normalizeCollectionName(entry.name + " " + (entry.description ?? "")))}">
        ${renderCollectionCovers(entry, 3)}
        <span class="collector-meta"><strong class="ellipsis" title="${esc(entry.name)}">${esc(entry.name)}</strong><small>${entry.films.length} 部影片</small></span>
        <input type="checkbox" value="${esc(entry.id)}" aria-label="${esc(entry.name)}" ${selected.has(entry.id) ? "checked" : ""}>
      </label>`).join("");
    upgradeImages(grid);
    filterRows();
  };
  search.addEventListener("input", filterRows);
  grid.addEventListener("change", ({ target }) => {
    if (target.checked) selected.add(target.value);
    else selected.delete(target.value);
    updateCount();
  });
  newButton.addEventListener("click", () => {
    creation.hidden = !creation.hidden;
    newButton.setAttribute("aria-expanded", String(!creation.hidden));
    if (!creation.hidden) nameInput.focus();
  });
  nameInput.addEventListener("input", () => nameInput.setCustomValidity(""));
  creation.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = nameInput.value.trim();
    if (!name || [...drafts, ...collections].some((entry) => normalizeCollectionName(entry.name) === normalizeCollectionName(name))) {
      nameInput.setCustomValidity(name ? "已存在同名收藏夹" : "请输入收藏夹名称");
      nameInput.reportValidity();
      return;
    }
    const entry = { id: crypto.randomUUID(), name, description: "", films: [] };
    drafts.unshift(entry);
    selected.add(entry.id);
    creation.reset();
    creation.hidden = true;
    newButton.setAttribute("aria-expanded", "false");
    search.value = "";
    drawRows();
    updateCount();
    grid.querySelector("input").focus({ preventScroll: true });
  });
  for (const button of dialog.querySelectorAll("[data-close]")) {
    button.addEventListener("click", () => dialog.close());
  }
  dialog.addEventListener("click", (event) => {
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom)) {
      dialog.close();
    }
  });
  dialog.querySelector("[data-save]").addEventListener("click", () => {
    const changed = applyCollectionMembership(collections, drafts, selected, [film.id]);
    const actions = () => [...view.querySelectorAll(`[data-act="collect"][data-id="${CSS.escape(film.id)}"]`)];
    const origin = actions().indexOf(trigger);
    dialog.close();
    if (parseHash().name === "film") {
      viewFilm(film.id);
      upgradeImages(view);
      actions()[origin]?.focus({ preventScroll: true });
    }
    toast(changed ? `已更新 ${changed} 个收藏夹` : drafts.length ? "已创建收藏夹" : "收藏夹没有变化");
  });
  dialog.addEventListener("close", () => dialog.remove());
  drawRows();
  updateCount();
  document.body.append(dialog);
  dialog.showModal();
}

/* ---------- 骨架与失败态 ---------- */
const skCard = () => `
  <div>
    <div class="sk" style="aspect-ratio:2/3;border-radius:13px"></div>
    <div class="sk sk-line" style="width:72%;margin-top:9px"></div>
    <div class="sk sk-line" style="width:42%;height:8px;margin-top:6px"></div>
  </div>`;
const skPosterGrid = (n = 12, className = "poster-grid") => `<div class="${className}">${Array.from({ length: n }, skCard).join("")}</div>`;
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
function recentSeriesCard() {
  const recent = recentSeries();
  return `<a class="series-mini" href="#/series/${recent.id}">
          <div class="series-stack">
            ${recent.films.slice(0, 3).map((id) => `<img src="${esc(coverSource(filmById(id), "poster"))}" alt="">`).join("")}
          </div>
          <div class="txt">
            <strong>${esc(recent.title)}</strong>
            <span>馆藏 ${recent.films.length} 部 · ${recent.year}</span>
            <div class="meter"><i style="width:${100 * recent.films.filter((id) => filmById(id).seen).length / recent.films.length}%"></i></div>
          </div>
        </a>`;
}

function recentActors() {
  return favoriteActors().slice(0, 5).map(personById).map((p) => `
            <a href="#/person/${p.id}">
              <img src="../assets/media/person-${p.id}-2x.webp" alt="" />
              <strong>${esc(p.name)}</strong>
              <span>${personFilms(p.id).length} 部</span>
            </a>`).join("");
}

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
        <div id="discover-recent-series">${recentSeriesCard()}</div>
      </div>

      <div class="side-card mat mat-panel">
        <h3>${icon("users", "ic-12")} 最近收藏的演员</h3>
        <div class="people-list" id="discover-recent-actors">${recentActors()}</div>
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
const libraryTabs = [
  ["films", "影片", "部"],
  ["people", "演员", "位"],
  ["series", "系列", "个"],
];
const categoryNames = [all, ...categories.filter(({ id, hidden }) => id !== "all" && !hidden).map(({ name }) => name)];
const releaseYears = [...new Set(libraryFilms.map(({ year }) => year).filter(Boolean))].sort((a, b) => b - a).map(String);
const actors = people.map((person) => ({ ...person, count: personFilms(person.id).length }));
const seriesRows = series.map((item) => ({ ...item, count: item.films.length }));
const browse = {
  kind: "films",
  filters: freshBrowse("films"),
  covers: { films: "poster", series: "poster" },
};

function libraryRows(kind, filters) {
  if (kind === "people") {
    const favorites = new Set(favoriteActors());
    const matching = filters.favorite === all ? actors : actors.filter((actor) =>
      favorites.has(actor.id) === (filters.favorite === "已收藏"));
    return browseRows(matching, filters);
  }
  if (kind === "series") return browseRows(seriesRows, filters);
  return browseRows(selectFilms(libraryFilms, filters, state.favs), filters);
}

function coverContents(src, alt = "", fill = false) {
  if (!src) return `<span class="cover-placeholder" aria-label="暂无封面">${icon("film", "ic-20")}</span>`;
  return `${fill ? `<span class="cover-wash" style="--art: url('${esc(src)}')" aria-hidden="true"></span>` : ""}
    <img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" />`;
}

function coverSource(film, mode) {
  return mode === "backdrop" ? film.backdrop || film.poster : film.poster || film.backdrop;
}

function displayChoice(key, value) {
  return key === "rating" && value !== all && value !== "未评分" ? `${value} 星及以上` : value;
}

function browseChips(key, values, selected, label) {
  return `<div class="lib-chips" role="group" aria-label="${label}">
    ${values.map((value) => `<button class="chip" data-act="lib-pick" data-key="${key}" data-value="${esc(value)}" aria-pressed="${selected === value}">${esc(value)}</button>`).join("")}
  </div>`;
}

function viewLibrary(kind = "films") {
  renderTopbar("library");
  const heading = `<header class="lib-head library-heading">
    <h1>片库</h1>
    <span class="sub">${films.length} 部影片 · ${people.length} 位演员 · ${series.length} 个系列</span>
  </header>`;
  if (state.forced === "error") {
    view.innerHTML = heading + errorBlock("片库读取失败", "连接媒体库超时。分类与排序条件已保留，重试后从原位置继续。");
    return;
  }
  if (state.forced === "loading") {
    view.innerHTML = heading + skPosterGrid(18, "poster-grid lib-films");
    return;
  }
  if (!view.querySelector(".library-browse")) {
    view.innerHTML = `<div class="library-browse">
      ${heading}
      <nav class="lib-tabs" aria-label="片库导航">
        ${libraryTabs.map(([key, name]) => `<a href="#/library${key === "films" ? "" : "/" + key}" data-nav="${key}">${name}</a>`).join("")}
        <span class="nav-line" aria-hidden="true"></span>
      </nav>
      <div class="lib-controls">
        ${browseChips("category", categoryNames, browse.filters.category, "分类")}
        <div class="lib-actions"></div>
      </div>
      <div class="lib-applied" aria-label="已应用筛选" hidden></div>
      <div id="library-results"></div>
    </div>`;
  }
  if (browse.kind !== kind) {
    browse.kind = kind;
    browse.filters = { ...freshBrowse(kind), category: browse.filters.category };
  }
  syncNav(view.querySelector(".lib-tabs"), kind);
  refreshLibrary();
}

function libraryActions(actions, kind) {
  if (actions.dataset.kind === kind) return;
  actions.dataset.kind = kind;
  actions.innerHTML = `
    <span class="result-count" role="status"></span>
    <button class="btn btn-sm btn-ghost" data-act="sort" aria-controls="library-sort" aria-expanded="false">
      ${icon("sort", "ic-12")} <span class="sort-label"></span> <span class="sort-direction"></span>
    </button>
    ${kind !== "series" ? `<button class="btn btn-sm btn-ghost" data-act="filter" aria-controls="library-filters" aria-expanded="false">
      ${icon("filter", "ic-12")} <span class="filter-label">筛选</span>
    </button>` : ""}
    ${kind === "films" ? `<button class="btn btn-sm btn-ghost" data-act="layout">${icon("grid", "ic-12")} <span class="film-layout-label"></span></button>` : ""}
    ${kind === "series" ? `<div class="lib-view-toggle" role="group" aria-label="系列封面布局">
      ${[["poster", "海报"], ["backdrop", "横图"]].map(([mode, text]) => `<button data-act="layout" data-mode="${mode}">${text}</button>`).join("")}
    </div>` : ""}`;
}

function refreshLibrary() {
  const { kind, filters } = browse;
  const cover = browse.covers[kind];
  const [, label, unit] = libraryTabs.find(([key]) => key === kind);
  const list = libraryRows(kind, filters);
  const actions = view.querySelector(".lib-actions");
  libraryActions(actions, kind);
  actions.querySelector(".result-count").textContent = `${list.length} ${unit}${label}`;
  actions.querySelector(".sort-label").textContent = sortOptions[kind].find(([key]) => key === filters.sort)[1];
  const direction = actions.querySelector(".sort-direction");
  direction.textContent = filters.direction === "desc" ? "↓" : "↑";
  direction.setAttribute("aria-label", filters.direction === "desc" ? "降序" : "升序");
  const defaults = freshBrowse(kind);
  const active = filterFields(kind, releaseYears).filter(([key]) => filters[key] !== defaults[key]);
  const filter = actions.querySelector('[data-act="filter"]');
  if (filter) {
    filter.classList.toggle("is-filtered", active.length > 0);
    filter.querySelector(".filter-label").textContent = active.length ? `筛选 ${active.length}` : "筛选";
  }
  for (const chip of view.querySelectorAll('.lib-chips [data-key="category"]')) {
    chip.setAttribute("aria-pressed", String(chip.dataset.value === filters.category));
  }
  for (const button of actions.querySelectorAll('[data-act="layout"]')) {
    if (kind === "series") {
      button.setAttribute("aria-pressed", String(button.dataset.mode === cover));
    } else {
      const nextCover = cover === "poster" ? "横图" : "海报";
      button.dataset.mode = cover === "poster" ? "backdrop" : "poster";
      button.setAttribute("aria-label", `切换为${nextCover}布局`);
      button.querySelector(".film-layout-label").textContent = nextCover;
    }
  }
  const applied = view.querySelector(".lib-applied");
  applied.hidden = !active.length;
  applied.innerHTML = active.map(([key]) => {
    const label = key === "gender" && filters[key] === all ? "全部演员" : displayChoice(key, filters[key]);
    return `<button class="chip" data-act="lib-pick" data-key="${key}" data-value="${defaults[key]}" aria-label="移除筛选 ${esc(label)}">${esc(label)} ${icon("x", "ic-12")}</button>`;
  }).join("") + (active.length ? '<button class="btn btn-sm btn-ghost" data-act="reset">重置筛选</button>' : "");
  const results = view.querySelector("#library-results");
  if (kind === "films" && list.length) {
    renderLibraryFilms(results, list, cover);
  } else {
    results.innerHTML = !list.length ? `<div class="empty">${icon("search", "ic-20")}<div>没有符合条件的${label}<br /><button class="btn btn-sm lib-empty-reset" data-act="reset-all">清除筛选</button></div></div>`
      : kind === "people" ? renderPeople(list)
      : renderSeries(list, cover);
  }
  upgradeImages(results);
}

function renderLibraryFilms(results, films, cover) {
  const landscape = cover === "backdrop";
  let grid = results.firstElementChild;
  if (!grid?.classList.contains("lib-films") || grid.classList.contains("is-backdrop") !== landscape) {
    grid = document.createElement("div");
    grid.className = landscape ? "poster-grid lib-films is-backdrop" : "poster-grid lib-films";
    results.replaceChildren(grid);
  }
  const cards = new Map(Array.from(grid.children, (card) => [card.dataset.id, card]));
  const visible = new Set(films.map((film) => film.id));
  for (const [id, card] of cards) {
    if (!visible.has(id)) card.remove();
  }
  const template = document.createElement("template");
  let next = grid.firstElementChild;
  for (const film of films) {
    let card = cards.get(film.id);
    if (!card) {
      template.innerHTML = posterCard(film, cover);
      card = template.content.firstElementChild;
    }
    if (card === next) next = next.nextElementSibling;
    else grid.insertBefore(card, next);
  }
}

function renderPeople(list) {
  return `<div class="actor-directory">${list.map((person) => `
    <a class="actor-tile" href="#/person/${person.id}">
      <div class="actor-portrait"><img src="../assets/media/person-${person.id}-2x.webp" alt="" loading="lazy" /></div>
      <strong>${esc(person.name)}</strong>
      <span>${person.count} 部作品</span>
    </a>`).join("")}</div>`;
}

function renderSeries(list, cover) {
  return `<div class="series-grid ${cover === "backdrop" ? "is-backdrop" : ""}">${list.map((item) => {
    const members = item.films.map(filmById).filter(Boolean);
    const images = members.map((film) => coverSource(film, cover)).filter(Boolean).slice(0, 3);
    if (!images.length) images.push(item.poster);
    return `
      <a class="series-tile" href="#/series/${item.id}">
        <div class="series-tile-art" data-layers="${images.length}" aria-hidden="true">
          ${images.map((src) => `<div class="series-layer">${coverContents(src, "", true)}</div>`).join("")}
        </div>
        <strong>${esc(item.title)}</strong>
        <span>${item.count} 部馆藏</span>
      </a>`;
  }).join("")}</div>`;
}

function refreshAfterAction(trigger) {
  const focused = trigger === document.activeElement;
  refreshLibrary();
  if (focused && !trigger.isConnected) {
    view.querySelector('[data-act="filter"], [data-act="sort"]')?.focus({ preventScroll: true });
  }
}

function openSortPanel(trigger) {
  const { kind, filters } = browse;
  let draft = { sort: filters.sort, direction: filters.direction };
  const options = (key, choices) => choices.map(([value, label]) =>
    `<button class="menu-item" type="button" data-key="${key}" data-value="${value}">
      ${label}${icon("check", "ic-12")}
    </button>`,
  ).join("");
  const panel = togglePanel(trigger, "sort", "排序方式", `
    <div role="group" aria-label="排序依据">${options("sort", sortOptions[kind])}</div>
    <div class="menu-sep"></div>
    <div role="group" aria-label="排列方向">${options("direction", [["desc", "降序 ↓"], ["asc", "升序 ↑"]])}</div>
    <footer class="panel-footer">
      <button type="button" class="btn btn-sm btn-ghost" data-reset>重置</button>
      <button type="button" class="btn btn-sm btn-primary" data-confirm>确认</button>
    </footer>`);
  if (!panel) return;
  const sync = () => {
    for (const choice of panel.querySelectorAll("[data-key]")) {
      const { key, value } = choice.dataset;
      choice.setAttribute("aria-pressed", String(draft[key] === value));
    }
  };
  panel.addEventListener("click", ({ target }) => {
    const choice = target.closest("[data-key]");
    if (!choice) return;
    const { key, value } = choice.dataset;
    draft[key] = value;
    sync();
  });
  panel.querySelector("[data-reset]").addEventListener("click", () => {
    const { sort, direction } = freshBrowse(kind);
    draft = { sort, direction };
    sync();
  });
  panel.querySelector("[data-confirm]").addEventListener("click", () => {
    browse.filters = { ...browse.filters, ...draft };
    closePanel(true);
    refreshLibrary();
  });
  sync();
}

function openFilterPanel(trigger) {
  const { kind, filters } = browse;
  const [, entity, unit] = libraryTabs.find(([key]) => key === kind);
  let draft = { ...filters };
  const field = (key, label, choices) => `<fieldset>
    <legend>${label}</legend>
    <div class="lib-picks">
      ${choices.map((value) => `<label><input type="radio" name="${key}" value="${esc(value)}"><span class="chip">${esc(displayChoice(key, value))}</span></label>`).join("")}
    </div>
  </fieldset>`;
  const yearField = (choices) => `<fieldset>
    <legend><label for="lib-year">发行年份</label></legend>
    <select class="lib-year-select" id="lib-year" name="year">
      ${choices.map((year) => `<option value="${esc(year)}">${year === all ? "全部年份" : esc(year)}</option>`).join("")}
    </select>
  </fieldset>`;
  const panel = togglePanel(trigger, "filter", "筛选" + entity, `
    <form>
      <div class="filter-fields">
        ${filterFields(kind, releaseYears).map(([key, label, choices]) => key === "year" ? yearField(choices) : field(key, label, choices)).join("")}
      </div>
      <footer class="panel-footer">
        <button type="button" class="btn btn-sm btn-ghost" data-reset>重置</button>
        <button class="btn btn-sm btn-primary" type="submit"></button>
      </footer>
    </form>`);
  if (!panel) return;
  const form = panel.querySelector("form");
  const submit = form.querySelector('[type="submit"]');
  const sync = () => {
    for (const input of form.querySelectorAll('input[type="radio"]')) {
      input.checked = draft[input.name] === input.value;
    }
    const year = form.elements.namedItem("year");
    if (year) year.value = draft.year;
    submit.textContent = `查看 ${libraryRows(kind, draft).length} ${unit}${entity}`;
  };
  form.addEventListener("change", ({ target }) => {
    draft[target.name] = target.value;
    sync();
  });
  form.querySelector("[data-reset]").addEventListener("click", () => {
    draft = clearFilters(draft, kind);
    sync();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    browse.filters = draft;
    closePanel(true);
    refreshLibrary();
  });
  sync();
}

/* ---------- 影片详情 ---------- */
function openFilmStill(trigger) {
  const film = filmById(trigger.dataset.id);
  const stills = film.stills;
  let index = Number(trigger.dataset.index);
  const dialog = document.createElement("dialog");
  dialog.className = "still-dialog mat mat-panel";
  dialog.setAttribute("aria-labelledby", "still-title");
  dialog.innerHTML = `
    <header><h2 id="still-title"></h2><button type="button" class="icon-btn" aria-label="关闭剧照" autofocus>${icon("x", "ic-18")}</button></header>
    <img alt="">
    <footer>
      <button type="button" class="btn btn-sm" data-step="-1">上一张</button>
      <button type="button" class="btn btn-sm" data-step="1">下一张</button>
    </footer>`;
  const image = dialog.querySelector("img");
  const show = (step) => {
    index = (index + step + stills.length) % stills.length;
    dialog.querySelector("h2").textContent = `剧照 ${index + 1} / ${stills.length}`;
    image.src = stills[index];
    image.alt = `${film.title} · 剧照 ${index + 1}`;
  };
  dialog.querySelector("[autofocus]").addEventListener("click", () => dialog.close());
  for (const button of dialog.querySelectorAll("[data-step]")) {
    button.addEventListener("click", () => show(Number(button.dataset.step)));
    button.hidden = stills.length < 2;
  }
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    show(event.key === "ArrowLeft" ? -1 : 1);
  });
  dialog.addEventListener("close", () => {
    dialog.remove();
    trigger.focus({ preventScroll: true });
  });
  show(0);
  document.body.append(dialog);
  dialog.showModal();
}

function viewFilm(id) {
  const collectionId = parseHash().query.get("collection");
  const origin = collections.find((entry) => entry.id === collectionId);
  renderTopbar(origin ? "collections" : "library");
  const f = filmById(id);
  if (!f) return viewLibrary("films");
  const ed = selectedEdition(f, state.editions[f.id]);
  const ser = f.series ? seriesById(f.series) : null;
  const cast = f.cast.map(personById).filter(Boolean);
  const related = films.filter((x) => x.id !== f.id && x.category === f.category).slice(0, 6);
  const badges = playbackBadges(f, ed);
  view.innerHTML = `
  <div class="detail film-detail">
    <div class="detail-band">
      ${f.backdrop || f.poster ? `<img src="${f.backdrop || f.poster}" alt="" />` : ""}
    </div>
    <div class="detail-inner">
      <div class="crumbs">
        ${origin
          ? `<a href="#/collections">收藏夹</a>${icon("chevron-right", "ic-12")}<a href="${collectionHref(origin)}">${esc(origin.name)}</a>`
          : `<a href="#/library">片库</a>${icon("chevron-right", "ic-12")}<a href="#/library?cat=${encodeURIComponent(f.category)}">${esc(f.category)}</a>`}
        ${icon("chevron-right", "ic-12")}<span>${esc(f.title)}</span>
      </div>
      <div class="detail-head">
        <div class="detail-poster">
          <div class="pcard-art">${coverContents(f.poster || f.backdrop, f.title)}</div>
          <div class="under">
            <button class="btn btn-sm detail-favorite" type="button" data-act="fav" data-id="${f.id}" aria-label="喜欢" aria-pressed="${state.favs.has(f.id)}">${icon("heart", "ic-12")} <span data-favorite-label>${state.favs.has(f.id) ? "已喜欢" : "喜欢"}</span></button>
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
            ${f.rating != null ? `<span style="color:var(--amber)">★ ${f.rating}</span>` : "<span>未评分</span>"}<i class="sep"></i>
            <span data-watch-status>${f.seen ? "已看" : "未看"}</span>
            ${f.progress ? `<i class="sep"></i><span class="num">看到 ${f.progress.at}</span>` : ""}
          </div>
          <p class="syn">${esc(f.synopsis)}</p>
          <div class="detail-actions">
            <a class="btn btn-primary" href="#/player/${f.id}">${icon("play", "ic-12")} ${f.progress ? `继续播放 · ${f.progress.at}` : "从头播放"}</a>
            <button class="btn">${icon("queue", "ic-12")} 加入队列</button>
            <button class="btn btn-ghost" data-act="watch-toggle" data-id="${f.id}" aria-pressed="${f.seen}">${icon("check", "ic-12")} <span>${f.seen ? "已看过" : "标记已看"}</span></button>
            <span class="spacer"></span>
            <button class="icon-btn" aria-label="更多">${icon("more-h")}</button>
          </div>
          <div class="tag-row">
            ${badges.map((badge) => `<span class="badge">${esc(badge)}</span>`).join("")}
            ${f.supportsChinese === true ? '<span class="badge badge-ice">支持中文</span>' : ""}
          </div>
        </div>
        <aside class="detail-side film-versions mat mat-panel">
          <h3>播放版本</h3>
          ${f.editions.map((e) => `
            <button type="button" class="edition" aria-pressed="${e.id === ed.id}" data-act="edition" data-id="${f.id}" data-ed="${e.id}">
              <span class="radio"></span>
              <span><strong>${esc(e.label)}</strong><span>${esc(editionSpec(e))}</span></span>
            </button>`).join("")}
          <div class="file-block">
            <code title="${esc(ed.file)}">${esc(ed.file)}</code>
            <div class="row"><span class="badge badge-mint">${icon("check", "ic-12")} 可播</span></div>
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
          ${f.stills?.length ? `<section class="panel-block film-stills">
            <h3>剧照 <span class="more">${f.stills.length} 张</span></h3>
            <div class="still-strip">
              ${f.stills.map((src, index) => `<button type="button" data-act="film-still" data-id="${f.id}" data-index="${index}" aria-label="查看剧照 ${index + 1}"><img src="${esc(src)}" alt="" loading="lazy" decoding="async"></button>`).join("")}
            </div>
          </section>` : ""}
          <section class="panel-block">
            <h3>${icon("film", "ic-12")} 同分类${esc(f.category)} <a class="more" href="#/library">进入片库 →</a></h3>
            <div class="poster-grid film-related">${related.map(posterCard).join("")}</div>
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
        <button class="btn btn-sm" data-act="person-fav" data-id="${p.id}" aria-pressed="${favoriteActors().includes(p.id)}">${icon("heart", "ic-12")} ${favoriteActors().includes(p.id) ? "已收藏" : "收藏"}</button>
      </div>
    </div>
    <div class="section-head"><h2>参演作品</h2><span class="count">${works.length} 部</span><a class="more" href="#/library/people">全部演员 ${icon("arrow-right", "ic-12")}</a></div>
    ${works.length ? `<div class="poster-grid">${works.map(posterCard).join("")}</div>` : `<div class="empty">${icon("film", "ic-20")}<div>暂未关联片库作品<br /><span style="font-size:11px">可在管理端的人物页整理关联</span></div></div>`}
  </div>`;
}

/* ---------- 收藏 ---------- */
function viewCollections(tab) {
  renderTopbar("collections");
  const collection = collections.find((entry) => encodeURIComponent(entry.id) === tab);
  if (collection) return viewCollection(collection);
  const likes = tab === "likes";
  const favFilms = libraryFilms.filter((film) => state.favs.has(film.id));
  view.innerHTML = `
    <div class="lib-head"><h1>收藏</h1></div>
    <div class="collection-toolbar">
      <nav class="col-tabs seg" aria-label="收藏导航">
        <a href="#/collections" ${likes ? "" : 'aria-current="page"'}>收藏夹 · ${collections.length}</a>
        <a href="#/collections/likes" ${likes ? 'aria-current="page"' : ""}>喜欢的影片 · ${favFilms.length}</a>
      </nav>
      ${likes ? "" : `<button class="btn btn-sm" type="button" data-act="collection-new" aria-controls="collection-new" aria-expanded="false">${icon("plus", "ic-12")} 新建收藏夹</button>`}
    </div>
    <div id="collection-results"></div>`;
  const results = view.querySelector("#collection-results");
  if (likes && favFilms.length) {
    renderLibraryFilms(results, favFilms, "poster");
  } else if (likes) {
    results.innerHTML = `<div class="empty">${icon("heart", "ic-20")}<span>还没有喜欢的影片</span></div>`;
  } else {
    results.innerHTML = `<div class="col-grid">${collections.map(collectionCard).join("")}</div>`;
  }
}

const collectionHref = (collection) => "#/collections/" + encodeURIComponent(collection.id);

function viewCollection(collection) {
  const films = collection.films.map(filmById).filter(Boolean);
  view.innerHTML = `
    <section data-collection-view="${esc(collection.id)}">
      <div class="crumbs"><a href="#/collections">${icon("chevron-left", "ic-12")} 返回收藏夹</a></div>
      <header class="collection-detail-head">
        ${renderCollectionCovers(collection, 3)}
        <div>
          <h1>${esc(collection.name)}</h1>
          ${collection.description ? `<p>${esc(collection.description)}</p>` : ""}
          <small>${films.length} 部影片</small>
        </div>
      </header>
      <div class="collection-films"></div>
    </section>`;
  const results = view.querySelector(".collection-films");
  if (films.length) renderLibraryFilms(results, films, "poster");
  else results.innerHTML = `<div class="empty">${icon("bookmark", "ic-20")}<span>这个收藏夹还没有影片</span><a class="btn btn-sm" href="#/library">浏览片库</a></div>`;
}

function renderCollectionCovers(collection, limit) {
  const films = collection.films.map(filmById).filter(Boolean);
  const firstCover = films.find((film) => film.poster || film.backdrop);
  const wide = collection.coverPreview === "backdrop"
    ? films.find((film) => film.backdrop)?.backdrop
    : firstCover && !firstCover.poster ? firstCover.backdrop : null;
  const covers = wide ? [wide] : films.map((film) => coverSource(film, "poster")).filter(Boolean).slice(0, limit);
  if (!covers.length) covers.push(null);
  return `<span class="col-covers" data-count="${covers.length}" aria-hidden="true">
    ${covers.map((src) => `<span class="col-cover">${coverContents(src, "", covers.length < 3)}</span>`).join("")}
  </span>`;
}

function collectionCard(collection) {
  return `<a class="col-card" data-collection-card="${esc(collection.id)}" href="${collectionHref(collection)}">
    ${renderCollectionCovers(collection, 3)}
    <strong>${esc(collection.name)}</strong>
    ${collection.description ? `<p class="ellipsis" title="${esc(collection.description)}">${esc(collection.description)}</p>` : ""}
    <div class="row">${collection.films.length} 部 <span class="spacer"></span>${icon("chevron-right", "ic-12")}</div>
  </a>`;
}

function openNewCollection(trigger) {
  const panel = togglePanel(trigger, "new-collection", "新建收藏夹", `
    <form>
      <label for="collection-title">收藏夹名称</label>
      <input id="collection-title" name="name" required maxlength="120" autocomplete="off">
      <footer class="panel-footer">
        <button type="button" class="btn btn-sm btn-ghost" data-cancel>取消</button>
        <button type="submit" class="btn btn-sm btn-primary">创建</button>
      </footer>
    </form>`);
  if (!panel) return;
  const form = panel.querySelector("form");
  const input = form.elements.namedItem("name");
  input.focus({ preventScroll: true });
  input.addEventListener("input", () => input.setCustomValidity(""));
  panel.querySelector("[data-cancel]").addEventListener("click", () => closePanel(true));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name || collections.some((entry) => normalizeCollectionName(entry.name) === normalizeCollectionName(name))) {
      input.setCustomValidity(name ? "已存在同名收藏夹" : "请输入收藏夹名称");
      input.reportValidity();
      return;
    }
    collections.unshift({ id: crypto.randomUUID(), name, description: "", films: [] });
    closePanel();
    render();
    view.querySelector('[data-act="collection-new"]').focus({ preventScroll: true });
    toast("已创建收藏夹");
  });
}

/* ---------- 播放器 ---------- */
function viewPlayer(id) {
  const f = filmById(id);
  if (!f) return go("/library");
  renderTopbar("library");
  body.classList.add("playing");
  const initialEdition = selectedEdition(f, state.editions[id]);
  state.player = {
    id: f.id,
    pct: f.progress?.pct ?? 0,
    playing: true,
    edition: initialEdition.id,
    subtitle: f.subtitles[0],
    muted: false,
  };
  const total = f.runtime * 60;
  const now = Math.round((total * state.player.pct) / 100);
  const stamp = (s) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const queue = (f.series ? seriesById(f.series).films : films.slice(0, 4).map((x) => x.id)).map(filmById);
  view.innerHTML = `
  <div class="player">
    <div class="player-stage" ${f.backdrop || f.poster ? `style="background-image:url('${f.backdrop || f.poster}')"` : ""}></div>
    <header class="p-top mat mat-chrome">
      <button class="icon-btn" data-act="back" aria-label="返回">${icon("arrow-left", "ic-18")}</button>
      <div class="title"><strong>${esc(f.title)}</strong><span id="p-meta">${esc(f.original)} · ${f.year} · ${esc(initialEdition.label)}</span></div>
      <span class="badge badge-accent" style="margin-left:6px">继续播放</span>
      <span class="spacer"></span>
      <button class="btn btn-sm" id="p-quality">${icon("monitor", "ic-12")} ${esc(initialEdition.label)}</button>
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
        <span class="badge badge-ice" id="p-hdr">${esc([versionCodec(initialEdition), initialEdition.hdr].filter(Boolean).join(" · "))}</span>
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
document.addEventListener("click", (event) => {
  const el = event.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act;
  if (act === "collection-new") return openNewCollection(el);
  if (act === "fav") {
    event.stopPropagation();
    const id = el.dataset.id;
    const liked = !state.favs.has(id);
    if (liked) state.favs.add(id);
    else state.favs.delete(id);
    for (const button of view.querySelectorAll(`[data-act="fav"][data-id="${CSS.escape(id)}"]`)) {
      button.setAttribute("aria-pressed", String(liked));
      const label = button.querySelector("[data-favorite-label]");
      if (label) label.textContent = liked ? "已喜欢" : "喜欢";
    }
    toast(liked ? "已加入喜欢的影片" : "已取消喜欢");
    const { name, id: tab } = parseHash();
    if (name === "collections" && tab === "likes") render();
    if (name === "library" && browse.filters.favorite !== all) refreshAfterAction(el);
    return;
  }
  if (act === "play") {
    event.stopPropagation();
    go("/player/" + el.dataset.id);
    return;
  }
  if (act === "film") {
    const collectionId = el.closest("[data-collection-view]")?.dataset.collectionView;
    go("/film/" + el.dataset.id + (collectionId ? "?collection=" + encodeURIComponent(collectionId) : ""));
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
      if (hdr && ed) hdr.textContent = [versionCodec(ed), ed.hdr].filter(Boolean).join(" · ");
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
    openCollector(el);
    return;
  }
  if (act === "retry") {
    state.forced = null;
    toast("已重新加载");
    return render();
  }
  if (act === "cast") return toast("已连接客厅 Apple TV");
  if (act === "toast") return toast(el.dataset.text || "已完成");
  if (act === "settings") return openSettings(el);
  if (act === "sort") return openSortPanel(el);
  if (act === "filter") return openFilterPanel(el);
  if (act === "person-fav") {
    const id = el.dataset.id;
    const saved = !toggleFavoriteActor(id);
    el.setAttribute("aria-pressed", String(!saved));
    el.innerHTML = `${icon("heart", "ic-12")} ${saved ? "收藏" : "已收藏"}`;
    toast(saved ? "已取消收藏演员" : "已收藏演员");
    return;
  }
  if (act === "reset" || act === "reset-all") {
    browse.filters = clearFilters(browse.filters, browse.kind);
    if (act === "reset-all") browse.filters.category = all;
    return refreshAfterAction(el);
  }
  if (act === "layout") {
    browse.covers[browse.kind] = el.dataset.mode;
    return refreshAfterAction(el);
  }
  if (act === "lib-pick") {
    browse.filters = { ...browse.filters, [el.dataset.key]: el.dataset.value };
    return refreshAfterAction(el);
  }
  if (act === "film-still") return openFilmStill(el);
  if (act === "watch-toggle") {
    const film = filmById(el.dataset.id);
    film.seen = !film.seen;
    el.setAttribute("aria-pressed", String(film.seen));
    el.querySelector("span").textContent = film.seen ? "已看过" : "标记已看";
    view.querySelector("[data-watch-status]").textContent = film.seen ? "已看" : "未看";
    toast(film.seen ? "已标记为已看" : "已标记为未看");
    return;
  }
  if (act === "edition") {
    if (el.getAttribute("aria-pressed") === "true") return;
    state.editions[el.dataset.id] = el.dataset.ed;
    viewFilm(el.dataset.id);
    upgradeImages(view);
    view.querySelector('.edition[aria-pressed="true"]').focus({ preventScroll: true });
    return;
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
  if (document.querySelector(".still-dialog[open], .collector[open]")) return;
  if (panelOpen()) {
    if (event.key === "Escape") {
      event.preventDefault();
      closePanel(true);
    }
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
  document.querySelector(".collector[open]")?.close();
  closePanel();
  const { name, id, query } = parseHash();
  const returningFromCollection = view.querySelector("[data-collection-view]")?.dataset.collectionView;
  const routeKey = name + "/" + id + "?" + query;
  const changed = routeKey !== lastRoute;
  lastRoute = routeKey;
  const updatingLibrary = name === "library" && view.querySelector(".library-browse");
  if (updatingLibrary) view.classList.remove("view-enter");
  if (name === "discover" || name === "") viewDiscover();
  else if (name === "library") {
    const category = query.get("cat");
    if (changed && categoryNames.includes(category)) browse.filters.category = category;
    viewLibrary(id === "people" ? "people" : id === "series" ? "series" : "films");
  }
  else if (name === "film") viewFilm(id);
  else if (name === "series") {
    if (seriesById(id)) rememberSeries(id);
    viewSeries(id);
  }
  else if (name === "person") viewPerson(id);
  else if (name === "collections") viewCollections(id);
  else if (name === "player") viewPlayer(id);
  else viewDiscover();
  if (updatingLibrary) return;
  if (name !== "player") window.scrollTo({ top: 0, behavior: "instant" });

  if (name === "collections" && !id && returningFromCollection) {
    const card = view.querySelector(`[data-collection-card="${CSS.escape(returningFromCollection)}"]`);
    card?.focus({ preventScroll: true });
    card?.scrollIntoView({ block: "nearest" });
  }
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
window.addEventListener("storage", ({ key }) => {
  if (!isViewingHistoryUpdate(key)) return;
  const recent = view.querySelector("#discover-recent-series");
  const actors = view.querySelector("#discover-recent-actors");
  if (recent) recent.innerHTML = recentSeriesCard();
  if (actors) actors.innerHTML = recentActors();
  if (recent || actors) upgradeImages(view);
});
window.addEventListener("hashchange", render);
render();
