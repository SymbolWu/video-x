import {
  films, people, series, collections, categories, tagGroups, intake, jobs, volumes, system, activity, stats,
  filmById, personById, personFilms, seriesById,
} from "../assets/js/data.js";
import { icon, mountScene, parseHash, go, toast, menu, closeMenu, esc, fmtDate, upgradeImages } from "../assets/js/ui.js";
import { mountThemeDock } from "../assets/js/theme.js";

mountScene();
mountThemeDock();

const forcedParam = new URLSearchParams(location.search).get("state");
const app = document.getElementById("app");
const state = {
  intakeId: "q1",
  selected: new Set(),
  mediaQ: "",
  mediaCat: "全部",
  mediaView: "table",
  drawer: null,
  dialog: null,
  hiddenDraft: null,
  published: new Set(),
  intakeFilter: "全部",
  intakeSelected: new Set(),
  publishIds: [],
  scanBusy: false,
  inbox: "/Volumes/Media/inbox",
  todayAdded: 6,
  merged: false,
  forced: ["loading", "error"].includes(forcedParam) ? forcedParam : null,
};

const NAV = [
  { name: "工作区", items: [["ingest", "录入工作台", "inbox"], ["ingest-v2", "录入工作台 V2", "inbox"], ["media", "影片资料库", "film"]] },
  { name: "资料维护", items: [["actors", "演员", "users"], ["series", "系列", "layers"], ["collections", "收藏夹", "bookmark"], ["categories", "分类", "folder"], ["tags", "标签", "tag"]] },
  { name: "运行", items: [["jobs", "后台任务", "activity"], ["settings", "系统状态", "cpu"]] },
];
const TITLES = {
  ingest: "录入工作台", "ingest-v2": "录入工作台 V2", media: "影片资料库", actors: "演员", series: "系列",
  collections: "收藏夹", categories: "分类", tags: "标签", jobs: "后台任务", settings: "系统状态",
};

/* ---------- 框架 ---------- */
function rail(active) {
  return `
  <aside class="rail">
    <a class="logo" href="#/ingest">video<b>—</b>x<span>ADMIN</span></a>
    <nav aria-label="管理导航">
      ${NAV.map((sec) => `
        <section>
          <p>${sec.name}</p>
          ${sec.items.map(([key, label, ic]) => `
            <a class="item" href="#/${key}" ${active === key ? 'aria-current="page"' : ""}>
              ${icon(ic, "ic-18")}${label}
              ${key === "ingest" ? `<small>${intake.filter((i) => !state.published.has(i.id)).length}</small>` : ""}
            </a>`).join("")}
        </section>`).join("")}
    </nav>
    <footer>
      <span class="mark">VX</span>
      <span>个人媒体库<small>本地 · 单账号</small></span>
    </footer>
  </aside>`;
}

function toolbar(crumb) {
  return `
  <header class="toolbar">
    <div class="crumbs">${icon("panel-left", "ic-12")}<span>管理端</span><span>/</span>${crumb}</div>
    <span class="grow"></span>
    <div class="tb-search">${icon("search", "ic-12")}<input placeholder="搜索影片、演员、文件…" aria-label="全局搜索" /><kbd class="kbd">⌘K</kbd></div>
    <a class="btn btn-sm" href="../web/index.html#/discover" target="_blank" rel="noreferrer">${icon("play", "ic-12")} 观看端</a>
    <button class="icon-btn" aria-label="通知">${icon("bell", "ic-18")}</button>
    <i class="avatar" style="background:linear-gradient(150deg,#ff9ab4,#7b6bff);color:#2a0b14;font-weight:700;display:grid;place-items:center;font-size:11px">W</i>
  </header>`;
}

function shell(active, crumb, content) {
  return `<div class="shell">${rail(active)}<div class="area">${toolbar(crumb)}<div class="content">${content}</div></div></div>`;
}

/* ---------- 通用小件 ---------- */
const pageHead = (title, sub, actions = "") => `
  <div class="page-head">
    <div>
      <h1>${title}</h1>
      <div class="sub">${sub}</div>
    </div>
    <div class="acts">${actions}</div>
  </div>`;

const statTile = (k, ic, v, unit, note) => `
  <div class="stat-tile mat">
    <div class="k">${icon(ic, "ic-12")}${k}</div>
    <div class="v"><b>${v}</b><span>${unit}</span></div>
    <div class="spark">${note}</div>
  </div>`;

const skRows = (n = 7, cols = 5) => {
  const widths = [72, 44, 56, 40, 62, 38];
  return Array.from({ length: n })
    .map(
      () =>
        `<tr>${Array.from({ length: cols })
          .map((_, i) => `<td><div class="sk sk-line" style="width:${widths[i % widths.length]}%"></div></td>`)
          .join("")}</tr>`,
    )
    .join("");
};
const errorBlock = (title, detail) => `
  <div class="state-error">
    ${icon("alert", "ic-20")}
    <strong>${title}</strong>
    <p>${detail}</p>
    <div class="row">
      <button class="btn btn-sm btn-primary" data-act="retry">重试</button>
      <button class="btn btn-sm" data-act="go-ingest">回到工作台</button>
    </div>
  </div>`;

const statusBadge = (status) => {
  const map = { 待发布: "badge-accent", 待核对: "badge-amber", 已确认: "badge-ice", 失败: "badge-danger", 已发布: "badge-mint" };
  return `<span class="badge ${map[status] || ""}"><i class="dot"></i>${status}</span>`;
};

/* ---------- 录入工作台 ---------- */
function intakeAll() {
  return intake.filter((item) => !state.published.has(item.id));
}
function intakeCounts() {
  const all = intakeAll();
  return {
    全部: all.length,
    未匹配: all.filter((item) => item.match < 0.6 || item.status === "失败").length,
    待核对: all.filter((item) => item.status === "待核对" || item.status === "失败").length,
    待发布: all.filter((item) => item.status === "待发布" || item.status === "已确认").length,
  };
}
function intakeFiltered() {
  const all = intakeAll();
  const filter = state.intakeFilter || "全部";
  if (filter === "未匹配") return all.filter((item) => item.match < 0.6 || item.status === "失败");
  if (filter === "待核对") return all.filter((item) => item.status === "待核对" || item.status === "失败");
  if (filter === "待发布") return all.filter((item) => item.status === "待发布" || item.status === "已确认");
  return all;
}

function viewIngestV2() {
  const rows = [
    ["v1", "沙丘：第二部", "Dune.Part.Two.2024.2160p.DV.HDR.TrueHD7.1.mkv", "2024", "58.6 GB", "2 小时 46 分", "3840×2160 · HEVC", "已有资料", "good", "2024-03-01", "科幻", "未设置", "未核对", "693134-poster-2x.webp"],
    ["v2", "末代皇帝", "The.Last.Emperor.1987.REMASTERED.2160p.mkv", "1987", "48.7 GB", "2 小时 43 分", "3840×2160 · HEVC", "未抓取", "warn", "—", "—", "未设置", "未核对", "746-poster-1x.webp"],
    ["v3", "头脑特工队2", "Inside.Out.2.2024.2160p.WEB-DL.mkv", "2024", "33.6 GB", "1 小时 36 分", "3840×2160 · HEVC", "抓取失败", "bad", "—", "动画", "/Volumes/Media/Movies/动画", "未核对", "1022789-poster-2x.webp"],
    ["v4", "霸王别姬", "Farewell.My.Concubine.1993.4K.RESTORED.mkv", "1993", "44.5 GB", "2 小时 57 分", "3840×2160 · HEVC", "已有资料", "good", "1993-01-01", "剧情", "/Volumes/Media/Movies/华语", "已核对", "10997-poster-2x.webp"],
  ];
  return shell("ingest-v2", "<b>录入工作台 V2</b>", `
  <div class="v2-page">
    <input type="checkbox" id="v2-edit" class="v2-switch" />
    <input type="checkbox" id="v2-dir" class="v2-switch" />
    <input type="checkbox" id="v2-fetch" class="v2-switch" />
    <input type="checkbox" id="v2-pub" class="v2-switch" />
    <input type="checkbox" id="v2-group" class="v2-switch" />
    <input type="checkbox" id="v2-category" class="v2-switch" />
    <input type="checkbox" id="v2-review" class="v2-switch" />
    <input type="checkbox" id="v2-extract" class="v2-switch" />
    <div class="v2-head">
      <div>
        <h1>录入工作台 <span class="badge badge-ice">V2</span></h1>
        <p>下载目录选择文件 → 本地探测 → 按需抓取元数据 → 逐条核对 → 发布。扫描、探测、抓取只产生草稿。</p>
      </div>
      <div class="acts">
        <label for="v2-dir" class="btn btn-sm">▣ 选择文件</label>
        <button class="btn btn-sm" data-act="toast" data-text="扫描完成：下载目录没有新增视频">↻ 重新扫描</button>
      </div>
    </div>
    <div class="v2-tabs">
      <button aria-pressed="true">待处理<small>3</small></button>
      <button>已核对<small>1</small></button>
      <button>已发布<small>1</small></button>
    </div>
    <div class="v2-groupbar"><span class="v2-group-toggle">▾</span><div><strong>沙丘：第二部</strong><span class="badge badge-ice">分集容器 · 2 集</span><small>选择分集播放</small></div><span class="grow"></span><button class="btn btn-sm btn-ghost">选择整组</button><button class="btn btn-sm btn-ghost" data-act="toast" data-text="已打开调整分集">调整分集</button><button class="btn btn-sm btn-ghost" data-act="toast" data-text="已解除分集容器">解除分组</button></div>
    <div class="v2-batch"><strong>已选 2 项</strong><button class="btn btn-sm btn-ghost">取消选择</button><label for="v2-category" class="btn btn-sm">设置主分类</label><label for="v2-extract" class="btn btn-sm">设置整理目标</label><label for="v2-group" class="btn btn-sm">创建分集容器</label><span class="grow"></span><label for="v2-fetch" class="btn btn-sm">抓取所选</label><label for="v2-review" class="btn btn-sm">批量核对</label><label for="v2-pub" class="btn btn-sm btn-primary">发布所选</label></div>
    <div class="panel" style="overflow:hidden">
      <table class="v2-table">
        <thead><tr>
          <th style="width:28px"><input type="checkbox" checked aria-label="全选当前页" /></th><th style="width:29%">文件 / 影片</th><th style="width:13%">本地探测</th><th style="width:11%">资料</th><th style="width:10%">发行日期</th><th style="width:8%">分类</th><th style="width:12%">整理目标</th><th style="width:7%">核对</th><th style="width:9%"></th>
        </tr></thead>
        <tbody>
          ${rows.map((r) => `
          <tr>
            <td><input type="checkbox" checked aria-label="选择草稿" /></td>
            <td><div class="v2-file"><img src="../assets/media/${r[13]}" alt="" /><div><strong>${r[1]}</strong><small>${r[3]} · ${r[4]}</small><code>Download/${r[2]}</code></div></div></td>
            <td><div class="v2-cell">${r[5]}<small>${r[6]}</small><span class="badge badge-mint"><i class="dot"></i>探测通过</span></div></td>
            <td><div class="v2-cell"><span class="badge badge-${r[8]}"><i class="dot"></i>${r[7]}</span><small>TMDB</small></div></td>
            <td><div class="v2-cell">${r[9]}</div></td>
            <td><div class="v2-cell">${r[10]}</div></td>
            <td><div class="v2-cell"><span class="v2-mono">${r[11]}</span>${r[11] === "未设置" ? `<span class="badge badge-danger"><i class="dot"></i>阻断</span>` : ""}</div></td>
            <td><span class="badge badge-${r[12] === "已核对" ? "mint" : "amber"}"><i class="dot"></i>${r[12]}</span></td>
            <td><div class="v2-actions"><label for="v2-edit" class="btn btn-sm">编辑</label><details class="v2-more"><summary class="btn btn-sm btn-ghost" aria-label="更多操作">…</summary><div class="v2-menu"><button>行内预览</button><button>抓取 / 核对字段</button><button>设整理目标</button><button>绑定文件</button><button>重试探测</button><button>核对确认</button><button>手动发布</button><button>发布整个容器</button><button style="color:#ff9ab4">解除分集容器</button></div></details></div></td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>

    <label for="v2-group" class="v2-overlay v2-overlay-group"></label>
    <div class="v2-dialog v2-dialog-group"><div class="v2-dialog-head"><h2>创建分集容器</h2><span class="badge badge-ice">已选 2 条草稿</span><span style="flex:1"></span><label for="v2-group" class="icon-btn">×</label></div><div class="v2-dialog-body"><div class="wb-grid2"><label class="wb-field"><span>容器名称 *</span><input value="沙丘：第二部" /></label><label class="wb-field"><span>起始集数</span><input type="number" value="1" min="1" /></label><label class="wb-field"><span>来源分集</span><select><option>沙丘：第二部 · 第 1 集</option><option>沙丘：第二部 · 第 2 集</option></select></label><label class="wb-field"><span>成员</span><div class="v2-member-list"><span>第 1 集 · Dune.Part.Two...mkv</span><span>第 2 集 · Dune.Part.Two...mkv</span></div></label></div><div class="warn-box" style="margin-top:10px">创建后需要逐集核对，全部通过后才能发布整个容器。</div></div><div class="v2-dialog-foot"><label for="v2-group" class="btn btn-sm">取消</label><button class="btn btn-sm btn-primary" data-act="toast" data-text="已创建分集容器">创建容器</button></div></div>

    <label for="v2-category" class="v2-overlay v2-overlay-category"></label>
    <div class="v2-dialog v2-dialog-category"><div class="v2-dialog-head"><h2>设置主分类</h2><span class="badge badge-ice">已选 2 条草稿</span><span style="flex:1"></span><label for="v2-category" class="icon-btn">×</label></div><div class="v2-dialog-body"><label class="wb-field"><span>归入分类</span><select><option>科幻</option><option>剧情</option><option>动画</option></select></label><p style="font-size:10px;color:var(--text-3);margin:8px 0 0">修改分类后，涉及的草稿需要重新核对。</p></div><div class="v2-dialog-foot"><label for="v2-category" class="btn btn-sm">取消</label><button class="btn btn-sm btn-primary" data-act="toast" data-text="已更新所选草稿的分类">应用分类</button></div></div>

    <label for="v2-review" class="v2-overlay v2-overlay-review"></label>
    <div class="v2-dialog v2-dialog-review"><div class="v2-dialog-head"><h2>批量核对</h2><span class="badge badge-ice">已选 2 条草稿</span><span style="flex:1"></span><label for="v2-review" class="icon-btn">×</label></div><div class="v2-dialog-body"><div class="v2-review-row"><span>沙丘：第二部</span><span class="badge badge-amber">缺整理目标</span></div><div class="v2-review-row"><span>末代皇帝</span><span class="badge badge-amber">日期未填</span></div><div class="warn-box" style="margin-top:10px">有阻断项的草稿不能核对；其余可批量标记已核对。</div></div><div class="v2-dialog-foot"><label for="v2-review" class="btn btn-sm">取消</label><button class="btn btn-sm btn-primary" data-act="toast" data-text="已标记可核对草稿">标记已核对</button></div></div>

    <label for="v2-extract" class="v2-overlay v2-overlay-extract"></label>
    <div class="v2-dialog v2-dialog-extract"><div class="v2-dialog-head"><h2>设置整理目标</h2><span class="badge badge-ice">已选 2 条草稿</span><span style="flex:1"></span><label for="v2-extract" class="icon-btn">×</label></div><div class="v2-dialog-body"><div class="wb-grid2"><label class="wb-field"><span>目标卷</span><select><option>主媒体库 /Volumes/Media</option><option>归档盘 /Volumes/Archive</option></select></label><label class="wb-field"><span>目标目录</span><select><option>/Movies/科幻</option><option>/Movies/华语</option></select></label></div><div class="warn-box" style="margin-top:10px">设置目标后，发布时会按目标整理文件；下载目录里的文件必须设置。</div></div><div class="v2-dialog-foot"><label for="v2-extract" class="btn btn-sm">取消</label><button class="btn btn-sm btn-primary" data-act="toast" data-text="已为所选草稿设置整理目标">应用目标</button></div></div>

    <label for="v2-edit" class="v2-overlay v2-overlay-edit"></label>
    <aside class="v2-drawer" role="dialog" aria-label="编辑草稿">
      <div class="v2-drawer-head">
        <img src="../assets/media/693134-poster-2x.webp" alt="" />
        <div><h2>沙丘：第二部</h2><p>Download/Dune.Part.Two.2024.2160p.DV.HDR.TrueHD7.1.mkv</p><div class="row" style="gap:4px;margin-top:6px"><span class="badge badge-ice"><i class="dot"></i>待处理</span><span class="badge badge-amber"><i class="dot"></i>未核对</span><span class="badge badge-mint"><i class="dot"></i>已有资料</span><span class="badge badge-danger"><i class="dot"></i>缺整理目标</span></div></div>
        <span style="flex:1"></span><label for="v2-edit" class="icon-btn" aria-label="关闭">×</label>
      </div>
      <div class="v2-drawer-tabs">
        <input type="radio" name="v2tab" id="v2tab-basic" class="v2-switch" checked /><label for="v2tab-basic">基本信息</label>
        <input type="radio" name="v2tab" id="v2tab-images" class="v2-switch" /><label for="v2tab-images">图片</label>
        <input type="radio" name="v2tab" id="v2tab-relations" class="v2-switch" /><label for="v2tab-relations">关联</label>
        <input type="radio" name="v2tab" id="v2tab-files" class="v2-switch" /><label for="v2tab-files">版本与文件</label>
        <input type="radio" name="v2tab" id="v2tab-publish" class="v2-switch" /><label for="v2tab-publish">发布检查 <span class="badge badge-danger">2</span></label>
      </div>
      <div class="v2-drawer-body">
        <div class="v2-panel" id="v2panel-basic">
          <div class="wb-section">
            <div class="row" style="gap:8px;align-items:center"><h2 style="margin:0;font-size:13px">基本信息</h2><span class="badge badge-mint"><i class="dot"></i>资料来自 TMDB</span><span style="flex:1"></span><label for="v2-fetch" class="btn btn-sm">↻ 抓取元数据</label></div>
            <div class="wb-grid2">
              <label class="wb-field"><span>片名 *</span><input value="沙丘：第二部" /></label>
              <label class="wb-field"><span>发行日期 *（年-月-日）</span><input type="date" value="2024-03-01" /><span class="hint">发布校验要求完整日期，保存时同步发行年份</span></label>
              <label class="wb-field"><span>分类 *</span><select><option>科幻</option><option>剧情</option><option>动画</option></select></label>
              <label class="wb-field"><span>标识（TMDB / 外部编号）</span><input value="693134" /></label>
              <label class="wb-field"><span>支持中文</span><span class="wb-inline"><input type="checkbox" checked style="width:auto" /> 界面标记为支持中文</span></label>
              <label class="wb-field"><span>备注</span><input placeholder="选填" /></label>
            </div>
            <label class="wb-field"><span>简介</span><textarea>保罗·厄崔迪与契妮和弗雷曼人结盟，在复仇与预知中的未来之间作出选择。沙丘骑乘、厄拉科斯的宗教政治与家族命运交织。</textarea></label>
          </div>
        </div>
        <div class="v2-panel" id="v2panel-images">
          <div class="wb-section">
            <div class="row"><h2 style="margin:0;font-size:13px">图片</h2><span style="flex:1"></span><button class="btn btn-sm">↥ 上传图片</button></div>
            <div class="wb-art-grid">
              <div class="wb-art poster"><img src="../assets/media/693134-poster-2x.webp" alt="" /><div class="cap"><span class="grow">海报</span><button class="btn btn-sm btn-ghost">替换</button></div></div>
              <div class="wb-art backdrop"><img src="../assets/media/693134-backdrop.webp" alt="" /><div class="cap"><span class="grow">横幅</span><button class="btn btn-sm btn-ghost">替换</button></div></div>
              <div class="wb-art"><div class="wb-stills"><img src="../assets/media/dune2-still-2.jpg" alt="" /><img src="../assets/media/dune2-still-3.jpg" alt="" /><img src="../assets/media/dune2-still-4.jpg" alt="" /></div><div class="cap"><span class="grow">剧照 3 张</span><button class="btn btn-sm btn-ghost">添加</button></div></div>
            </div>
            <p style="font-size:10px;color:var(--text-4);margin:0">对应草稿字段 posterId / backdropId / stillIds，上传走现有素材接口。</p>
          </div>
        </div>
        <div class="v2-panel" id="v2panel-relations">
          <div class="wb-section">
            <h2 style="margin:0;font-size:13px">关联信息</h2>
            <div class="wb-field"><span>演员 actorIds</span><div class="row" style="gap:5px;flex-wrap:wrap"><span class="wb-chip">提莫西·查拉梅 ×</span><span class="wb-chip">赞达亚 ×</span><span class="wb-chip">丽贝卡·弗格森 ×</span><button class="btn btn-sm btn-ghost">+ 添加</button></div></div>
            <div class="wb-field"><span>导演 directorIds</span><div class="row" style="gap:5px;flex-wrap:wrap"><span class="wb-chip">丹尼斯·维伦纽瓦 ×</span><button class="btn btn-sm btn-ghost">+ 添加</button></div></div>
            <div class="wb-field"><span>系列 franchiseIds</span><div class="row" style="gap:5px;flex-wrap:wrap"><span class="wb-chip">沙丘 ×</span><button class="btn btn-sm btn-ghost">+ 添加</button></div></div>
            <div class="wb-field"><span>标签 tagIds</span><div class="row" style="gap:5px;flex-wrap:wrap"><span class="wb-chip">史诗 ×</span><span class="wb-chip">科幻 ×</span><button class="btn btn-sm btn-ghost">+ 添加</button></div></div>
            <div class="wb-field"><span>片商 studioIds</span><div class="row" style="gap:5px;flex-wrap:wrap"><span class="wb-chip">Legendary ×</span><button class="btn btn-sm btn-ghost">+ 添加</button></div></div>
          </div>
        </div>
        <div class="v2-panel" id="v2panel-files">
          <div class="wb-section">
            <h2 style="margin:0;font-size:13px">本地文件</h2>
            <dl class="wb-kv">
              <dt>相对路径</dt><dd><code>Download/Dune.Part.Two.2024.2160p.DV.HDR.TrueHD7.1.mkv</code></dd>
              <dt>大小 / 格式</dt><dd>58.6 GB · Matroska</dd>
              <dt>时长</dt><dd>2 小时 46 分</dd>
              <dt>编码 / 分辨率</dt><dd>HEVC · 3840×2160</dd>
              <dt>探测状态</dt><dd><span class="badge badge-mint"><i class="dot"></i>探测通过</span></dd>
              <dt>文件可用性</dt><dd><span class="badge badge-mint"><i class="dot"></i>在线</span></dd>
            </dl>
            <div class="wb-grid2">
              <label class="wb-field"><span>整理目标 *</span><select><option>未设置</option><option>/Volumes/Media/Movies/科幻</option><option>/Volumes/Media/Movies/华语</option></select><span class="hint">下载目录里的文件必须先设置整理目标，才能核对和发布。</span></label>
              <label class="wb-field"><span>发布方式</span><select><option>发布为新作品</option><option>追加为已有作品的新版本</option></select></label>
            </div>
            <div class="warn-box">当前缺整理目标，发布检查会阻断。</div>
          </div>
        </div>
        <div class="v2-panel" id="v2panel-publish">
          <div class="wb-section">
            <h2 style="margin:0;font-size:13px">发布检查</h2>
            <div class="warn-box">还有 2 项阻断：整理目标、当前草稿未核对。</div>
            <div class="wb-check">
              <div class="row" style="gap:8px;padding:8px 10px;border:1px solid var(--line-1);border-radius:7px;font-size:11.5px"><span style="color:#a9e5cf">✓</span><span>片名</span></div>
              <div class="row" style="gap:8px;padding:8px 10px;border:1px solid var(--line-1);border-radius:7px;font-size:11.5px"><span style="color:#a9e5cf">✓</span><span>完整发行日期</span></div>
              <div class="row" style="gap:8px;padding:8px 10px;border:1px solid var(--line-1);border-radius:7px;font-size:11.5px"><span style="color:#a9e5cf">✓</span><span>分类</span></div>
              <div class="row" style="gap:8px;padding:8px 10px;border:1px solid var(--line-1);border-radius:7px;font-size:11.5px"><span style="color:#a9e5cf">✓</span><span>文件在线且探测通过</span></div>
              <div class="row" style="gap:8px;padding:8px 10px;border:1px solid var(--line-1);border-radius:7px;font-size:11.5px"><span style="color:#ff9ab4">!</span><span>整理目标</span></div>
              <div class="row" style="gap:8px;padding:8px 10px;border:1px solid var(--line-1);border-radius:7px;font-size:11.5px"><span style="color:#a9e5cf">✓</span><span>抓取已结束</span></div>
              <div class="row" style="gap:8px;padding:8px 10px;border:1px solid var(--line-1);border-radius:7px;font-size:11.5px"><span style="color:#ff9ab4">!</span><span>当前草稿已核对</span></div>
            </div>
          </div>
        </div>
      </div>
      <div class="v2-drawer-foot">
        <button class="btn btn-sm">保存草稿</button>
        <button class="btn btn-sm" disabled>标记已核对</button>
        <span class="grow"></span>
        <span style="font-size:10px;color:var(--text-4)">保存后需人工核对</span>
        <label for="v2-pub" class="btn btn-sm btn-primary" style="opacity:.45">发布到片库</label>
      </div>
    </aside>

    <label for="v2-dir" class="v2-overlay v2-overlay-dir"></label>
    <div class="v2-dialog v2-dialog-dir">
      <div class="v2-dialog-head"><h2>选择下载文件</h2><span class="badge badge-ice">/Volumes/DiskA/Download</span><span style="flex:1"></span><label for="v2-dir" class="icon-btn">×</label></div>
      <div class="v2-dialog-body">
        <div class="v2-dir">
          <div class="v2-dir-vols"><button aria-pressed="true">主媒体库<br><small style="color:var(--text-4);font-size:9px">/Volumes/Media</small></button><button>归档盘<br><small style="color:var(--text-4);font-size:9px">/Volumes/Archive</small></button><button>下载盘<br><small style="color:var(--text-4);font-size:9px">/Volumes/DiskA</small></button></div>
          <div><div class="row" style="gap:5px;font-size:10px;color:var(--text-3);margin-bottom:6px"><span>/Volumes/DiskA/Download</span><span style="margin-left:auto">12 个视频</span></div>
            <div class="v2-dir-list">
              <label class="v2-dir-row"><input type="checkbox" checked /><span class="grow">Dune.Part.Two.2024.2160p.DV.HDR.mkv</span><small>58.6 GB</small></label>
              <label class="v2-dir-row"><input type="checkbox" checked /><span class="grow">The.Last.Emperor.1987.REMASTERED.2160p.mkv</span><small>48.7 GB</small></label>
              <label class="v2-dir-row"><input type="checkbox" /><span class="grow">Inside.Out.2.2024.2160p.WEB-DL.mkv</span><small>33.6 GB</small></label>
              <label class="v2-dir-row"><input type="checkbox" /><span class="grow">Farewell.My.Concubine.1993.4K.RESTORED.mkv</span><small>44.5 GB</small></label>
            </div>
            <div class="row" style="margin-top:8px"><span style="font-size:10px;color:var(--text-3)">已选 2 个文件；确认后先做本地探测，不自动抓取。</span><span style="flex:1"></span><label for="v2-dir" class="btn btn-sm">取消</label><button class="btn btn-sm btn-primary" data-act="toast" data-text="已导入 2 个文件并开始探测">导入并探测</button></div>
          </div>
        </div>
      </div>
    </div>

    <label for="v2-fetch" class="v2-overlay v2-overlay-fetch"></label>
    <div class="v2-dialog v2-dialog-fetch">
      <div class="v2-dialog-head"><h2>抓取元数据</h2><span class="badge badge-ice">沙丘：第二部</span><span style="flex:1"></span><label for="v2-fetch" class="icon-btn">×</label></div>
      <div class="v2-dialog-body">
        <div class="wb-grid2"><label class="wb-field"><span>数据源</span><select><option>TMDB</option><option>JavDB</option></select></label><label class="wb-field"><span>搜索词</span><input value="Dune: Part Two 2024" /></label></div>
        <div class="row" style="margin-top:10px"><button class="btn btn-sm btn-primary">开始抓取</button><span style="font-size:10px;color:var(--text-3);margin-left:8px">状态：已有资料</span></div>
        <div class="warn-box" style="margin-top:12px"><span>候选：沙丘：第二部 / 2024-03-01 / TMDB 693134。勾选字段后应用，不会覆盖手改内容。</span></div>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><label class="wb-field-check"><input type="checkbox" checked /> 片名</label><label class="wb-field-check"><input type="checkbox" checked /> 发行日期</label><label class="wb-field-check"><input type="checkbox" checked /> 简介</label><label class="wb-field-check"><input type="checkbox" checked /> 海报</label><label class="wb-field-check"><input type="checkbox" checked /> 演员</label><label class="wb-field-check"><input type="checkbox" /> 标签</label></div>
        <div class="row" style="margin-top:14px"><span style="flex:1"></span><label for="v2-fetch" class="btn btn-sm">取消</label><button class="btn btn-sm btn-primary" data-act="toast" data-text="已应用候选字段，需要重新核对">应用所选字段</button></div>
      </div>
    </div>

    <label for="v2-pub" class="v2-overlay v2-overlay-pub"></label>
    <div class="v2-dialog v2-dialog-pub">
      <div class="v2-dialog-head"><h2>发布到片库</h2><span style="flex:1"></span><label for="v2-pub" class="icon-btn">×</label></div>
      <div class="v2-dialog-body"><p style="color:var(--text-3);font-size:11px">发布后观看端立即可见，文件保持原位。</p><div class="impact">写入：作品 1、发行日期 2024-03-01、分类 科幻、版本 4K UHD。</div></div>
      <div class="v2-dialog-foot"><label for="v2-pub" class="btn btn-sm">取消</label><button class="btn btn-sm btn-primary" data-act="toast" data-text="已发布并写入片库">确认发布</button></div>
    </div>
  </div>`);
}

function viewIngest() {
  if (state.forced === "error") {
    return shell(
      "ingest",
      "<b>录入工作台</b>",
      pageHead("录入工作台", "扫描、探测与抓取只产生草稿；发布由你点下这一步") +
        errorBlock("队列读取失败", "后台任务没有响应。队列位置与已选项都保留着，可以原位重试。"),
    );
  }
  if (state.forced === "loading") {
    const sk = (h, r = 10) => `<div class="sk" style="height:${h}px;border-radius:${r}px"></div>`;
    return shell(
      "ingest",
      "<b>录入工作台</b>",
      pageHead("录入工作台", "扫描、探测与抓取只产生草稿；发布由你点下这一步") +
        `<div class="stat-grid">${[0, 1, 2, 3].map(() => sk(60)).join("")}</div>
         <div class="split">
           <div class="panel"><div class="panel-head"><h2>待处理队列</h2></div><div class="panel-body"><table class="table"><tbody>${skRows(7, 4)}</tbody></table></div></div>
           <aside class="inspector mat mat-panel"><div class="sk" style="height:96px;border-radius:10px"></div><div style="margin-top:14px">${sk(10, 4)}${sk(10, 4)}${sk(10, 4)}</div></aside>
         </div>`,
    );
  }
  const list = intakeFiltered();
  const counts = intakeCounts();
  const item = list.find((i) => i.id === state.intakeId) || list[0];
  const selectedFilm = item ? films.find((f) => f.title === item.title) : null;
  if (!item) {
    return shell("ingest", "<b>录入工作台</b>", pageHead("录入工作台", "扫描、探测与抓取只产生草稿；发布由你点下这一步") + `<div class="panel"><div class="panel-body"><div class="empty"><strong>当前筛选下没有条目</strong><span>切换筛选，或重新扫描下载目录。</span></div></div></div>`);
  }
  const content = `
  ${pageHead("录入工作台", "扫描、探测与抓取只产生草稿；发布由你点下这一步 · " + esc(state.inbox), `
    <button class="btn btn-sm" data-act="directory">${icon("folder", "ic-12")} 选择目录</button>
    <button class="btn btn-sm" data-act="rescan" ${state.scanBusy ? "disabled" : ""}>${icon("refresh", "ic-12")} ${state.scanBusy ? "扫描中…" : "重新扫描"}</button>
    <button class="btn btn-sm btn-primary" data-act="publish-ready">${icon("upload", "ic-12")} 发布就绪项</button>`)}
  <div class="stat-grid">
    ${statTile("待核对", "inbox", String(counts["待核对"]), "项", "匹配率 94%")}
    ${statTile("待发布", "upload", String(counts["待发布"]), "项", "已通过校验")}
    ${statTile("今日入库", "check-circle", String(state.todayAdded), "部", "+2 较昨日")}
    ${statTile("暂存占用", "hard-drive", "1.4", "TB", "剩余 0.6 TB")}
  </div>
  ${state.intakeSelected.size ? `<div class="intake-batch"><strong>已选 ${state.intakeSelected.size} 项</strong><button class="btn btn-sm btn-ghost" data-act="clear-intake-select">取消选择</button><span class="grow"></span><button class="btn btn-sm btn-primary" data-act="publish-selected">${icon("upload", "ic-12")} 发布所选</button></div>` : ""}
  <div class="split">
    <div class="panel">
      <div class="panel-head">
        <h2>${icon("inbox", "ic-12")} 待处理队列 <span class="badge">${list.length}</span></h2>
        <div class="acts intake-filters">
          ${["全部", "未匹配", "待核对", "待发布"].map((f) => `<button class="btn btn-sm ${state.intakeFilter === f ? "is-active" : ""}" data-act="intake-filter" data-filter="${f}" aria-pressed="${state.intakeFilter === f}">${f} <span>${counts[f]}</span></button>`).join("")}
          <button class="btn btn-sm btn-ghost" data-act="toast" data-text="已按修改时间排序">${icon("sort", "ic-12")}</button>
        </div>
      </div>
      <div class="panel-body flush">
        <table class="table queue-table">
          <thead><tr><th style="width:26px"><span class="checkbox" role="checkbox" aria-checked="false" data-act="select-all-intake" aria-label="全选当前队列"></span></th><th>文件 / 匹配</th><th style="width:96px">匹配度</th><th style="width:86px">状态</th><th style="width:78px">更新</th><th style="width:56px"></th></tr></thead>
          <tbody>
            ${list.map((i) => `
              <tr data-act="pick-intake" data-id="${i.id}" aria-selected="${i.id === item.id}" style="cursor:pointer">
                <td><span class="checkbox" role="checkbox" aria-checked="${state.intakeSelected.has(i.id)}" data-act="select-intake" data-id="${i.id}" aria-label="选择 ${esc(i.title)}"></span></td>
                <td>
                  <div class="qfile">
                    <img src="${i.poster}" alt="" />
                    <div style="min-width:0">
                      <code>${esc(i.file)}</code>
                      <span>${esc(i.title)} · ${i.year} · ${i.size}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <div class="score ${i.match < 0.6 ? "low" : ""}"><span class="bar"><i style="width:${i.match * 100}%"></i></span><b>${Math.round(i.match * 100)}%</b></div>
                </td>
                <td>${statusBadge(i.status)}</td>
                <td class="tnum" style="font-size:10px">${i.updated}</td>
                <td><button class="icon-btn" data-act="open-draft" data-id="${i.id}" aria-label="打开草稿">${icon("more-h", "ic-12")}</button></td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </div>

    <aside class="inspector mat mat-panel">
      <div class="who">
        <img src="${item.poster}" alt="" />
        <div>
          <h3>${esc(item.title)}</h3>
          <p>${item.year} · ${selectedFilm ? selectedFilm.runtime + " 分钟" : "时长待补"} · ${selectedFilm ? esc(selectedFilm.category) : "分类待补"}</p>
          <div class="row" style="gap:5px;margin-top:7px">${statusBadge(item.status)}<span class="chip-src">${esc(item.source)}</span></div>
        </div>
      </div>
      <div style="margin-top:10px">
        <div class="field-row"><span class="lab">片名</span><span class="val">${esc(item.title)}<em>${item.year}</em></span><span class="chip-src">TMDB</span></div>
        <div class="field-row"><span class="lab">原始名</span><span class="val">${selectedFilm ? esc(selectedFilm.original) : "—"}</span><span class="chip-src">TMDB</span></div>
        <div class="field-row"><span class="lab">分类</span><span class="val">${selectedFilm ? esc(selectedFilm.category) : "未指定"}</span><span class="chip-src lock">${icon("lock", "ic-12")}</span></div>
        <div class="field-row"><span class="lab">版本</span><span class="val">${selectedFilm ? esc(selectedFilm.editions[0].label) : "4K UHD"} · ${esc(item.size)}</span><span class="chip-src local">本地</span></div>
        <div class="field-row"><span class="lab">音轨</span><span class="val">${selectedFilm ? esc(selectedFilm.editions[0].audio) : "待探测"}</span><span class="chip-src">探测</span></div>
        <div class="field-row"><span class="lab">字幕</span><span class="val">${item.missing.includes("字幕") ? "未找到外挂字幕" : "简中 · 英"}</span><span class="chip-src local">文件</span></div>
      </div>
      ${item.missing.length ? `<div class="warn-box">${icon("alert", "ic-12")}<span>缺少：${item.missing.map(esc).join("、")}。可以先用现有资料发布，之后再补。</span></div>` : `<div class="warn-box" style="background:rgba(111,215,181,.08);border-color:rgba(111,215,181,.22);color:#a9e5cf">${icon("check-circle", "ic-12")}<span>字段完整，可以发布到片库。</span></div>`}
      <div class="foot">
        <button class="btn btn-sm" data-act="open-draft" data-id="${item.id}">${icon("edit", "ic-12")} 打开草稿</button>
        <button class="btn btn-sm btn-primary" data-act="publish" data-id="${item.id}" ${item.status === "待发布" || item.status === "已确认" ? "" : "disabled"}>${icon("upload", "ic-12")} 发布</button>
      </div>
    </aside>
  </div>

  <div class="panel">
    <div class="panel-head"><h2>${icon("clock", "ic-12")} 最近处理</h2><div class="acts"><button class="btn btn-sm btn-ghost">全部日志</button></div></div>
    <ul class="activity">
      ${activity.map((a) => `<li><time>${a.time}</time><span>${esc(a.text)}</span></li>`).join("")}
    </ul>
  </div>`;
  return shell("ingest", `<b>录入工作台</b>`, content);
}

/* ---------- 影片资料库 ---------- */
function viewMedia() {
  if (state.forced === "error") {
    return shell(
      "media",
      "<b>影片资料库</b>",
      pageHead("影片资料库", "38 部作品 · 40 个播放版本 · 18.2 TB") +
        errorBlock("资料库读取失败", "数据库暂时不可用。当前的搜索词和分类都保留着，重试后从原位置继续。"),
    );
  }
  if (state.forced === "loading") {
    return shell(
      "media",
      "<b>影片资料库</b>",
      pageHead("影片资料库", "38 部作品 · 40 个播放版本 · 18.2 TB") +
        `<div class="panel"><div class="panel-head"><h2>影片</h2></div><div class="panel-body"><table class="table"><tbody>${skRows(10, 6)}</tbody></table></div></div>`,
    );
  }
  const rows = films.filter((f) => {
    if (state.mediaCat !== "全部" && f.category !== state.mediaCat) return false;
    if (state.mediaQ && !(f.title + f.original).toLowerCase().includes(state.mediaQ.toLowerCase())) return false;
    return true;
  });
  const content = `
  ${pageHead("影片资料库", `${films.length} 部作品 · ${films.reduce((n, f) => n + f.editions.length, 0)} 个播放版本 · 18.2 TB`, `
    <button class="btn btn-sm">${icon("download", "ic-12")} 导出清单</button>
    <button class="btn btn-sm">${icon("plus", "ic-12")} 新建作品</button>`)}
  <div class="panel">
    <div class="media-toolbar">
      <div class="search-field">${icon("search", "ic-12")}<input id="media-q" placeholder="搜索片名或原名…" value="${esc(state.mediaQ)}" /></div>
      <div class="chip-row">
        ${["全部", "科幻", "动画", "剧情", "犯罪"].map((c) => `<button class="chip" data-act="media-cat" data-cat="${c}" aria-pressed="${state.mediaCat === c}">${c}</button>`).join("")}
      </div>
      <span class="grow" style="flex:1"></span>
      <span class="result-count">${rows.length} 条</span>
      <button class="btn btn-sm" data-act="toast" data-text="按更新时间排序">${icon("sort", "ic-12")} 更新时间</button>
      <button class="btn btn-sm">${icon("filter", "ic-12")} 筛选</button>
      <div class="view-toggle" style="margin-left:2px">
        <button data-act="media-view" data-mode="table" aria-pressed="${state.mediaView === "table"}" aria-label="表格">${icon("list", "ic-12")}</button>
        <button data-act="media-view" data-mode="grid" aria-pressed="${state.mediaView === "grid"}" aria-label="封面">${icon("grid", "ic-12")}</button>
      </div>
    </div>
    ${state.selected.size ? `<div class="batchbar">${icon("check-circle", "ic-12")} 已选 ${state.selected.size} 部
      <span class="spacer"></span>
      <button class="btn btn-sm" data-act="toast" data-text="已移入「4K 修复待看」">加入收藏夹</button>
      <button class="btn btn-sm" data-act="toast" data-text="已归类">批量归类</button>
      <button class="btn btn-sm btn-ghost" data-act="clear-select">取消选择</button></div>` : ""}
    ${state.mediaView === "grid" ? `
      <div class="panel-body" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:10px">
        ${rows.map((f) => `<a href="#/media/${f.id}" style="display:grid;gap:6px"><img class="poster-cell" src="${f.poster}" alt="" style="width:100%;height:auto;border-radius:7px" /><span style="font-size:11px" class="ellipsis">${esc(f.title)}</span><span style="font-size:9.5px;color:var(--text-4)">${f.year} · ${f.editions.length} 版本</span></a>`).join("")}
      </div>` : `
      <table class="table media-table">
        <thead><tr>
          <th style="width:26px"><span class="checkbox"></span></th>
          <th style="width:46px">封面</th>
          <th>片名</th>
          <th style="width:60px">年份</th>
          <th style="width:76px">分类</th>
          <th style="width:62px">版本</th>
          <th style="width:78px">容量</th>
          <th style="width:80px">状态</th>
          <th style="width:82px">更新</th>
          <th style="width:36px"></th>
        </tr></thead>
        <tbody>
          ${rows.length === 0 ? `<tr><td colspan="10" style="padding:0"><div class="empty" style="border:0;border-radius:0">${icon("search", "ic-20")}<div>没有匹配的影片<br /><button class="btn btn-sm" style="margin-top:8px" data-act="media-reset">清除筛选</button></div></div></td></tr>` : ""}
          ${rows.map((f) => `
            <tr data-act="open-media" data-id="${f.id}" style="cursor:pointer">
              <td data-act="select-row" data-id="${f.id}"><span class="checkbox" aria-checked="${state.selected.has(f.id)}">${icon("check", "ic-12")}</span></td>
              <td><img class="poster-cell" src="${f.poster}" alt="" /></td>
              <td><div class="title-cell"><strong>${esc(f.title)}</strong><span>${esc(f.original)}</span></div></td>
              <td class="tnum">${f.year}</td>
              <td>${esc(f.category)}</td>
              <td class="tnum">${f.editions.length}</td>
              <td class="tnum">${esc(f.editions[0].size)}</td>
              <td>${f.cast.length ? '<span class="badge badge-mint"><i class="dot"></i>已发布</span>' : '<span class="badge badge-amber"><i class="dot"></i>待补</span>'}</td>
              <td class="tnum" style="font-size:10px">${fmtDate(f.added)}</td>
              <td><button class="icon-btn" data-act="toast" data-text="更多操作">${icon("more-h", "ic-12")}</button></td>
            </tr>`).join("")}
        </tbody>
      </table>
      <div class="table-foot"><span>共 ${rows.length} 条</span><span class="spacer" style="flex:1"></span><button class="btn btn-sm btn-ghost">上一页</button><span class="num">1 / 1</span><button class="btn btn-sm btn-ghost">下一页</button></div>`}
  </div>`;
  return shell("media", `<b>影片资料库</b>`, content);
}

/* ---------- 影片编辑 ---------- */
function viewMediaEdit(id) {
  const f = filmById(id) || films[0];
  const content = `
  <div class="page-head">
    <a class="icon-btn" href="#/media" aria-label="返回列表">${icon("arrow-left", "ic-18")}</a>
    <div>
      <h1>${esc(f.title)}</h1>
      <div class="sub">${esc(f.original)} · ${f.year} · 资料版本 r${f.editions.length + 12} · 上次编辑 11.29 22:14</div>
    </div>
    <div class="acts">
      <span class="badge badge-mint"><i class="dot"></i>已发布</span>
      <button class="btn btn-sm" data-act="toast" data-text="已打开观看端预览">${icon("eye", "ic-12")} 预览</button>
      <button class="btn btn-sm">${icon("rotate", "ic-12")} 重置</button>
      <button class="btn btn-sm btn-primary" data-act="toast" data-text="已保存并发布">${icon("check", "ic-12")} 保存</button>
    </div>
  </div>

  <div class="editor-grid">
    <div>
      <section class="form-section">
        <div class="fs-head">${icon("film", "ic-12")} 基本信息 <span class="badge">必填 5</span></div>
        <div class="fs-body two">
          <div class="field"><span class="field-label">片名</span><input class="input" value="${esc(f.title)}" /></div>
          <div class="field"><span class="field-label">原名</span><input class="input" value="${esc(f.original)}" /></div>
          <div class="field"><span class="field-label">发行年份</span><input class="input num" value="${f.year}" /></div>
          <div class="field"><span class="field-label">时长（分钟）</span><input class="input num" value="${f.runtime}" /></div>
          <div class="field"><span class="field-label">导演</span><input class="input" value="${esc(f.director)}" /></div>
          <div class="field"><span class="field-label">分类</span><input class="input" value="${esc(f.category)}" /></div>
          <div class="field span2"><span class="field-label">故事简介</span><textarea class="textarea" style="min-height:74px">${esc(f.synopsis)}</textarea><span class="helper">观看端详情页最多显示 3 行，完整简介在展开后可见。</span></div>
        </div>
      </section>

      <section class="form-section">
        <div class="fs-head">${icon("hard-drive", "ic-12")} 播放版本 <span class="badge badge-ice">${f.editions.length}</span><span class="spacer"></span><button class="btn btn-sm" data-act="toast" data-text="添加版本">${icon("plus", "ic-12")} 添加</button></div>
        <div class="fs-body">
          ${f.editions.map((e) => `
            <div class="ed">
              <span style="width:26px;height:16px;border-radius:3px;display:grid;place-items:center;background:rgba(255,255,255,.06);border:1px solid var(--line-2);color:var(--text-3)">${icon("film", "ic-12")}</span>
              <span><b>${esc(e.label)}</b> <span style="color:var(--text-4)">${esc(e.spec)}</span></span>
              <span style="color:var(--text-3);font-family:var(--font-num)">${esc(e.hdr)}</span>
              <span style="color:var(--text-4);font-family:var(--font-num)">${esc(e.size)}</span>
              <button class="icon-btn" aria-label="更多">${icon("more-v", "ic-12")}</button>
            </div>`).join("")}
          <div class="helper" style="margin-top:8px">发布时会核对实际文件；文件不存在则保留资料并标记离线。</div>
        </div>
      </section>

      <section class="form-section">
        <div class="fs-head">${icon("users", "ic-12")} 演员与关系 <span class="badge">${f.cast.length}</span><span class="spacer"></span><button class="btn btn-sm" data-act="toast" data-text="打开演员选择器">${icon("plus", "ic-12")} 关联</button></div>
        <div class="fs-body">
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px">
            ${f.cast.map((pid) => { const p = personById(pid); return p ? `<div class="rel"><img src="../assets/media/person-${p.id}-2x.webp" alt="" /><span>${esc(p.name)}</span><button aria-label="移除">${icon("x", "ic-12")}</button></div>` : ""; }).join("")}
            ${f.cast.length === 0 ? '<span class="helper">该片尚未关联演员，可在选择器里搜索已有资料或就地新建。</span>' : ""}
          </div>
          <div class="helper" style="margin-top:8px">系列：${f.series ? esc(seriesById(f.series).title) : "未关联"} · 顺序由系列页维护</div>
        </div>
      </section>

      <section class="form-section">
        <div class="fs-head">${icon("tag", "ic-12")} 标签 <span class="badge">${f.tags.length}</span></div>
        <div class="fs-body">
          <div class="pill-list">${f.tags.map((t) => `<span class="chip is-active">${esc(t)} ${icon("x", "ic-12")}</span>`).join("")}<button class="chip">+ 添加标签</button></div>
          <div class="helper" style="margin-top:8px">标签按属性组维护：画质、音轨、版本、整理。</div>
        </div>
      </section>
    </div>

    <aside class="side-sticky">
      <section class="form-section">
        <div class="fs-head">${icon("camera", "ic-12")} 封面与剧照</div>
        <div class="fs-body">
          <img class="art-bd" src="${f.backdrop || f.poster}" alt="" />
          <div class="row" style="margin-top:8px;gap:8px;align-items:flex-start">
            <img src="${f.poster}" alt="" style="width:64px;aspect-ratio:2/3;object-fit:cover;border-radius:6px;border:1px solid var(--line-2)" />
            <div style="display:grid;gap:6px;flex:1">
              <button class="btn btn-sm">替换封面</button>
              <button class="btn btn-sm">从文件提取</button>
            </div>
          </div>
        </div>
      </section>
      <section class="form-section">
        <div class="fs-head">${icon("lock", "ic-12")} 字段锁定与来源</div>
        <div class="fs-body" style="display:grid;gap:8px">
          <div class="field-row" style="border:0;padding:2px 0"><span class="lab">片名</span><span class="val">已锁定</span><span class="chip-src lock">人工</span></div>
          <div class="field-row" style="border:0;padding:2px 0"><span class="lab">年份</span><span class="val">已锁定</span><span class="chip-src lock">人工</span></div>
          <div class="field-row" style="border:0;padding:2px 0"><span class="lab">简介</span><span class="val">跟随来源</span><span class="chip-src">TMDB</span></div>
          <div class="helper">锁定的字段不会被下次抓取覆盖。</div>
        </div>
      </section>
      <section class="form-section">
        <div class="fs-head">${icon("alert", "ic-12")} 危险操作</div>
        <div class="fs-body" style="display:grid;gap:6px">
          <button class="btn btn-sm" style="justify-content:flex-start;color:var(--danger);border-color:rgba(255,143,134,.25)" data-act="toast" data-text="已归档，可在归档页恢复">${icon("trash", "ic-12")} 归档此作品</button>
          <button class="btn btn-sm" style="justify-content:flex-start">${icon("refresh", "ic-12")} 重新抓取元数据</button>
        </div>
      </section>
    </aside>
  </div>`;
  return shell("media", `<a href="#/media" style="color:var(--text-3)">影片资料库</a><span>/</span><b>${esc(f.title)}</b>`, content);
}

/* ---------- 演员 ---------- */
function viewActors() {
  const content = `
  ${pageHead("演员", `${people.length} 位人物 · ${people.filter((p) => p.favorite).length} 位被收藏 · 6 位待补资料`, `
    <button class="btn btn-sm">${icon("merge", "ic-12")} 合并人物</button>
    <button class="btn btn-sm btn-primary">${icon("plus", "ic-12")} 新建演员</button>`)}
  <div class="panel">
    <div class="media-toolbar">
      <div class="search-field">${icon("search", "ic-12")}<input placeholder="搜索常用名或详细名…" /></div>
      <div class="chip-row">${["全部", "有作品", "无作品", "已收藏"].map((c, i) => `<button class="chip" aria-pressed="${i === 0}">${c}</button>`).join("")}</div>
      <span style="flex:1"></span>
      <span class="result-count">${people.length} 位</span>
    </div>
    <table class="table fixed">
      <thead><tr><th style="width:40px">头像</th><th style="width:200px">姓名</th><th style="width:190px">英文名</th><th>最近入库</th><th style="width:60px">作品</th><th style="width:80px">分类</th><th style="width:90px">来源</th><th style="width:80px">状态</th><th style="width:36px"></th></tr></thead>
      <tbody>
        ${people.slice(0, 18).map((p) => `
          <tr data-act="open-person" data-id="${p.id}" style="cursor:pointer">
            <td><img src="../assets/media/person-${p.id}-2x.webp" alt="" style="width:26px;height:26px;border-radius:50%;object-fit:cover" /></td>
            <td><strong style="color:var(--text-1)">${esc(p.name)}</strong>${p.favorite ? ' <span class="badge badge-accent" style="height:17px">收藏</span>' : ""}</td>
            <td style="font-size:10.5px;color:var(--text-4)">${esc(p.en)}</td>
            <td style="font-size:10.5px;color:var(--text-3)">${personFilms(p.id)[0] ? esc(personFilms(p.id)[0].title) + ' <span style="color:var(--text-4);font-family:var(--font-num)">' + personFilms(p.id)[0].year + "</span>" : "—"}</td>
            <td class="tnum">${personFilms(p.id).length}</td>
            <td>${personFilms(p.id)[0] ? esc(personFilms(p.id)[0].category) : "—"}</td>
            <td><span class="chip-src">TMDB</span></td>
            <td><span class="badge ${personFilms(p.id).length ? "badge-mint" : "badge-amber"}"><i class="dot"></i>${personFilms(p.id).length ? "正常" : "待补"}</span></td>
            <td><button class="icon-btn" data-act="toast" data-text="更多">${icon("more-h", "ic-12")}</button></td>
          </tr>`).join("")}
      </tbody>
    </table>
    <div class="table-foot"><span>显示 18 / ${people.length}</span><span style="flex:1"></span><span class="num">1 / 2</span></div>
  </div>`;
  return shell("actors", "<b>演员</b>", content);
}

/* ---------- 系列 ---------- */
function viewSeriesAdmin() {
  const content = `
  ${pageHead("系列", `${series.length} 个系列 · ${series.reduce((n, s) => n + s.films.length, 0)} 部作品在系列中`, `
    <button class="btn btn-sm">${icon("sort", "ic-12")} 调整顺序</button>
    <button class="btn btn-sm btn-primary">${icon("plus", "ic-12")} 新建系列</button>`)}
  <div class="panel">
    <table class="table">
      <thead><tr><th style="width:66px">封面</th><th>系列名</th><th style="width:80px">分类</th><th style="width:64px">成员</th><th style="width:110px">年份跨度</th><th style="width:90px">排序</th><th style="width:82px">更新</th><th style="width:36px"></th></tr></thead>
      <tbody>
        ${series.map((s, i) => `
          <tr data-act="toast" data-text="打开系列：${esc(s.title)}" style="cursor:pointer">
            <td><div style="display:flex;position:relative;width:52px;height:34px">
              ${s.films.slice(0, 3).map((id, k) => `<img src="${filmById(id).poster}" alt="" style="position:absolute;left:${k * 9}px;top:0;width:22px;height:33px;object-fit:cover;border-radius:3px;border:1px solid rgba(255,255,255,.18)" />`).join("")}
            </div></td>
            <td><strong style="color:var(--text-1)">${esc(s.title)}</strong><div style="font-size:10px;color:var(--text-4)">${esc(s.description)}</div></td>
            <td>${esc(s.category)}</td>
            <td class="tnum">${s.films.length}</td>
            <td class="tnum" style="font-size:10.5px">${s.year}</td>
            <td><span class="chip">${esc(s.order)}</span></td>
            <td class="tnum" style="font-size:10px">11.${10 + i}</td>
            <td><button class="icon-btn" data-act="toast" data-text="更多">${icon("more-h", "ic-12")}</button></td>
          </tr>`).join("")}
      </tbody>
    </table>
  </div>`;
  return shell("series", "<b>系列</b>", content);
}

/* ---------- 收藏夹 ---------- */
function viewCollectionsAdmin() {
  const content = `
  ${pageHead("收藏夹", `${collections.length} 个片单 · 个人整理，不影响作品归属`, `<button class="btn btn-sm btn-primary">${icon("plus", "ic-12")} 新建收藏夹</button>`)}
  <div class="card-grid">
    ${collections.map((c) => `
      <article class="mini-card">
        <div class="covers">${c.films.slice(0, 3).map((id) => `<img src="${filmById(id).poster}" alt="" />`).join("")}</div>
        <strong>${esc(c.name)}</strong>
        <p class="ellipsis">${esc(c.description)}</p>
        <div class="row" style="margin-top:7px;font-size:10px;color:var(--text-4)"><span>${c.films.length} 部</span><span style="flex:1"></span>${c.pinned ? '<span class="badge badge-accent" style="height:17px">置顶</span>' : '<span class="badge" style="height:17px">片单</span>'}</div>
      </article>`).join("")}
    <button class="mini-card" style="display:grid;place-items:center;min-height:150px;border-style:dashed;color:var(--text-3)" data-act="toast" data-text="新建收藏夹">
      <span style="display:grid;gap:6px;place-items:center">${icon("plus", "ic-20")}<span style="font-size:11px">新建</span></span>
    </button>
  </div>`;
  return shell("collections", "<b>收藏夹</b>", content);
}

/* ---------- 分类 ---------- */
function viewCategories() {
  const content = `
  ${pageHead("分类", "层级、计数与可见性共用同一个口径：已发布、未归档、按作品去重", `
    <button class="btn btn-sm">${icon("sort", "ic-12")} 调整顺序</button>
    <button class="btn btn-sm btn-primary">${icon("plus", "ic-12")} 新建分类</button>`)}
  <div class="split wide-right">
    <div class="panel">
      <div class="panel-head"><h2>${icon("folder", "ic-12")} 分类树</h2><div class="acts"><span class="badge">${categories.length} 个分类</span></div></div>
      <div style="padding:0">
        ${categories.map((c) => `
          <div class="tree-row ${c.hidden ? "dim" : ""}">
            <span style="color:var(--text-4)">${c.children ? icon("chevron-down", "ic-12") : ""}</span>
            <span class="name">${icon(c.id === "all" ? "grid" : "folder", "ic-12")}${esc(c.name)}${c.hidden ? '<span class="badge" style="height:17px">已隐藏</span>' : ""}</span>
            <span class="tnum" style="color:var(--text-3)">${filmCount(c.name)} 部</span>
            <span style="font-size:10px;color:var(--text-4)">${c.id === "all" ? "系统" : "手动"}</span>
            ${c.id === "all" ? '<span class="badge">固定</span>' : `<button class="switch" role="switch" aria-checked="${!c.hidden}" data-act="toggle-cat" data-id="${c.id}" aria-label="显示 ${esc(c.name)}"></button>`}
          </div>
          ${(c.children || []).map((k) => `
            <div class="tree-row child ${c.hidden ? "dim" : ""}">
              <span></span>
              <span class="name">${icon("corner-down-right", "ic-12")}${esc(k.name)}</span>
              <span class="tnum" style="color:var(--text-3)">${filmCount(k.name)} 部</span>
              <span style="font-size:10px;color:var(--text-4)">继承父级</span>
              <span class="badge">包含</span>
            </div>`).join("")}
        `).join("")}
      </div>
    </div>
    <aside class="side-sticky">
      <section class="panel">
        <div class="panel-head"><h2>${icon("info", "ic-12")} 隐藏分类会发生什么</h2></div>
        <div class="panel-body" style="font-size:11px;color:var(--text-2);line-height:1.8">
          隐藏只从范围选择器和分类导航移除该分支。作品仍会出现在「全部片库」、搜索、演员与系列里；管理端始终可见，可随时重新显示。
          <div class="impact">「喜剧」下现有 <b>2</b> 部影片（本级 2 部、子分类 0 部）。隐藏后仍能从全部片库和搜索找到。</div>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>${icon("alert", "ic-12")} 删除前必须迁移</h2></div>
        <div class="panel-body" style="font-size:11px;color:var(--text-3);line-height:1.8">
          删除分类需要指定分支外的迁移目标，并说明作品、人物与子分类去向。系统「未分类」不可删除。
        </div>
      </section>
    </aside>
  </div>`;
  return shell("categories", "<b>分类</b>", content);
}

/* ---------- 标签 ---------- */
function viewTags() {
  const content = `
  ${pageHead("标签", "标签补充多个特征，不替代分类；按属性组维护", `<button class="btn btn-sm btn-primary">${icon("plus", "ic-12")} 新建标签</button>`)}
  <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
    ${tagGroups.map((g) => `
      <section class="panel">
        <div class="panel-head"><h2>${icon("tag", "ic-12")} ${g.name}</h2><div class="acts"><span class="badge">${g.tags.length}</span></div></div>
        <div class="panel-body">
          <div class="pill-list">
            ${g.tags.map((t, i) => `<span class="chip">${esc(t)}<span style="color:var(--text-4);font-family:var(--font-num);font-size:10px">${(i + 1) * 3 + g.name.length}</span></span>`).join("")}
          </div>
          <div class="helper" style="margin-top:9px">点击标签查看作品；拖动排序影响观看端展示顺序。</div>
        </div>
      </section>`).join("")}
  </div>`;
  return shell("tags", "<b>标签</b>", content);
}

/* ---------- 任务 ---------- */
function viewJobs() {
  const content = `
  ${pageHead("后台任务", "扫描、抓取、缩略图、校验与备份串行执行，失败可重试", `
    <button class="btn btn-sm">${icon("pause", "ic-12")} 暂停队列</button>
    <button class="btn btn-sm btn-primary">${icon("play", "ic-12")} 新建任务</button>`)}
  <div class="split">
    <div class="panel">
      <div class="panel-head"><h2>${icon("activity", "ic-12")} 队列</h2><div class="acts"><span class="badge badge-mint">2 个运行中</span></div></div>
      ${jobs.map((j) => `
        <div class="job ${j.state}">
          <span class="state">${icon(j.state === "done" ? "check" : j.state === "running" ? "refresh" : "clock", "ic-12")}</span>
          <div>
            <strong>${esc(j.name)}</strong>
            <p>${esc(j.detail)}</p>
            ${j.state !== "done" ? `<div class="meter"><i style="width:${j.progress}%"></i></div>` : ""}
          </div>
          <span style="font-size:10.5px;color:var(--text-4);font-family:var(--font-num)">${j.state === "done" ? "完成" : j.eta}</span>
          <span style="text-align:right"><button class="btn btn-sm btn-ghost" data-act="toast" data-text="已打开任务日志">日志</button></span>
        </div>`).join("")}
    </div>
    <aside class="side-sticky">
      <section class="panel">
        <div class="panel-head"><h2>${icon("queue", "ic-12")} 队列统计</h2></div>
        <div class="health" style="grid-template-columns:1fr 1fr">
          <div><b>5</b><span>今日任务</span></div>
          <div><b>0</b><span>失败</span></div>
          <div><b>2</b><span>运行中</span></div>
          <div><b>1</b><span>排队</span></div>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>${icon("keyboard", "ic-12")} 最近日志</h2></div>
        <ul class="activity">
          <li><time>14:36</time><span>开始抓取 66 位人物头像</span></li>
          <li><time>14:32</time><span>扫描发现 128 个视频，跳过 6 个重复</span></li>
          <li><time>14:30</time><span>校验完成：312 个文件，2 个待重下</span></li>
        </ul>
      </section>
    </aside>
  </div>`;
  return shell("jobs", "<b>后台任务</b>", content);
}

/* ---------- 系统状态 ---------- */
function viewSettings() {
  const content = `
  ${pageHead("系统状态", "本机运行 · 单账号 · 登录后自动恢复服务", `
    <button class="btn btn-sm">${icon("refresh", "ic-12")} 刷新</button>
    <button class="btn btn-sm btn-primary">${icon("download", "ic-12")} 导出诊断</button>`)}
  <div class="health" style="padding:0 0 12px">
    <div><b>${system.uptime}</b><span>运行时长</span></div>
    <div><b>1,284</b><span>请求 / 5 分钟</span></div>
    <div><b>1.8 GB</b><span>数据库</span></div>
    <div><b>42</b><span>数据表</span></div>
    <div><b>0</b><span>失败任务</span></div>
    <div><b>${system.version.split(" · ")[0]}</b><span>版本</span></div>
  </div>
  <div class="split">
    <div>
      <section class="panel">
        <div class="panel-head"><h2>${icon("hard-drive", "ic-12")} 存储卷</h2><div class="acts"><button class="btn btn-sm btn-ghost">挂载设置</button></div></div>
        ${volumes.map((v) => `
          <div class="volume">
            <div class="top">${icon("hard-drive", "ic-12")}<b>${esc(v.label)}</b><span class="badge ${v.state === "warning" ? "badge-amber" : "badge-mint"}"><i class="dot"></i>${v.state === "warning" ? "空间紧张" : "在线"}</span><code>${esc(v.mount)}</code></div>
            <div class="meter"><i style="width:${(v.used / v.total) * 100}%;background:${v.state === "warning" ? "linear-gradient(90deg,#f3b57a,#ffd0a1)" : ""}"></i></div>
            <div class="bottom"><span>${v.used} TB / ${v.total} TB · ${v.films} 部</span><span>${Math.round((v.used / v.total) * 100)}%</span></div>
          </div>`).join("")}
      </section>
      <section class="panel">
        <div class="panel-head"><h2>${icon("alert", "ic-12")} 需要注意</h2></div>
        <ul class="activity">
          ${system.warnings.map((w) => `<li><time>${w.at}</time><span>${w.level === "warn" ? '<span class="badge badge-amber" style="height:17px;margin-right:6px">空间</span>' : '<span class="badge badge-ice" style="height:17px;margin-right:6px">资料</span>'}${esc(w.text)}</span></li>`).join("")}
        </ul>
      </section>
    </div>
    <aside class="side-sticky">
      <section class="panel">
        <div class="panel-head"><h2>${icon("clock", "ic-12")} 活动记录</h2></div>
        <ul class="activity">${activity.map((a) => `<li><time>${a.time}</time><span>${esc(a.text)}</span></li>`).join("")}</ul>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>${icon("shield", "ic-12")} 会话与权限</h2></div>
        <div class="panel-body" style="display:grid;gap:8px;font-size:11px;color:var(--text-2)">
          <div class="row"><span class="muted">账号</span><span style="flex:1"></span><b>wuxinbo</b></div>
          <div class="row"><span class="muted">角色</span><span style="flex:1"></span><b>所有者</b></div>
          <div class="row"><span class="muted">最近登录</span><span style="flex:1"></span><b class="num">今天 09:12</b></div>
          <div class="row"><span class="muted">上次备份</span><span style="flex:1"></span><b class="num">今天 03:00</b></div>
        </div>
      </section>
    </aside>
  </div>`;
  return shell("settings", "<b>系统状态</b>", content);
}

/* ---------- 覆盖层 ---------- */
function drawerHTML() {
  const p = personById(state.drawer);
  if (!p) return "";
  const works = personFilms(p.id);
  return `
  <div class="drawer-scrim" data-act="close-drawer"></div>
  <aside class="drawer mat mat-sheet" role="dialog" aria-label="${esc(p.name)}">
    <div class="drawer-head">
      <img src="../assets/media/person-${p.id}-2x.webp" alt="" style="width:40px;height:40px;border-radius:50%;object-fit:cover" />
      <div><strong style="font-size:13px">${esc(p.name)}</strong><div style="font-size:10px;color:var(--text-4)">${esc(p.en)} · ${works.length} 部馆藏</div></div>
      <span style="flex:1"></span>
      <button class="icon-btn" data-act="close-drawer" aria-label="关闭">${icon("x", "ic-18")}</button>
    </div>
    <div class="drawer-body">
      <div class="field"><span class="field-label">常用名</span><input class="input" value="${esc(p.name)}" /></div>
      <div class="field" style="margin-top:10px"><span class="field-label">详细名</span><input class="input" value="${esc(p.en)}" /></div>
      <div class="row" style="margin-top:10px;gap:8px">
        <div class="field" style="flex:1"><span class="field-label">分类</span><input class="input" value="${works[0] ? esc(works[0].category) : "未指定"}" /></div>
        <div class="field" style="flex:1"><span class="field-label">来源 ID</span><input class="input num" value="tmdb-${p.id}" /></div>
      </div>
      <div class="section-head" style="margin:16px 0 8px"><h2 style="font-size:12px">参演作品 ${works.length}</h2></div>
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px">
        ${works.map((f) => `<a href="#/media/${f.id}"><img src="${f.poster}" alt="" style="width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:5px;border:1px solid var(--line-1)" /><div style="font-size:9.5px;color:var(--text-3);margin-top:3px" class="ellipsis">${esc(f.title)}</div></a>`).join("")}
        ${works.length === 0 ? '<span class="helper">暂无关联作品</span>' : ""}
      </div>
      <div class="warn-box" style="margin-top:14px">${icon("info", "ic-12")}<span>合并与归档会影响观看端的人物页与作品关系；操作前会先展示双方资料和关联影片。</span></div>
    </div>
    <div class="drawer-foot">
      <button class="btn btn-sm" data-act="toast" data-text="已打开合并预览">${icon("copy", "ic-12")} 合并</button>
      <button class="btn btn-sm btn-ghost" style="color:var(--danger)" data-act="toast" data-text="已归档，可在归档恢复">${icon("trash", "ic-12")} 归档</button>
      <span style="flex:1"></span>
      <button class="btn btn-sm btn-primary" data-act="close-drawer">保存</button>
    </div>
  </aside>`;
}

function dialogHTML() {
  if (!state.dialog) return "";
  if (state.dialog === "publish") {
    const rows = state.publishIds.map((id) => intake.find((i) => i.id === id)).filter(Boolean);
    const single = rows.length === 1;
    return `
    <div class="drawer-scrim" data-act="close-dialog"></div>
    <div class="dialog mat mat-sheet" role="dialog" aria-label="发布到片库">
      <h2>${single ? `发布《${esc(rows[0].title)}》到片库` : `发布 ${rows.length} 项就绪草稿`}</h2>
      <p>发布后观看端立即可见。若草稿或候选在此期间发生变化，会要求重新核对。</p>
      <div class="impact">将写入：${rows.length} 部作品、${rows.reduce((n, i) => n + (i.missing.length ? 1 : 0), 0)} 个待补字段、${rows.length} 个播放版本。文件保持原位，不做移动。</div>
      <ul class="publish-list">${rows.map((i) => `<li><img src="${i.poster}" alt="" /><span><b>${esc(i.title)}</b><small>${i.year} · ${esc(i.size)}</small></span></li>`).join("")}</ul>
      <div class="acts"><button class="btn btn-sm" data-act="close-dialog">取消</button><button class="btn btn-sm btn-primary" data-act="confirm-publish">确认发布${single ? "" : ` ${rows.length} 项`}</button></div>
    </div>`;
  }
  if (state.dialog === "draft") {
    const item = intake.find((i) => i.id === state.draftId) || intake[0];
    const film = films.find((f) => f.title === item.title);
    const options = categories.filter((c) => !c.hidden).map((c) => `<option ${item.category === c.name || (!item.category && film?.category === c.name) ? "selected" : ""}>${esc(c.name)}</option>`).join("");
    return `
    <div class="drawer-scrim" data-act="close-dialog"></div>
    <div class="dialog mat mat-sheet draft-dialog" role="dialog" aria-label="编辑草稿">
      <h2>编辑草稿 · ${esc(item.title)}</h2>
      <p>扫描、抓取只产生草稿；保存后状态回到「待核对」。</p>
      <form class="draft-form">
        <label><span>片名</span><input name="title" value="${esc(item.title)}" required /></label>
        <label><span>年份</span><input name="year" type="number" min="1900" max="2100" value="${item.year}" /></label>
        <label><span>分类</span><select name="category">${options}</select></label>
        <label><span>版本</span><input name="edition" value="${esc(item.edition || (film ? film.editions[0].label : "4K UHD"))}" /></label>
        <label><span>音轨</span><input name="audio" value="${esc(item.audio || (film ? film.editions[0].audio : ""))}" placeholder="待探测" /></label>
        <label><span>字幕</span><input name="subtitle" value="${item.missing.includes("字幕") ? "" : "简中 · 英"}" placeholder="未找到外挂字幕" /></label>
      </form>
      <div class="acts"><button class="btn btn-sm" data-act="close-dialog">取消</button><button class="btn btn-sm btn-primary" data-act="save-draft">保存草稿</button></div>
    </div>`;
  }
  if (state.dialog === "directory") {
    return `
    <div class="drawer-scrim" data-act="close-dialog"></div>
    <div class="dialog mat mat-sheet" role="dialog" aria-label="选择下载目录">
      <h2>选择下载目录</h2>
      <p>扫描只读取文件并生成草稿，不会移动或改名。</p>
      <div class="dir-list">${volumes.map((v) => `<button class="dir-row" data-act="pick-dir" data-path="${v.mount}/inbox"><span class="dir-ic">${icon("folder", "ic-18")}</span><span><b>${esc(v.label)}</b><small>${esc(v.mount)}/inbox</small></span><span class="chip-src">${v.state === "online" ? "在线" : "空间不足"}</span></button>`).join("")}</div>
      <div class="acts"><button class="btn btn-sm" data-act="close-dialog">取消</button></div>
    </div>`;
  }
  if (state.dialog === "hide-cat") {
    const c = categories.find((x) => x.id === state.hiddenDraft);
    return `
    <div class="drawer-scrim" data-act="close-dialog"></div>
    <div class="dialog mat mat-sheet" role="dialog" aria-label="隐藏分类">
      <h2>隐藏「${esc(c?.name)}」</h2>
      <p>该分类及子分类下有 <b>${filmCount(c?.name)}</b> 部影片。隐藏后仍能从全部片库和搜索找到它们。</p>
      <div class="impact">隐藏不会改名、不会迁移作品、不修改收藏与断点。可以随时重新显示。</div>
      <div class="acts"><button class="btn btn-sm" data-act="close-dialog">取消</button><button class="btn btn-sm btn-primary" data-act="confirm-hide">继续隐藏</button></div>
    </div>`;
  }
  return "";
}

function filmCount(name) {
  if (!name || name === "全部") return films.length;
  return films.filter((f) => f.category === name).length;
}

/* ---------- 路由与交互 ---------- */
let overlayCleanup = null;
function manageOverlays() {
  overlayCleanup?.();
  overlayCleanup = null;
  const overlay = document.querySelector(".drawer, .dialog");
  if (!overlay) return;
  overlay.setAttribute("aria-modal", "true");
  const previous = document.activeElement;
  const focusables = () =>
    [...overlay.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
      (el) => el.offsetParent !== null,
    );
  requestAnimationFrame(() => focusables()[0]?.focus());
  const onKey = (event) => {
    if (event.key !== "Tab") return;
    const items = focusables();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };
  document.addEventListener("keydown", onKey);
  overlayCleanup = () => {
    document.removeEventListener("keydown", onKey);
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
  };
}

let lastRoute = "";
function render() {
  const { name, id } = parseHash();
  const routeKey = name + "/" + id;
  const changed = routeKey !== lastRoute;
  lastRoute = routeKey;
  let html;
  if (name === "ingest" || name === "") html = viewIngest();
  else if (name === "ingest-v2") html = viewIngestV2();
  else if (name === "media") html = id ? viewMediaEdit(id) : viewMedia();
  else if (name === "actors") html = viewActors();
  else if (name === "series") html = viewSeriesAdmin();
  else if (name === "collections") html = viewCollectionsAdmin();
  else if (name === "categories") html = viewCategories();
  else if (name === "tags") html = viewTags();
  else if (name === "jobs") html = viewJobs();
  else if (name === "settings") html = viewSettings();
  else html = viewIngest();
  app.innerHTML = html + drawerHTML() + dialogHTML();
  document.querySelector(".content")?.scrollTo({ top: 0 });
  // 表格语义与图标按钮的可读名称
  document.querySelectorAll(".table th:not([scope])").forEach((th) => th.setAttribute("scope", "col"));
  document.querySelectorAll("button.icon-btn:not([aria-label])").forEach((btn) => {
    btn.setAttribute("aria-label", btn.dataset.text || "更多操作");
  });
  document.querySelectorAll("img:not([loading])").forEach((img) => {
    // 表格缩略图很小，直接加载；打印清单时不会出现空占位
    img.loading = img.closest(".table") ? "eager" : "lazy";
    img.decoding = "async";
  });
  upgradeImages();
  manageOverlays();
  if (changed) {
    const content = document.querySelector(".content");
    if (content) {
      content.classList.remove("view-enter");
      void content.offsetWidth;
      content.classList.add("view-enter");
    }
  }
}

document.addEventListener("click", (event) => {
  const el = event.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act;
  if (act === "intake-filter") {
    state.intakeFilter = el.dataset.filter;
    state.intakeId = null;
    return render();
  }
  if (act === "select-intake") {
    event.stopPropagation();
    const id = el.dataset.id;
    if (state.intakeSelected.has(id)) state.intakeSelected.delete(id);
    else state.intakeSelected.add(id);
    return render();
  }
  if (act === "select-all-intake") {
    event.stopPropagation();
    const rows = intakeFiltered();
    const all = rows.length > 0 && rows.every((r) => state.intakeSelected.has(r.id));
    state.intakeSelected = all ? new Set() : new Set(rows.map((r) => r.id));
    return render();
  }
  if (act === "clear-intake-select") {
    state.intakeSelected = new Set();
    return render();
  }
  if (act === "open-draft") {
    state.draftId = el.dataset.id;
    state.dialog = "draft";
    return render();
  }
  if (act === "directory") {
    state.dialog = "directory";
    return render();
  }
  if (act === "pick-dir") {
    state.inbox = el.dataset.path;
    state.dialog = null;
    const t = new Date().toTimeString().slice(0, 5);
    activity.unshift({ time: t, text: "切换下载目录到 " + state.inbox });
    toast("已切换下载目录");
    return render();
  }
  if (act === "rescan") {
    if (state.scanBusy) return;
    state.scanBusy = true;
    render();
    setTimeout(() => {
      state.scanBusy = false;
      if (!intake.some((i) => i.id === "q8")) {
        intake.push({ id: "q8", file: "Dune.2021.2160p.BluRay.mkv", size: "42.1 GB", title: "沙丘", year: 2021, status: "待核对", match: 0.88, source: "TMDB", updated: "刚刚", missing: ["字幕"], poster: intake[0].poster });
      }
      const t = new Date().toTimeString().slice(0, 5);
      activity.unshift({ time: t, text: "重新扫描 inbox，发现 1 个新视频" });
      toast("扫描完成：发现 1 个新文件");
      render();
    }, 900);
    return;
  }
  if (act === "save-draft") {
    const form = document.querySelector(".draft-form");
    const item = intake.find((i) => i.id === state.draftId) || intake[0];
    if (form) {
      const value = (name) => form.elements.namedItem(name)?.value ?? "";
      item.title = value("title").trim() || item.title;
      item.year = Number(value("year")) || item.year;
      item.category = value("category");
      item.edition = value("edition").trim();
      item.audio = value("audio").trim();
      const subtitle = value("subtitle").trim();
      item.missing = item.missing.filter((m) => m !== "分类" && m !== "音轨" && m !== "字幕");
      if (!subtitle) item.missing.push("字幕");
      item.status = "待核对";
      item.updated = "刚刚";
      const t = new Date().toTimeString().slice(0, 5);
      activity.unshift({ time: t, text: "更新草稿《" + item.title + "》" });
      toast("草稿已保存，状态回到待核对");
    }
    state.dialog = null;
    return render();
  }
  if (act === "pick-intake") {
    event.stopPropagation();
    state.intakeId = el.dataset.id;
    return render();
  }
  if (act === "open-media") {
    if (event.target.closest("[data-act='select-row']")) return;
    go("/media/" + el.dataset.id);
    return;
  }
  if (act === "select-row") {
    event.stopPropagation();
    const id = el.dataset.id;
    if (state.selected.has(id)) state.selected.delete(id);
    else state.selected.add(id);
    return render();
  }
  if (act === "clear-select") {
    state.selected.clear();
    return render();
  }
  if (act === "media-cat") {
    state.mediaCat = el.dataset.cat;
    return render();
  }
  if (act === "retry") {
    state.forced = null;
    toast("已重新加载");
    return render();
  }
  if (act === "go-ingest") {
    go("/ingest");
    return;
  }
  if (act === "media-reset") {
    state.mediaQ = "";
    state.mediaCat = "全部";
    return render();
  }
  if (act === "media-view") {
    state.mediaView = el.dataset.mode;
    return render();
  }
  if (act === "open-person") {
    state.drawer = el.dataset.id;
    return render();
  }
  if (act === "close-drawer") {
    state.drawer = null;
    return render();
  }
  if (act === "publish") {
    state.intakeId = el.dataset.id;
    state.publishIds = [el.dataset.id];
    state.dialog = "publish";
    return render();
  }
  if (act === "publish-ready") {
    const ready = intakeFiltered().filter((i) => i.status === "待发布" || i.status === "已确认");
    if (!ready.length) { toast("没有可发布的就绪项"); return; }
    state.publishIds = ready.map((i) => i.id);
    state.dialog = "publish";
    return render();
  }
  if (act === "publish-selected") {
    const ids = [...state.intakeSelected];
    if (!ids.length) { toast("先选择草稿"); return; }
    state.publishIds = ids;
    state.dialog = "publish";
    return render();
  }
  if (act === "confirm-publish") {
    const ids = state.publishIds.length ? state.publishIds : [state.intakeId];
    const t = new Date().toTimeString().slice(0, 5);
    ids.forEach((id) => {
      if (state.published.has(id)) return;
      state.published.add(id);
      state.todayAdded += 1;
      const row = intake.find((i) => i.id === id);
      if (row) activity.unshift({ time: t, text: "发布《" + row.title + "》到片库" });
    });
    state.intakeSelected = new Set();
    state.publishIds = [];
    state.dialog = null;
    toast("已发布 " + ids.length + " 项");
    return render();
  }
  if (act === "close-dialog") {
    state.dialog = null;
    return render();
  }
  if (act === "toggle-cat") {
    const cat = categories.find((c) => c.id === el.dataset.id);
    if (cat.hidden) {
      cat.hidden = false;
      toast(`已显示「${cat.name}」`);
      return render();
    }
    if (filmCount(cat.name) > 0) {
      state.hiddenDraft = cat.id;
      state.dialog = "hide-cat";
      return render();
    }
    cat.hidden = true;
    toast(`已隐藏「${cat.name}」`);
    return render();
  }
  if (act === "confirm-hide") {
    const cat = categories.find((c) => c.id === state.hiddenDraft);
    if (cat) cat.hidden = true;
    state.dialog = null;
    toast("已隐藏，可在管理端随时恢复");
    return render();
  }
  if (act === "toast") {
    toast(el.dataset.text || "已完成");
    return;
  }
});

document.addEventListener("input", (event) => {
  if (event.target.id === "media-q") {
    state.mediaQ = event.target.value;
    const cursor = event.target.selectionStart;
    render();
    const input = document.getElementById("media-q");
    if (input) {
      input.focus();
      input.setSelectionRange(cursor, cursor);
    }
  }
});

let chord = null;
let chordTimer;
document.addEventListener("keydown", (event) => {
  const typing = event.target.closest?.("input, textarea, select, [contenteditable]");
  if (!typing && event.key === "g") {
    chord = "g";
    clearTimeout(chordTimer);
    chordTimer = setTimeout(() => (chord = null), 900);
    return;
  }
  if (!typing && chord === "g") {
    const map = { i: "/ingest", m: "/media", a: "/actors", s: "/series", c: "/categories", j: "/jobs" };
    if (map[event.key]) {
      event.preventDefault();
      go(map[event.key]);
    }
    chord = null;
  }
  if (event.key === "Escape") {
    if (state.dialog) {
      state.dialog = null;
      render();
    } else if (state.drawer) {
      state.drawer = null;
      render();
    }
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    toast("全局搜索：输入片名、演员或文件名");
  }
});

window.addEventListener("hashchange", render);
render();