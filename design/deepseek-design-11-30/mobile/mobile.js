import {
  films, people, series, collections, continueWatching, recentlyAdded, stats,
  filmById, personById, seriesById, personFilms,
} from "../assets/js/data.js";
import { icon, mountScene, parseHash, go, toast, esc, fmtDate, upgradeImages, setToastHost } from "../assets/js/ui.js";
import { applyTheme, themeSwatchesHTML } from "../assets/js/theme.js";

mountScene();
setToastHost(document.getElementById("screen"));

const forcedParam = new URLSearchParams(location.search).get("state");
const scroll = document.getElementById("scroll");
scroll.addEventListener("animationend", () => scroll.classList.remove("view-enter"));
const tabbar = document.getElementById("tabbar");
const list = document.getElementById("list");
const state = {
  tab: "films",
  cat: "全部",
  sheet: null,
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
  ["film/dune2", "影片详情", "版本与演员"],
  ["player/dune2", "播放器", "玻璃控件"],
  ["collections", "收藏", "片单与喜欢的演员"],
  ["profile", "我的", "记录与设置"],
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

const mPoster = (f) => `
  <a class="m-card ${state.selecting?.has(f.id) ? "selected" : ""}" href="#/film/${f.id}" data-film="${f.id}">
    <div class="art">
      <img src="${f.poster}" alt="${esc(f.title)}" loading="lazy" />
      ${state.selecting ? `<span class="pick">${state.selecting.has(f.id) ? icon("check", "ic-12") : ""}</span>` : ""}
      <button class="fav" data-act="fav" data-id="${f.id}" aria-pressed="${state.favs.has(f.id)}" aria-label="喜欢">${icon("heart", "ic-12")}</button>
      ${f.progress ? `<div class="prog"><i style="width:${f.progress.pct}%"></i></div>` : ""}
    </div>
    <div class="nm">${esc(f.title)}</div>
    <div class="mt">${f.year} · ${esc(f.category)}</div>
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
  const cont = continueWatching.map(filmById).filter(Boolean);
  const rail = series.slice(0, 4);
  return `
  <div class="m-top">
    <div class="hello"><span>私人影院 · 11 月 30 日</span><strong>晚上好</strong></div>
    <div class="acts">
      <button class="m-btn" data-act="toast" data-text="搜索片库">${icon("search", "ic-18")}</button>
      <a class="m-avatar" href="#/profile">W</a>
    </div>
  </div>
  <div class="m-page">
    <div class="m-head"><h2>继续观看</h2><span class="count">${cont.length}</span><a href="#/library">全部 ${icon("chevron-right", "ic-12")}</a></div>
  </div>
  <div class="hero-strip">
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
    <div class="m-grid">${recentlyAdded.slice(0, 9).map(mPoster).join("")}</div>

    <div class="m-head"><h2>沿着系列看</h2><a href="#/library">全部 ${icon("chevron-right", "ic-12")}</a></div>
  </div>
  <div class="m-rail">
    ${rail.map((s) => `
      <a class="m-series" href="#/film/${s.films[0]}">
        <div class="cover">
          ${s.films.slice(0, 2).map((id) => `<img src="${filmById(id).poster}" alt="" />`).join("")}
        </div>
        <div class="meta"><strong>${esc(s.title)}</strong><span>${s.films.length} 部 · ${s.year}</span></div>
      </a>`).join("")}
  </div>
  <div class="m-page">
    <div class="m-head"><h2>收藏的演员</h2><a href="#/library/people">全部 ${icon("chevron-right", "ic-12")}</a></div>
  </div>
  <div class="cast-rail">
    ${people.filter((p) => p.favorite).map((p) => `
      <a class="cast-p" href="#/person/${p.id}"><img src="../assets/media/person-${p.id}-2x.webp" alt="" /><span>${esc(p.name)}</span></a>`).join("")}
  </div>`;
}

/* ---------- 片库 ---------- */
function viewLibrary(kind = "films") {
  state.tab = kind;
  if (state.forced === "error") {
    return `<div class="m-page" style="padding-top:8px">${mError("片库读取失败", "连接媒体库超时。分类与排序已保留，可以原位重试。")}</div>`;
  }
  if (state.forced === "loading") {
    return `<div class="m-page" style="padding-top:8px">
      <div class="sk" style="height:78px;border-radius:12px;margin-bottom:12px"></div>
      ${skCards(9)}
    </div>`;
  }
  const cats = ["全部", "科幻", "动画", "剧情", "犯罪", "动作", "纪录片"];
  const items = films.filter((f) => state.cat === "全部" || f.category === state.cat);
  const body = kind === "people"
    ? `<div style="display:grid;gap:8px">${people.slice(0, 18).map((p) => `
        <a href="#/person/${p.id}" style="display:flex;align-items:center;gap:10px;padding:7px;border-radius:12px;border:1px solid var(--line-1);background:rgba(255,255,255,.025)">
          <img src="../assets/media/person-${p.id}-2x.webp" alt="" style="width:36px;height:36px;border-radius:50%;object-fit:cover" />
          <span style="display:grid"><strong style="font-size:11.5px">${esc(p.name)}</strong><span style="font-size:9.5px;color:var(--text-4)">${esc(p.en)}</span></span>
          <span style="margin-left:auto;font-size:9.5px;color:var(--text-4);font-family:var(--font-num)">${personFilms(p.id).length} 部</span>
        </a>`).join("")}</div>`
    : kind === "series"
      ? `<div style="display:grid;gap:10px">${series.map((s) => `
          <a href="#/film/${s.films[0]}" style="border-radius:14px;overflow:hidden;border:1px solid var(--line-1)">
            <div style="display:flex;gap:4px;padding:8px;background:linear-gradient(150deg,#191e28,#101218)">
              ${s.films.slice(0, 3).map((id) => `<img src="${filmById(id).poster}" alt="" style="width:31%;aspect-ratio:2/3;object-fit:cover;border-radius:5px;border:1px solid rgba(255,255,255,.14)" />`).join("")}
            </div>
            <div style="padding:8px 10px"><strong style="font-size:11.5px">${esc(s.title)}</strong><div style="font-size:9.5px;color:var(--text-4)">${s.films.length} 部 · ${s.year}</div></div>
          </a>`).join("")}</div>`
      : `<div class="m-grid">${items.map(mPoster).join("")}</div>`;

  return `
  <div class="m-page" style="padding-top:2px">
    <div class="m-sticky">
      <div class="m-tabs">
        <a href="#/library" ${kind === "films" ? 'aria-current="page"' : ""}>影片</a>
        <a href="#/library/people" ${kind === "people" ? 'aria-current="page"' : ""}>演员</a>
        <a href="#/library/series" ${kind === "series" ? 'aria-current="page"' : ""}>系列</a>
      </div>
      <div class="m-cats">
        ${cats.map((c) => `<button class="chip" data-act="cat" data-cat="${c}" aria-pressed="${state.cat === c}">${c}</button>`).join("")}
      </div>
      <div class="m-sortrow">
        <span class="num">${kind === "films" ? items.length : kind === "people" ? people.length : series.length} 个结果</span>
        <span style="flex:1"></span>
        <button data-act="toast" data-text="按添加时间排序">${icon("sort", "ic-12")} 添加时间</button>
        <button data-act="sheet" data-sheet="filter">${icon("filter", "ic-12")} 筛选</button>
      </div>
    </div>
    ${body}
    <div style="height:6px"></div>
  </div>`;
}

/* ---------- 详情 ---------- */
function viewFilm(id) {
  const f = filmById(id) || films[0];
  const ed = state.edition[f.id] ?? f.editions[0].id;
  const edition = f.editions.find((e) => e.id === ed) || f.editions[0];
  const cast = f.cast.map(personById).filter(Boolean);
  const ser = f.series ? seriesById(f.series) : null;
  return `
  <div class="detail-hero">
    <img src="${f.backdrop || f.poster}" alt="" />
    <div class="detail-top">
      <a class="m-btn" href="#/library" aria-label="返回">${icon("arrow-left", "ic-18")}</a>
      <span style="flex:1"></span>
      <button class="m-btn" data-act="fav" data-id="${f.id}" aria-pressed="${state.favs.has(f.id)}" aria-label="喜欢">${icon("heart", "ic-18")}</button>
      <button class="m-btn" data-act="toast" data-text="更多">${icon("more-h", "ic-18")}</button>
    </div>
  </div>
  <div class="m-page detail-body">
    <div class="detail-title-row">
      <img src="${f.poster}" alt="" />
      <div>
        <h1>${esc(f.title)}</h1>
        <div class="orig">${esc(f.original)}</div>
        <div class="d-meta">
          <span>${f.year}</span><i class="dot" style="width:3px;height:3px;background:var(--text-4);box-shadow:none"></i>
          <span>${Math.floor(f.runtime / 60)} 小时 ${f.runtime % 60} 分</span>
          <span class="badge" style="height:18px">${esc(f.category)}</span>
          <span style="color:var(--amber)">★ ${f.rating}</span>
        </div>
      </div>
    </div>
    <div class="d-actions">
      <a class="play-cta" href="#/player/${f.id}">${icon("play", "ic-18")} ${f.progress ? "继续 · " + f.progress.at : "播放"}</a>
      <button class="ghost-btn" data-act="toast" data-text="已加入收藏夹" aria-label="加入收藏夹">${icon("bookmark", "ic-18")}</button>
      <button class="ghost-btn" data-act="toast" data-text="已标记为已看" aria-label="标记已看">${icon("check", "ic-18")}</button>
    </div>
    <p class="d-syn">${esc(f.synopsis)}</p>

    <div class="d-section">
      <h2>${icon("monitor", "ic-12")} 播放版本 <a href="#" data-act="sheet" data-sheet="versions">切换</a></h2>
      <div class="edition-row" role="radio" aria-checked="true" data-act="sheet" data-sheet="versions">
        <span class="radio"></span>
        <div style="display:grid"><strong>${esc(edition.label)} · ${esc(edition.hdr)}</strong><span>${esc(edition.spec)} · ${esc(edition.size)}</span></div>
        <span style="margin-left:auto;color:var(--text-4)">${icon("chevron-down", "ic-12")}</span>
      </div>
      <div class="edition-row" aria-checked="false" data-act="toast" data-text="字幕：简中 / 繁中 / 英">
        <span style="color:var(--text-3)">${icon("subtitles", "ic-12")}</span>
        <div style="display:grid"><strong>字幕 · ${f.subtitles.join(" / ")}</strong><span>外挂字幕 · 可切换</span></div>
        <span style="margin-left:auto;color:var(--text-4)">${icon("chevron-down", "ic-12")}</span>
      </div>
    </div>

    ${cast.length ? `<div class="d-section">
      <h2>${icon("users", "ic-12")} 演员</h2>
    </div>
    <div class="cast-rail" style="margin:0 -16px">
      ${cast.map((p) => `<a class="cast-p" href="#/person/${p.id}"><img src="../assets/media/person-${p.id}-2x.webp" alt="" /><span>${esc(p.name)}</span></a>`).join("")}
    </div>` : ""}

    ${ser ? `<div class="d-section">
      <h2>${icon("layers", "ic-12")} 所属系列</h2>
      <a class="m-col" href="#/film/${ser.films[0]}">
        <div class="cov">${ser.films.slice(0, 3).map((x) => `<img src="${filmById(x).poster}" alt="" />`).join("")}</div>
        <div style="display:grid"><strong>${esc(ser.title)}</strong><p>${ser.films.length} 部馆藏 · ${ser.year}</p><span class="n">按上映顺序</span></div>
      </a>
    </div>` : ""}

    <div class="d-section">
      <h2>${icon("info", "ic-12")} 资料</h2>
      <div class="set-list">
        <div class="set-row">${icon("user", "ic-12")} 导演<span class="v">${esc(f.director)}</span></div>
        <div class="set-row">${icon("calendar", "ic-12")} 入库<span class="v">${fmtDate(f.added)}</span></div>
        <div class="set-row">${icon("hard-drive", "ic-12")} 文件<span class="v">${esc(edition.size)} · ${esc(edition.audio)}</span></div>
      </div>
    </div>
  </div>`;
}

/* ---------- 播放器 ---------- */
function viewPlayer(id) {
  const f = filmById(id) || films[0];
  state.pct = f.progress?.pct ?? 0;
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
      <a class="m-btn" href="#/film/${f.id}" aria-label="返回">${icon("arrow-left", "ic-18")}</a>
      <div class="t"><strong>${esc(f.title)}</strong><span>${esc(f.editions[0].label)} · ${esc(f.editions[0].hdr)}</span></div>
      <span style="flex:1"></span>
      <button class="m-btn" data-act="toast" data-text="投屏到客厅">${icon("cast", "ic-18")}</button>
    </div>
    <div class="m-center">
      <button id="m-toggle" aria-label="暂停">${icon("pause", "ic-24")}</button>
    </div>
    <div class="m-controls mat mat-sheet">
      <div class="m-seek"><div class="track"><div class="fill" id="m-fill" style="width:${state.pct}%"></div></div></div>
      <div class="m-crow">
        <span class="tm"><b id="m-now">${stamp(now)}</b> / ${stamp(total)}</span>
        <span class="badge badge-ice" style="height:17px">${esc(f.editions[0].label)}</span>
        <span style="flex:1"></span>
        <button class="m-btn" style="width:28px;height:28px" data-act="sheet" data-sheet="versions" aria-label="版本">${icon("sliders", "ic-16")}</button>
        <button class="m-btn" style="width:28px;height:28px" data-act="toast" data-text="字幕：简中" aria-label="字幕">${icon("subtitles", "ic-16")}</button>
        <button class="m-btn" style="width:28px;height:28px" data-act="toast" data-text="全屏" aria-label="全屏">${icon("maximize", "ic-16")}</button>
      </div>
    </div>
  </div>`;
}

/* ---------- 收藏 ---------- */
function viewCollections() {
  return `
  <div class="m-top">
    <div class="hello"><span>个人整理</span><strong>收藏</strong></div>
    <div class="acts"><button class="m-btn" data-act="toast" data-text="新建收藏夹">${icon("plus", "ic-18")}</button></div>
  </div>
  <div class="m-page">
    <div class="m-seg"><button aria-selected="true">喜欢的影片 · ${state.favs.size}</button><button>演员 · 5</button><button>片单 · ${collections.length}</button></div>
    <div class="m-col-list">
      ${collections.map((c) => `
        <a class="m-col" href="#/library">
          <div class="cov">${c.films.slice(0, 3).map((id) => `<img src="${filmById(id).poster}" alt="" />`).join("")}</div>
          <div style="display:grid"><strong>${esc(c.name)}</strong><p class="ellipsis">${esc(c.description)}</p><span class="n">${c.films.length} 部</span></div>
        </a>`).join("")}
    </div>
    <div class="m-head"><h2>喜欢的影片</h2><span class="count">${state.favs.size}</span></div>
    <div class="m-grid">${films.filter((f) => state.favs.has(f.id)).slice(0, 9).map(mPoster).join("")}</div>
  </div>`;
}

/* ---------- 我的 ---------- */
function viewProfile() {
  return `
  <div class="m-page" style="padding-top:8px">
    <div class="profile-card mat mat-panel">
      <span class="big">W</span>
      <div><h2>Wuxinbo</h2><p>个人资料 · 单账号 · 本地</p></div>
      <span style="margin-left:auto;color:var(--text-4)">${icon("chevron-right", "ic-18")}</span>
    </div>
    <div class="stat-mini">
      <div><b>${stats.films}</b><span>影片</span></div>
      <div><b>${stats.watchHours}</b><span>小时</span></div>
      <div><b>${stats.collections}</b><span>片单</span></div>
    </div>
    <div class="m-head"><h2>观看</h2></div>
    <div class="set-list">
      <div class="set-row">${icon("clock", "ic-16")} 观看记录<span class="v">继续最近 4 部</span></div>
      <div class="set-row">${icon("heart", "ic-16")} 喜欢的影片<span class="v">${state.favs.size} 部</span></div>
      <div class="set-row">${icon("bookmark", "ic-16")} 收藏夹<span class="v">${collections.length} 个</span></div>
    </div>
    <div class="m-head"><h2>播放与账号</h2></div>
    <div class="set-list">
      <div class="set-row">${icon("monitor", "ic-16")} 默认清晰度<span class="v">4K UHD</span></div>
      <div class="set-row">${icon("subtitles", "ic-16")} 字幕语言<span class="v">简体中文</span></div>
      <div class="set-row">${icon("wifi", "ic-16")} 仅局域网播放<span class="v">关闭</span></div>
      <div class="set-row">${icon("shield", "ic-16")} 管理端<span class="v">在浏览器中打开</span></div>
    </div>
    <div class="m-head"><h2>外观</h2></div>
    <div class="set-list" style="padding:11px 12px">
      <div style="font-size:10px;letter-spacing:.06em;color:var(--text-4);margin-bottom:8px">主题色 · 影响强调与氛围光</div>
      <div class="theme-chips">${themeSwatchesHTML()}</div>
    </div>
    <div class="m-head"><h2>关于</h2></div>
    <div class="set-list">
      <div class="set-row">${icon("info", "ic-16")} 版本<span class="v">0.9.4</span></div>
      <div class="set-row">${icon("hard-drive", "ic-16")} 媒体服务器<span class="v">Mac · 在线</span></div>
    </div>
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
      <button class="m-btn" data-act="toast" data-text="已收藏该演员">${icon("heart", "ic-18")}</button>
    </div>
    <div style="display:flex;align-items:center;gap:14px;margin:6px 0 16px">
      <img src="../assets/media/person-${p.id}-2x.webp" alt="" style="width:74px;height:74px;border-radius:50%;object-fit:cover;border:1px solid var(--line-2);box-shadow:0 16px 30px -18px #000" />
      <div><h1 style="font-size:19px">${esc(p.name)}</h1><div style="font-size:10px;color:var(--text-4);letter-spacing:.04em">${esc(p.en)}</div><div style="margin-top:5px"><span class="badge badge-ice">馆藏 ${works.length} 部</span></div></div>
    </div>
    <div class="m-head" style="margin-top:0"><h2>参演作品</h2><span class="count">${works.length}</span></div>
    <div class="m-grid">${works.map(mPoster).join("")}</div>
  </div>`;
}

/* ---------- sheet ---------- */
function sheetHTML() {
  if (!state.sheet) return "";
  if (state.sheet === "filter") {
    return `
    <div class="m-scrim" data-act="close-sheet"></div>
    <div class="m-sheet mat mat-sheet">
      <div class="grip"></div>
      <h3>筛选</h3>
      <div class="sheet-row">观看状态<span class="val">全部</span>${icon("chevron-right", "ic-12")}</div>
      <div class="sheet-row">我的评分<span class="val">不限</span>${icon("chevron-right", "ic-12")}</div>
      <div class="sheet-row">发行年份<span class="val">不限</span>${icon("chevron-right", "ic-12")}</div>
      <div class="sheet-row">画质<span class="val">4K 优先</span>${icon("chevron-right", "ic-12")}</div>
      <div style="display:flex;gap:8px;margin-top:14px">
        <button class="ghost-btn" style="flex:1;width:auto" data-act="close-sheet">重置</button>
        <button class="play-cta" style="flex:2" data-act="close-sheet">查看 38 个结果</button>
      </div>
    </div>`;
  }
  const f = filmById("dune2");
  return `
  <div class="m-scrim" data-act="close-sheet"></div>
  <div class="m-sheet mat mat-sheet">
    <div class="grip"></div>
    <h3>播放版本</h3>
    ${f.editions.map((e, i) => `
      <div class="sheet-row" data-act="pick-edition" data-id="${e.id}" aria-checked="${i === 0}">
        <span class="radio" style="width:13px;height:13px;border-radius:50%;border:1px solid ${i === 0 ? "var(--accent)" : "var(--line-3)"};display:grid;place-items:center">${i === 0 ? '<i style="width:6px;height:6px;border-radius:50%;background:var(--accent);display:block"></i>' : ""}</span>
        <div style="display:grid"><strong style="font-size:11.5px">${esc(e.label)} · ${esc(e.hdr)}</strong><span style="font-size:9.5px;color:var(--text-4);font-family:var(--font-num)">${esc(e.spec)} · ${esc(e.size)}</span></div>
        <span class="val">${i === 0 ? "当前" : "选择"}</span>
      </div>`).join("")}
    <div style="font-size:9.5px;color:var(--text-4);margin-top:10px">切换版本会重新定位到同一时间点，不会自动开始播放。</div>
  </div>`;
}

/* ---------- 路由 ---------- */
function attachSheetDrag(sheet) {
  let startY = null;
  let dy = 0;
  sheet.style.animation = "none";
  sheet.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    startY = event.clientY;
    dy = 0;
    sheet.style.transition = "none";
    sheet.setPointerCapture?.(event.pointerId);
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
      state.sheet = null;
      render();
    }
    dy = 0;
  };
  sheet.addEventListener("pointerup", finish);
  sheet.addEventListener("pointercancel", finish);
}

let idleCleanup = null;
function initPlayerIdle(root) {
  let timer;
  const hide = () => root.classList.add("idle");
  const show = () => {
    root.classList.remove("idle");
    clearTimeout(timer);
    timer = setTimeout(hide, 2600);
  };
  const onMove = () => show();
  root.addEventListener("pointermove", onMove);
  root.addEventListener("pointerdown", onMove);
  show();
  idleCleanup = () => {
    clearTimeout(timer);
    root.removeEventListener("pointermove", onMove);
    root.removeEventListener("pointerdown", onMove);
  };
}

let lastRoute = "";
function render() {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
  idleCleanup?.();
  idleCleanup = null;
  const { name, id } = parseHash();
  if (name !== "library") state.selecting = null;
  const routeKey = name + "/" + id;
  const changed = routeKey !== lastRoute;
  lastRoute = routeKey;
  let content;
  let active = "discover";
  let immersive = false;
  let pageName = "discover";
  if (name === "discover" || name === "") { content = viewDiscover(); active = "discover"; pageName = "discover"; }
  else if (name === "library") { content = viewLibrary(id === "people" ? "people" : id === "series" ? "series" : "films"); active = "library"; pageName = "library"; }
  else if (name === "film") { content = viewFilm(id); active = "library"; pageName = "film"; }
  else if (name === "player") { content = viewPlayer(id); active = "library"; immersive = true; pageName = "player"; }
  else if (name === "collections") { content = viewCollections(); active = "collections"; pageName = "collections"; }
  else if (name === "profile") { content = viewProfile(); active = "profile"; pageName = "profile"; }
  else if (name === "person") { content = viewPerson(id); active = "library"; pageName = "person"; }
  else { content = viewDiscover(); }

  scroll.innerHTML = content + sheetHTML();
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
    document.getElementById("screen").append(bar);
  }
  const sheet = scroll.querySelector(".m-sheet");
  if (sheet) attachSheetDrag(sheet);
  scroll.scrollTop = 0;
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
  const chip = event.target.closest("[data-theme-id]");
  if (chip) {
    applyTheme(chip.dataset.themeId);
    return;
  }
  const el = event.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act;
  if (act === "fav") {
    event.preventDefault();
    event.stopPropagation();
    const id = el.dataset.id;
    if (state.favs.has(id)) state.favs.delete(id);
    else state.favs.add(id);
    el.setAttribute("aria-pressed", state.favs.has(id));
    toast(state.favs.has(id) ? "已加入喜欢的影片" : "已取消喜欢");
    return;
  }
  if (act === "cat") {
    state.cat = el.dataset.cat;
    return render();
  }
  if (act === "sheet") {
    event.preventDefault();
    state.sheet = el.dataset.sheet;
    return render();
  }
  if (act === "close-sheet" || act === "pick-edition") {
    if (act === "pick-edition") toast("已切换版本，保持当前进度");
    state.sheet = null;
    return render();
  }
  if (act === "select-all") {
    state.selecting = new Set(films.map((f) => f.id));
    return render();
  }
  if (act === "select-add") {
    toast(`已加入收藏夹 · ${state.selecting?.size ?? 0} 部`);
    state.selecting = null;
    return render();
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
  if (!card || state.selecting || event.target.closest("button")) return;
  pressTimer = setTimeout(() => {
    state.selecting = new Set([card.dataset.film]);
    render();
    toast("已选择 1 部，点按继续选择");
  }, 450);
});
["pointerup", "pointercancel", "pointermove"].forEach((type) =>
  scroll.addEventListener(type, () => clearTimeout(pressTimer), { passive: true }),
);

window.addEventListener("hashchange", render);
render();