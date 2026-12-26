import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { chromium } from "playwright";

const base = "http://video-x.test";
const darkGlassTint = "rgba(10, 13, 19, 0.6)";
const lightGlassTint = "rgba(255, 255, 255, 0.6)";
const glassBlur = "blur(18px) saturate(1.25)";
const film = {
  identifier: "VX-001",
  id: "11111111-1111-4111-8111-111111111111",
  title: "双版本测试片",
  categoryName: "测试",
  actors: [],
  franchises: [],
  actorNames: [],
  kind: "film",
  fileCount: 2,
  editionCount: 2,
  linkedFileCount: 2,
  releaseYear: 2026,
  releaseDate: null,
  editions: [
    { id: "one", name: "原版", isDefault: true, height: 1080 },
    { id: "two", name: "4K", height: 2160 },
  ],
};
const pageOf = (items) => ({
  items,
  page: 1,
  pageSize: 24,
  total: items.length,
});
const catalog = [
  ...Array.from({ length: 23 }, (_, i) => ({
    ...film,
    id: "sample-" + i,
    title: "测试影片 " + i,
  })),
  film,
];
const testBatchId = "cd111111-1111-4111-8111-111111111111";
const batchPath = "/manage/#ingest/batch/" + testBatchId;
const emptySummary = {
  all: 0,
  pending: 0,
  reviewed: 0,
  published: 0,
  remaining: 0,
  active: false,
  failedMoves: 0,
  latestBatchId: null,
  latestRemaining: 0,
  canAppend: false,
};
const responses = new Map([
  [
    "/api/imports/summary",
    (route) =>
      route.fulfill({
        json: {
          ...emptySummary,
          canAppend: new URL(route.request().url()).searchParams.has("batchId"),
        },
      }),
  ],
  ["/api/imports/batches", pageOf([])],
  ["/api/auth/me", { id: "reviewer", displayName: "验收" }],
  [
    "/api/auth/me/viewer-preferences",
    (route) => route.fulfill({ json: route.request().postDataJSON() }),
  ],
  ["/api/categories", []],
  ["/api/people", pageOf([])],
  [
    "/api/discover/daily",
    { period: "2026-12-17", nextUpdate: "2026-12-17T20:00:00Z", items: [film] },
  ],
  ["/api/discover/history", pageOf([])],
  ["/api/discover/recent-franchise", { record: null, watched: 0 }],
  ["/api/manage/collections", { ...pageOf([]), pageSize: 48 }],
  ["/api/media/" + film.id + "/collections", []],
  ["/api/browse/facts", { films: 1, actors: 0, series: 0, years: [2026] }],
  ["/api/media", pageOf([film])],
  ["/api/media/" + film.id, film],
  ["/api/manage/media", pageOf(catalog)],
  ["/api/imports", { ...pageOf([]), groups: [] }],
  [
    "/api/storage/browse",
    { volume: "测试盘", inbox: "Download", targets: [], entries: [] },
  ],
  ["/api/playback/plans", { mode: "play", positionMs: 0 }],
]);
let browser;
const browserOptions = process.env.VX_TEST_CHROME
  ? { executablePath: process.env.VX_TEST_CHROME }
  : existsSync(chromium.executablePath())
    ? {}
    : { channel: "chrome" };

async function assertGlassMaterial(
  surface,
  background = darkGlassTint,
  blur = glassBlur,
) {
  const material = await surface.evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.backgroundColor, style.backdropFilter];
  });
  assert.deepEqual(material, [background, blur]);
}

before(async () => {
  browser = await chromium.launch(browserOptions);
});
after(async () => browser?.close());

async function openPage(
  t,
  path,
  {
    origin = base,
    viewport = { width: 1280, height: 760 },
    fixtures = responses,
    hasTouch = false,
    session = browser,
  } = {},
) {
  const page = await session.newPage({ viewport, hasTouch });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.origin !== origin) return route.abort();
    if (u.pathname.startsWith("/api/")) {
      if (!fixtures.has(u.pathname)) {
        errors.push("Missing fixture " + u.pathname);
        return route.fulfill({ status: 404 });
      }
      const fixture = fixtures.get(u.pathname);
      return typeof fixture === "function"
        ? fixture(route)
        : route.fulfill({ json: fixture });
    }
    const admin = u.pathname.startsWith("/manage/");
    const requested = u.pathname.slice(admin ? 8 : 1) || "index.html";
    const root = new URL(
      "../apps/" + (admin ? "admin" : "web") + "/dist/",
      import.meta.url,
    );
    const mime = {
      html: "text/html",
      css: "text/css",
      js: "application/javascript",
      svg: "image/svg+xml",
      jpg: "image/jpeg",
    };
    const file = new URL(requested, root);
    if (!file.href.startsWith(root.href)) return route.abort();
    return route.fulfill({
      body: await readFile(file),
      contentType:
        mime[requested.split(".").at(-1)] ?? "application/octet-stream",
    });
  });
  await page.goto(origin + path);
  return page;
}

async function setAdminAppearance(page, mode, theme) {
  await page.getByRole("button", { name: "用户菜单" }).click();
  const panel = page.getByRole("dialog", { name: "用户菜单" });
  await panel.getByRole("radio", { name: mode }).check();
  if (theme) await panel.getByRole("button", { name: theme }).click();
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
}

const darkScrim = "rgba(4, 5, 8, 0.26)";
const lightScrim = "rgba(35, 41, 56, 0.14)";

async function assertOverlayGlass(surface, theme = "深色", reduced = false) {
  const light = theme === "浅色";
  const tint = light ? lightGlassTint : darkGlassTint;
  const solid = light ? "rgb(255, 255, 255)" : "rgb(10, 13, 19)";
  await assertGlassMaterial(
    surface,
    reduced ? solid : tint,
    reduced ? "none" : glassBlur,
  );
  const actual = await surface.evaluate((element) => {
    const style = getComputedStyle(element);
    const root = element.closest(".glass-dialog-root, .glass-drawer");
    const mask = getComputedStyle(
      root.querySelector(
        ":scope > :is(.glass-dialog-mask, .glass-drawer-mask)",
      ),
    );
    return [
      style.backgroundImage,
      style.borderTopWidth,
      mask.backgroundColor,
      mask.backdropFilter,
    ];
  });
  assert.deepEqual(actual, [
    "none",
    "1px",
    light ? lightScrim : darkScrim,
    reduced ? "none" : "blur(2px)",
  ]);
}

async function assertGlassLayer(surface) {
  const [color, blur] = await surface.evaluate((node) => {
    const style = getComputedStyle(node);
    return [style.backgroundColor, style.backdropFilter];
  });
  assert.match(color, /^rgba\(.+, 0\.\d+\)$/);
  assert.equal(blur, "none");
}

async function assertOverlayHeading(dialog, scrolled) {
  const heading = dialog.locator(".glass-dialog-header, .glass-drawer-heading");
  const [border, shadow] = await heading.evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.borderBottomWidth, style.boxShadow];
  });
  assert.equal(border, "0px");
  if (scrolled) assert.match(shadow, /inset/);
  else assert.equal(shadow, "none");
}

async function assertNativeScrim(dialog, reduced = false) {
  const actual = await dialog.evaluate((node) => {
    const mask = getComputedStyle(node, "::backdrop");
    return [mask.backgroundColor, mask.backdropFilter];
  });
  assert.deepEqual(actual, [darkScrim, reduced ? "none" : "blur(2px)"]);
}

async function assertFloatingGlass(surface, theme = "深色") {
  await assertGlassMaterial(
    surface,
    theme === "浅色"
      ? "color(srgb 0.984314 0.984314 1 / 0.54)"
      : "color(srgb 0.109804 0.113725 0.172549 / 0.54)",
    "blur(16px) saturate(1.55)",
  );
}

async function assertBorderedSimpleTriggers(controls, count) {
  const styles = await controls.evaluateAll(async (nodes) => {
    await Promise.all(
      nodes.flatMap((node) => node.getAnimations().map((a) => a.finished)),
    );
    return nodes.map((node) => {
      const style = getComputedStyle(node);
      return {
        variant: node.closest(".glass-select-frame").dataset.variant,
        transparent: style.backgroundColor === "rgba(0, 0, 0, 0)",
        border:
          style.borderTopWidth === "1px" &&
          style.borderTopColor !== "rgba(0, 0, 0, 0)",
        shadow: style.boxShadow,
      };
    });
  });
  assert.deepEqual(
    styles,
    Array(count).fill({
      variant: "simple",
      transparent: true,
      border: true,
      shadow: "none",
    }),
  );
}

test("更多状态使用有边框的简洁版，文字完整，菜单向内展开并完整显示八项", async (t) => {
  const p = await openPage(t, batchPath, {
    viewport: { width: 1440, height: 900 },
  });
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await setAdminAppearance(p, "浅色");
  const more = p.getByRole("combobox", { name: "更多状态" });
  const trigger = p.locator(".glass-select").filter({ has: more });
  await trigger.waitFor();
  await assertBorderedSimpleTriggers(trigger, 1);
  const menu = p.locator(".glass-select-dropdown");
  await p.evaluate(() => {
    document.addEventListener("animationstart", (event) => {
      if (event.animationName === "g2-select-options") {
        window.selectMenuTop = event.target
          .closest(".glass-select-dropdown")
          .getBoundingClientRect().top;
      }
    });
  });
  await more.click();
  await p.waitForFunction(() => window.selectMenuTop !== undefined);
  await menu.evaluate((node) =>
    Promise.allSettled(
      node
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished),
    ),
  );
  await assertFloatingGlass(menu, "浅色");
  assert.ok(
    await trigger.evaluate((node) => {
      const label = node.querySelector(".glass-select-label");
      const input = node.querySelector("input");
      return (
        getComputedStyle(node).borderColor !== "rgba(0, 0, 0, 0)" &&
        label.scrollWidth <= label.clientWidth &&
        input.readOnly &&
        getComputedStyle(input).opacity === "0" &&
        getComputedStyle(input).caretColor === "rgba(0, 0, 0, 0)" &&
        input.getBoundingClientRect().left ===
          label.getBoundingClientRect().left
      );
    }),
  );
  const box = await menu.boundingBox();
  const control = await trigger.boundingBox();
  assert.ok(box.width >= 180);
  assert.ok(Math.abs(box.x + box.width - control.x - control.width) <= 1);
  assert.ok(Math.abs(box.y - control.y - control.height - 6) <= 1);
  assert.equal(box.y, await p.evaluate(() => window.selectMenuTop));
  assert.equal(await menu.getByRole("option").count(), 8);
  assert.ok(
    await menu
      .locator(".glass-select-dropdown-list-holder")
      .evaluate((holder) => holder.scrollHeight <= holder.clientHeight),
  );
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  await assertGlassMaterial(menu, "rgb(251, 251, 255)", "none");
});

test("弹窗内长分类列表隐藏滚动条，减少动效时仍可用键盘滚动和逐层退出", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set(
    "/api/categories",
    Array.from({ length: 30 }, (_, i) => ({
      id: "cat" + i,
      name: "分类 " + i,
    })),
  );
  fixtures.set("/api/imports", {
    ...pageOf([
      {
        id: "sample",
        revision: 1,
        fields: { title: "样片", categoryId: "cat0" },
        relativePath: "Download/样片.mp4",
        availability: "present",
        probeStatus: "succeeded",
        actors: [],
        series: [],
      },
    ]),
    groups: [],
  });
  const p = await openPage(t, batchPath, {
    fixtures,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.getByRole("checkbox", { name: "选择样片" }).check();
  await p.getByRole("button", { name: "设置主分类", exact: true }).click();
  const dialog = p.getByRole("dialog", { name: /设置主分类/ });
  const field = dialog.getByRole("combobox", { name: "将所选草稿归入" });
  await field.click();
  const list = dialog.getByRole("listbox");
  await list.waitFor();
  const holder = dialog.locator(".glass-select-dropdown-list-holder");
  assert.equal(
    await holder.evaluate((node) => getComputedStyle(node).scrollbarWidth),
    "none",
  );
  assert.equal(
    await dialog
      .locator(".glass-select-dropdown")
      .evaluate((node) => node.getAnimations({ subtree: true }).length),
    0,
  );
  for (let i = 0; i < 20; i++) await field.press("ArrowDown");
  await p.waitForFunction(() => {
    const holder = document.querySelector(".glass-select-dropdown-list-holder");
    if (!holder?.scrollTop) return false;
    const active = holder
      .querySelector(".glass-select-item-option-active")
      .getBoundingClientRect();
    const bounds = holder.getBoundingClientRect();
    return active.top >= bounds.top && active.bottom <= bounds.bottom;
  });
  await field.press("Escape");
  await list.waitFor({ state: "hidden" });
  assert.ok(await dialog.isVisible());
});

// The shell and the fixed table columns respond to a resize in separate frames.
async function waitForQueueColumns(p) {
  await p.waitForFunction(() => {
    const cells = document.querySelector(".ig-page .glass-table thead")?.rows[0]
      .cells;
    return (
      cells &&
      Math.abs(
        parseFloat(getComputedStyle(cells[1]).left) -
          cells[0].getBoundingClientRect().width,
      ) < 1
    );
  });
}

test("录入工作台只显示一套队列骨架，数据返回时保持筛选区与表头对齐", async (t) => {
  const fixtures = new Map(responses);
  const storage = Promise.withResolvers();
  const queue = Promise.withResolvers();
  const refresh = Promise.withResolvers();
  const filtered = Promise.withResolvers();
  const draft = {
    id: "sample",
    revision: 1,
    fields: { title: "样片" },
    relativePath: "Download/样片.mp4",
    availability: "present",
    probeStatus: "succeeded",
    actors: [],
    series: [],
  };
  fixtures.set("/api/imports/summary", {
    ...emptySummary,
    all: 1,
    pending: 1,
    remaining: 1,
    canAppend: true,
  });
  const result = { ...pageOf([draft]), groups: [] };
  let requests = 0;
  fixtures.set("/api/storage/browse", async (route) => {
    await storage.promise;
    return route.fulfill({ json: responses.get("/api/storage/browse") });
  });
  fixtures.set("/api/imports", async (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get("pageSize") !== "20") return route.fulfill({ json: result });
    if (params.get("stage") === "pending") {
      await filtered.promise;
      return route.fulfill({ status: 500, json: { message: "队列读取失败" } });
    }
    if (++requests === 1) {
      await queue.promise;
      return route.fulfill({ json: { ...result, lookingUp: true } });
    }
    await refresh.promise;
    return route.fulfill({ json: result });
  });
  const p = await openPage(t, batchPath, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  const skeleton = p.getByRole("status", { name: "正在加载录入队列" });
  const loadingTexts = p.getByText(/读取录入工作台|加载表格|正在读取录入队列/);
  const geometry = () =>
    p.evaluate(() =>
      [
        ...document.querySelectorAll(
          ".ig-page :is(.glass-header, .queue-filters, .glass-search, thead th)",
        ),
      ].map((node) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return [x, y, width, height];
      }),
    );
  await skeleton.waitFor();
  await p.getByRole("radio", { name: "全部 1" }).waitFor();
  assert.equal(await loadingTexts.count(), 0);
  assert.equal(await p.getByRole("link", { name: "设置下载目录" }).count(), 0);
  assert.equal(
    await p.locator(".queue-content").getByRole("status").count(),
    1,
  );
  assert.equal(await skeleton.locator("thead th").count(), 8);
  assert.ok(await skeleton.locator(".glass-skeleton").first().isVisible());
  assert.equal(await p.getByRole("checkbox").count(), 0);
  const before = await geometry();
  await p.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await skeleton
      .locator(".glass-skeleton i")
      .first()
      .evaluate((node) => getComputedStyle(node).animationName),
    "none",
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByRole("button", { name: "打开侧栏" }).waitFor();
  const narrow = await geometry();
  storage.resolve();
  await p.getByRole("button", { name: "继续添加文件" }).waitFor();
  assert.deepEqual(await geometry(), narrow);
  const polling = p.waitForRequest((request) => {
    const url = new URL(request.url());
    return (
      url.pathname === "/api/imports" &&
      url.searchParams.get("pageSize") === "20"
    );
  });
  queue.resolve();
  const row = p.getByRole("checkbox", { name: "选择样片" });
  await row.waitFor();
  assert.deepEqual(await geometry(), narrow);
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.getByRole("button", { name: "收起侧栏" }).waitFor();
  await waitForQueueColumns(p);
  assert.deepEqual(await geometry(), before);
  await polling;
  assert.ok(await row.isVisible());
  assert.equal(await skeleton.count(), 0);
  assert.equal(await loadingTexts.count(), 0);
  refresh.resolve();
  await p.getByRole("radio", { name: "待核对 1" }).click();
  await skeleton.waitFor();
  assert.equal(
    await skeleton.locator("tbody .queue-skeleton-title").count(),
    1,
  );
  assert.equal(await row.count(), 0);
  filtered.resolve();
  await p.getByRole("alert").getByText("队列读取失败").waitFor();
  assert.equal(await skeleton.count(), 0);
  assert.equal(await p.locator(".queue-empty").count(), 0);
});

test("空录入队列提供下一步，隐藏无可操作的表格与批量按钮", async (t) => {
  const p = await openPage(t, "/manage/#ingest");
  await p.getByRole("heading", { name: "开始一次新的录入" }).waitFor();
  assert.equal(await p.getByRole("table").count(), 0);
  assert.equal(await p.getByRole("group", { name: "批量操作" }).count(), 0);
  assert.ok(await p.getByRole("button", { name: "选择下载文件" }).isEnabled());
  assert.equal(
    await p.getByRole("radiogroup", { name: "录入队列状态" }).count(),
    0,
  );
  await p.getByRole("radio", { name: "未完成 0" }).click();
  await p.getByRole("heading", { name: "没有未完成的录入" }).waitFor();

  const fixtures = new Map(responses);
  fixtures.set("/api/storage/browse", {
    volume: "测试盘",
    inbox: null,
    targets: [],
    entries: [],
  });
  const unset = await openPage(t, "/manage/#ingest", { fixtures });
  const header = unset.locator(".glass-page-layout > header");
  const configure = header.getByRole("link", { name: "设置下载目录" });
  assert.equal(await configure.getAttribute("href"), "#settings");
  assert.equal(await header.locator(".inbox-location").count(), 0);
});

test("文件选择弹窗只在正文滚离顶部时显示淡线，回顶后标题与内容位置不变", async (t) => {
  const p = await openPage(t, "/manage/#ingest", {
    viewport: { width: 1100, height: 420 },
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.getByRole("button", { name: "选择下载文件" }).click();
  const dialog = p.getByRole("dialog", { name: "从下载目录导入" });
  const body = dialog.locator(".glass-dialog-body");
  await dialog.getByRole("tree", { name: "下载文件树" }).waitFor();
  await assertOverlayHeading(dialog, false);
  const initial = await body.boundingBox();
  await body.evaluate((node) => node.scrollTo(0, 32));
  await dialog.locator(".glass-dialog-body[data-scrolled]").waitFor();
  await assertOverlayHeading(dialog, true);
  assert.deepEqual(await body.boundingBox(), initial);
  await body.evaluate((node) => node.scrollTo(0, 0));
  await dialog.locator(".glass-dialog-body:not([data-scrolled])").waitFor();
  await assertOverlayHeading(dialog, false);
  assert.deepEqual(await body.boundingBox(), initial);
});

test("录入文件树保留跨目录的文件选择，过滤和已有草稿不会改变提交内容", async (t) => {
  const fixtures = new Map(responses);
  const requests = [];
  fixtures.set("/api/storage/browse", (route) => {
    const dir = new URL(route.request().url()).searchParams.get("dir");
    return route.fulfill({
      json: {
        volume: "测试盘",
        inbox: "Download",
        targets: [],
        entries: dir
          ? [{ name: "片段.mkv", folder: false }]
          : [
              { name: "样片", folder: true },
              { name: "原片.mp4", folder: false },
              { name: "已录入.mp4", folder: false, draftId: film.id },
            ],
      },
    });
  });
  fixtures.set("/api/imports/manual", (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({
      json: { id: film.id, batchId: testBatchId, existing: false },
    });
  });
  const p = await openPage(t, "/manage/#ingest", { fixtures });
  await setAdminAppearance(p, "浅色");
  await p.getByRole("button", { name: "选择下载文件" }).click();
  const dialog = p.getByRole("dialog", { name: "从下载目录导入" });
  const tree = dialog.getByRole("tree", { name: "下载文件树" });
  const confirm = dialog.getByRole("button", { name: "加入录入队列" });
  await tree.getByText("已录入.mp4").click();
  assert.ok(await confirm.isDisabled());
  await textContrast(confirm);
  const disabledBackground = await confirm.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  );
  assert.equal(
    await tree.getByRole("link", { name: /查看已有草稿/ }).getAttribute("href"),
    "#draft/" + film.id,
  );
  const original = tree.getByRole("treeitem", { name: "原片.mp4" });
  await original.locator(".glass-tree-checkbox").click();
  assert.equal(await original.getAttribute("aria-checked"), "true");
  await tree.getByText("样片", { exact: true }).click();
  const filter = dialog.getByRole("textbox", {
    name: "筛选已展开的目录和文件",
  });
  await filter.fill("片段");
  await original.waitFor({ state: "hidden" });
  await tree.getByText("片段.mkv").click();
  await dialog.getByRole("button", { name: "清空筛选" }).click();
  await dialog.getByText("已选 2 个文件").waitFor();
  assert.ok(await confirm.isEnabled());
  await confirm.evaluate(async (el) =>
    Promise.all(el.getAnimations().map((a) => a.finished)),
  );
  await textContrast(confirm);
  assert.notEqual(
    await confirm.evaluate((el) => getComputedStyle(el).backgroundColor),
    disabledBackground,
  );
  await captureUi(p, "admin-intake-file-picker");
  await dialog.getByRole("button", { name: "移除 原片.mp4" }).click();
  await confirm.click();
  await dialog.waitFor({ state: "hidden" });
  await p.getByText("所选文件已加入录入队列。").waitFor();
  assert.deepEqual(requests, [
    { expectedInbox: "Download", relativePath: "Download/样片/片段.mkv" },
  ]);
});

test("录入范围保留控件并滑动到新选项，键盘、后退和减少动态效果均可用", async (t) => {
  const p = await openPage(t, "/manage/#ingest");
  await p.emulateMedia({ reducedMotion: "no-preference" });
  const group = p.getByRole("radiogroup", { name: "录入范围" });
  const unfinished = group.getByRole("radio", { name: "未完成 0" });
  await unfinished.waitFor();
  const movement = await group.evaluateHandle((root) => {
    const runs = [];
    root.addEventListener("transitionrun", (event) => {
      if (
        event.target.matches(".glass-segmented-thumb") &&
        event.propertyName === "transform"
      ) {
        const style = getComputedStyle(event.target);
        runs.push({
          visibility: style.visibility,
          duration: style.transitionDuration,
        });
      }
    });
    return { root, runs };
  });
  const waitForSlide = async (count) => {
    await p.waitForFunction(({ runs, count }) => runs.length >= count, {
      runs: await movement.getProperty("runs"),
      count,
    });
    await group
      .locator(".glass-segmented-thumb")
      .waitFor({ state: "detached" });
    assert.ok(
      await group.evaluate((node, info) => node === info.root, movement),
    );
  };
  await unfinished.click();
  await p.getByRole("heading", { name: "没有未完成的录入" }).waitFor();
  await waitForSlide(1);
  await unfinished.press("ArrowRight");
  await p.getByRole("heading", { name: "还没有已完成的录入" }).waitFor();
  await waitForSlide(2);
  await p.goBack();
  await p.getByRole("heading", { name: "没有未完成的录入" }).waitFor();
  await waitForSlide(3);
  assert.ok(
    await movement.evaluate(({ runs }) =>
      runs.every(
        ({ visibility, duration }) =>
          visibility === "visible" && parseFloat(duration) > 0,
      ),
    ),
  );
  await p.emulateMedia({ reducedMotion: "reduce" });
  await group.getByRole("radio", { name: "本次录入" }).click();
  await p.getByRole("heading", { name: "开始一次新的录入" }).waitFor();
  await group.locator(".glass-segmented-thumb").waitFor({ state: "detached" });
  assert.ok(
    await movement.evaluate(({ runs }) =>
      runs.slice(3).every(({ visibility }) => visibility === "hidden"),
    ),
  );
  assert.ok(await group.getByRole("radio", { name: "本次录入" }).isChecked());
});

test("录入批次首页不请求明细，跨批次与历史查询隔离，刷新和编辑返回保留范围", async (t) => {
  const { draft, fixtures } = draftEditorFixture();
  const old = "ab111111-1111-4111-8111-111111111111";
  const queries = [],
    directories = [];
  const unfinished = {
    ...emptySummary,
    all: 2,
    pending: 1,
    reviewed: 1,
    remaining: 2,
    latestBatchId: testBatchId,
    latestRemaining: 2,
    canAppend: true,
  };
  const complete = { ...emptySummary, all: 1, published: 1 };
  fixtures.set("/api/imports/summary", (route) =>
    route.fulfill({
      json:
        new URL(route.request().url()).searchParams.get("batchId") === old
          ? complete
          : unfinished,
    }),
  );
  const reviewed = {
    ...draft,
    fields: {
      ...draft.fields,
      title: "盛夏公路",
      identifier: "VX-238",
      posterId: "summer",
    },
    id: "22111111-1111-4111-8111-111111111111",
    reviewed: true,
    relativePath: "Download/盛夏公路.mp4",
  };
  const published = {
    ...reviewed,
    publishedMediaId: film.id,
    relativePath: "影片/盛夏公路.mp4",
    move: {
      source: "Download/盛夏公路.mp4",
      target: "资料盘",
      directory: "影片/盛夏公路.mp4",
      state: "done",
      error: null,
    },
  };
  fixtures.set("/api/imports", (route) => {
    const params = Object.fromEntries(
      new URL(route.request().url()).searchParams,
    );
    queries.push(params);
    const rows =
      params.batchId === old
        ? [published]
        : params.q
          ? [draft]
          : [draft, reviewed];
    return route.fulfill({ json: pageOf(rows) });
  });
  fixtures.set("/api/imports/batches", (route) => {
    const params = Object.fromEntries(
      new URL(route.request().url()).searchParams,
    );
    directories.push(params);
    const completed = params.history === "true";
    const batch = {
      ...(completed ? complete : unfinished),
      id: completed ? old : testBatchId,
      createdAt: "2026-12-18T09:48:00Z",
      mode: "selected_files",
      sample: completed ? "盛夏公路" : "云海之上",
    };
    return route.fulfill({ json: pageOf([batch]) });
  });
  const p = await openPage(t, "/manage/#ingest", {
    fixtures,
    viewport: { width: 1440, height: 840 },
  });
  const radio = (name) => p.getByRole("radio", { name });
  const button = (name) => p.getByRole("button", { name, exact: true });
  await button("继续处理").waitFor();
  assert.deepEqual(queries, []);
  assert.deepEqual(directories, []);
  await captureUi(p, "intake-start");
  await button("继续处理").click();
  const row = p.getByRole("checkbox", { name: "选择云海之上" });
  await row.waitFor();
  assert.equal(queries.at(-1).batchId, testBatchId);
  assert.equal(queries.length, 1);
  await captureUi(p, "intake-current");
  const search = p.getByRole("searchbox", { name: "搜索录入队列" });
  await search.fill("VX-237");
  await search.press("Enter");
  await button("完整编辑").click();
  await button("保存草稿").waitFor();
  await p.getByRole("button", { name: /返回录入队列/ }).click();
  await row.waitFor();
  await button("完整编辑").and(p.locator(":focus")).waitFor();
  assert.equal(await search.inputValue(), "VX-237");
  await p.reload();
  await row.waitFor();
  assert.equal(queries.at(-1).batchId, testBatchId);
  assert.equal(queries.at(-1).q, "VX-237");
  await row.check();
  await radio(/未完成 2/).click();
  await button("继续处理").waitFor();
  await captureUi(p, "intake-unfinished");
  await radio("全部草稿").click();
  await row.waitFor();
  assert.equal(queries.at(-1).unfinished, "true");
  assert.equal(queries.at(-1).batchId, undefined);
  assert.equal(await row.isChecked(), false);
  await radio("录入历史").click();
  await button("查看记录").waitFor();
  const keyword = p.getByRole("searchbox", { name: "搜索录入批次" });
  await keyword.fill("公路");
  await keyword.press("Enter");
  await button("查看记录").waitFor();
  assert.equal(directories.at(-1).q, "公路");
  assert.equal(directories.at(-1).history, "true");
  await captureUi(p, "intake-history");
  const date = p.getByRole("textbox", { name: "录入日期" });
  await date.fill("2026-12-18");
  const dated = p.waitForRequest((request) =>
    new URL(request.url()).searchParams.has("until"),
  );
  await date.press("Enter");
  const range = new URL((await dated).url()).searchParams;
  assert.equal(range.get("q"), "公路");
  assert.deepEqual(
    [range.get("from"), range.get("until")],
    await p.evaluate(() => [
      new Date(2026, 11, 18).toISOString(),
      new Date(2026, 11, 19).toISOString(),
    ]),
  );
  await button("查看记录").click();
  await button("打开作品").waitFor();
  await p.getByText("Download/盛夏公路.mp4", { exact: true }).waitFor();
  await p.getByText("资料盘 / 影片/盛夏公路.mp4", { exact: true }).waitFor();
  assert.equal(await p.getByRole("checkbox").count(), 0);
  assert.equal(await p.locator(".queue-cover").getByText("草稿").count(), 0);
  await captureUi(p, "intake-record");
  await p.setViewportSize({ width: 320, height: 740 });
  await p.getByRole("button", { name: "打开侧栏" }).waitFor();
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await captureUi(p, "intake-record-phone");
  assert.equal(queries.at(-1).batchId, old);
  assert.equal(await button("继续添加文件").count(), 0);
  await button("返回录入历史").click();
  await button("查看记录").waitFor();
  assert.equal(await keyword.inputValue(), "公路");
  assert.equal(await date.inputValue(), "2026-12-18");
  for (const width of [390, 320]) {
    await p.setViewportSize({ width, height: 844 });
    await p.getByRole("button", { name: "打开侧栏" }).waitFor();
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (width === 390) await captureUi(p, "intake-history-phone");
  }
  await radio("本次录入").click();
  await row.waitFor();
  await button("结束本次录入").click();
  await p.getByRole("heading", { name: "开始一次新的录入" }).waitFor();
  assert.equal(await row.count(), 0);
  await button("继续处理").click();
  await row.waitFor();
  await p.setViewportSize({ width: 1440, height: 840 });
  await p
    .getByRole("navigation", { name: "管理导航" })
    .getByRole("link", { name: /录入工作台/ })
    .click();
  await p.getByRole("heading", { name: "开始一次新的录入" }).waitFor();
  assert.equal(await row.count(), 0);
});

test("录入批次多选部分失败后只重试剩余文件，继续添加沿用同一批次", async (t) => {
  const { draft, fixtures } = draftEditorFixture();
  const requests = [];
  const entries = ["甲.mp4", "乙.mp4", "丙.mp4"].map((name) => ({
    name,
    folder: false,
  }));
  fixtures.set("/api/storage/browse", {
    ...responses.get("/api/storage/browse"),
    entries,
  });
  fixtures.set("/api/imports/manual", (route) => {
    requests.push(route.request().postDataJSON());
    if (requests.length === 2)
      return route.fulfill({ status: 409, json: { message: "临时读取失败" } });
    return route.fulfill({
      json: { id: draft.id, batchId: testBatchId, existing: false },
    });
  });
  const p = await openPage(t, "/manage/#ingest", { fixtures });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const tree = p.getByRole("tree", { name: "下载文件树" });
  await button("选择下载文件").click();
  await tree.getByText("甲.mp4").click();
  await tree.getByText("乙.mp4").click();
  await button("加入录入队列").click();
  await p.getByText("临时读取失败").waitFor();
  await p.getByText("已选 1 个文件").waitFor();
  await button("加入录入队列").click();
  await button("继续添加文件").click();
  await tree.getByText("丙.mp4").click();
  await button("加入录入队列").click();
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  assert.deepEqual(
    requests.map((x) => x.batchId),
    [undefined, testBatchId, testBatchId, testBatchId],
  );
  assert.deepEqual(
    requests.map((x) => x.relativePath),
    [
      "Download/甲.mp4",
      "Download/乙.mp4",
      "Download/乙.mp4",
      "Download/丙.mp4",
    ],
  );
});

test("录入批次发布后仍保留清理失败项，处理完后可直接开始下一次录入", async (t) => {
  const { draft, fixtures } = draftEditorFixture();
  let done = false;
  const move = {
    state: "cleanup",
    error: "源路径需要检查",
    source: draft.relativePath,
    directory: "影片/云海之上.mp4",
    target: "资料盘",
  };
  fixtures.set("/api/imports", (route) =>
    route.fulfill({
      json: pageOf([
        {
          ...draft,
          publishedMediaId: film.id,
          move: done ? { ...move, state: "done", error: null } : move,
        },
      ]),
    }),
  );
  fixtures.set("/api/imports/summary", (route) => {
    const scoped = new URL(route.request().url()).searchParams.has("batchId");
    const count = scoped || !done ? 1 : 0;
    return route.fulfill({
      json: {
        ...emptySummary,
        all: count,
        published: count,
        remaining: done ? 0 : 1,
        failedMoves: done ? 0 : 1,
      },
    });
  });
  fixtures.set("/api/imports/" + draft.id + "/publish", (route) => {
    done = true;
    return route.fulfill({ json: {} });
  });
  const p = await openPage(t, batchPath, { fixtures });
  await p.getByText(/1 条整理失败/).waitFor();
  assert.equal(
    await p.getByRole("button", { name: "开始下一次录入" }).count(),
    0,
  );
  await p.getByRole("button", { name: "重试整理" }).click();
  await p.getByText(/全部完成/).waitFor();
  await p.getByRole("radio", { name: "未完成 0" }).waitFor();
  await p.getByRole("button", { name: "开始下一次录入" }).click();
  await p.getByRole("heading", { name: "开始一次新的录入" }).waitFor();
  assert.equal(await p.getByRole("table").count(), 0);
});

test("录入跨页勾选只核对选中的版本，发布仍需另行确认", async (t) => {
  const fixtures = new Map(responses);
  const drafts = Array.from({ length: 21 }, (_, index) => ({
    id: "draft-" + (index + 1),
    revision: index + 1,
    fields: {
      title: "片段 " + (index + 1),
      identifier: "VX-" + (index + 1),
      categoryId: "film",
    },
    categoryName: "电影",
    relativePath: "Download/" + (index + 1) + ".mp4",
    actors: [],
    series: [],
    availability: "present",
    probeStatus: "succeeded",
    reviewed: false,
  }));
  drafts[0].lookup = {
    id: "fixture-lookup",
    provider: "样例来源",
    state: "succeeded",
    appliedFields: [],
    candidate: { summary: "已有的候选简介" },
  };
  drafts[0].fields.sourceNames = {
    actors: [],
    directors: [],
    series: [],
    studios: ["北方影业", "远山制片厂"],
    tags: [],
  };
  fixtures.set("/api/imports/draft-1", (route) => {
    if (route.request().method() === "PUT") {
      const { fields, expectedRevision } = route.request().postDataJSON();
      assert.equal(expectedRevision, 1);
      assert.deepEqual(fields.sourceNames.studios, ["远山制片厂"]);
      drafts[0].fields = fields;
      drafts[0].revision++;
    }
    return route.fulfill({ json: drafts[0] });
  });
  fixtures.set("/api/categories", [{ id: "film", name: "电影" }]);
  const secondPage = Promise.withResolvers();
  fixtures.set("/api/imports", async (route) => {
    const query = new URL(route.request().url()).searchParams;
    const page = Number(query.get("page") || 1),
      pageSize = Number(query.get("pageSize") || 1);
    if (page === 2) await secondPage.promise;
    return route.fulfill({
      json: {
        items: drafts.slice((page - 1) * pageSize, page * pageSize),
        groups: [],
        page,
        pageSize,
        total: drafts.length,
      },
    });
  });
  const reviewed = [];
  for (const row of [drafts[0], drafts[20]]) {
    fixtures.set("/api/imports/" + row.id + "/review", (route) => {
      reviewed.push([row.id, route.request().postDataJSON()]);
      row.reviewed = true;
      row.revision++;
      return route.fulfill({ json: row });
    });
  }
  const p = await openPage(t, batchPath, { fixtures });
  await p.getByRole("checkbox", { name: "选择片段 1", exact: true }).check();
  await p.getByRole("button", { name: "下一页" }).click();
  const skeleton = p.getByRole("status", { name: "正在加载录入队列" });
  await skeleton.waitFor();
  assert.equal(
    await skeleton.locator("tbody .queue-skeleton-title").count(),
    20,
  );
  assert.equal(await p.getByRole("checkbox").count(), 0);
  secondPage.resolve();
  await p.getByRole("checkbox", { name: "选择片段 21" }).waitFor();
  await p.getByText("含其他页草稿").waitFor();
  await p.getByRole("checkbox", { name: "选择当前页可操作草稿" }).check();
  const batch = p.getByRole("group", { name: "批量操作" });
  await batch.getByText("已选 2 项").waitFor();
  assert.equal(
    await batch.evaluate((el) => getComputedStyle(el).backdropFilter),
    "blur(12px) saturate(1.55)",
  );
  const publish = batch.getByRole("button", { name: "发布所选" });
  assert.ok(await publish.isDisabled());
  await batch.getByRole("button", { name: "批量核对" }).click();
  const confirmation = p.getByRole("dialog", { name: "核对所选 2 条草稿" });
  assert.equal(await confirmation.getByRole("article").count(), 2);
  await confirmation
    .locator(".glass-dialog-footer")
    .getByRole("button", { name: "确认所选草稿" })
    .waitFor();
  const compare = confirmation.getByRole("button", { name: "核对来源字段" });
  await compare.click();
  const proposal = p.getByRole("dialog", { name: "核对字段 · 片段 1" });
  const summary = proposal.getByRole("checkbox", { name: "采用简介" });
  assert.ok(await summary.isChecked());
  await summary.uncheck();
  assert.ok(
    await proposal.getByRole("button", { name: "采用所选到草稿" }).isDisabled(),
  );
  await p.keyboard.press("Escape");
  await proposal.waitFor({ state: "hidden" });
  assert.ok(await compare.evaluate((node) => document.activeElement === node));
  assert.ok(
    await confirmation
      .getByRole("button", { name: "确认所选草稿" })
      .isDisabled(),
  );
  await confirmation.getByRole("button", { name: "选择片商" }).click();
  const studio = p.getByRole("dialog", { name: "选择片商" });
  await studio.getByRole("radio", { name: "远山制片厂" }).check();
  await studio.getByRole("button", { name: "保存草稿" }).click();
  await studio.waitFor({ state: "hidden" });
  await confirmation.getByText("远山制片厂", { exact: true }).waitFor();
  await confirmation.getByRole("button", { name: "确认所选草稿" }).click();
  await p.getByText("所选草稿已人工确认。").waitFor();
  assert.deepEqual(reviewed, [
    ["draft-1", { expectedRevision: 2 }],
    ["draft-21", { expectedRevision: 21 }],
  ]);
  await publish.click();
  const dialog = p.getByRole("dialog", { name: "手动发布所选资料" });
  await dialog.waitFor();
  assert.equal(await dialog.getByRole("listitem").count(), 2);
  assert.equal(await dialog.getByText("原位发布", { exact: true }).count(), 2);
  assert.equal(await dialog.getByText("整理目标").count(), 0);
  await dialog.getByRole("button", { name: "确认发布" }).waitFor();
  await dialog.getByRole("button", { name: "取消" }).click();
  await dialog.waitFor({ state: "hidden" });
  await p.getByRole("button", { name: "上一页" }).click();
  assert.ok(
    await p
      .getByRole("checkbox", { name: "选择片段 1", exact: true })
      .isChecked(),
  );
});

test("整理目标使用共享目录树，展开与选中独立并仅保存草稿计划", async (t) => {
  const fixtures = new Map(responses);
  const draft = {
    id: "organize-sample",
    revision: 3,
    fields: { title: "灯塔样片" },
    relativePath: "DevDownload/lighthouse.mp4",
    sizeBytes: "104857600",
    availability: "present",
    probeStatus: "succeeded",
    actors: [],
    series: [],
    needsTarget: true,
  };
  fixtures.set("/api/imports", { ...pageOf([draft]), groups: [] });
  const storage = {
    volume: "测试盘",
    inbox: "DevDownload",
    targets: [
      { key: "dev", label: "测试盘 · DevTarget" },
      { key: "archive", label: "资料盘 · 历史资料" },
    ],
    entries: [],
    used: 0,
    limit: 50,
  };
  let readFailed = false;
  const created = [];
  fixtures.set("/api/storage/target-directories", (route) => {
    const input = route.request().postDataJSON();
    created.push(input);
    if (created.length === 1)
      return route.fulfill({ status: 409, json: { message: "磁盘只读" } });
    return route.fulfill({
      json: { dir: input.dir + "/" + input.name, created: true },
    });
  });
  fixtures.set("/api/storage/browse", (route) => {
    const query = new URL(route.request().url()).searchParams;
    if (!query.has("target")) return route.fulfill({ json: storage });
    if (query.get("summaryOnly") === "true") {
      const totalVideoCount = query.get("target") === "dev" ? 11 : 0;
      return route.fulfill({ json: { ...storage, totalVideoCount } });
    }
    const dir = query.get("dir");
    if (dir === "往期资料" && !readFailed) {
      readFailed = true;
      return route.fulfill({
        status: 400,
        json: { message: "目录暂时不可读" },
      });
    }
    const devRoot = query.get("target") === "dev" && !dir;
    return route.fulfill({
      json: {
        ...storage,
        availableBytes: "3298534883328",
        used: devRoot ? 11 : 0,
        entries: devRoot
          ? [
              { name: "待整理样片", folder: true, videoCount: 0 },
              { name: "往期资料", folder: true },
            ]
          : !dir
            ? [{ name: "待整理样片", folder: true, videoCount: 0 }]
            : dir === "待整理样片"
              ? [
                  { name: "自然档案", folder: true, videoCount: 0 },
                  ...(created.length > 1
                    ? [{ name: "新一批", folder: true, videoCount: 0 }]
                    : []),
                ]
              : [],
      },
    });
  });
  const saves = [];
  fixtures.set("/api/imports/targets", (route) => {
    saves.push(route.request().postDataJSON());
    return saves.length === 1
      ? route.fulfill({ status: 409, json: { message: "目标已有同名文件" } })
      : route.fulfill({ json: { count: 1 } });
  });
  const page = await openPage(t, batchPath, {
    viewport: { width: 1440, height: 900 },
    fixtures,
  });
  await setAdminAppearance(page, "浅色");

  const trigger = page.getByRole("button", { name: "设整理目标", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "设置整理目标" });
  const save = dialog.getByRole("button", { name: "保存整理目标" });
  const path = dialog.locator(".organize-target-path strong");
  const tree = dialog.getByRole("tree", { name: "整理目标目录树" });
  const root = tree.getByRole("treeitem", { name: "测试盘 · DevTarget" });
  const sampleChild = tree.getByRole("treeitem", {
    name: "待整理样片 0 个视频",
  });
  const unknownChild = tree.getByRole("treeitem", {
    name: "往期资料 数量未读取",
  });
  await root.waitFor();
  assert.ok(await save.isDisabled());
  assert.equal(await tree.getByRole("treeitem").count(), 2);
  await root.getByText("11 个视频（含子目录）").waitFor();
  await assertOverlayGlass(dialog.locator(".glass-dialog-container"), "浅色");
  assert.equal(
    await dialog
      .locator(".glass-dialog-header")
      .evaluate((header) => getComputedStyle(header).backgroundColor),
    "rgba(0, 0, 0, 0)",
  );
  const location = dialog.getByRole("combobox", { name: "整理位置" });
  assert.equal(await location.count(), 0);
  const archive = tree.getByRole("treeitem", { name: /资料盘 · 历史资料/ });
  await archive.getByText("0 个视频（含子目录）").waitFor();
  await archive.getByText("资料盘 · 历史资料").click();
  assert.equal(await archive.getAttribute("aria-selected"), "true");
  assert.equal(await path.innerText(), "资料盘 · 历史资料");
  await root.locator(".glass-tree-switcher").click();
  await sampleChild.waitFor();
  assert.equal(await path.innerText(), "资料盘 · 历史资料");
  const archiveToggle = archive.locator(".glass-tree-switcher");
  await archiveToggle.click();
  const folder = dialog.getByRole("textbox", { name: "子目录名称" });
  await sampleChild
    .nth(1)
    .getByRole("button", { name: /新建子目录/ })
    .click();
  await folder.fill("旧片");
  assert.equal(await path.innerText(), "资料盘 · 历史资料 / 待整理样片");
  assert.ok(await save.isDisabled());
  await sampleChild.first().getByText("待整理样片").click();
  assert.equal(await path.innerText(), "测试盘 · DevTarget / 待整理样片");
  assert.equal(await folder.count(), 0);
  await archiveToggle.click();
  await sampleChild.nth(1).waitFor({ state: "hidden" });
  assert.equal(await sampleChild.getAttribute("aria-selected"), "true");
  await root.getByText("测试盘 · DevTarget").click();
  assert.equal(await path.innerText(), "测试盘 · DevTarget");
  assert.equal(
    await tree.getByRole("button", { name: /新建子目录/ }).count(),
    4,
  );
  const switcher = sampleChild.locator(".glass-tree-switcher");
  await switcher.click();
  const nested = tree.getByRole("treeitem", { name: "自然档案 0 个视频" });
  await nested.waitFor();
  assert.equal(await nested.getAttribute("aria-level"), "3");
  assert.equal(await root.getAttribute("aria-selected"), "true");
  assert.equal(await path.innerText(), "测试盘 · DevTarget");
  await captureUi(dialog, "organize-target-tree-light");
  await switcher.click();
  await nested.waitFor({ state: "hidden" });

  await unknownChild.click();
  await dialog
    .getByText("目录暂时不可读", { exact: true })
    .waitFor({ timeout: 12000 });
  assert.ok(await save.isDisabled());
  await dialog.getByRole("button", { name: "重新读取" }).click();
  await dialog
    .getByText("目录暂时不可读", { exact: true })
    .waitFor({ state: "hidden" });
  await root.getByRole("button", { name: /新建子目录/ }).click();
  assert.equal(await root.getAttribute("aria-selected"), "true");
  assert.ok(await save.isDisabled());
  await folder.fill("待整理样片");
  await dialog.getByRole("button", { name: "选中已有目录" }).click();
  await dialog.getByText("目录已存在，已选中该目录。").waitFor();
  assert.equal(await sampleChild.getAttribute("aria-selected"), "true");
  assert.equal(created.length, 0);
  await tree.focus();
  await page.keyboard.press("ArrowDown");
  await sampleChild.getByRole("button", { name: /新建子目录/ }).press("Enter");
  assert.equal(await sampleChild.getAttribute("aria-selected"), "true");
  await folder.and(page.locator(":focus")).waitFor();
  await folder.fill("无效/名称");
  const error = dialog.getByText("请输入有效的子目录名称。");
  await error.waitFor();
  assert.equal(
    await error.evaluate((el) => getComputedStyle(el).color),
    "rgb(168, 40, 57)",
  );
  await folder.fill("新一批");
  await error.waitFor({ state: "hidden" });
  assert.ok(await save.isDisabled());
  await folder.press("Enter");
  await dialog.getByText("磁盘只读", { exact: true }).waitFor();
  assert.equal(await folder.inputValue(), "新一批");
  assert.equal(saves.length, 0);
  await dialog.getByRole("button", { name: "创建目录" }).click();
  const fresh = tree.getByRole("treeitem", { name: /新一批/, selected: true });
  await fresh.waitFor();
  assert.deepEqual(
    created,
    Array(2).fill({ target: "dev", dir: "待整理样片", name: "新一批" }),
  );
  assert.equal(saves.length, 0);
  await fresh.getByRole("button", { name: /新建子目录/ }).click();
  await dialog.getByRole("button", { name: "取消新建" }).click();
  assert.equal(
    await path.innerText(),
    "测试盘 · DevTarget / 待整理样片 / 新一批",
  );
  await dialog.getByText("本次整理 1 个文件", { exact: true }).click();
  await dialog.getByText("lighthouse.mp4", { exact: true }).waitFor();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(
    (node) => node.scrollWidth <= node.clientWidth,
    await dialog.elementHandle(),
  );
  await captureUi(dialog, "organize-target-tree-narrow");
  await save.click();
  await dialog.getByText("目标已有同名文件", { exact: true }).waitFor();
  assert.equal(await fresh.getAttribute("aria-selected"), "true");
  assert.ok(await save.isEnabled());
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  await page.getByText("已设置整理目标，人工核对后可移动并发布。").waitFor();
  assert.deepEqual(
    saves,
    Array(2).fill({
      target: "dev",
      dir: "待整理样片/新一批",
      members: [{ id: draft.id, revision: draft.revision }],
    }),
  );
  await page.waitForFunction(
    () => document.activeElement?.getAttribute("aria-label") === "设整理目标",
  );

  storage.targets = storage.targets.slice(0, 1);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  await setAdminAppearance(page, "深色");
  await trigger.click();
  await sampleChild.waitFor();
  await assertOverlayGlass(dialog.locator(".glass-dialog-container"));
  assert.equal(await location.count(), 0);
  assert.equal(await path.innerText(), "测试盘 · DevTarget");
  await captureUi(dialog, "organize-target-tree-dark");
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(saves.length, 2);
});

test("Glass UI 样例素材从目录检索，预览可翻页并返回原图，手机无横向滚动", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#components", {
    fixtures: new Map(),
    viewport: { width: 1280, height: 800 },
  });
  const search = p.getByRole("searchbox", { name: "搜索组件和区块" });
  await search.fill("样例素材");
  await search.press("Enter");
  const main = p.getByRole("main");
  await main.getByRole("heading", { name: "样例素材", exact: true }).waitFor();
  assert.equal(p.url(), base + "/manage/glass-ui.html#samples");
  const art = main.getByRole("button", { name: /^查看原图/ });
  const first = art.first();
  await first.waitFor();
  assert.equal(await art.count(), 11);
  await art
    .locator("img")
    .evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
  await first.click();
  const dialog = p.getByRole("dialog", { name: "影片封面" });
  await dialog.getByText("1 / 5").waitFor();
  await p.keyboard.press("ArrowRight");
  await dialog.getByText("2 / 5").waitFor();
  await p.keyboard.press("Escape");
  await first.and(p.locator(":focus")).waitFor();
  await p.setViewportSize({ width: 320, height: 640 });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
});

test("Glass UI 目录树支持键盘展开和选择目录", async (t) => {
  const page = await openPage(t, "/manage/glass-ui.html#component-tree", {
    fixtures: new Map(),
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const sample = page.getByRole("group", { name: "示例目录" }).last();
  const tree = sample.getByRole("tree");
  await tree.press("Home");
  await tree.press("ArrowLeft");
  await sample
    .getByText("纪录片", { exact: true })
    .waitFor({ state: "hidden" });
  await tree.press("ArrowRight");
  await sample.getByText("纪录片", { exact: true }).waitFor();
  await tree.press("ArrowDown");
  await tree.press("Enter");
  await page.getByText("Download / 纪录片", { exact: true }).waitFor();
  await tree.press("ArrowDown");
  await tree.press("Enter");
  await page.getByText("Download / 剧情", { exact: true }).waitFor();
});

async function openMoreActions(p) {
  const batch = p.getByRole("group", { name: "批量操作", exact: true });
  await batch.getByRole("button", { name: "更多", exact: true }).click();
  const popup = p.getByRole("dialog", { name: "更多批量操作" });
  await popup.waitFor();
  return popup;
}

test("录入批量操作复用按钮，并在鼠标和键盘操作时说明禁用原因", async (t) => {
  const fixtures = new Map(responses);
  const draft = {
    id: "queued-sample",
    revision: 1,
    fields: { title: "等待整理的样片", categoryId: "" },
    relativePath: "Download/sample.mp4",
    availability: "present",
    probeStatus: "succeeded",
    actors: [],
    series: [],
    needsTarget: true,
    reviewed: false,
  };
  const ready = {
    ...draft,
    id: "ready-sample",
    fields: { ...draft.fields, title: "已核对的样片" },
    relativePath: "Library/ready.mp4",
    needsTarget: false,
    reviewed: true,
  };
  fixtures.set("/api/imports", { ...pageOf([draft, ready]), groups: [] });
  const p = await openPage(t, batchPath, {
    viewport: { width: 1440, height: 900 },
    fixtures,
  });
  await setAdminAppearance(p, "浅色", "珊瑚");
  await p.getByRole("checkbox", { name: "选择等待整理的样片" }).press("Space");

  const batch = p.getByRole("group", { name: "批量操作" });
  const actions = await batch.getByRole("button").all();
  assert.equal(actions.length, 8);
  const more = await openMoreActions(p);
  assert.deepEqual(await more.getByRole("button").allTextContents(), [
    "创建分集容器",
    "加入特辑",
    "批量生成编号",
    "批量补发行日期",
    "批量添加演员",
    "批量设置中文支持",
    "批量生成剧照",
    "批量设置封面",
  ]);
  await more.getByRole("group", { name: "创建分集容器" }).hover();
  await p
    .getByRole("tooltip")
    .filter({ hasText: "请至少选择两条草稿。" })
    .waitFor();
  await p.keyboard.press("Escape");
  await more.waitFor({ state: "hidden" });
  const publish = batch.getByRole("button", { name: "发布所选" });
  assert.equal(await publish.getAttribute("data-variant"), "primary");
  assert.ok(await publish.isDisabled());
  for (const button of actions.slice(0, -1)) {
    assert.equal(await button.getAttribute("class"), "glass-button");
    assert.equal(await button.getAttribute("data-variant"), "ghost");
    assert.equal(
      await button.evaluate((node) => getComputedStyle(node).backgroundColor),
      "rgba(0, 0, 0, 0)",
    );
  }
  const [red, green, blue, alpha] = await publish.evaluate((button) => {
    const style = getComputedStyle(button);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    context.fillStyle = style.backgroundColor;
    context.fillRect(0, 0, 1, 1);
    return [...context.getImageData(0, 0, 1, 1).data];
  });
  assert.equal(alpha, 255);
  assert.ok(red > green && green > blue);
  await textContrast(publish);
  const organize = batch.getByRole("button", { name: "设置整理目标" });
  await organize.hover();
  assert.deepEqual(
    await organize.evaluate(async (button) => {
      await Promise.all(
        button.getAnimations().map((animation) => animation.finished),
      );
      const style = getComputedStyle(button);
      return [
        style.backgroundColor,
        style.borderColor,
        style.textDecorationLine,
      ];
    }),
    ["rgb(237, 240, 247)", "rgba(0, 0, 0, 0)", "none"],
  );
  await captureUi(batch, "admin-batch-actions-hover");
  for (const [name, reason] of [
    ["批量核对", "请先设置整理目标。"],
    ["发布所选", "请先设置整理目标。"],
  ]) {
    const wrapper = batch.getByRole("group", { name, exact: true });
    assert.ok(await wrapper.getByRole("button", { name }).isDisabled());
    await wrapper.hover();
    await p.getByRole("tooltip").filter({ hasText: reason }).waitFor();
  }
  const publishTrigger = batch.getByRole("group", { name: "发布所选" });
  await captureUi(p, "admin-batch-actions-disabled-tooltip");
  await p.getByRole("heading", { name: "录入工作台" }).hover();
  const lookup = batch.getByRole("button", { name: "抓取所选" });
  await lookup.focus();
  await p.keyboard.press("Tab");
  assert.ok(
    await batch
      .getByRole("button", { name: "更多", exact: true })
      .evaluate((node) => node === document.activeElement),
  );
  await p.keyboard.press("Tab");
  const reviewTrigger = batch.getByRole("group", { name: "批量核对" });
  assert.ok(
    await reviewTrigger.evaluate((node) => node === document.activeElement),
  );
  await p.waitForFunction(
    () =>
      document.getElementById(
        document.activeElement?.getAttribute("aria-describedby"),
      )?.innerText === "请先设置整理目标。",
  );
  await p.keyboard.press("Tab");
  assert.ok(
    await publishTrigger.evaluate((node) => node === document.activeElement),
  );
  await p.waitForFunction(
    () =>
      document.getElementById(
        document.activeElement?.getAttribute("aria-describedby"),
      )?.innerText === "请先设置整理目标。",
  );
  await p.keyboard.press("Escape");
  await p.getByRole("tooltip").first().waitFor({ state: "hidden" });

  await batch.getByRole("button", { name: "取消选择" }).click();
  await batch.waitFor({ state: "hidden" });
  await p.getByRole("checkbox", { name: "选择已核对的样片" }).press("Space");
  assert.ok(await publish.isEnabled());
  assert.equal(
    await publish.evaluate(
      (button) => getComputedStyle(button).backgroundColor,
    ),
    "rgb(172, 58, 40)",
  );
  await captureUi(batch, "admin-batch-actions-ready");
  await publish.click();
  const confirmation = p.getByRole("dialog", { name: "手动发布所选资料" });
  await confirmation.getByText("已核对的样片").waitFor();
  await p.keyboard.press("Escape");
  await confirmation.waitFor({ state: "hidden" });
});

test("录入列表保存和清除 JavDB 链接，刷新后批量抓取优先使用保存的地址", async (t) => {
  const { fixtures, draft, path } = draftEditorFixture();
  draft.lookup = null;
  const other = {
    ...draft,
    id: "other",
    fields: { ...draft.fields, title: "灯塔", identifier: "LIGHT-2" },
  };
  const link = "https://javdb.com/v/Fixture";
  const lookups = [];
  fixtures.set("/api/imports", (route) =>
    route.fulfill({ json: { ...pageOf([draft, other]), groups: [] } }),
  );
  fixtures.set("/api/sources", [{ code: "javdb", name: "JavDB" }]);
  fixtures.set(path + "/javdb-url", (route) => {
    const { url, expectedRevision } = route.request().postDataJSON();
    assert.equal(expectedRevision, draft.revision);
    if (url && url !== link)
      return route.fulfill({
        status: 400,
        json: { message: "请填写 JavDB 详情页链接。" },
      });
    draft.revision++;
    draft.javdbUrl = url;
    return route.fulfill({ json: draft });
  });
  for (const r of [draft, other]) {
    fixtures.set("/api/imports/" + r.id + "/lookup", (route) => {
      lookups.push(route.request().postDataJSON());
      return route.fulfill({ json: { id: r.id } });
    });
  }
  const p = await openPage(t, batchPath, { fixtures });
  const trigger = p.getByRole("button", { name: "云海之上 的 JavDB 链接" });
  const input = p.getByRole("textbox", { name: "云海之上 的 JavDB 链接" });
  assert.equal(await input.count(), 0);
  await trigger.click();
  await input.fill("https://example.org/cancel");
  await input.press("Escape");
  await input.waitFor({ state: "hidden" });
  await trigger.click();
  assert.equal(await input.inputValue(), "");
  await input.fill("https://example.org/v/invalid");
  await input.press("Enter");
  await p.getByText("请填写 JavDB 详情页链接。").waitFor();
  assert.equal(await input.inputValue(), "https://example.org/v/invalid");
  await input.fill(link);
  await p.getByRole("button", { name: "保存", exact: true }).click();
  await p.getByText(/JavDB 链接已保存/).waitFor();
  await p.reload();
  await trigger.click();
  await input.waitFor();
  assert.equal(await input.inputValue(), link);
  assert.equal(lookups.length, 0);
  await captureUi(p.locator(".queue-url"), "queue-javdb-link");
  await input.press("Escape");
  await input.waitFor({ state: "hidden" });
  await p.getByRole("checkbox", { name: "选择当前页可操作草稿" }).click();
  await p.getByRole("button", { name: "抓取所选", exact: true }).click();
  const dialog = p.getByRole("dialog", { name: "抓取所选 2 条草稿" });
  assert.equal(
    await dialog.getByRole("textbox", { name: "云海之上" }).inputValue(),
    link,
  );
  await dialog.getByRole("button", { name: "开始抓取 · 2 条" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(
    lookups.map((x) => [x.query, x.expectedRevision]),
    [
      [link, 4],
      ["LIGHT-2", 3],
    ],
  );
  await trigger.click();
  await input.fill("");
  await p.getByRole("button", { name: "清除", exact: true }).click();
  await p.getByText("已清除 JavDB 链接。").waitFor();
  assert.equal(draft.javdbUrl, null);
});

test("主分类和批量抓取弹窗使用共享控件，提交和重试保留对应草稿", async (t) => {
  const fixtures = new Map(responses);
  const draftRows = ["潮汐来信", "灯塔档案"].map((title, index) => ({
    id: "batch-" + index,
    revision: 1,
    fields: { title, identifier: "SAMPLE-00" + (index + 1), categoryId: "" },
    categoryName: "未分类",
    relativePath: "Download/" + title + ".mp4",
    availability: "present",
    probeStatus: "succeeded",
    actors: [],
    series: [],
  }));
  const categories = [
    { id: "drama", name: "剧情" },
    { id: "documentary", name: "纪录片" },
  ];
  fixtures.set("/api/categories", categories);
  fixtures.set("/api/sources", [{ code: "fixture", name: "样例资料源" }]);
  fixtures.set("/api/imports", (route) =>
    route.fulfill({ json: { ...pageOf(draftRows), groups: [] } }),
  );
  const categoryRequests = [];
  const lookupRequests = [];
  for (const [index, row] of draftRows.entries()) {
    fixtures.set("/api/imports/" + row.id, (route) => {
      const body = route.request().postDataJSON();
      categoryRequests.push({ id: row.id, ...body });
      draftRows[index] = { ...row, fields: body.fields, revision: 2 };
      return route.fulfill({ json: draftRows[index] });
    });
    fixtures.set("/api/imports/" + row.id + "/lookup", (route) => {
      lookupRequests.push({ id: row.id, ...route.request().postDataJSON() });
      return index === 1 && lookupRequests.length === 2
        ? route.fulfill({
            status: 409,
            json: { message: "样例请求失败，请重试" },
          })
        : route.fulfill({ json: { state: "queued" } });
    });
  }

  const p = await openPage(t, batchPath, { fixtures });
  await setAdminAppearance(p, "浅色");
  for (const row of draftRows) {
    await p
      .getByRole("checkbox", { name: "选择" + row.fields.title })
      .press("Space");
  }

  async function assertSharedFields(dialog, classes) {
    await assertOverlayGlass(dialog.locator(".glass-dialog-container"), "浅色");
    const fields = dialog.locator(".glass-field > label");
    assert.deepEqual(
      await fields.evaluateAll((labels) =>
        labels.map((label) => {
          const control =
            label.control.closest(".glass-select") ?? label.control;
          const style = getComputedStyle(control);
          return [
            [...control.classList].find((name) => name.startsWith("glass-")),
            style.height,
            style.borderRadius,
            style.borderTopWidth,
            style.borderTopColor,
          ];
        }),
      ),
      classes.map((className) => [
        className,
        "32px",
        "11px",
        "1px",
        "rgba(36, 46, 67, 0.2)",
      ]),
    );
  }

  const categoryTrigger = p.getByRole("button", {
    name: "设置主分类",
    exact: true,
  });
  await categoryTrigger.click();
  const category = p.getByRole("dialog", { name: "设置主分类 · 2 条草稿" });
  const categoryChoice = category.getByRole("combobox", {
    name: "将所选草稿归入",
  });
  const apply = category.getByRole("button", { name: "应用分类" });
  assert.ok(await apply.isDisabled());
  await assertSharedFields(category, ["glass-select"]);
  assert.equal(await apply.getAttribute("data-variant"), "primary");
  const cancel = category.getByRole("button", { name: "取消" });
  assert.equal(await cancel.getAttribute("data-variant"), "secondary");
  await cancel.click();
  await category.waitFor({ state: "hidden" });
  assert.deepEqual(categoryRequests, []);

  await categoryTrigger.click();
  await categoryChoice.click();
  await assertFloatingGlass(p.locator(".glass-select-dropdown"), "浅色");
  await p.getByRole("option", { name: "纪录片" }).click();
  await category.getByRole("heading").click();
  await captureUi(category, "admin-intake-batch-category-light");
  await apply.click();
  await category.waitFor({ state: "hidden" });
  await p.getByText("已更新所选草稿的分类。", { exact: true }).waitFor();
  assert.deepEqual(
    categoryRequests.map(({ id, expectedRevision, fields }) => [
      id,
      expectedRevision,
      fields.categoryId,
    ]),
    draftRows.map((row) => [row.id, 1, "documentary"]),
  );

  await p.getByRole("button", { name: "抓取所选", exact: true }).click();
  const lookup = p.getByRole("dialog", { name: "抓取所选 2 条草稿" });
  const source = lookup.getByRole("combobox", { name: "资料来源" });
  await lookup.locator(".glass-select").getByText("样例资料源").waitFor();
  assert.equal(await source.count(), 1);
  await assertSharedFields(lookup, [
    "glass-select",
    "glass-input",
    "glass-input",
  ]);
  const startLookup = lookup.getByRole("button", { name: "开始抓取 · 2 条" });
  assert.equal(await startLookup.getAttribute("data-variant"), "primary");
  const query = lookup.getByRole("textbox", {
    name: draftRows[1].fields.title,
  });
  await query.fill("");
  assert.ok(await startLookup.isDisabled());
  await query.fill("灯塔档案 修订版");
  await lookup.getByRole("heading").click();
  await captureUi(lookup, "admin-intake-batch-lookup-light");
  await startLookup.click();
  await lookup.getByRole("alert").getByText("样例请求失败，请重试").waitFor();
  assert.ok(
    await lookup
      .getByRole("textbox", { name: draftRows[0].fields.title })
      .isDisabled(),
  );
  await startLookup.click();
  await lookup.waitFor({ state: "hidden" });
  assert.deepEqual(
    lookupRequests.map(({ id, provider, query: terms, expectedRevision }) => [
      id,
      provider,
      terms,
      expectedRevision,
    ]),
    [
      [draftRows[0].id, "fixture", draftRows[0].fields.identifier, 2],
      [draftRows[1].id, "fixture", "灯塔档案 修订版", 2],
      [draftRows[1].id, "fixture", "灯塔档案 修订版", 2],
    ],
  );
});

test("分集容器弹窗使用共享表单和圆角预览，并可调整来源与集顺序", async (t) => {
  const fixtures = new Map(responses);
  const first = {
    id: "episode-1",
    revision: 1,
    fields: { title: "灯塔来信 上篇", categoryId: "", summary: "第一集简介" },
    categoryName: "未分类",
    relativePath: "Download/灯塔来信-上篇.mp4",
    availability: "present",
    probeStatus: "succeeded",
    actors: [],
    series: [],
  };
  const second = {
    ...first,
    id: "episode-2",
    fields: { ...first.fields, title: "灯塔来信 下篇", summary: "第二集简介" },
    relativePath: "Download/灯塔来信-下篇.mp4",
  };
  fixtures.set("/api/imports", { ...pageOf([first, second]), groups: [] });
  const requests = [];
  fixtures.set("/api/imports/groups", (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ json: { id: "group-1" } });
  });
  const p = await openPage(t, batchPath, {
    viewport: { width: 1440, height: 900 },
    fixtures,
  });
  for (const theme of ["深色", "浅色"]) {
    await setAdminAppearance(p, theme);

    if (theme === "深色") {
      for (const row of [first, second]) {
        await p
          .getByRole("checkbox", { name: "选择" + row.fields.title })
          .press("Space");
      }
    }
    await openMoreActions(p);
    await p.getByRole("button", { name: "创建分集容器", exact: true }).click();
    const dialog = p.getByRole("dialog", { name: "创建分集容器" });
    const name = dialog.getByRole("textbox", { name: "容器名称" });
    const source = dialog.getByRole("combobox", { name: "容器资料取自" });
    const start = dialog.getByRole("spinbutton", { name: "起始集号" });
    const preview = dialog.getByRole("region", { name: "容器资料预览" });
    const order = dialog.getByRole("list", { name: "分集顺序" });
    await assertOverlayGlass(dialog.locator(".glass-dialog-container"), theme);
    await dialog.getByRole("heading", { name: "创建分集容器" }).click();
    const fields = dialog.locator(".episode-group-fields");
    assert.deepEqual(
      await fields.locator("label").evaluateAll((labels) =>
        labels.map((label) => {
          const control =
            label.control.closest(".glass-select") ?? label.control;
          const style = getComputedStyle(control);
          return [
            [...control.classList].find((name) => name.startsWith("glass-")),
            style.height,
            style.borderTopWidth,
          ];
        }),
      ),
      [
        ["glass-input", "32px", "1px"],
        ["glass-select", "32px", "1px"],
        ["glass-input", "32px", "1px"],
      ],
    );
    await assertGlassLayer(preview);
    for (const surface of [preview, order]) {
      assert.deepEqual(
        await surface.evaluate((element) => {
          const style = getComputedStyle(element);
          return [style.borderRadius, style.borderTopWidth, style.overflow];
        }),
        ["13px", surface === preview ? "0px" : "1px", "hidden"],
      );
    }
    await preview.getByText("第一集简介").waitFor();
    await captureUi(
      p,
      theme === "深色"
        ? "admin-episode-group-dark"
        : "admin-episode-group-light",
    );
    if (theme === "深色") {
      await dialog.getByRole("button", { name: "取消" }).click();
      await dialog.waitFor({ state: "hidden" });
      continue;
    }

    await source.click();
    await assertFloatingGlass(p.locator(".glass-select-dropdown"), "浅色");
    await p.getByRole("option", { name: second.fields.title }).click();
    await p.getByRole("listbox").waitFor({ state: "hidden" });
    await preview.getByText("第二集简介").waitFor();
    await name.fill("灯塔来信 · 分集版");
    await preview.getByRole("heading", { name: "灯塔来信 · 分集版" }).waitFor();
    await start.fill("3");
    const rows = order.getByRole("listitem");
    await rows.first().getByRole("button", { name: "下移" }).click();
    await rows.first().getByText(second.fields.title).waitFor();
    await rows.first().getByText("第 3 集", { exact: true }).waitFor();
    await rows.last().getByText("第 4 集", { exact: true }).waitFor();

    await p.setViewportSize({ width: 390, height: 844 });
    assert.equal(
      await fields.evaluate(
        (element) =>
          getComputedStyle(element).gridTemplateColumns.split(" ").length,
      ),
      1,
    );
    assert.ok(
      await dialog.evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
    );
    await dialog.getByRole("button", { name: "创建容器并关联 2 集" }).click();
    await dialog.waitFor({ state: "hidden" });
    assert.deepEqual(requests, [
      {
        title: "灯塔来信 · 分集版",
        sourceId: second.id,
        startNumber: 3,
        members: [
          { id: second.id, revision: 1 },
          { id: first.id, revision: 1 },
        ],
      },
    ]);
  }
});

test("录入表格铺开仍缺字段，状态在整理目标之后，窄屏分组且保留行操作", async (t) => {
  const fixtures = new Map(responses);
  const title = "灯塔来信 · 长片名排版验收样片".repeat(2);
  const planned = {
    id: "planned",
    revision: 1,
    categoryName: "剧情",
    fields: {
      title,
      identifier: "SAMPLE-001",
      categoryId: "drama",
      releaseDate: "2024-01-12",
      posterId: "sample-poster",
    },
    relativePath: "Download/planned.mp4",
    sizeBytes: "40894464",
    format: "mp4",
    availability: "present",
    probeStatus: "succeeded",
    actors: [],
    series: [],
    reviewed: true,
    move: {
      target: "本机开发 Library",
      directory: "Development/Library/长目录示例",
      source: "Download/planned.mp4",
      state: "planned",
    },
    lookup: {
      provider: "javdb",
      state: "succeeded",
      appliedFields: [],
      candidate: { summary: "来源中的简介" },
    },
  };
  const blocked = {
    ...planned,
    id: "blocked",
    fields: {
      ...planned.fields,
      title: "等待整理的样片",
      posterId: null,
      identifier: "SAMPLE-002",
    },
    reviewed: false,
    move: null,
    lookup: null,
    needsTarget: true,
    group: { id: "sample-group", title: "灯塔系列", position: 1 },
  };
  const nextEpisode = {
    ...blocked,
    id: "next-episode",
    fields: {
      ...blocked.fields,
      title: "灯塔第二集",
      identifier: "SAMPLE-003",
    },
    group: { ...blocked.group, position: 2 },
  };
  const published = {
    ...planned,
    id: "published",
    fields: {
      ...planned.fields,
      title: "归档样片",
      identifier: "SAMPLE-004",
      posterId: null,
    },
    lookup: null,
    publishedMediaId: "published-work",
    move: { ...planned.move, state: "done" },
  };
  fixtures.set("/api/categories", [{ id: "drama", name: "剧情" }]);
  fixtures.set("/api/imports", {
    ...pageOf([planned, blocked, nextEpisode, published]),
    groups: [],
  });
  fixtures.set("/api/art/sample-poster", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="60"><rect width="40" height="60" fill="#255aa7"/></svg>',
    }),
  );
  const p = await openPage(t, batchPath, {
    viewport: { width: 1440, height: 900 },
    fixtures,
  });
  await setAdminAppearance(p, "浅色");
  const region = p.getByRole("region", { name: "录入草稿表格" });
  const frame = region.locator(".glass-table-content");
  const table = frame.getByRole("table");
  assert.ok(
    await table.evaluate((node) => node.closest(".glass-table") !== null),
  );
  assert.equal(
    await p
      .getByText("勾选草稿后可批量整理、核对与发布。", { exact: true })
      .count(),
    0,
  );
  const filters = p.getByRole("group", { name: "搜索与筛选" });
  const filterBounds = await filters.boundingBox();
  const tableBounds = await region.boundingBox();
  assert.equal(tableBounds.y - filterBounds.y - filterBounds.height, 16);
  await captureUi(p, "admin-intake-desktop");
  await captureUi(
    p.locator(".ig-page .glass-page-layout"),
    "admin-intake-page-layout-light",
  );
  const columnAlignment = [
    "center",
    "left",
    "left",
    "left",
    "left",
    "left",
    "center",
    "center",
  ];
  assert.deepEqual(
    await table
      .getByRole("columnheader")
      .evaluateAll((cells) =>
        cells.map((cell) => getComputedStyle(cell).textAlign),
      ),
    columnAlignment,
  );
  const plannedRow = table.getByRole("row").filter({
    has: p.getByRole("checkbox", { name: "选择" + title, exact: true }),
  });
  const blockedRow = table.getByRole("row").filter({ hasText: "SAMPLE-002" });
  const publishedRow = table.getByRole("row").filter({ hasText: "SAMPLE-004" });
  const titleButton = plannedRow.getByRole("button", {
    name: title,
    exact: true,
  });
  await titleButton.hover();
  assert.equal(await titleButton.getAttribute("data-variant"), "link");
  const titleText = await titleButton.locator("strong").boundingBox();
  const identifier = await plannedRow
    .getByText("SAMPLE-001", { exact: true })
    .boundingBox();
  assert.ok(Math.abs(titleText.x - identifier.x) <= 1);
  const publishedTitle = await publishedRow
    .getByRole("button", { name: "归档样片" })
    .locator("strong")
    .boundingBox();
  assert.ok(Math.abs(publishedTitle.x - titleText.x) <= 1);
  assert.equal(
    await titleButton.evaluate(
      (button) => getComputedStyle(button).textDecorationLine,
    ),
    "none",
  );
  assert.ok(
    await titleButton.evaluate(
      (button) => button.scrollWidth <= button.clientWidth,
    ),
  );
  await plannedRow
    .getByRole("checkbox", { name: "选择" + title })
    .press("Space");
  assert.ok(await plannedRow.getByRole("checkbox").isChecked());
  assert.equal(
    await plannedRow.evaluate(
      (row) =>
        new Set(
          [...row.cells].map((cell) => getComputedStyle(cell).backgroundColor),
        ).size,
    ),
    1,
  );

  const category = plannedRow.locator(".glass-select-frame");
  assert.equal(await category.getAttribute("data-borderless"), "true");
  assert.equal(await category.getAttribute("data-size"), "xs");
  assert.equal((await category.boundingBox()).height, 24);
  await category.getByRole("combobox").press("ArrowDown");
  const options = p.getByRole("listbox");
  await assertFloatingGlass(p.locator(".glass-select-dropdown"), "浅色");
  await p.keyboard.press("Escape");
  await options.waitFor({ state: "hidden" });
  const cover = plannedRow.getByRole("button", {
    name: "放大" + title + "的封面",
  });
  await cover.hover();
  const coverHint = p.getByRole("tooltip", { name: "放大封面", exact: true });
  await assertFloatingGlass(coverHint, "浅色");
  await cover.click();
  const preview = p.getByRole("dialog", { name: "封面预览 · " + title });
  await preview.getByRole("img").waitFor();
  await p.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });

  const source = plannedRow.getByRole("cell").nth(3);
  const review = plannedRow.getByRole("cell").nth(4);
  await review.getByText("待采用 1", { exact: true }).waitFor();
  const missing = review.locator(".queue-missing-fields");
  assert.equal(
    await missing.textContent(),
    "仍缺演员、导演、系列、片商、标签、中文支持",
  );
  assert.ok(
    await missing.evaluate(
      (node) =>
        node.scrollWidth <= node.clientWidth &&
        node.scrollHeight <= node.clientHeight,
    ),
  );
  await blockedRow.getByText("待补 8", { exact: true }).waitFor();
  const action = source.getByRole("button", { name: "核对字段" });
  assert.equal(await action.getAttribute("data-variant"), "link");
  const sourceBounds = await source
    .getByText("JavDB", { exact: true })
    .boundingBox();
  const actionBounds = await action.boundingBox();
  const savedBounds = await review
    .getByText("已有", { exact: false })
    .first()
    .boundingBox();
  const publishedSource = await publishedRow
    .getByText("本地资料", { exact: true })
    .boundingBox();
  assert.ok(Math.abs(publishedSource.x - sourceBounds.x) <= 1);
  assert.ok(Math.abs(actionBounds.x - sourceBounds.x) <= 1);
  assert.ok(actionBounds.y >= sourceBounds.y + sourceBounds.height);
  assert.ok(
    Math.abs(
      sourceBounds.y +
        sourceBounds.height / 2 -
        savedBounds.y -
        savedBounds.height / 2,
    ) <= 2,
  );
  const fields = review.locator(".queue-field-list").first();
  await fields.focus();
  const fieldHint = p.getByRole("tooltip").filter({ hasText: "分类" });
  await fieldHint.waitFor();
  await assertFloatingGlass(fieldHint, "浅色");
  await fields.press("Escape");
  await fieldHint.waitFor({ state: "hidden" });
  const target = plannedRow.getByRole("cell").nth(5);
  const destination = target.getByRole("button", {
    name: "更改目标",
    exact: true,
  });
  await destination.hover();
  await p
    .getByRole("tooltip")
    .filter({
      hasText: "已设目标 · 本机开发 Library / Development/Library/长目录示例",
    })
    .waitFor();
  assert.ok(
    await destination.evaluate((button) => {
      const { right, top, height } = button.getBoundingClientRect();
      return button.contains(
        document.elementFromPoint(right - 2, top + height / 2),
      );
    }),
  );
  assert.deepEqual(
    (await table.getByRole("columnheader").allTextContents()).slice(1),
    [
      "作品与文件",
      "基本资料",
      "资料来源",
      "资料核对",
      "整理目标",
      "状态",
      "草稿操作",
    ],
  );
  const colors = [];
  for (const [row, label, tone] of [
    [blockedRow, "待核对", "warning"],
    [plannedRow, "已确认", "success"],
    [publishedRow, "已发布", "accent"],
  ]) {
    const tag = row.getByRole("cell").nth(6).getByText(label, { exact: true });
    assert.equal(await tag.getAttribute("data-tone"), tone);
    colors.push(
      await tag.evaluate((el) => getComputedStyle(el).backgroundColor),
    );
  }
  assert.equal(new Set(colors).size, 3);
  await blockedRow
    .getByRole("cell")
    .nth(5)
    .getByRole("button", { name: "设整理目标" })
    .waitFor();
  await blockedRow.getByText("第 1 集", { exact: true }).waitFor();
  const groupToggle = table.getByRole("button", { name: "收起灯塔系列" });
  await groupToggle.click();
  await blockedRow.waitFor({ state: "hidden" });
  await table.getByRole("button", { name: "展开灯塔系列" }).click();
  await blockedRow.waitFor();
  const plannedActions = plannedRow.getByRole("cell").last();
  assert.deepEqual(
    await plannedActions
      .getByRole("button")
      .evaluateAll((buttons) =>
        buttons.map((button) => [
          button.getAttribute("aria-label"),
          button.matches(".glass-button[data-icon-only]") &&
            button.querySelector("svg")?.getBoundingClientRect().width,
          button.textContent,
        ]),
      ),
    [
      ["快捷编辑", 18, ""],
      ["完整编辑", 16, ""],
      ["手动发布", 16, ""],
      ["更多草稿操作", 16, ""],
    ],
  );
  await plannedActions.getByRole("button", { name: "快捷编辑" }).waitFor();
  assert.equal(
    await publishedRow.getByRole("button", { name: "快捷编辑" }).count(),
    0,
  );
  const menu = p.getByRole("dialog", { name: "更多草稿操作" });
  const more = plannedActions.getByRole("button", { name: "更多草稿操作" });
  const previewAction = menu.getByRole("button", { name: "行内预览" });
  const quick = plannedActions.getByRole("button", { name: "快捷编辑" });
  await quick.hover();
  await p
    .getByRole("tooltip")
    .filter({ hasText: "快捷编辑 · 基本资料" })
    .waitFor();
  await more.press("Enter");
  await previewAction.waitFor();
  assert.deepEqual(await menu.getByRole("button").allTextContents(), [
    "行内预览",
    "设置整理目标",
    "删除草稿",
  ]);
  await previewAction.press("Enter");
  await table.locator(".ig-detail").waitFor();
  await more.and(p.locator(":focus")).waitFor();
  await more.press("Enter");
  const collapseAction = menu.getByRole("button", { name: "收起预览" });
  assert.equal(await collapseAction.getAttribute("aria-expanded"), "true");
  await collapseAction.press("Enter");
  await table.locator(".ig-detail").waitFor({ state: "hidden" });
  await publishedRow.getByRole("button", { name: "更多草稿操作" }).click();
  await previewAction.waitFor();
  assert.deepEqual(await menu.getByRole("button").allTextContents(), [
    "行内预览",
  ]);
  await p.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  const contentOffsets = await plannedRow.evaluate((row) =>
    Array.from(row.cells, (cell) => {
      const box = cell.getBoundingClientRect();
      const { textAlign, paddingLeft } = getComputedStyle(cell);
      const children = Array.from(cell.children, (child) =>
        child.getBoundingClientRect(),
      );
      const left = Math.min(...children.map((item) => item.left));
      const right = Math.max(...children.map((item) => item.right));
      return {
        alignment: textAlign,
        x:
          textAlign === "center"
            ? Math.abs((left + right) / 2 - (box.left + box.width / 2))
            : Math.abs(left - box.left - Number.parseFloat(paddingLeft)),
        y: Math.abs(
          (Math.min(...children.map((item) => item.top)) +
            Math.max(...children.map((item) => item.bottom))) /
            2 -
            (box.top + box.height / 2),
        ),
      };
    }),
  );
  assert.deepEqual(
    contentOffsets.map(({ alignment }) => alignment),
    columnAlignment,
  );
  assert.ok(
    contentOffsets.every(
      ({ x, y }, index) => x <= 2 && (index === 4 || y <= 2),
    ),
    JSON.stringify(contentOffsets),
  );

  const blockedAction = blockedRow.getByRole("group", {
    name: "核对确认",
    exact: true,
  });
  await blockedAction.hover();
  const hint = p.getByRole("tooltip").filter({ hasText: "核对确认" });
  await hint.waitFor();
  await assertFloatingGlass(hint, "浅色");
  assert.equal(await hint.textContent(), "核对确认 · 请先设置整理目标。");
  await captureUi(frame, "admin-intake-icon-actions");
  await p.getByRole("heading", { name: "录入工作台" }).hover();
  await captureUi(frame, "admin-intake-column-alignment-light");
  await setAdminAppearance(p, "深色");
  await captureUi(frame, "admin-intake-column-alignment-dark");

  for (const width of [1440, 1280, 1024, 390, 320]) {
    await p.setViewportSize({ width, height: 844 });
    if (width < 600)
      await p.getByRole("button", { name: "打开侧栏" }).waitFor();
    assert.ok(
      await frame.evaluate((el) => el.scrollWidth <= el.clientWidth),
      "表格超出视口 " + width,
    );
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    const statusBounds = await plannedRow
      .getByText("已确认", { exact: true })
      .boundingBox();
    const actionsBox = await plannedActions.boundingBox();
    const titleBox = await titleButton.boundingBox();
    if (width >= 1024) {
      assert.ok(statusBounds.x + statusBounds.width <= actionsBox.x);
      assert.equal((await publishedRow.boundingBox()).height, 78);
    } else {
      assert.ok(titleBox.x + titleBox.width <= statusBounds.x);
      assert.ok(actionsBox.y >= statusBounds.y + statusBounds.height);
      await blockedRow.getByRole("button", { name: "快捷编辑" }).waitFor();
    }
    await captureUi(frame, "admin-intake-queue-" + width);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await more.click();
  await previewAction.click();
  const detail = table.getByRole("row").filter({ hasText: "39.0 MiB" });
  const edit = detail.getByRole("button", { name: "完整编辑", exact: true });
  await edit.waitFor();
  assert.equal(
    await detail
      .locator(".field-preview")
      .evaluate(
        (preview) =>
          getComputedStyle(preview).gridTemplateColumns.split(" ").length,
      ),
    2,
  );
  await edit.scrollIntoViewIfNeeded();
  const [editBounds, frameBounds] = await Promise.all([
    edit.boundingBox(),
    frame.boundingBox(),
  ]);
  assert.ok(editBounds.x >= frameBounds.x);
  assert.ok(
    editBounds.x + editBounds.width <= frameBounds.x + frameBounds.width,
  );
  await captureUi(p, "admin-intake-preview-mobile");
});

test("Glass UI 减少动态效果时，弹窗和两种抽屉直接打开并在关闭后归还焦点", async (t) => {
  const page = await openPage(t, "/manage/glass-ui.html#component-modal", {
    fixtures: new Map(),
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => {
    window.panelMotion = [];
    function record(event) {
      if (
        event.target.matches(
          ".glass-dialog, .glass-dialog-mask, .glass-drawer-content-wrapper, .glass-drawer-mask",
        )
      )
        window.panelMotion.push(event.target.className);
    }
    document.addEventListener("animationstart", record);
    document.addEventListener("transitionrun", record);
  });
  for (const [id, name] of [
    ["modal", "设置主分类"],
    ["drawer", "右侧资料"],
    ["drawer", "加入收藏夹"],
  ]) {
    await page.evaluate((id) => {
      location.hash = "#component-" + id;
    }, id);
    const trigger = page.getByRole("button", { name, exact: true });
    await trigger.click();
    const panel = page.getByRole("dialog", { name, exact: true });
    await panel.waitFor();
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    await trigger.and(page.locator(":focus")).waitFor();
  }
  assert.deepEqual(await page.evaluate(() => window.panelMotion), []);
});

test("Glass UI 页面布局保持区域间距，切换页头和筛选区时保留筛选", async (t) => {
  const page = await openPage(
    t,
    "/manage/glass-ui.html#component-page-layout",
    { fixtures: new Map(), viewport: { width: 1280, height: 800 } },
  );
  const layout = page.locator(".glass-page-layout").first();
  const query = layout.getByRole("searchbox", { name: "示例影片关键词" });
  const category = layout.getByRole("combobox", { name: "示例影片分类" });
  const reset = layout.getByRole("button", { name: "重置示例" });
  const gaps = () =>
    layout.evaluate((el) => {
      const rects = Array.from(el.children, (child) =>
        child.getBoundingClientRect(),
      );
      return rects.slice(1).map((rect, i) => rect.top - rects[i].bottom);
    });
  await query.waitFor();
  assert.deepEqual(await gaps(), [16, 16]);
  await category.press("Enter");
  await page.getByRole("option", { name: "剧情", exact: true }).click();
  await layout.getByText("雨夜列车").waitFor();
  await layout.getByText("1 部", { exact: true }).waitFor();
  const actions = page.getByRole("checkbox", { name: "显示页头操作" });
  const filters = page.getByRole("checkbox", { name: "显示筛选区" });
  await actions.uncheck();
  await filters.uncheck();
  assert.equal(await reset.count(), 0);
  assert.equal(await query.count(), 0);
  assert.deepEqual(await gaps(), [16]);
  await layout.getByText("1 部", { exact: true }).waitFor();
  await filters.check();
  await actions.check();
  await query.fill("云海");
  await layout.getByText("没有匹配的影片").waitFor();
  await reset.click();
  await layout.getByText("云海之上", { exact: true }).waitFor();
  assert.equal(await query.inputValue(), "");
  await page.setViewportSize({ width: 360, height: 740 });
  const [search, select] = await Promise.all([
    query.boundingBox(),
    category.boundingBox(),
  ]);
  assert.ok(select.y > search.y + search.height);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
});

async function textContrast(locator) {
  const contrast = await locator.evaluate((element) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d");
    const paint = (color) => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
    };
    const luminance = () =>
      [...context.getImageData(0, 0, 1, 1).data]
        .slice(0, 3)
        .reduce((sum, channel, index) => {
          const value = channel / 255;
          const linear =
            value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
          return sum + linear * [0.2126, 0.7152, 0.0722][index];
        }, 0);
    const surfaces = [];
    for (let node = element; node; node = node.parentElement) {
      surfaces.unshift(getComputedStyle(node).backgroundColor);
    }
    paint("white");
    surfaces.forEach(paint);
    const background = luminance();
    paint(getComputedStyle(element).color);
    const foreground = luminance();
    return (
      (Math.max(background, foreground) + 0.05) /
      (Math.min(background, foreground) + 0.05)
    );
  });
  assert.ok(
    contrast >= 4.5,
    `Expected 4.5:1, received ${contrast.toFixed(2)}:1 for ${locator}`,
  );
}

async function captureIntakeDialog(modal, name) {
  await modal.evaluate(async (node) => {
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    await Promise.allSettled(
      node.getAnimations().map((animation) => animation.finished),
    );
    await Promise.all(
      [...node.querySelectorAll("img")].map((img) => img.decode()),
    );
  });
  await captureUi(modal, name);
}

async function captureUi(surface, name, options) {
  const directory = process.env.VX_UI_CAPTURE_DIR;
  if (directory) {
    await surface.screenshot({
      ...options,
      path: directory + "/" + name + ".png",
      animations: "disabled",
    });
  }
}

async function setGlassPreviewMode(page, mode) {
  await page
    .getByRole("banner")
    .getByRole("radiogroup", { name: "背景模式" })
    .getByRole("radio", { name: mode, exact: true })
    .check();
}

test("旧版预览书签保留查询参数和组件位置并转到统一入口", async (t) => {
  const p = await openPage(
    t,
    "/manage/glass-ui-v2.html?from=docs#component-button",
    { fixtures: new Map() },
  );
  await p.getByRole("table", { name: "Button 属性" }).waitFor();
  assert.equal(
    p.url(),
    base + "/manage/glass-ui.html?from=docs#component-button",
  );
  await p.goto(base + "/manage/glass-ui.html#glass");
  await p.getByRole("group", { name: "材质背景" }).waitFor();
  assert.equal(p.url(), base + "/manage/glass-ui.html#materials");
});

async function assertPreviewHeader(header, light = false) {
  await assertGlassMaterial(
    header,
    light ? "rgba(247, 246, 251, 0.58)" : "rgba(18, 19, 32, 0.54)",
    "blur(24px) saturate(1.45)",
  );
}

test("Glass UI 沿用通栏顶栏、分组目录和单列内容，紧凑模式减少卡片描边", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html", {
    fixtures: new Map(),
    viewport: { width: 1174, height: 918 },
  });
  const top = p.getByRole("banner");
  const sidebar = p.getByRole("complementary");
  const main = p.getByRole("main");
  const density = top.getByRole("radiogroup", { name: "密度" });
  await main.getByRole("heading", { name: "组件总览" }).waitFor();
  const [header, rail, content] = await Promise.all(
    [top, sidebar, main].map((node) => node.boundingBox()),
  );
  assert.equal(header.x, 0);
  assert.equal(header.width, 1174);
  assert.ok(
    rail.y >= header.height &&
      content.y >= header.height &&
      rail.x + rail.width < content.x,
  );
  assert.ok(await density.getByRole("radio", { name: "紧凑" }).isChecked());
  const sizes = () =>
    p.evaluate(() =>
      [
        document.body,
        document.querySelector(".studio-section h2"),
        document.querySelector(".g2-media-caption strong"),
        document.querySelector(".g2-actor-copy strong"),
      ].map((el) => getComputedStyle(el).fontSize),
    );
  assert.deepEqual(await sizes(), ["12px", "15px", "13px", "13px"]);
  for (const selector of [
    ".glass-preview-rail",
    ".g2-player",
    ".g2-dock",
    ".g2-media-caption",
    ".g2-actor",
  ]) {
    const el = p.locator(selector).first();
    assert.equal(
      await el.evaluate((node) => getComputedStyle(node).borderTopWidth),
      "0px",
    );
  }
  await density.getByRole("radio", { name: "标准" }).check();
  assert.deepEqual(await sizes(), ["13px", "16px", "14px", "14px"]);
  await density.getByRole("radio", { name: "紧凑" }).check();
  const menu = sidebar.getByRole("navigation", { name: "组件与场景" });
  await menu.getByRole("link", { name: "全部组件" }).click();
  await main.getByRole("heading", { name: "组件目录" }).waitFor();
  await main.locator(".glass-doc-directory a").first().waitFor();
  assert.equal(await main.locator(".glass-doc-directory a").count(), 49);
  assert.equal(await menu.locator('a[href^="#component-"]').count(), 49);
  await main
    .getByRole("searchbox", { name: "搜索组件", exact: true })
    .fill("Toast");
  await main.getByRole("link", { name: /Toast 全局提示/ }).click();
  await main
    .getByRole("heading", { name: "Toast 全局提示", level: 1 })
    .waitFor();
  const current = menu.locator('[aria-current="page"]');
  assert.equal(await current.getAttribute("href"), "#component-toast");
  const box = await current.boundingBox();
  const frame = await menu.boundingBox();
  assert.ok(
    box.y >= frame.y - 1 && box.y + box.height <= frame.y + frame.height + 1,
  );
  assert.equal(await main.getByRole("navigation").count(), 0);
  await sidebar.getByRole("link", { name: "颜色令牌" }).click();
  await main.getByRole("heading", { name: "颜色令牌" }).waitFor();
  await p.keyboard.press("Control+k");
  assert.ok(
    await sidebar
      .getByRole("searchbox")
      .evaluate((node) => node.matches(":focus")),
  );
  await p.keyboard.type("ActorCard");
  await p.keyboard.press("Enter");
  await main.getByRole("heading", { name: "演员卡片", level: 1 }).waitFor();
  await main.locator(".g2-actor").first().waitFor();
  await p.evaluate(() => window.scrollTo(0, 300));
  assert.ok(await p.evaluate(() => window.scrollY > 0));
  assert.equal((await top.boundingBox()).y, 0);
});

async function layoutBackground(page) {
  const background = await page.locator(".layout-stage").evaluate((stage) => {
    const gradient = getComputedStyle(
      stage.closest(".glass-preview"),
      "::before",
    );
    const halo = document.querySelector(".studio-halo img");
    return {
      gradient: gradient.backgroundImage,
      cover: halo.src,
      opacity: getComputedStyle(halo).opacity,
      color: getComputedStyle(stage).backgroundColor,
      image: getComputedStyle(stage).backgroundImage,
    };
  });
  assert.match(background.gradient, /radial-gradient/);
  assert.equal(background.color, "rgba(0, 0, 0, 0)");
  assert.equal(background.image, "none");
  return background;
}

test("Glass UI 应用布局在容器内收起侧栏、切换分组，窄屏抽屉可返回原焦点", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-app-shell", {
    fixtures: new Map(),
    viewport: { width: 1440, height: 900 },
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  const shell = p.locator(".g2-app-shell");
  const menu = shell.getByRole("navigation", { name: "管理端导航" });
  await menu.waitFor();
  assert.equal((await shell.locator(".g2-side-menu").boundingBox()).width, 184);
  const current = menu.locator('[aria-current="page"]');
  assert.equal(
    await current.evaluate(
      (item) => getComputedStyle(item, "::before").content,
    ),
    "none",
    "侧栏当前项左侧不显示装饰竖线",
  );
  assert.equal((await shell.locator(".g2-top-bar").boundingBox()).height, 46);
  assert.equal(await shell.locator(".g2-media").count(), 5);
  await captureUi(p, "glass-ui-layout");
  await shell
    .locator(".g2-side-footer")
    .getByRole("button", { name: "收起侧栏" })
    .click();
  assert.equal((await shell.locator(".g2-side-menu").boundingBox()).width, 60);
  const actors = menu.getByRole("button", { name: /演员资料/ });
  await actors.focus();
  await p.getByRole("tooltip").filter({ hasText: "演员资料" }).waitFor();
  await actors.press("Enter");
  assert.equal(await actors.getAttribute("aria-current"), "page");
  await shell.getByRole("searchbox").fill("林屿");
  assert.equal(await shell.locator(".g2-actor").count(), 1);
  await p.getByRole("button", { name: "窄屏预览" }).click();
  const trigger = shell.getByRole("button", { name: "打开侧栏" });
  const drawer = p.getByRole("dialog", { name: "管理端导航" });
  await trigger.click();
  await drawer.waitFor();
  await p.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  await p.waitForFunction(
    () => document.activeElement?.getAttribute("aria-label") === "打开侧栏",
  );
  await trigger.click();
  await drawer.getByRole("button", { name: /我的收藏/ }).click();
  await drawer.waitFor({ state: "hidden" });
  assert.equal(await shell.getByRole("searchbox").inputValue(), "");
  assert.equal(await shell.locator(".g2-media").count(), 1);
  await p.getByRole("button", { name: "自适应" }).click();
  await shell
    .locator(".g2-side-footer")
    .getByRole("button", { name: "展开侧栏" })
    .click();
  await menu.getByRole("button", { name: /影片资料库/ }).click();
  await setGlassPreviewMode(p, "浅色");
  const background = await layoutBackground(p);
  await p.getByRole("link", { name: "独立预览" }).click();
  await p
    .locator('.layout-stage[data-standalone="true"] .g2-media')
    .first()
    .waitFor();
  assert.deepEqual(await layoutBackground(p), background);
  await captureUi(p, "glass-ui-layout-admin");
  await p.getByRole("button", { name: "设置预览外观" }).click();
  const appearance = p.getByRole("dialog", { name: "预览外观" });
  await appearance.getByRole("radio", { name: "深色" }).check();
  await appearance.getByRole("button", { name: "天青" }).click();
  await p.keyboard.press("Escape");
  await appearance.waitFor({ state: "hidden" });
  assert.equal(
    await p.locator("html").getAttribute("data-vx-appearance"),
    "dark",
  );
  await p.getByRole("link", { name: "返回组件库" }).click();
  await p
    .getByRole("heading", { name: "AppShell 应用框架", level: 1 })
    .waitFor();
});

test("Glass UI 应用布局在观看端移动主导航，侧边菜单和顶部栏可独立查看", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-app-shell", {
    fixtures: new Map(),
    viewport: { width: 1440, height: 900 },
  });
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.getByRole("radio", { name: "观看端" }).check();
  const nav = p.getByRole("navigation", { name: "观看端导航" });
  await p.locator(".g2-top-bar .layout-nav").waitFor();
  await p.keyboard.press("Control+k");
  await p.locator('.glass-preview-rail input[type="search"]:focus').waitFor();
  async function checkViewerEdges(gutter, gap) {
    assert.equal(
      await p
        .locator(".g2-top-bar")
        .evaluate((bar) => getComputedStyle(bar).borderBottomWidth),
      "0px",
    );
    const [bar, brand, links, actions, content] = await Promise.all(
      [
        p.locator(".g2-top-bar"),
        p.locator(".layout-brand"),
        nav,
        p.locator(".g2-bar-actions"),
        p.locator(".g2-player, .layout-grid").first(),
      ].map((item) => item.boundingBox()),
    );
    const left = bar.x + gutter;
    const right = bar.x + bar.width - gutter;
    assert.ok(Math.abs(brand.x - left) < 1);
    assert.ok(Math.abs(links.x - brand.x - brand.width - gap) < 1);
    assert.ok(Math.abs(actions.x + actions.width - right) < 1);
    assert.ok(Math.abs(content.x - left) < 1);
    assert.ok(Math.abs(content.x + content.width - right) < 1);
  }
  await checkViewerEdges(20, 14);
  const background = await layoutBackground(p);
  await p.getByRole("link", { name: "独立预览" }).click();
  await p.locator('.layout-stage[data-standalone="true"] .g2-player').waitFor();
  await checkViewerEdges(38, 24);
  assert.deepEqual(await layoutBackground(p), background);
  assert.equal((await p.locator(".g2-top-bar").boundingBox()).height, 56);
  await captureUi(p, "glass-ui-layout-viewer");
  const hero = await p.locator(".g2-player").boundingBox();
  const lastCard = await p.locator(".g2-media").last().boundingBox();
  assert.ok(Math.abs(hero.x + hero.width - lastCard.x - lastCard.width) < 1);
  await p.setViewportSize({ width: 1920, height: 1080 });
  await checkViewerEdges(278, 24);
  await captureUi(p, "glass-ui-layout-viewer-wide");
  const library = nav.getByRole("button", { name: "片库" });
  await library.hover();
  assert.equal(
    await library.evaluate((node) => getComputedStyle(node).backgroundColor),
    "rgba(0, 0, 0, 0)",
  );
  await nav.evaluate((node) => {
    node.addEventListener("transitionend", (event) => {
      if (
        event.pseudoElement === "::after" &&
        event.propertyName === "transform"
      )
        window.underlineMoved = true;
    });
  });
  await library.click();
  await p.waitForFunction(() => window.underlineMoved);
  await checkViewerEdges(278, 24);
  await p.setViewportSize({ width: 1180, height: 820 });
  await checkViewerEdges(20, 14);
  await nav.getByRole("button", { name: "收藏" }).click();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".g2-app-dock .layout-nav").waitFor();
  assert.equal(
    await nav.evaluate((node) => getComputedStyle(node, "::after").content),
    "none",
  );
  assert.equal(await nav.locator("[aria-current]").innerText(), "收藏");
  assert.equal(await p.locator(".g2-media").count(), 1);
  await nav.getByRole("button", { name: "发现" }).click();
  await p.locator(".g2-player").waitFor();
  assert.equal((await p.locator(".g2-player").boundingBox()).x, 12);
  await captureUi(p, "glass-ui-layout-phone");
  await p.getByRole("link", { name: "返回组件库" }).click();
  await p.locator(".g2-app-shell").waitFor();
  await p.getByRole("main").getByRole("link", { name: "侧边菜单" }).click();
  await p
    .getByRole("navigation", { name: "收起菜单" })
    .getByRole("button", { name: /演员资料/ })
    .click();
  assert.match(
    await p
      .getByRole("navigation", { name: "展开菜单" })
      .locator("[aria-current]")
      .innerText(),
    /演员资料/,
  );
  await p.getByRole("button", { name: "打开目录" }).click();
  await p
    .getByRole("dialog")
    .getByRole("link", { name: /TopBar/ })
    .click();
  await p.locator(".layout-stage .g2-top-bar").waitFor();
  await p.getByRole("radio", { name: "观看端" }).check();
  await nav.getByRole("button", { name: "片库" }).click();
  assert.equal(await nav.locator("[aria-current]").innerText(), "片库");
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.setViewportSize({ width: 1440, height: 900 });
  await checkViewerEdges(20, 14);
});

test("Glass UI 应用布局用下划线标记当前页，顶栏搜索可进入影片、演员和系列", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#layout-viewer", {
    fixtures: new Map(),
    viewport: { width: 1440, height: 900 },
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const nav = p.locator(".g2-top-bar .layout-nav");
  const current = nav.locator("[aria-current=page]");
  for (const name of ["发现", "收藏", "片库"]) {
    await button(name).click();
    assert.equal(await current.innerText(), name);
    const line = await nav.evaluate((node) => {
      const style = getComputedStyle(node, "::after");
      const center =
        node.getBoundingClientRect().x +
        parseFloat(style.left) +
        new DOMMatrix(style.transform).m41 +
        parseFloat(style.width) / 2;
      return {
        center,
        height: style.height,
        duration: style.transitionDuration,
      };
    });
    const tab = await current.boundingBox();
    assert.equal(line.height, "2px");
    assert.equal(line.duration, "0s");
    assert.ok(Math.abs(line.center - tab.x - tab.width / 2) < 1);
  }
  const search = p.getByRole("dialog", { name: "搜索片库" });
  const field = search.getByRole("searchbox");
  await p.keyboard.press("Control+k");
  await field.waitFor();
  await field.and(p.locator(":focus")).waitFor();
  await assertOverlayGlass(search.locator(".glass-dialog-container"));
  await field.fill("夏");
  await captureUi(p, "glass-ui-layout-search");
  await field.press("ArrowDown");
  await p.keyboard.press("Enter");
  const details = p.getByRole("dialog", { name: "盛夏公路" });
  await details.waitFor();
  await p.keyboard.press("Escape");
  await details.waitFor({ state: "hidden" });
  await p.locator(".layout-search-trigger:focus").waitFor();
  await p.keyboard.press("Meta+k");
  await field.fill("不存在的电影");
  await search.getByText("没有匹配的结果").waitFor();
  await button("清除搜索").click();
  assert.equal(await field.inputValue(), "");
  await field.fill("林屿");
  await field.press("Enter");
  await p
    .getByRole("dialog", { name: "林屿" })
    .getByRole("button", { name: "云海之上" })
    .waitFor();
  await button("关闭").click();
  await button("搜索片库").click();
  await field.fill("在路上");
  await field.press("Enter");
  await button("在路上 · 返回全部").waitFor();
  assert.equal(await search.locator(".glass-search-hit").count(), 2);
  await search.getByRole("button", { name: /雨夜列车/ }).click();
  await button("播放预览").click();
  await p.getByRole("region", { name: "播放器 · 雨夜列车" }).waitFor();
  assert.equal(await current.innerText(), "发现");
  await button("暂停").click();
});

test("Glass UI 应用布局顶栏和播放器共享播放列表，手机可搜索和选片", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#layout-viewer", {
    fixtures: new Map(),
    viewport: { width: 1440, height: 900 },
    hasTouch: true,
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const queue = p.getByRole("dialog", { name: "播放列表" });
  const badge = button("播放列表").locator(".glass-badge-mark");
  assert.equal(await badge.innerText(), "5");
  await button("播放列表").tap();
  await queue.waitFor();
  await assertOverlayGlass(queue);
  assert.equal((await queue.boundingBox()).width, 400);
  assert.equal(
    await button("播放 云海之上").getAttribute("aria-current"),
    "true",
  );
  await queue.getByText("2024 · 剧情").waitFor();
  await captureUi(p, "glass-ui-layout-queue");
  await button("移除 雨夜列车").tap();
  assert.equal(await badge.innerText(), "4");
  await p.keyboard.press("Escape");
  await queue.waitFor({ state: "hidden" });
  await button("播放队列").tap();
  await queue.waitFor();
  assert.equal(await button("播放 雨夜列车").count(), 0);
  await p.keyboard.press("Escape");
  await queue.waitFor({ state: "hidden" });
  await p.setViewportSize({ width: 320, height: 640 });
  await p.locator(".g2-app-dock .layout-nav").waitFor();
  const bar = p.locator(".g2-top-bar");
  assert.ok(await bar.evaluate((node) => node.scrollWidth <= node.clientWidth));
  for (const name of ["搜索片库", "播放列表"]) {
    const box = await button(name).boundingBox();
    assert.ok(box.width >= 44 && box.height >= 44 && box.x + box.width <= 320);
  }
  await button("设置预览外观").tap();
  const appearance = p.getByRole("dialog", { name: "预览外观" });
  await assertGlassMaterial(appearance);
  const box = await appearance.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 320);
  await p.keyboard.press("Escape");
  await appearance.waitFor({ state: "hidden" });
  await button("片库").tap();
  const content = p.locator(".g2-app-content");
  await content.evaluate((node) => node.scrollTo(0, node.scrollHeight));
  await button("搜索片库").tap();
  await p.getByRole("searchbox").fill("雨夜");
  await p
    .getByRole("dialog")
    .getByRole("button", { name: /雨夜列车/ })
    .tap();
  await button("加入播放列表").tap();
  assert.equal(await badge.innerText(), "5");
  await button("关闭").tap();
  await button("播放列表").tap();
  await button("播放 雨夜列车").tap();
  await queue.waitFor({ state: "hidden" });
  await p.getByRole("region", { name: "播放器 · 雨夜列车" }).waitFor();
  assert.equal(await content.evaluate((node) => node.scrollTop), 0);
  await button("暂停").tap();
  await button("播放列表").tap();
  const remove = queue.getByRole("button", { name: /^移除/ });
  for (let i = 0; i < 5; i++) await remove.first().tap();
  await queue.getByText("播放列表为空").waitFor();
  assert.equal(await badge.count(), 0);
});

test("播放列表在窄屏从底部打开，长列表单独滚动，移除末项后仍可键盘关闭", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#layout-viewer", {
    fixtures: new Map(),
    viewport: { width: 320, height: 320 },
    hasTouch: true,
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  const trigger = p.getByRole("button", { name: "播放列表", exact: true });
  await trigger.tap();
  const queue = p.getByRole("dialog", { name: "播放列表" });
  await assertOverlayGlass(queue);
  const box = await queue.boundingBox();
  assert.equal(box.width, 320);
  assert.equal(Math.round(box.y + box.height), 320);
  assert.ok(box.height <= 320 * 0.92);
  const close = queue.getByRole("button", { name: "关闭" });
  const header = await close.boundingBox();
  assert.ok(header.width >= 44 && header.height >= 44);
  const body = queue.locator(".glass-drawer-body");
  await assertOverlayHeading(queue, false);
  assert.deepEqual(
    await queue
      .locator(".glass-queue-play:not([aria-current])")
      .first()
      .evaluate((el) => {
        const style = getComputedStyle(el);
        return [style.backgroundColor, style.borderTopColor];
      }),
    ["rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0)"],
  );
  const remove = queue.getByRole("button", { name: /^移除 / });
  await remove.last().scrollIntoViewIfNeeded();
  await queue.locator(".glass-drawer-body[data-scrolled]").waitFor();
  await assertOverlayHeading(queue, true);
  assert.ok(
    await body.evaluate(
      (el) => el.scrollTop > 0 && el.scrollWidth <= el.clientWidth,
    ),
  );
  assert.deepEqual(await close.boundingBox(), header);
  await remove.last().tap();
  await remove.last().and(p.locator(":focus")).waitFor();
  await p.keyboard.press("Escape");
  await queue.waitFor({ state: "hidden" });
  await trigger.and(p.locator(":focus")).waitFor();
});

test("Glass UI 应用布局在小屏幕可触摸操作，滚动内容时保留顶栏", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#layout-admin", {
    fixtures: new Map(),
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const trigger = p.getByRole("button", { name: "打开侧栏" });
  await trigger.waitFor();
  await captureUi(p, "glass-ui-layout-admin-phone");
  await trigger.tap();
  const drawer = p.getByRole("dialog", { name: "管理端导航" });
  await drawer.getByRole("button", { name: /演员资料/ }).waitFor();
  await p.waitForFunction(() => {
    const frame = document.querySelector(".glass-drawer-content-wrapper");
    return (
      frame?.getBoundingClientRect().x === 0 && !frame.getAnimations().length
    );
  });
  assert.equal((await drawer.boundingBox()).width, 390);
  await captureUi(p, "glass-ui-layout-drawer");
  await drawer.getByRole("button", { name: /影片资料库/ }).tap();
  await drawer.waitFor({ state: "hidden" });
  await p.setViewportSize({ width: 320, height: 600 });
  const bar = p.locator(".g2-top-bar");
  const panel = p.locator(".g2-app-content");
  await panel.evaluate((node) => {
    node.scrollTop = node.scrollHeight;
  });
  assert.ok(await panel.evaluate((node) => node.scrollTop > 0));
  assert.equal((await bar.boundingBox()).y, 0);
  await p.getByRole("searchbox").fill("云海");
  await p.getByRole("button", { name: "清空搜索" }).tap();
  for (const area of [bar, panel]) {
    assert.ok(
      await area.evaluate((node) => node.scrollWidth <= node.clientWidth),
    );
  }
});

test("Glass UI 独立入口支持搜索、材质调整和主题隔离", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html", {
    fixtures: new Map(),
    viewport: { width: 1440, height: 900 },
  });
  await p.getByRole("heading", { name: "组件总览" }).waitFor();
  await captureUi(p, "glass-ui-dark");
  await p.getByRole("button", { name: "天青" }).click();
  await setGlassPreviewMode(p, "浅色");
  await p.reload();
  assert.deepEqual(
    await p.evaluate(() => [
      document.documentElement.dataset.vxAppearance,
      localStorage.getItem("video-x-glass-ui-v2-theme"),
      localStorage.getItem("video-x-glass-ui-theme"),
      localStorage.getItem("video-x-admin-theme"),
    ]),
    ["light", "azure", null, null],
  );
  const search = p.getByRole("searchbox", { name: "搜索组件和区块" });
  await search.fill("Modal");
  await search.press("Enter");
  await p.getByRole("table", { name: "Modal 属性" }).waitFor();
  await p.getByRole("link", { name: "玻璃材质" }).click();
  const surfaces = p.locator(".lab-presets [data-glass-material]");
  await surfaces.first().waitFor();
  assert.equal(await surfaces.count(), 4);
  const sample = p.locator(".lab-sample");
  const blur = () =>
    sample.evaluate((node) => getComputedStyle(node).backdropFilter);
  assert.match(await blur(), /blur\(24px\)/);
  const button = (name) => p.getByRole("button", { name, exact: true });
  await p.getByRole("slider", { name: "模糊" }).press("ArrowRight");
  assert.match(await blur(), /blur\(25px\)/);
  await button("对照默认").click();
  assert.match(await blur(), /blur\(24px\)/);
  const blurSlider = p.getByRole("slider", { name: "模糊" });
  assert.equal(await blurSlider.getAttribute("aria-valuenow"), "24");
  assert.ok(await blurSlider.isDisabled());
  await button("返回调整").click();
  assert.match(await blur(), /blur\(25px\)/);
  assert.equal(await blurSlider.getAttribute("aria-valuenow"), "25");
  await button("雨夜列车").click();
  await sample.getByRole("heading", { name: "雨夜列车" }).waitFor();
  await button("凝霜").click();
  assert.match(await blur(), /blur\(32px\)/);
  await p.getByRole("slider", { name: "底色不透明度" }).press("ArrowLeft");
  assert.match(
    await p.locator(".lab-snippet").innerText(),
    /tintOpacity=\{81\}/,
  );
  await button("磨砂").click();
  assert.match(await blur(), /blur\(25px\)/);
  await button("还原默认").click();
  assert.match(await blur(), /blur\(24px\)/);
  await button("凝霜").click();
  assert.equal(
    await sample.evaluate((el) =>
      getComputedStyle(el).getPropertyValue("--g2-opacity").trim(),
    ),
    "81%",
  );
  const session = await p.context().newCDPSession(p);
  await session.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  assert.equal(await blur(), "none");
  assert.ok(
    await surfaces.evaluateAll((nodes) =>
      nodes.every((node) =>
        getComputedStyle(node).backgroundColor.startsWith("rgb("),
      ),
    ),
  );
});

test("Glass UI 播放器保留各片进度、倍速和音量，全屏退出后恢复焦点", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#player", {
    fixtures: new Map(),
  });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const slider = (name) => p.getByRole("slider", { name });
  await button("前进 10 秒").click();
  assert.equal(await slider("播放进度").inputValue(), "2646");
  await button("后退 10 秒").click();
  await slider("播放进度").press("ArrowLeft");
  assert.equal(await slider("播放进度").inputValue(), "2635");
  await button("播放").click();
  await p.waitForFunction(
    () =>
      document.querySelector('[aria-label="播放进度"]').valueAsNumber >= 2636,
  );
  await button("暂停").click();
  const last = Number(await slider("播放进度").inputValue());
  await button("静音").click();
  await button("恢复音量").click();
  assert.equal(await slider("音量").inputValue(), "72");
  await button("切换倍速，当前 1.0 倍").click();
  await button("字幕").click();
  await p.getByText("翻过这道山脊，就能看见日出。").waitFor();
  await button("全屏").click();
  await p.getByRole("dialog", { name: "全屏播放预览" }).waitFor();
  await p.keyboard.press("Escape");
  await p.locator('button[aria-label="全屏"]:focus').waitFor();
  for (const title of ["雨夜列车", "云海之上"]) {
    await button("播放队列").click();
    await p
      .getByRole("dialog")
      .getByRole("button", { name: "播放 " + title, exact: true })
      .click();
    await button("暂停").click();
    await button("切换倍速，当前 1.25 倍").waitFor();
    assert.equal(await slider("音量").inputValue(), "72");
    const value = Number(await slider("播放进度").inputValue());
    assert.ok(
      title === "雨夜列车" ? value < 5 : value >= last && value < last + 5,
    );
  }
});

test("Glass UI 画面快捷键、悬停时间与跨页进度互不干扰", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#player", {
    fixtures: new Map(),
    viewport: { width: 1280, height: 830 },
  });
  const picture = p.getByRole("button", { name: "在画面上播放" });
  const timeline = p.getByRole("slider", { name: "播放进度" });
  await picture.press("ArrowRight");
  assert.equal(await timeline.inputValue(), "2646");
  await timeline.press("ArrowLeft");
  assert.equal(await timeline.inputValue(), "2645");
  await timeline.hover({ position: { x: 2, y: 14 } });
  await p.locator(".g2-target").filter({ hasText: "00:00:00" }).waitFor();
  assert.equal(await timeline.inputValue(), "2645");
  await p.getByRole("slider", { name: "音量" }).press("ArrowLeft");
  await picture.press("m");
  assert.equal(await p.getByRole("slider", { name: "音量" }).inputValue(), "0");
  await picture.press("c");
  await p.getByText("翻过这道山脊，就能看见日出。").waitFor();
  await picture.press("f");
  const modal = p.getByRole("dialog", { name: "全屏播放预览" });
  await modal.locator(".g2-open:focus").waitFor();
  await p.keyboard.press("m");
  assert.equal(
    await modal.getByRole("slider", { name: "音量" }).inputValue(),
    "71",
  );
  await p.keyboard.press("Space");
  await modal.getByRole("button", { name: "暂停", exact: true }).waitFor();
  await p.keyboard.press("f");
  await modal.waitFor({ state: "hidden" });
  await p.getByRole("button", { name: "在画面上暂停" }).click();
  const position = await timeline.inputValue();
  await p.getByRole("link", { name: "家庭影院" }).click();
  await p.getByRole("heading", { name: "家庭影院" }).waitFor();
  assert.equal(await timeline.inputValue(), position);
});

test("Glass UI 触屏详情弹窗和操作区完整可见，关闭后返回卡片", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#cinema", {
    fixtures: new Map(),
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const entry = p.getByRole("button", { name: "查看雨夜列车" });
  for (const [width, height] of [
    [390, 844],
    [320, 650],
  ]) {
    await p.setViewportSize({ width, height });
    await p.getByRole("button", { name: "静音", exact: true }).waitFor();
    await entry.tap();
    const modal = p.getByRole("dialog", { name: "雨夜列车" });
    const close = modal.getByRole("button", { name: "关闭" });
    const like = modal.getByRole("button", { name: "加入收藏" });
    await like.waitFor();
    for (const target of [
      modal,
      close,
      like,
      modal.getByRole("button", { name: "播放预览" }),
    ]) {
      const box = await target.boundingBox();
      assert.ok(
        box &&
          box.x >= 0 &&
          box.x + box.width <= width &&
          box.y >= 0 &&
          box.y + box.height <= height,
        JSON.stringify({ width, height, box }),
      );
    }
    await close.tap();
    await p.locator('[aria-label="查看雨夜列车"]:focus').waitFor();
  }
  await p.setViewportSize({ width: 1130, height: 810 });
  await p.getByRole("link", { name: "组件总览" }).click();
  const box = await p
    .locator('.g2-media[data-variant="landscape"]')
    .first()
    .boundingBox();
  assert.ok(box.width > box.height);
});

test("Glass UI 卡片独立收藏，案例可检索、取消、纠错与保存", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html", {
    fixtures: new Map(),
  });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const favorite = button("收藏雨夜列车");
  await favorite.click();
  assert.equal(await favorite.getAttribute("aria-pressed"), "true");
  assert.equal(await p.getByRole("dialog").count(), 0);
  const entry = button("查看雨夜列车");
  await entry.click();
  await button("播放预览").click();
  await p.getByRole("heading", { name: "家庭影院" }).waitFor();
  await p.getByRole("region", { name: "播放器 · 雨夜列车" }).waitFor();
  await button("暂停").click();
  await p.getByText("已收藏", { exact: true }).click();
  await p.locator(".g2-media").filter({ hasText: "雨夜列车" }).waitFor();
  await button("查看夏川澪").click();
  await p.getByRole("dialog").getByText("盛夏公路").click();
  await p.getByRole("dialog", { name: "盛夏公路" }).waitFor();
  await p.keyboard.press("Escape");
  await p.getByRole("link", { name: "资料管理" }).click();
  await p.getByText("列表", { exact: true }).click();
  await p.getByRole("table").waitFor();
  const search = p.getByRole("searchbox", { name: "搜索资料" });
  await search.fill("无此记录");
  await button("清除搜索").click();
  const edit = button("编辑雨夜列车");
  await edit.click();
  const field = p.getByRole("textbox", { name: "片名" });
  await field.fill(" ");
  assert.ok(await button("保存").isDisabled());
  await button("取消").click();
  await p.locator('[aria-label="编辑雨夜列车"]:focus').waitFor();
  await search.fill("雨夜");
  await edit.click();
  assert.equal(await field.inputValue(), "雨夜列车");
  await field.fill("夜班列车");
  await button("保存").click();
  await p
    .getByRole("status")
    .filter({ hasText: "已保存「夜班列车」" })
    .waitFor();
  const reveal = button("查看新名称");
  await reveal.waitFor();
  assert.equal(await search.inputValue(), "雨夜");
  assert.ok(await reveal.evaluate((node) => node.matches(":focus")));
  await p.keyboard.press("Enter");
  await button("编辑夜班列车").waitFor();
  assert.ok(await search.evaluate((node) => node.matches(":focus")));
  await p.getByText("演员", { exact: true }).click();
  await button("编辑林屿").click();
  await p.getByRole("textbox", { name: "姓名" }).fill("林海");
  await button("保存").click();
  await button("编辑林海").waitFor();
  await p.reload();
  await edit.waitFor();
});

test("Glass UI 触屏目录和卡片在窄屏可操作，长片名与缺图不挤出页面", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html", {
    fixtures: new Map(),
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  async function fits() {
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await p.getByRole("button", { name: "全屏" }).waitFor();
  await fits();
  await captureUi(p, "glass-ui-mobile");
  await p.getByText("管理端", { exact: true }).tap();
  await p.getByRole("button", { name: "编辑雨夜列车" }).waitFor();
  await p.getByRole("button", { name: "打开目录" }).tap();
  await p
    .getByRole("dialog")
    .getByRole("link", { name: "影视卡片", exact: true })
    .tap();
  await p.getByRole("heading", { name: "缺图与长片名" }).waitFor();
  await fits();
  await p.setViewportSize({ width: 320, height: 650 });
  await fits();
  await p.getByRole("button", { name: /查看穿越冰川/ }).click();
  await p.getByRole("dialog", { name: /穿越冰川/ }).waitFor();
  await fits();
  await p.keyboard.press("Escape");
  await p.getByRole("button", { name: "打开目录" }).tap();
  await p.getByRole("dialog").getByRole("link", { name: "演员卡片" }).tap();
  await p.locator('.g2-actor[data-variant="portrait"]').first().waitFor();
  await fits();
});

const controlHighlight = "rgba(255, 255, 255, 0.19) 0px 1px 1px 0px inset";

test("Glass UI 按钮可切换贴顶高光，尺寸不变，禁用时恢复默认样式", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-button", {
    fixtures: new Map(),
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  const current = p.getByRole("group", { name: "默认样式" });
  const custom = p.getByRole("group", { name: "自定义高光" });
  const toggle = p.getByRole("switch", { name: "显示高光" });
  const disabled = p.getByRole("checkbox", { name: "模拟禁用" });
  const paint = (group, name) =>
    group.getByRole("button", { name, exact: true }).evaluate((el) => {
      const style = getComputedStyle(el);
      const edge = getComputedStyle(el, "::after");
      const { width, height } = el.getBoundingClientRect();
      return {
        width,
        height,
        background: style.backgroundColor,
        color: style.color,
        border: style.borderColor,
        shadow: style.boxShadow,
        highlight: edge.boxShadow,
        offset: edge.top,
      };
    });
  for (const mode of ["深色", "浅色"]) {
    await setGlassPreviewMode(p, mode);
    for (const name of ["主按钮", "次要按钮"]) {
      const baseline = await paint(current, name);
      assert.equal(baseline.highlight, "none");
      assert.deepEqual(await paint(custom, name), {
        ...baseline,
        border: "rgba(0, 0, 0, 0)",
        shadow: "none",
        highlight: controlHighlight,
        offset: "-1px",
      });
      await toggle.click();
      assert.deepEqual(await paint(custom, name), {
        ...baseline,
        shadow: "none",
      });
      await toggle.click();
    }
    await disabled.check();
    for (const name of ["主按钮", "次要按钮"]) {
      assert.deepEqual(await paint(custom, name), await paint(current, name));
    }
    await disabled.uncheck();
  }
});

test("Glass UI 顶栏以胶囊和色点切换外观及密度，并保存外观", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-button", {
    viewport: { width: 1440, height: 900 },
    fixtures: new Map(),
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  const header = p.getByRole("banner");
  const colors = header.getByRole("group", { name: "主题色" });
  const azure = colors.getByRole("button", { name: "天青", exact: true });
  const background = header.getByRole("radiogroup", { name: "背景模式" });
  const dark = background.getByRole("radio", { name: "深色", exact: true });
  const light = background.getByRole("radio", { name: "浅色", exact: true });
  const density = header.getByRole("radiogroup", { name: "密度" });
  const standard = density.getByRole("radio", { name: "标准", exact: true });
  const accent = () =>
    p
      .locator("html")
      .evaluate((node) =>
        getComputedStyle(node).getPropertyValue("--accent").trim(),
      );

  await p
    .getByRole("heading", { name: "API", exact: true })
    .scrollIntoViewIfNeeded();
  assert.ok((await p.evaluate(() => scrollY)) > 0);
  assert.ok((await header.boundingBox()).y < 100);
  await assertPreviewHeader(header);
  assert.equal(await colors.getByRole("button").count(), 6);
  await azure.press("Space");
  assert.equal(await azure.getAttribute("aria-pressed"), "true");
  assert.equal(await accent(), "#6fa8ff");
  await dark.press("ArrowRight");
  assert.ok(await light.isChecked());
  assert.ok(await density.getByRole("radio", { name: "紧凑" }).isChecked());
  await assertPreviewHeader(header, true);
  assert.equal(await accent(), "#255aa7");
  await standard.check();
  assert.equal(
    await p.locator("html").getAttribute("data-vx-density"),
    "standard",
  );

  const pillStyle = (option) =>
    option.evaluate((node) => {
      const pill = getComputedStyle(node.closest("label"));
      return [pill.borderRadius, pill.backgroundColor, pill.borderTopColor];
    });
  const selectedPill = await pillStyle(light);
  assert.equal(selectedPill[0], "999px");
  assert.deepEqual(await pillStyle(standard), selectedPill);
  assert.notEqual((await pillStyle(dark))[1], selectedPill[1]);
  assert.deepEqual(
    await azure.evaluate((node) => {
      const style = getComputedStyle(node);
      return [
        style.width,
        style.height,
        style.borderRadius,
        style.outlineWidth,
      ];
    }),
    ["16px", "16px", "50%", "2px"],
  );

  await p
    .getByRole("navigation", { name: "组件与场景" })
    .getByRole("link", { name: "全部组件" })
    .click();
  await p.getByRole("heading", { name: "组件目录", exact: true }).waitFor();
  assert.equal(await accent(), "#255aa7");
  assert.equal(
    await p.locator("html").getAttribute("data-vx-appearance"),
    "light",
  );
  assert.equal(
    await p.locator("html").getAttribute("data-vx-density"),
    "standard",
  );

  await p.setViewportSize({ width: 320, height: 844 });
  await p.reload();
  assert.ok(await light.isChecked());
  assert.equal(await azure.getAttribute("aria-pressed"), "true");
  const dots = await colors.boundingBox();
  assert.ok(dots.x >= 0 && dots.x + dots.width <= 320);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
});

test("Glass UI 独立预览使用共享主题、密度、焦点与玻璃 Token", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#color", {
    viewport: { width: 1440, height: 900 },
    fixtures: new Map(),
  });
  const heading = p.getByRole("heading", { name: "令牌与材质" });
  await heading.waitFor();
  await assertPreviewHeader(p.getByRole("banner"));
  const colors = p.locator(".glass-preview-colors li");
  assert.equal(await colors.count(), 10);
  const bodySample = p.locator("p").filter({ hasText: "正文 · 13 px" });
  assert.equal(
    await bodySample.evaluate((node) => getComputedStyle(node).fontSize),
    "13px",
  );
  const field = p.getByRole("textbox", { name: "片名" });
  assert.equal(
    await field.evaluate((node) => getComputedStyle(node).height),
    "32px",
  );
  await captureUi(p, "glass-ui-foundation-dark", { fullPage: true });

  await setGlassPreviewMode(p, "浅色");
  await assertPreviewHeader(p.getByRole("banner"), true);
  const palette = p.getByRole("group", { name: "主色" });
  assert.equal(await palette.getByRole("radio").count(), 6);
  const accent = palette.getByRole("radio", { name: "翡翠" });
  await accent.check();
  const emphasis = colors.filter({ hasText: "--accent" }).locator("span");
  assert.equal(
    await emphasis.evaluate((node) => getComputedStyle(node).backgroundColor),
    "rgb(18, 105, 81)",
  );
  await p.getByRole("radio", { name: "标准" }).check();
  assert.equal(
    await field.evaluate((node) => getComputedStyle(node).height),
    "44px",
  );
  assert.equal(
    await field.evaluate((node) => getComputedStyle(node).borderTopColor),
    "rgba(36, 46, 67, 0.2)",
  );
  await accent.focus();
  await p.keyboard.press("Tab");
  assert.deepEqual(
    await field.evaluate((node) => {
      const style = getComputedStyle(node);
      return [
        document.activeElement === node,
        style.borderTopWidth,
        style.borderTopColor,
        style.boxShadow,
      ];
    }),
    [true, "1px", "rgb(18, 105, 81)", "none"],
  );
  await heading.click();
  await captureUi(p, "glass-ui-foundation-light", { fullPage: true });
  await p.reload();
  await heading.waitFor();
  assert.equal(
    await p.locator("html").getAttribute("data-vx-appearance"),
    "light",
  );
  assert.ok(await accent.isChecked());

  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  await assertGlassMaterial(
    p.getByRole("banner"),
    "rgb(255, 255, 255)",
    "none",
  );
  await cdp.send("Emulation.setEmulatedMedia", { features: [] });
  await p.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  await p.getByRole("button", { name: "打开目录" }).click();
  await p
    .getByRole("dialog")
    .getByRole("link", { name: "玻璃材质", exact: true })
    .click();
  await p.getByRole("table", { name: "GlassSurface 属性" }).waitFor();
  assert.ok(p.url().endsWith("#materials"));
  await captureUi(p, "glass-ui-foundation-mobile");
});

test("Glass UI 侧栏按静态分类平铺组件入口，每个组件都有独立的示例与 API 页面", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#components-general", {
    viewport: { width: 1440, height: 900 },
    fixtures: new Map(),
  });
  await p.getByRole("heading", { name: "Button 按钮", exact: true }).waitFor();
  assert.ok(p.url().endsWith("#component-button"));
  const navigation = p.getByRole("navigation", { name: "组件与场景" });
  const current = navigation.getByRole("link", {
    name: "Button 按钮",
    exact: true,
  });
  assert.equal(await current.getAttribute("aria-current"), "page");
  for (const label of [
    "通用",
    "布局",
    "导航",
    "数据录入",
    "数据展示",
    "反馈",
    "其他",
  ]) {
    assert.ok(
      await navigation
        .getByRole("group", { name: label, exact: true })
        .getByRole("link")
        .count(),
    );
  }
  assert.equal(await navigation.locator("details").count(), 0);
  await p.getByRole("heading", { name: "按钮类型", exact: true }).waitFor();
  await p.getByRole("heading", { name: "加载与禁用", exact: true }).waitFor();
  const blocked = p.getByRole("group", { name: "发布所选" });
  await blocked.focus();
  await p.getByRole("tooltip").getByText("请先选择草稿").waitFor();

  await navigation.getByRole("link", { name: "全部组件", exact: true }).click();
  const main = p.getByRole("main");
  await main.getByRole("heading", { name: "组件目录" }).waitFor();
  await p.getByRole("tooltip").waitFor({ state: "hidden" });
  const entries = await main
    .locator('a[href^="#component-"]')
    .evaluateAll((links) =>
      links.map((link) => [
        link.getAttribute("href"),
        link.querySelector("strong").textContent,
      ]),
    );
  assert.equal(entries.length, 49);
  assert.equal(new Set(entries.map(([href]) => href)).size, entries.length);
  assert.deepEqual(
    await navigation
      .locator('a[href^="#component-"]')
      .evaluateAll((links) =>
        links.map((link) => link.getAttribute("href")).sort(),
      ),
    entries.map(([href]) => href).sort(),
  );
  assert.equal(await main.getByRole("button", { name: "保存资料" }).count(), 0);
  await main.getByRole("searchbox", { name: "搜索组件" }).fill("主操作");
  assert.equal(await main.locator('a[href^="#component-"]').count(), 1);
  await main.getByRole("link", { name: /Button 按钮/ }).click();
  await p.getByRole("table", { name: "Button 属性" }).waitFor();

  for (const [href, title] of entries) {
    await p.evaluate((target) => {
      location.hash = target;
    }, href);
    await main
      .getByRole("heading", { level: 1, name: title, exact: true })
      .waitFor();
    await main
      .getByRole("table", { name: title.split(" ")[0] + " 属性", exact: true })
      .waitFor();
    const layout = [
      "#component-app-shell",
      "#component-side-menu",
      "#component-top-bar",
    ].includes(href);
    assert.ok(
      await main
        .locator(layout ? ".studio-usage" : ".glass-doc-example")
        .count(),
      title,
    );
  }

  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await p.getByRole("button", { name: "打开目录" }).click();
  const lastEntry = p.getByRole("dialog").getByRole("link", {
    name: entries.at(-1)[1],
    exact: true,
  });
  assert.equal(await lastEntry.getAttribute("aria-current"), "page");
  assert.equal(
    await lastEntry.evaluate((link) => {
      const { top, bottom } = link.getBoundingClientRect();
      const menu = link.closest("nav").getBoundingClientRect();
      return top >= menu.top && bottom <= menu.bottom && window.scrollY === 0;
    }),
    true,
  );
  await p
    .getByRole("dialog")
    .getByRole("link", { name: "Button 按钮", exact: true })
    .click();
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  await p.getByRole("table", { name: "Button 属性" }).waitFor();
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  await captureUi(p, "glass-ui-component-button-mobile");
});

test("Glass UI Select 统一普通和搜索形态，选项间距与高亮清晰", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-combobox", {
    fixtures: new Map(),
  });
  await p
    .getByRole("heading", { name: "Select 选择器", exact: true })
    .waitFor();
  assert.ok(p.url().endsWith("#component-select"));
  const nav = p.getByRole("navigation", { name: "组件与场景" });
  assert.equal(await nav.getByRole("link", { name: /Combobox/ }).count(), 0);

  const select = p.getByRole("combobox", { name: "选择主分类" });
  const list = p.getByRole("listbox");
  const hovered = list.getByRole("option", { name: "动画" });
  const selected = list.getByRole("option", { name: "剧情" });
  for (const [theme, key] of [
    ["浅色", "light"],
    ["深色", "dark"],
  ]) {
    await setGlassPreviewMode(p, theme);
    await select.click();
    await hovered.hover();
    assert.equal(await selected.getAttribute("aria-selected"), "true");
    assert.equal(await hovered.getAttribute("aria-selected"), "false");
    assert.ok(await list.getByRole("option", { name: "归档" }).isDisabled());
    // Check the settled dropdown before measuring its colors and dismissing it.
    await list.evaluate((node) =>
      Promise.allSettled(
        node
          .closest(".glass-select-dropdown")
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished),
      ),
    );
    const [idle, checked, active, disabled] = await list
      .getByRole("option")
      .evaluateAll((options) =>
        options.map((option) => {
          const { top, bottom } = option.getBoundingClientRect();
          return {
            top,
            bottom,
            background: getComputedStyle(option).backgroundColor,
          };
        }),
      );
    assert.equal(checked.top - idle.bottom, 2);
    assert.equal(active.top - checked.bottom, 2);
    assert.equal(disabled.top - active.bottom, 2);
    assert.equal(
      new Set([idle.background, checked.background, active.background]).size,
      3,
    );
    await captureUi(p, "glass-ui-select-spacing-" + key);
    await select.press("Escape");
    await list.waitFor({ state: "hidden" });
    assert.equal(await select.getAttribute("aria-expanded"), "false");
    assert.ok(await select.evaluate((node) => node === document.activeElement));
  }

  const searchable = p.getByRole("combobox", { name: "搜索主分类" });
  await searchable.fill("动画");
  assert.equal(await list.getByRole("option").count(), 1);
  await hovered.waitFor();
  await searchable.press("Enter");
  await list.waitFor({ state: "hidden" });
  await searchable.click();
  assert.equal(await hovered.getAttribute("aria-selected"), "true");
  await searchable.fill("未匹配");
  await list.getByText("没有匹配结果").waitFor();
  assert.ok(
    await searchable.evaluate(
      (input) =>
        getComputedStyle(input).opacity === "1" &&
        getComputedStyle(
          input.parentElement.querySelector(".glass-select-label"),
        ).visibility === "hidden",
    ),
  );
});

test("Glass UI Select 的触发器外观和边框可以独立设置", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-select", {
    fixtures: new Map(),
  });
  const demo = p.locator(".glass-demo-select-variants");
  await demo.waitFor();
  for (const mode of ["浅色", "深色"]) {
    await setGlassPreviewMode(p, mode);
    const styles = await demo.locator(".glass-select").evaluateAll((nodes) =>
      nodes.map((node) => {
        const style = getComputedStyle(node);
        const transparent = "rgba(0, 0, 0, 0)";
        return {
          clear: style.backgroundColor === transparent,
          border:
            style.borderTopWidth !== "0px" &&
            style.borderTopColor !== transparent,
        };
      }),
    );
    assert.deepEqual(styles, [
      { clear: false, border: true },
      { clear: false, border: false },
      { clear: true, border: true },
      { clear: true, border: false },
    ]);
  }
  const select = demo.getByRole("combobox", { name: "简洁版 · 有边框" });
  await select.press("ArrowDown");
  await p.getByRole("listbox").waitFor();
  await select.press("Escape");
  await p.getByRole("listbox").waitFor({ state: "hidden" });
});

test("Glass UI 统一 Button 的图标、外观、原生链接和禁用行为", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-icon-button", {
    viewport: { width: 1280, height: 820 },
    fixtures: new Map(),
  });
  await p.getByRole("heading", { name: "纯图标按钮", exact: true }).waitFor();
  assert.ok(p.url().endsWith("#component-button"));
  await p.evaluate(() => {
    location.hash = "#component-button-link";
  });
  await p.waitForFunction(() => location.hash === "#component-button");

  const icon = p.getByRole("button", { name: "预览", exact: true });
  assert.equal(await icon.getAttribute("data-variant"), "ghost");
  const bounds = await icon.boundingBox();
  assert.equal(bounds.width, bounds.height);
  await icon.hover();
  await p.getByRole("tooltip", { name: "预览", exact: true }).waitFor();
  await icon.click();
  await p.getByRole("status").getByText("已触发预览").waitFor();

  const linkStyle = p.getByRole("button", { name: "抓取资料", exact: true });
  assert.equal(await linkStyle.evaluate((node) => node.tagName), "BUTTON");
  assert.equal(await linkStyle.getAttribute("data-variant"), "link");
  const newTab = p.getByRole("link", { name: "新窗口打开目录", exact: true });
  assert.equal(await newTab.evaluate((node) => node.tagName), "A");
  assert.equal(await newTab.getAttribute("target"), "_blank");
  assert.equal(await newTab.getAttribute("href"), "#components");

  const disabled = p.getByRole("link", { name: "打开发布结果", exact: true });
  assert.ok(await disabled.isDisabled());
  assert.equal(await disabled.getAttribute("href"), null);
  await p.getByRole("group", { name: "打开发布结果", exact: true }).focus();
  await p.getByRole("tooltip", { name: "请先保存资料", exact: true }).waitFor();
  await disabled.dispatchEvent("click");
  assert.ok(p.url().endsWith("#component-button"));

  const scenario = p.getByRole("link", { name: "查看组合场景", exact: true });
  await scenario.click();
  await p
    .getByRole("heading", { name: "组合场景", exact: true, level: 1 })
    .waitFor();
});

test("Glass UI 图标页展示项目全部图标，可搜索并查看用法", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-icon", {
    viewport: { width: 1440, height: 900 },
    fixtures: new Map(),
  });
  await setGlassPreviewMode(p, "浅色");
  const icons = p.getByRole("list", { name: "图标清单" });
  await icons.waitFor();
  const iconCount = 49;
  assert.equal(await icons.getByRole("listitem").count(), iconCount);
  await icons.getByRole("button", { name: "quickEdit", exact: true }).waitFor();
  await icons.getByRole("button", { name: "captions", exact: true }).waitFor();
  await icons.getByRole("button", { name: "trash", exact: true }).waitFor();
  await icons.getByRole("button", { name: "logOut", exact: true }).waitFor();
  await captureUi(p, "glass-ui-component-icon-light");
  const search = p.getByRole("searchbox", { name: "搜索图标" });
  await search.fill("EYE");
  assert.equal(await icons.getByRole("listitem").count(), 2);
  await icons.getByRole("button", { name: "eyeOff", exact: true }).click();
  await p.getByText('<Icon name="eyeOff" />', { exact: true }).waitFor();
  await search.fill("未收录的图标");
  await p.getByText("没有匹配的图标", { exact: true }).waitFor();
  await search.clear();
  assert.equal(await icons.getByRole("listitem").count(), iconCount);
});

test("Glass UI 面板标题与操作区收紧，Modal.confirm 支持取消、确认和异步重试", async (t) => {
  const p = await openPage(
    t,
    "/manage/glass-ui.html#component-confirm-dialog",
    {
      fixtures: new Map(),
    },
  );
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.getByRole("heading", { name: "Modal 弹窗", exact: true }).waitFor();
  assert.ok(p.url().endsWith("#component-modal"));

  const trigger = p.getByRole("button", { name: "移除封面", exact: true });
  await trigger.click();
  const confirm = p.getByRole("dialog", { name: "移除封面" });
  const cancel = confirm.getByRole("button", { name: "取消" });
  await cancel.and(p.locator(":focus")).waitFor();
  await assertOverlayHeading(confirm, false);
  assert.equal(
    (await confirm.locator(".glass-dialog-header").boundingBox()).height,
    50,
  );
  assert.equal(
    await confirm
      .locator(".glass-dialog-body")
      .evaluate((node) => getComputedStyle(node).paddingTop),
    "4px",
  );
  assert.ok(
    (await confirm.locator(".glass-dialog-footer").boundingBox()).height <= 43,
  );
  await p.keyboard.press("Escape");
  await confirm.waitFor({ state: "hidden" });
  await trigger.and(p.locator(":focus")).waitFor();
  assert.equal(await p.getByText("已移除样例封面").count(), 0);
  await trigger.click();
  await confirm.getByRole("button", { name: "移除封面" }).click();
  await confirm.waitFor({ state: "hidden" });
  await p.getByRole("status").getByText("已移除样例封面").waitFor();

  await p.getByRole("button", { name: "重新检测" }).click();
  const asyncDialog = p.getByRole("dialog", { name: "重新检测" });
  const run = asyncDialog.getByRole("button", { name: "开始检测" });
  await run.click();
  await run.and(p.locator(":disabled")).waitFor();
  await asyncDialog
    .getByRole("button", { name: "取消", disabled: true })
    .waitFor();
  await p.keyboard.press("Escape");
  await asyncDialog
    .getByRole("alert")
    .getByText("操作未完成，请重试。")
    .waitFor();
  await run.click();
  await asyncDialog.waitFor({ state: "hidden" });
  await p.getByRole("status").getByText("检测完成").waitFor();

  await trigger.click();
  await confirm.waitFor();
  await p.evaluate(() => {
    location.hash = "#component-card";
  });
  await confirm.waitFor({ state: "hidden" });
  const cardHeader = p
    .locator(".glass-card > header")
    .filter({ hasText: "资料摘要" });
  await cardHeader.waitFor();
  assert.ok((await cardHeader.boundingBox()).height <= 38);
  const exampleHeights = await p
    .locator(".glass-doc-example > header")
    .evaluateAll((headers) =>
      headers.map((header) => header.getBoundingClientRect().height),
    );
  assert.equal(exampleHeights.length, 4);
  const compact = p.locator(".glass-card[data-compact-header]");
  const compactHeader = compact.locator("header");
  assert.equal(
    await compactHeader.evaluate(
      (el) => getComputedStyle(el).borderBottomWidth,
    ),
    "0px",
  );
  assert.equal(
    await compact.evaluate(
      (el) =>
        el.querySelector("h3").getBoundingClientRect().bottom -
        el.querySelector(".glass-card-body").getBoundingClientRect().top,
    ),
    0,
  );
  assert.ok(
    exampleHeights.every((height) => height <= 34),
    JSON.stringify(exampleHeights),
  );
  await p.evaluate(() => {
    location.hash = "#component-drawer";
  });
  await p.getByRole("button", { name: "加入收藏夹" }).click();
  const sheet = p.getByRole("dialog", { name: "加入收藏夹" });
  await sheet.waitFor();
  assert.ok(
    (await sheet.locator(".glass-drawer-heading").boundingBox()).height <= 42,
  );
  assert.equal(
    await sheet
      .locator(".glass-drawer-footer")
      .evaluate((node) => getComputedStyle(node).paddingBlockStart),
    "6px",
  );
});

test("Glass UI 确认弹窗和各方向抽屉共用面板与蒙层，减少透明度时取消模糊", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-modal", {
    fixtures: new Map(),
  });
  const cdp = await p.context().newCDPSession(p);
  for (const [component, name, theme] of [
    ["modal", "移除封面", "浅色"],
    ["drawer", "左侧资料", "深色"],
    ["drawer", "右侧资料", "浅色"],
    ["drawer", "加入收藏夹", "深色"],
  ]) {
    await p.evaluate((id) => {
      location.hash = "#component-" + id;
    }, component);
    await setGlassPreviewMode(p, theme);
    const trigger = p.getByRole("button", { name, exact: true });
    await trigger.click();
    const dialog = p.getByRole("dialog", { name, exact: true });
    const surface =
      component === "modal"
        ? dialog.locator(".glass-dialog-container")
        : dialog;
    await assertOverlayGlass(surface, theme);
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
    });
    await assertOverlayGlass(surface, theme, true);
    await cdp.send("Emulation.setEmulatedMedia", { features: [] });
    await p.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await trigger.and(p.locator(":focus")).waitFor();
  }
});

test("Glass UI 独立的日期、菜单与通知示例可操作", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-date-picker", {
    viewport: { width: 1440, height: 900 },
    fixtures: new Map(),
  });
  const date = p.getByRole("textbox", { name: "上映日期" });
  const field = p.locator(".glass-picker").filter({ has: date });
  const clear = field.getByRole("button", { name: "清除日期" });
  await clear.waitFor();
  assert.equal(await clear.locator("svg").count(), 1);
  await date.click();
  const calendar = p.locator(".glass-picker-dropdown:visible");
  await calendar.waitFor({ state: "visible" });
  await assertGlassMaterial(calendar);
  const fieldBounds = await field.boundingBox();
  const popupBounds = await calendar.boundingBox();
  assert.equal(popupBounds.width, 302);
  assert.ok(fieldBounds.width > popupBounds.width);
  assert.ok(Math.abs(fieldBounds.x - popupBounds.x) <= 1);
  await calendar.locator('td[title="2026-12-12"]').click();
  assert.equal(await date.inputValue(), "2026-12-12");
  await clear.click();
  assert.equal(await date.inputValue(), "");
  assert.equal(await clear.count(), 0);

  const boundedDate = p.getByRole("textbox", { name: "十二月档期" });
  await p
    .locator(".glass-picker")
    .filter({ has: boundedDate })
    .getByRole("button", { name: "清除日期" })
    .press("Enter");
  assert.equal(await boundedDate.inputValue(), "");
  const disabledDate = p.getByRole("textbox", { name: "禁用日期" });
  assert.equal(
    await p
      .locator(".glass-picker")
      .filter({ has: disabledDate })
      .getByRole("button", { name: "清除日期" })
      .count(),
    0,
  );

  await p.setViewportSize({ width: 320, height: 844 });
  await date.click();
  await calendar.waitFor();
  const narrow = await calendar.boundingBox();
  assert.equal(narrow.width, 296);
  assert.ok(narrow.x >= 0 && narrow.x + narrow.width <= 320);
  await date.press("Escape");
  await calendar.waitFor({ state: "hidden" });
  await p.setViewportSize({ width: 1440, height: 900 });

  await p.evaluate(() => {
    location.hash = "#component-dropdown-menu";
  });
  const menuExample = p.locator("article").filter({
    has: p.getByRole("heading", { name: "普通、危险与禁用项", exact: true }),
  });
  const trigger = menuExample.getByRole("button", { name: "打开操作菜单" });
  await trigger.click();
  await p.getByRole("menuitem", { name: "编辑资料" }).click();
  await menuExample.getByRole("status").getByText("编辑资料").waitFor();
  assert.equal(
    await trigger.evaluate((element) => document.activeElement === element),
    true,
  );

  await p.evaluate(() => {
    location.hash = "#component-toast";
  });
  await p.getByRole("button", { name: "显示成功提示" }).click();
  await p.getByText("资料已保存", { exact: true }).waitFor();
  const notice = p.locator(".glass-toast-notice");
  await assertGlassMaterial(notice);
  await assertGlassMaterial(
    notice.locator(".glass-alert"),
    "rgba(0, 0, 0, 0)",
    "none",
  );
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  await assertGlassMaterial(notice, "rgb(10, 13, 19)", "none");
});

test("Glass UI 表格与嵌套卡片共享外层毛玻璃，减少透明度时恢复实底", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-table", {
    viewport: { width: 1440, height: 900 },
    fixtures: new Map(),
  });
  const table = p.getByRole("region", { name: "录入列表示例" });
  const outer = p.getByRole("region", { name: "批次核对" });
  const inner = ["批次摘要", "待核对影片"].map((name) =>
    outer.getByRole("region", { name }),
  );
  const cell = table.locator(".glass-table-row").first().locator("td").nth(1);
  assert.deepEqual(
    await inner[1].evaluate((el) =>
      [
        ...el.querySelectorAll(
          "thead th:first-child, .glass-table-row td:first-child",
        ),
      ].map((node) => getComputedStyle(node).borderBottomWidth),
    ),
    ["0px", "1px", "0px"],
  );
  const checkbox = table.getByRole("checkbox", { name: "选择 潮汐来信" });
  for (const mode of ["深色", "浅色"]) {
    await setGlassPreviewMode(p, mode);
    for (const panel of [outer, table]) {
      assert.equal(
        await panel.evaluate((el) => getComputedStyle(el).backdropFilter),
        "blur(18px) saturate(1.55)",
      );
    }
    for (const panel of inner) {
      await assertGlassMaterial(
        panel,
        mode === "深色"
          ? "rgba(255, 255, 255, 0.06)"
          : "rgba(255, 255, 255, 0.41)",
        "none",
      );
    }
    await assertGlassMaterial(cell, "rgba(0, 0, 0, 0)", "none");
    await checkbox.check();
    const selected = await cell.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    );
    assert.match(selected, /\/ 0\.14\)$/);
    await cell.hover();
    await assertGlassMaterial(cell, selected, "none");
    await checkbox.uncheck();
  }
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  for (const panel of [outer, ...inner, table]) {
    await assertGlassMaterial(panel, "rgb(255, 255, 255)", "none");
  }
});

test("Glass UI 提示在双主题下使用玻璃材质并响应悬浮与焦点", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-table", {
    viewport: { width: 1440, height: 900 },
    fixtures: new Map(),
  });
  const table = p.getByRole("region", { name: "录入列表示例" });
  const preview = table.getByRole("button", { name: "预览 潮汐来信" });
  const tooltip = p.getByRole("tooltip", { name: "预览 潮汐来信" });

  for (const [theme, key] of [
    ["深色", "dark"],
    ["浅色", "light"],
  ]) {
    await setGlassPreviewMode(p, theme);
    await preview.hover();
    await tooltip.waitFor();
    await assertFloatingGlass(tooltip, theme);
    assert.deepEqual(
      await tooltip.evaluate((node) => {
        const style = getComputedStyle(node);
        return [style.borderTopWidth, style.borderRadius, style.paddingInline];
      }),
      ["1px", "9px", "11px"],
    );
    assert.equal(
      await preview.getAttribute("aria-describedby"),
      await tooltip.getAttribute("id"),
    );
    await captureUi(p, "glass-ui-tooltip-" + key);
    await table.getByRole("columnheader", { name: "操作" }).hover();
    await tooltip.waitFor({ state: "hidden" });
  }

  await preview.focus();
  await tooltip.waitFor();
  await p.keyboard.press("Escape");
  await tooltip.waitFor({ state: "hidden" });
  assert.equal(
    await preview.evaluate((node) => node === document.activeElement),
    true,
  );
});

test("Glass UI 弹出层与 Tooltip 从淡入到结束保持锚点位置", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-popover", {
    viewport: { width: 1100, height: 810 },
    fixtures: new Map(),
  });

  for (const [component, label, selector] of [
    ["popover", "视图偏好", ".glass-popover"],
    ["tooltip", "预览", ".glass-tooltip-surface"],
  ]) {
    await p.evaluate((id) => {
      location.hash = "#component-" + id;
    }, component);
    const trigger = p.getByRole("button", { name: label, exact: true });
    await trigger.scrollIntoViewIfNeeded();
    await trigger.evaluate((anchor, selector) => {
      window.popupPositionFrames = null;
      const onFade = (event) => {
        const surface = event.target;
        if (event.propertyName !== "opacity" || !surface.matches(selector))
          return;
        document.removeEventListener("transitionrun", onFade);
        const popup = surface.parentElement;
        const frames = [];
        const readFrame = () => {
          const anchorRect = anchor.getBoundingClientRect();
          const popupRect = popup.getBoundingClientRect();
          return {
            x: popupRect.left - anchorRect.left,
            y: popupRect.top - anchorRect.top,
            top: popupRect.top,
            opacity: Number(getComputedStyle(surface).opacity),
          };
        };
        const sampleFrame = () => {
          frames.push(readFrame());
          if (popup.classList.contains("glass-overlay-motion")) {
            requestAnimationFrame(sampleFrame);
          } else {
            requestAnimationFrame(() => {
              window.popupPositionFrames = [...frames, readFrame()];
            });
          }
        };
        sampleFrame();
      };
      document.addEventListener("transitionrun", onFade);
    }, selector);

    if (component === "popover") {
      const idle = await trigger.boundingBox();
      assert.ok(idle);
      await p.mouse.move(idle.x + idle.width / 2, idle.y + idle.height / 2);
      await p.mouse.down();
      await trigger.evaluate((node) =>
        Promise.all(
          node.getAnimations().map((animation) => animation.finished),
        ),
      );
      const pressed = await trigger.boundingBox();
      await p.mouse.up();
      assert.deepEqual(pressed, idle);
    } else await trigger.hover();
    await p.waitForFunction(() => window.popupPositionFrames);
    const frames = await p.evaluate(() => window.popupPositionFrames);
    const final = frames.at(-1);
    assert.ok(frames.some(({ opacity }) => opacity > 0 && opacity < 1));
    assert.ok(
      frames.every(
        ({ x, y, top }) =>
          Math.abs(x - final.x) <= 0.5 &&
          Math.abs(y - final.y) <= 0.5 &&
          Math.abs(top - final.top) <= 0.5,
      ),
      JSON.stringify(frames),
    );
  }
});

test("Glass UI Tag 支持语义色、移除、紧凑状态和状态圆点", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-tag", {
    fixtures: new Map(),
  });
  for (const [mode, expectedColor] of [
    ["浅色", "rgb(18, 105, 81)"],
    ["深色", "rgb(111, 215, 181)"],
  ]) {
    await setGlassPreviewMode(p, mode);
    const sample = p.locator(".glass-doc-example").filter({
      has: p.getByRole("heading", { name: "语义色标签" }),
    });
    const tones = await sample.locator(".glass-tag").evaluateAll((tags) =>
      tags.map((tag) => {
        const style = getComputedStyle(tag);
        return [tag.dataset.tone, style.color, style.backgroundColor];
      }),
    );
    assert.deepEqual(
      tones.map(([tone]) => tone),
      ["success", "warning", "danger", "accent", "neutral"],
    );
    assert.equal(tones[0][1], expectedColor);
    assert.equal(new Set(tones.map(([, , background]) => background)).size, 5);
  }
  await p.getByRole("button", { name: "移除标签" }).click();
  await p.getByRole("button", { name: "恢复修复版" }).click();
  await p.getByRole("button", { name: "移除标签" }).waitFor();
  const status = p.locator(".glass-doc-example").filter({
    has: p.getByRole("heading", { name: "发布状态与媒体属性" }),
  });
  await status.waitFor();
  assert.equal(
    await status.locator('.glass-tag[data-variant="status"] > i').count(),
    2,
  );
  assert.equal(
    await status.locator('.glass-tag[data-variant="status"]').count(),
    5,
  );
  const states = p
    .locator(".glass-doc-example")
    .filter({ has: p.getByRole("heading", { name: "状态圆点" }) });
  assert.equal(await states.locator(".glass-tag > i").count(), 3);
  assert.equal(await p.locator(".glass-badge").count(), 0);
  await captureUi(p, "glass-ui-tag");
});

test("Glass UI Badge 数字叠在右上角，支持独立计数、红点、清零和上限", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-badge", {
    fixtures: new Map(),
  });
  const main = p.getByRole("main");
  const sample = main
    .locator(".glass-doc-example")
    .filter({ has: p.getByRole("heading", { name: "未读消息" }) });
  const icon = sample.locator(".glass-demo-badge-icon");
  const badge = sample.getByRole("img", { name: "4 条未读消息" });
  await badge.waitFor();
  assert.equal(await badge.innerText(), "4");
  const corner = await badge.boundingBox();
  const anchor = await icon.boundingBox();
  assert.equal(corner.width, corner.height);
  assert.equal(corner.x + corner.width / 2, anchor.x + anchor.width);
  assert.equal(corner.y + corner.height / 2, anchor.y);
  assert.equal(
    await badge.evaluate((el) => getComputedStyle(el).pointerEvents),
    "none",
  );
  const marks = main.locator(".glass-demo-badge-counts .glass-badge-mark");
  assert.deepEqual(await marks.allTextContents(), [
    "0",
    "4",
    "24",
    "9+",
    "99+",
  ]);
  assert.equal(await marks.last().getAttribute("aria-label"), "128");
  const dot = main.getByRole("img", { name: "有新消息" });
  assert.equal(await dot.textContent(), "");
  assert.ok((await dot.boundingBox()).width < corner.width);
  await captureUi(p, "glass-ui-badge");
  await main.getByRole("button", { name: "减 1" }).click();
  await sample.getByRole("img", { name: "3 条未读消息" }).waitFor();
  await main.getByRole("button", { name: "清零" }).click();
  assert.equal(await sample.locator(".glass-badge-mark").count(), 0);
  assert.deepEqual(await icon.boundingBox(), anchor);
  await main.getByRole("button", { name: "加 1" }).click();
  await sample.getByRole("img", { name: "1 条未读消息" }).waitFor();
});

test("Glass UI 完整与简洁分页的上下页按钮在可用时显示手形，禁用时不可点击", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-pagination", {
    fixtures: new Map(),
  });
  const pagers = p.getByRole("navigation", { name: "分页", exact: true });
  await pagers.first().waitFor();
  assert.equal(await pagers.count(), 2);
  const active = pagers.first().locator('a[aria-current="page"]');
  assert.ok(
    await active.evaluate((node) => {
      const color = getComputedStyle(node).color;
      return color !== getComputedStyle(node.parentElement).color;
    }),
  );
  async function check(button, disabled) {
    await button.hover();
    assert.equal(await button.isDisabled(), disabled);
    assert.equal(
      await button.evaluate((node) => getComputedStyle(node).cursor),
      disabled ? "not-allowed" : "pointer",
    );
  }
  for (const pager of await pagers.all()) {
    const prev = pager.getByRole("button", { name: "上一页" });
    const next = pager.getByRole("button", { name: "下一页" });
    await check(prev, true);
    await check(next, false);
    await next.click();
    await check(prev, false);
    await prev.press("Enter");
    await check(prev, true);
    for (let i = 0; i < 4; i++) await next.click();
    await check(next, true);
    await check(prev, false);
  }
});

test("Glass UI Progress 轨道等宽，圆角不拉伸且零进度没有残留色块", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-progress", {
    fixtures: new Map(),
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  const samples = p
    .locator(".glass-doc-example")
    .first()
    .getByRole("progressbar");
  await samples.first().waitFor();
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 844 });
    const bars = await samples.evaluateAll((nodes) =>
      nodes.map((node) => {
        const rail = node.querySelector(".glass-progress-rail");
        const fill = rail.firstElementChild;
        return {
          total: rail.getBoundingClientRect().width,
          value: fill.getBoundingClientRect().width,
          round: [rail, fill].every(
            (el) =>
              parseFloat(getComputedStyle(el).borderTopLeftRadius) >=
              el.offsetHeight / 2,
          ),
        };
      }),
    );
    assert.equal(bars.length, 3);
    assert.equal(new Set(bars.map((bar) => bar.total)).size, 1);
    assert.ok(bars.every((bar) => bar.round));
    assert.equal(bars[0].value, 0);
    assert.ok(Math.abs(bars[1].value / bars[1].total - 0.68) < 0.001);
    assert.equal(bars[2].value, bars[2].total);
  }
  const railHeight = (bar) =>
    bar.locator(".glass-progress-rail").evaluate((el) => el.offsetHeight);
  assert.equal(await railHeight(samples.first()), 8);
  assert.equal(
    await railHeight(
      p.getByRole("progressbar", { name: "已看进度", exact: true }),
    ),
    2,
  );
  await p.getByRole("button", { name: "推进 20%" }).click();
  assert.equal(
    await p
      .getByRole("progressbar", { name: "正在整理" })
      .last()
      .getAttribute("aria-valuenow"),
    "60",
  );
});

test("Glass UI 分段选择点击时无单项焦点描边，键盘焦点固定在控件外框", async (t) => {
  const p = await openPage(
    t,
    "/manage/glass-ui.html#component-segmented-control",
    {
      viewport: { width: 1280, height: 820 },
      fixtures: new Map(),
    },
  );
  await p
    .getByRole("heading", { level: 1, name: "Segmented 分段选择" })
    .waitFor();
  await p.waitForURL((url) => url.hash === "#component-segmented");
  await p.getByRole("table", { name: "Segmented 属性" }).waitFor();
  await setGlassPreviewMode(p, "浅色");
  const group = p.getByRole("radiogroup", { name: "视图", exact: true });
  const amount = p.getByRole("radiogroup", { name: "选片数量" });
  const widths = await amount
    .locator("label")
    .evaluateAll((labels) => labels.map((label) => label.offsetWidth));
  assert.equal(widths.length, 3);
  assert.ok(Math.max(...widths) - Math.min(...widths) <= 1);
  assert.ok(
    await amount.evaluate(
      (node) =>
        node.querySelector(".glass-segmented-group").offsetWidth ===
        node.clientWidth,
    ),
  );
  await amount.getByRole("radio", { name: "20 部", exact: true }).check();
  const track = group.locator(".glass-segmented-group");
  const outline = () =>
    track.evaluate((node) => {
      const style = getComputedStyle(node);
      return [style.outlineStyle, style.outlineWidth, style.outlineColor];
    });
  const idleOutline = await outline();
  const card = group.locator("label").filter({ hasText: "横图" });
  await card.click();
  assert.ok(
    await group.getByRole("radio", { name: "横图", exact: true }).isChecked(),
  );
  assert.equal(
    await card.evaluate((node) => getComputedStyle(node).outlineStyle),
    "none",
  );
  assert.deepEqual(await outline(), idleOutline);

  await group.focus();
  await p.keyboard.press("Shift+Tab");
  await p.keyboard.press("Tab");
  assert.equal(
    await group.evaluate((node) => node === document.activeElement),
    true,
  );
  const focusOutline = await outline();
  assert.notDeepEqual(focusOutline, idleOutline);
  assert.deepEqual(focusOutline.slice(0, 2), ["solid", "2px"]);

  await p.keyboard.press("Tab");
  const selectedRadio = group.getByRole("radio", { name: "横图", exact: true });
  assert.equal(
    await selectedRadio.evaluate((node) => node === document.activeElement),
    true,
  );
  await p.keyboard.press("ArrowLeft");
  const list = group.getByRole("radio", { name: "列表", exact: true });
  assert.ok(await list.isChecked());
  assert.deepEqual(await outline(), focusOutline);
  assert.equal(
    await list.evaluate(
      (node) => getComputedStyle(node.closest("label")).outlineStyle,
    ),
    "none",
  );
});

test("Glass UI 分段高光跟随选中项与滑块，关闭时保留底色和动效", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-segmented", {
    fixtures: new Map(),
  });
  await p.emulateMedia({ reducedMotion: "no-preference" });
  const group = (name) => p.getByRole("radiogroup", { name, exact: true });
  const track = group("分段高光示例");
  const pills = group("胶囊高光示例");
  const toggle = p.getByRole("switch", { name: "显示高光" });
  const edge = (root) =>
    root
      .locator("label:has(:checked)")
      .evaluate((el) => getComputedStyle(el, "::after").boxShadow);
  assert.equal(await edge(group("视图")), controlHighlight);
  assert.equal(await edge(group("无边框分类")), "none");
  assert.equal(await edge(group("不可切换的视图")), "none");
  const slides = await track.evaluateHandle((root) => {
    const shadows = [];
    root.addEventListener("transitionrun", (event) => {
      if (
        event.propertyName === "transform" &&
        event.target.matches(".glass-segmented-thumb")
      ) {
        shadows.push(getComputedStyle(event.target, "::after").boxShadow);
      }
    });
    return shadows;
  });
  const selection = () =>
    track.locator("label:has(:checked)").evaluate((el) => {
      const { backgroundColor, boxShadow } = getComputedStyle(el);
      return [backgroundColor, boxShadow];
    });
  const original = await selection();
  for (const [index, name] of ["横图", "海报"].entries()) {
    const expected = index === 0 ? controlHighlight : "none";
    assert.equal(await edge(track), expected);
    assert.equal(await edge(pills), expected);
    await track.getByRole("radio", { name, exact: true }).check();
    await p.waitForFunction(({ slides, index }) => slides.length > index, {
      slides,
      index,
    });
    await track
      .locator(".glass-segmented-thumb")
      .waitFor({ state: "detached" });
    assert.equal((await slides.jsonValue())[index], expected);
    assert.equal(await edge(track), expected);
    assert.equal(await edge(pills), expected);
    assert.deepEqual(await selection(), original);
    await toggle.click();
    assert.ok(
      await track.getByRole("radio", { name, exact: true }).isChecked(),
    );
  }
});

test("Glass UI 无边框分类保留选中底色与键盘焦点，外观设置仍有描边", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-segmented", {
    fixtures: new Map(),
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  const group = p.getByRole("radiogroup", { name: "无边框分类" });
  const labels = group.locator("label");
  await group.getByRole("radio", { name: "全部" }).press("ArrowRight");
  await group
    .getByRole("radio", { name: "剧情", checked: true })
    .waitFor({ state: "attached" });
  const selected = labels.filter({ hasText: "剧情" });
  assert.deepEqual(
    await labels.evaluateAll((els) =>
      els.map((el) => getComputedStyle(el).borderTopWidth),
    ),
    ["0px", "0px", "0px"],
  );
  assert.ok(
    await selected.evaluate((el) => {
      const style = getComputedStyle(el);
      return (
        style.backgroundColor !== "rgba(0, 0, 0, 0)" &&
        style.outlineStyle !== "none"
      );
    }),
  );
  await p.goto(base + "/manage/glass-ui.html#component-appearance-controls");
  const settings = p.locator(
    '.glass-appearance-labeled[data-variant="settings"]',
  );
  assert.equal(
    await settings
      .locator("label")
      .first()
      .evaluate((el) => getComputedStyle(el).borderTopWidth),
    "1px",
  );
});

test("Glass UI 复选卡片悬停不遮挡选中状态，取消后恢复默认底色", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-checkbox", {
    fixtures: new Map(),
  });
  const card = p.locator('.glass-choice[data-variant="card"]');
  const color = () =>
    card.evaluate((el) => getComputedStyle(el).backgroundColor);
  const selected = await color();
  await card.hover();
  assert.equal(await color(), selected);
  await card.click();
  assert.equal(await card.getByRole("checkbox").isChecked(), false);
  assert.notEqual(await color(), selected);
  await card.click();
  assert.equal(await color(), selected);
});

test("Glass UI 分段选择区分禁用项并保留禁用组的当前值", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-segmented", {
    fixtures: new Map(),
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  const partial = p.getByRole("radiogroup", { name: "部分不可用的视图" });
  const locked = p.getByRole("radiogroup", { name: "不可切换的视图" });
  const regularList = p
    .getByRole("radiogroup", { name: "视图", exact: true })
    .getByRole("radio", { name: "列表" });
  const list = partial.getByRole("radio", { name: "列表" });
  const card = partial.getByRole("radio", { name: "横图" });
  const poster = partial.getByRole("radio", { name: "海报" });
  const posterLabel = partial.locator("label").filter({ hasText: "海报" });
  const style = (radio) =>
    radio.evaluate((node) => {
      const { color, cursor, backgroundColor } = getComputedStyle(
        node.closest("label"),
      );
      return { color, cursor, backgroundColor };
    });
  const lockedSelection = locked.getByRole("radio", { name: "横图" });

  for (const mode of ["浅色", "深色"]) {
    await setGlassPreviewMode(p, mode);
    assert.ok(await poster.isDisabled());
    const muted = await style(poster);
    assert.equal(muted.cursor, "not-allowed");
    assert.notEqual(muted.color, (await style(card)).color);
    await posterLabel.hover();
    assert.deepEqual(await style(poster), muted);
    const { x, y, width, height } = await posterLabel.boundingBox();
    await p.mouse.click(x + width / 2, y + height / 2);
    assert.ok(await list.isChecked());
    assert.equal(await poster.isChecked(), false);
    await list.press("ArrowLeft");
    assert.ok(await card.isChecked());
    assert.ok(await regularList.isChecked());
    assert.equal(
      await card.evaluate((item) => item === document.activeElement),
      true,
    );

    assert.ok(
      await locked
        .getByRole("radio")
        .evaluateAll((items) => items.every((item) => item.disabled)),
    );
    assert.ok(await lockedSelection.isChecked());
    const disabledSelection = await style(lockedSelection);
    assert.equal(disabledSelection.color, muted.color);
    assert.notEqual(disabledSelection.backgroundColor, muted.backgroundColor);
    assert.notEqual(disabledSelection.color, (await style(card)).color);
    await card.press("ArrowLeft");
    assert.ok(await list.isChecked());
  }
});

test("Glass UI Switch 的禁用开关保留位置并区分可操作状态", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-switch", {
    fixtures: new Map(),
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  const active = p.getByRole("switch", { name: "显示已发布" });
  const disabledOn = p.getByRole("switch", { name: "自动播放" });
  const disabledOff = p.getByRole("switch", { name: "自动下载" });
  const appearance = (control) =>
    control.evaluate((node) => {
      const track = getComputedStyle(node);
      const thumb = getComputedStyle(node, "::before");
      return {
        track: track.backgroundColor,
        thumb: thumb.backgroundColor,
        position: thumb.transform,
        cursor: track.cursor,
      };
    });

  for (const [mode, key] of [
    ["浅色", "light"],
    ["深色", "dark"],
  ]) {
    await setGlassPreviewMode(p, mode);
    await active.click();
    assert.equal(await active.getAttribute("aria-checked"), "false");
    const off = await appearance(active);
    await active.click();
    assert.equal(await active.getAttribute("aria-checked"), "true");
    const on = await appearance(active);

    assert.equal(on.thumb, "rgb(255, 255, 255)");
    assert.equal(off.thumb, on.thumb);
    const mutedOn = await appearance(disabledOn);
    const mutedOff = await appearance(disabledOff);
    assert.notEqual(mutedOn.track, mutedOff.track);
    for (const [enabled, disabled] of [
      [on, mutedOn],
      [off, mutedOff],
    ]) {
      assert.notEqual(disabled.track, enabled.track);
      assert.notEqual(disabled.thumb, enabled.thumb);
      assert.equal(disabled.position, enabled.position);
      assert.equal(disabled.cursor, "not-allowed");
    }

    for (const [control, checked] of [
      [disabledOn, "true"],
      [disabledOff, "false"],
    ]) {
      assert.ok(await control.isDisabled());
      const { x, y, width, height } = await control.boundingBox();
      await p.mouse.click(x + width / 2, y + height / 2);
      assert.equal(await control.getAttribute("aria-checked"), checked);
    }
    await captureUi(p, "glass-ui-switch-" + key);
  }
});

test("Glass UI 播放组件入退场和状态动效，并遵循减少动态效果偏好", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#scenarios", {
    viewport: { width: 1440, height: 900 },
    fixtures: new Map(),
  });
  await p.evaluate(() => {
    window.transitions = [];
    window.glassFades = [];
    window.overlayAnimations = [];
    document.addEventListener("animationstart", (event) => {
      if (event.target.matches(".glass-dialog,.glass-dialog-mask"))
        window.overlayAnimations.push([
          event.target.className,
          event.animationName,
        ]);
    });
    document.addEventListener("transitionrun", (event) => {
      const surface = event.target;
      const classes = [...surface.classList];
      window.transitions.push([classes, event.propertyName]);
      if (
        event.propertyName === "opacity" &&
        surface.matches(".glass-ui-surface, .glass-tooltip-surface")
      ) {
        const motion = surface.closest(".glass-overlay-motion");
        window.glassFades.push({
          classes,
          leaving: motion?.classList.contains(
            "glass-overlay-motion-leave-active",
          ),
          wrapperOpacity: getComputedStyle(surface.parentElement).opacity,
          blur: getComputedStyle(surface).backdropFilter,
        });
      }
    });
  });
  const hasTransition = (property, ...classNames) =>
    p.waitForFunction(
      ([names, prop]) =>
        window.transitions.some(
          ([classes, property]) =>
            property === prop && names.every((name) => classes.includes(name)),
        ),
      [classNames, property],
    );
  const hasOverlayAnimation = (selector, name) =>
    p.waitForFunction(
      ([cls, animation]) =>
        window.overlayAnimations.some(
          ([classes, actual]) =>
            classes.split(" ").includes(cls) && animation === actual,
        ),
      [selector, name],
    );
  const hasStableGlassFade = (className, leaving = false) =>
    p.waitForFunction(
      ([name, exit, filter]) =>
        window.glassFades.some(
          (fade) =>
            fade.classes.includes(name) &&
            fade.leaving === exit &&
            fade.wrapperOpacity === "1" &&
            fade.blur === filter,
        ),
      [
        className,
        leaving,
        ["glass-select-dropdown", "glass-tooltip-surface"].includes(className)
          ? "blur(16px) saturate(1.55)"
          : glassBlur,
      ],
    );

  await p.getByRole("button", { name: "外观设置", exact: true }).click();
  await hasStableGlassFade("glass-popover");
  await p.keyboard.press("Escape");
  await p
    .getByRole("dialog", { name: "外观设置", exact: true })
    .waitFor({ state: "hidden" });

  const preview = p
    .getByRole("region", { name: "录入列表示例" })
    .getByRole("button", { name: "预览 潮汐来信" });
  await preview.hover();
  await hasStableGlassFade("glass-tooltip-surface");
  await p.keyboard.press("Escape");

  const trigger = p.getByRole("button", { name: "创建分集容器", exact: true });
  const dialog = p.getByRole("dialog", { name: "创建分集容器" });
  await trigger.click();
  await hasOverlayAnimation("glass-dialog", "g2-dialog-in");
  await hasOverlayAnimation("glass-dialog-mask", "g2-show");
  await hasStableGlassFade("glass-dialog-container");
  await p
    .locator(".glass-dialog.glass-overlay-motion")
    .waitFor({ state: "detached" });
  await dialog.getByRole("combobox", { name: "主分类" }).press("Enter");
  await hasStableGlassFade("glass-select-dropdown");
  await p.keyboard.press("Escape");
  await p.getByRole("listbox").waitFor({ state: "hidden" });
  await p.keyboard.press("Escape");
  await hasOverlayAnimation("glass-dialog", "g2-dialog-out");
  await hasOverlayAnimation("glass-dialog-mask", "g2-hide");
  await hasStableGlassFade("glass-dialog-container", true);
  await dialog.waitFor({ state: "hidden" });

  await p.getByRole("button", { name: "加入收藏夹", exact: true }).click();
  await hasTransition("translate", "glass-drawer-content-wrapper");
  await hasStableGlassFade("glass-drawer-section");
  await p.keyboard.press("Escape");
  await p
    .getByRole("dialog", { name: "加入收藏夹" })
    .waitFor({ state: "hidden" });

  const tree = p.getByRole("group", { name: "示例目录" });
  const folder = tree
    .locator(".glass-tree-treenode")
    .filter({ hasText: "Download" });
  const arrow = folder.locator(".glass-tree-switcher");
  const subfolder = tree.getByText("纪录片", { exact: true });
  await arrow.click();
  await hasTransition(
    "height",
    "glass-tree-treenode-motion",
    "glass-expand-motion-leave",
  );
  await subfolder.waitFor({ state: "hidden" });
  await arrow.click();
  await hasTransition(
    "height",
    "glass-tree-treenode-motion",
    "glass-expand-motion-appear",
  );

  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.evaluate(() => {
    window.transitions = [];
    window.overlayAnimations = [];
  });
  await trigger.click();
  await dialog.waitFor();
  assert.equal(
    await dialog.evaluate((node) => getComputedStyle(node).transitionDuration),
    "0s",
  );
  await p.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await preview.hover();
  await p.getByRole("tooltip", { name: "预览 潮汐来信" }).waitFor();
  assert.deepEqual(
    await p.evaluate(() =>
      window.transitions.filter(([classes]) =>
        classes.includes("glass-overlay-motion"),
      ),
    ),
    [],
  );

  assert.deepEqual(await p.evaluate(() => window.overlayAnimations), []);
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.evaluate(() => {
    location.hash = "#component-collapse";
  });
  const target = p.getByRole("button", { name: "整理目标", exact: true });
  const content = p.getByText("Media/Library/沿海纪录/潮汐来信.mp4", {
    exact: true,
  });
  const arrowAlignment = () =>
    target.evaluate((header) => {
      const center = (element) => {
        const { top, height } = element.getBoundingClientRect();
        return top + height / 2;
      };
      return Math.abs(
        center(header.querySelector(".glass-collapse-expand-icon svg")) -
          center(header.querySelector(".glass-collapse-title")),
      );
    });
  await target.waitFor();
  assert.ok((await arrowAlignment()) <= 0.5);
  await target.click();
  await hasTransition("height", "glass-collapse-panel");
  await content.waitFor();
  assert.ok((await arrowAlignment()) <= 0.5);
  await target.click();
  await content.waitFor({ state: "hidden" });

  await p.evaluate(() => {
    location.hash = "#component-segmented";
  });
  await p
    .getByRole("radiogroup", { name: "视图", exact: true })
    .getByRole("radio", { name: "海报" })
    .check();
  await hasTransition("transform", "glass-segmented-thumb");
  await p.evaluate(() => {
    location.hash = "#component-tabs";
  });
  const tabs = p.locator("article").filter({
    has: p.getByRole("heading", { name: "初始项与禁用项", exact: true }),
  });
  await tabs.getByRole("tab", { name: "已发布" }).click();
  await hasTransition("left", "glass-tabs-ink-bar");
  await p.evaluate(() => {
    location.hash = "#component-toast";
  });
  await p.getByRole("button", { name: "显示成功提示" }).click();
  await hasTransition("opacity", "glass-toast-notice");
});

test("Glass UI 组合场景验证弹窗层级、固定列、目录选择和底部抽屉", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#scenarios", {
    viewport: { width: 1440, height: 900 },
    fixtures: new Map(),
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await setGlassPreviewMode(p, "浅色");
  const trigger = p.getByRole("button", { name: "创建分集容器", exact: true });
  await trigger.click();
  const parent = p.getByRole("dialog", { name: "创建分集容器" });
  await assertOverlayGlass(parent.locator(".glass-dialog-container"), "浅色");
  const select = parent.getByRole("combobox", { name: "主分类" });
  await select.press("Enter");
  const options = p.getByRole("listbox");
  await options.waitFor();
  await p.keyboard.press("Escape");
  await options.waitFor({ state: "hidden" });
  assert.ok(await parent.isVisible());
  assert.equal(
    await select.evaluate((element) => document.activeElement === element),
    true,
  );
  await select.press("Enter");
  await options.getByRole("option", { name: "纪录片" }).click();
  const directory = parent.getByRole("button", { name: "选择目录" });
  await directory.click();
  const child = p.getByRole("dialog", { name: "选择整理目录" });
  await child.getByText("Download", { exact: true }).waitFor();
  await assertOverlayGlass(child.locator(".glass-dialog-container"), "浅色");
  const tree = child.getByRole("tree");
  await tree.press("Home");
  await tree.press("ArrowDown");
  await tree.press("Enter");
  await p.keyboard.press("Escape");
  await child.waitFor({ state: "hidden" });
  assert.ok(await parent.isVisible());
  await parent.getByText("Download / 纪录片", { exact: true }).waitFor();
  assert.equal(
    await directory.evaluate((element) => document.activeElement === element),
    true,
  );
  await captureUi(parent, "glass-ui-scenario-dialog-light");
  await parent.getByRole("button", { name: "保存样例" }).click();
  await parent.waitFor({ state: "hidden" });
  await p.getByText("已保存样例", { exact: true }).waitFor();

  const table = p.getByRole("region", { name: "录入列表示例" });
  await table.getByRole("checkbox", { name: "选择 潮汐来信" }).check();
  await p.getByText("已选 1 项", { exact: true }).waitFor();
  await captureUi(table, "glass-ui-scenario-table-light");
  await p.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  const scroll = table.locator(".glass-table-content");
  const fixed = await scroll.evaluate((element) => {
    const first = element.querySelector("th:first-child");
    const last = element.querySelector("th:last-child");
    element.scrollLeft = element.scrollWidth;
    return [
      element.scrollLeft > 0,
      getComputedStyle(first).position,
      getComputedStyle(last).position,
    ];
  });
  assert.deepEqual(fixed, [true, "sticky", "sticky"]);
  await p.getByRole("button", { name: "加入收藏夹", exact: true }).click();
  const drawer = p.getByRole("dialog", { name: "加入收藏夹" });
  await drawer.getByRole("checkbox", { name: "周末想看" }).check();
  await assertOverlayGlass(drawer, "浅色");
  await captureUi(p, "glass-ui-scenario-drawer-mobile");
  await p.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  await p.getByRole("button", { name: "重试" }).click();
  await p.getByText("已加载", { exact: true }).waitFor();
  await p.getByLabel("选择封面图片").setInputFiles({
    name: "sample-cover.png",
    mimeType: "image/png",
    buffer: Buffer.from("preview fixture"),
  });
  await p.getByText("sample-cover.png", { exact: true }).waitFor();
  const slider = p.getByRole("slider", { name: "播放进度" });
  await slider.press("ArrowRight");
  assert.equal(await slider.getAttribute("aria-valuenow"), "37");
});

test("Glass UI 无边框表单保留尺寸、焦点、只读与清空操作", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-input", {
    fixtures: new Map(),
  });
  await setGlassPreviewMode(p, "浅色");
  const field = (name) => p.getByRole("textbox", { name, exact: true });
  const input = field("无边框片名");
  assert.equal(
    (await field("片名").boundingBox()).height,
    (await input.boundingBox()).height,
  );
  assert.ok(await field("禁用编号").isDisabled());
  assert.ok(!(await field("只读编号").isEditable()));
  for (const [id, name] of [
    ["input", "无边框片名"],
    ["textarea", "无边框备注"],
    ["search-field", "无边框搜索"],
  ]) {
    await p.evaluate((id) => {
      location.hash = "#component-" + id;
    }, id);
    const search = id === "search-field";
    const control = search ? p.getByRole("searchbox", { name }) : field(name);
    const frame = search
      ? p.getByRole("search").filter({ has: control })
      : control;
    await control.waitFor();
    assert.equal(
      await frame.evaluate((el) => getComputedStyle(el).borderTopColor),
      "rgba(0, 0, 0, 0)",
    );
    await control.fill("海岸线");
    await frame.evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((a) => a.finished));
    });
    assert.notEqual(
      await frame.evaluate((el) => getComputedStyle(el).borderTopColor),
      "rgba(0, 0, 0, 0)",
    );
    if (search) {
      await frame.getByRole("button", { name: "清空搜索" }).click();
      assert.equal(await control.inputValue(), "");
    }
  }
});

test("Glass UI 浅色标签页与单选卡片切换时保留禁用状态", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-tabs", {
    fixtures: new Map(),
  });
  await setGlassPreviewMode(p, "浅色");
  const published = p.getByRole("tab", { name: "已发布" }).last();
  await published.click();
  await p.getByText("当前项 published", { exact: true }).waitFor();
  assert.equal(await published.getAttribute("aria-selected"), "true");
  assert.ok(await p.getByRole("tab", { name: "已归档" }).last().isDisabled());
  await p.evaluate(() => {
    location.hash = "#component-choice-card";
  });
  const row = p.getByRole("radio", { name: /列表/ });
  await row.check();
  assert.ok(await row.isChecked());
  assert.ok(await p.getByRole("radio", { name: /海报/ }).isDisabled());
});

test("Glass UI 底部提示共用毛玻璃，支持关闭、切换位置、减少动态效果与透明度", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-toast", {
    fixtures: new Map(),
  });
  const toast = p.getByRole("status").filter({ hasText: "已加入播放列表" });
  const cdp = await p.context().newCDPSession(p);
  for (const [name, motion, theme] of [
    ["底部居中", "no-preference", "深色"],
    ["右下角", "reduce", "浅色"],
  ]) {
    await setGlassPreviewMode(p, theme);
    await p.emulateMedia({ reducedMotion: motion });
    await p.getByRole("button", { name, exact: true }).click();
    const styles = await toast.evaluate((el) => {
      const css = getComputedStyle(el);
      return [
        css.position,
        css.borderRadius,
        css.animationName,
        css.bottom,
        css.borderTopColor,
        css.boxShadow,
      ];
    });
    assert.deepEqual(styles, [
      "fixed",
      "13px",
      motion === "reduce" ? "none" : "g2-show",
      name === "底部居中" ? "35px" : "16px",
      theme === "浅色" ? "rgba(36, 46, 67, 0.16)" : "rgba(255, 255, 255, 0.13)",
      theme === "浅色"
        ? "rgba(36, 46, 67, 0.45) 0px 18px 50px -24px"
        : "rgba(0, 0, 0, 0.9) 0px 18px 50px -24px",
    ]);
    const light = theme === "浅色";
    await assertGlassMaterial(toast, light ? lightGlassTint : darkGlassTint);
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
    });
    await assertGlassMaterial(
      toast,
      light ? "rgb(255, 255, 255)" : "rgb(10, 13, 19)",
      "none",
    );
    await cdp.send("Emulation.setEmulatedMedia", { features: [] });
    await toast.getByRole("button", { name: "关闭提示" }).click();
    await toast.waitFor({ state: "hidden" });
  }
});

test("片库空状态保持居中和 8 px 间距，加入播放列表的提示自动消失并避开底栏", async (t) => {
  const fixtures = new Map(responses)
    .set("/api/media", pageOf([]))
    .set("/api/browse/facts", { films: 0, actors: 0, series: 0, years: [] });
  for (const width of [1280, 390]) {
    const p = await openPage(t, "/#/library", {
      fixtures,
      viewport: { width, height: 800 },
      hasTouch: width < 600,
    });
    const empty = p.locator(".glass-empty").filter({ hasText: "暂无影片" });
    assert.deepEqual(
      await empty.evaluate((node) => {
        const style = getComputedStyle(node);
        return [style.display, style.placeItems, style.gap];
      }),
      ["grid", "center", "8px"],
    );
    await p.goto(base + "/#/film/" + film.id);
    await p.getByRole("button", { name: "加入队列" }).click();
    const notice = p.getByRole("status").filter({ hasText: "已加入播放列表" });
    await notice.waitFor();
    await assertGlassMaterial(notice);
    const box = await notice.boundingBox();
    assert.ok(Math.abs(box.x + box.width / 2 - width / 2) < 1);
    assert.equal(
      await notice.evaluate((node) => getComputedStyle(node).bottom),
      width < 600 ? "95px" : "35px",
    );
    await notice.waitFor({ state: "hidden" });
  }
});

test("浅色登录页的品牌、字段和主按钮可以读清", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/auth/me", (route) =>
    route.fulfill({
      status: 401,
      json: { code: "UNAUTHENTICATED", message: "请先登录" },
    }),
  );
  const p = await openPage(t, "/manage/", { fixtures });
  await p.evaluate(() =>
    localStorage.setItem("video-x-admin-appearance", "light"),
  );
  await p.reload();
  for (const selector of [
    ".auth-panel .layout-brand",
    ".auth-panel label",
    ".auth-panel h1",
    '.auth-panel button[type="submit"]',
  ]) {
    await textContrast(p.locator(selector).first());
  }
  const account = p.getByRole("textbox", { name: "账号" });
  await account.focus();
  assert.notEqual(
    await account.evaluate((field) => getComputedStyle(field).borderColor),
    "rgba(0, 0, 0, 0)",
  );
});

for (const [client, path, title] of [
  ["管理端", "/manage/#media", "登录管理端"],
  ["观看端", "/#/me", "回到你的片库"],
]) {
  test(client + "登录保留入口，支持密码显隐、失败重试和退出", async (t) => {
    const admin = client === "管理端";
    const fixtures = new Map(responses);
    fixtures.set("/api/auth/me", (route) =>
      route.fulfill({ status: 401, json: { message: "请先登录" } }),
    );
    const requests = [];
    const complete = Promise.withResolvers();
    const profile = {
      id: "11111111-2222-4333-8444-555555555555",
      displayName: "测试用户",
      username: "demo",
    };
    fixtures.set("/api/auth/login", async (route) => {
      requests.push(route.request().postDataJSON());
      if (requests.length === 1) {
        await complete.promise;
        return route.fulfill({
          status: 401,
          json: { code: "INVALID_CREDENTIALS", message: "账号或密码不正确" },
        });
      }
      return route.fulfill({ json: { profile, token: null } });
    });
    fixtures.set("/api/auth/logout", { ok: true });
    const p = await openPage(t, path, {
      fixtures,
      viewport: admin
        ? { width: 1280, height: 800 }
        : { width: 390, height: 844 },
    });
    const form = p.getByRole("form", { name: title });
    await form.waitFor();
    const account = form.getByLabel("账号", { exact: true });
    const password = form.getByLabel("密码", { exact: true });
    const login = form.getByRole("button", { name: "登录", exact: true });
    assert.equal(await account.getAttribute("autocomplete"), "username");
    assert.equal(
      await password.getAttribute("autocomplete"),
      "current-password",
    );
    await login.click();
    assert.equal(requests.length, 0);
    await account.fill("demo");
    await password.fill("test-only");
    await form.getByRole("button", { name: "显示密码" }).click();
    assert.equal(await password.getAttribute("type"), "text");
    await form.getByRole("button", { name: "隐藏密码" }).click();
    assert.equal(await password.getAttribute("type"), "password");
    const firstLogin = p.waitForRequest("**/api/auth/login");
    await password.press("Enter");
    await form
      .getByRole("button", { name: "正在登录…", disabled: true })
      .waitFor();
    await firstLogin;
    await form.evaluate((node) => node.requestSubmit());
    complete.resolve();
    await form.getByRole("alert").getByText("账号或密码不正确").waitFor();
    assert.equal(requests.length, 1);
    assert.equal(await account.inputValue(), "demo");
    assert.equal(await password.getAttribute("type"), "password");
    const id = await p.evaluate(() =>
      localStorage.getItem("video-x-installation"),
    );
    assert.match(
      id,
      /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i,
    );
    assert.deepEqual(requests[0], {
      username: "demo",
      password: "test-only",
      clientKind: "web",
      deviceName: "Web 浏览器",
      installationId: id,
    });
    await password.fill("test-retry");
    await login.click();
    await form.waitFor({ state: "hidden" });
    assert.equal(requests.length, 2);
    assert.equal(requests[1].installationId, id);
    assert.equal(requests[1].password, "test-retry");
    assert.equal(new URL(p.url()).hash, new URL(base + path).hash);
    if (admin) await p.getByRole("button", { name: "用户菜单" }).click();
    await p.getByRole("button", { name: "退出登录" }).click();
    await form.waitFor();
    assert.equal(await password.inputValue(), "");
    assert.equal(await form.getByRole("alert").count(), 0);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  });
}

test("登录页连接失败有提示，窄屏和减少透明度下仍可输入", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/auth/me", (route) =>
    route.fulfill({ status: 503, json: { message: "暂时不可用" } }),
  );
  const p = await openPage(t, "/manage/", {
    fixtures,
    hasTouch: true,
    viewport: { width: 320, height: 568 },
  });
  await p
    .getByRole("alert")
    .getByText(/暂时无法连接服务器/)
    .waitFor();
  const panel = p.locator(".auth-panel");
  await assertGlassMaterial(
    panel,
    "color(srgb 0.109804 0.113725 0.172549 / 0.82)",
    "blur(32px) saturate(1.55)",
  );
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  assert.equal(
    await panel.evaluate((n) => getComputedStyle(n).backdropFilter),
    "none",
  );
  await p.getByRole("textbox", { name: "账号" }).fill("demo");
  const submit = await p
    .getByRole("button", { name: "登录", exact: true })
    .boundingBox();
  assert.ok(
    submit.x >= 0 &&
      submit.x + submit.width <= 320 &&
      submit.y + submit.height <= 568,
  );
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
});

test("管理端演员补全可翻页、搜索和清空，归档页区分空结果和读取失败", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/people", (route) => {
    const query = new URL(route.request().url()).searchParams;
    const page = Number(query.get("page"));
    const name = query.get("q");
    const person = {
      id: "21111111-1111-4111-8111-111111111111",
      fullName: name || "演员 " + page,
    };
    return route.fulfill({
      json: { ...pageOf([person]), page, total: name ? 1 : 25 },
    });
  });
  fixtures.set("/api/catalog/archive", []);
  const p = await openPage(t, "/manage/#enrich", { fixtures });
  await p.getByRole("button", { name: /演员 1/ }).waitFor();
  await p.getByRole("button", { name: "下一页" }).click();
  await p.getByRole("button", { name: /演员 2/ }).waitFor();
  const input = p.getByRole("searchbox", { name: "查找演员" });
  await input.fill("林夏");
  await input.press("Enter");
  await p.getByRole("button", { name: /林夏.*缺头像/ }).waitFor();
  assert.ok(await p.getByRole("button", { name: "上一页" }).isDisabled());
  await p.getByRole("button", { name: "清空搜索" }).click();
  await p.getByRole("button", { name: /演员 1/ }).waitFor();
  await p.goto(base + "/manage/#archive");
  await p.getByText("暂无已归档资料").waitFor();
  fixtures.set("/api/catalog/archive", (route) =>
    route.fulfill({ status: 503, json: { message: "归档读取失败" } }),
  );
  await p.reload();
  await p.getByRole("alert").getByText("归档读取失败").waitFor();
  assert.equal(await p.getByText("暂无已归档资料").count(), 0);
});

test("管理片库的标题和影片总数与 Glass UI 页面布局示例一致", async (t) => {
  const page = await openPage(t, "/manage/#media");
  const catalogHeader = page.locator(
    ".media-catalog .glass-page-layout > .glass-header",
  );
  await catalogHeader.getByText("24 部", { exact: true }).waitFor();
  const preview = await openPage(
    t,
    "/manage/glass-ui.html#component-page-layout",
    {
      fixtures: new Map(),
    },
  );
  const example = preview.locator(".glass-page-layout > .glass-header").first();
  const headingMetrics = (header) =>
    header.evaluate((node) => {
      const title = node.querySelector("h1");
      const count = node.querySelector("div > span");
      const font = getComputedStyle(title);
      const label = title.getBoundingClientRect();
      const value = count.getBoundingClientRect();
      return {
        size: font.fontSize,
        weight: font.fontWeight,
        spacing: font.letterSpacing,
        lineHeight: font.lineHeight,
        countSize: getComputedStyle(count).fontSize,
        gap: value.left - label.right,
        offset: value.top - label.top,
      };
    });
  assert.deepEqual(
    await headingMetrics(catalogHeader),
    await headingMetrics(example),
  );
});

async function openFilmFilters(page) {
  await page.getByRole("button", { name: /^筛选/ }).click();
  const panel = page.getByRole("dialog", { name: "筛选影片" });
  await panel.waitFor();
  return panel;
}

test("浅色管理片库面板下拉使用有边框的简洁版，与搜索框同高并保留玻璃与焦点", async (t) => {
  const fixtures = new Map(responses);
  const sample = await readFile(
    new URL(
      "../packages/ui-preview/src/glass-ui/art/glass-panel.webp",
      import.meta.url,
    ),
  );
  fixtures.set("/api/art/glass-sample", (route) =>
    route.fulfill({ contentType: "image/webp", body: sample }),
  );
  fixtures.set(
    "/api/manage/media",
    pageOf(
      catalog.slice(0, 8).map((item) => ({
        ...item,
        backdropId: "glass-sample",
      })),
    ),
  );
  const p = await openPage(t, "/manage/#media", {
    viewport: { width: 1440, height: 900 },
    fixtures,
  });
  await p
    .locator(".film-cover img")
    .nth(2)
    .evaluate((image) => image.decode());
  await setAdminAppearance(p, "浅色", "天青");
  const search = p.getByRole("searchbox", { name: "搜索资料" });
  const catalogSearch = p.getByRole("search");
  const resolution = p.getByRole("combobox", { name: "分辨率" });
  const searchDefault = await catalogSearch.evaluate(async (form) => {
    // Read the light theme after the search border has finished transitioning.
    await Promise.all(
      form.getAnimations().map((animation) => animation.finished),
    );
    const style = getComputedStyle(form);
    const submit = form.querySelector('button[aria-label="搜索"]');
    return {
      shared: form.matches(".glass-search"),
      iconOnRight:
        submit.getBoundingClientRect().left >
        form.getBoundingClientRect().left + form.clientWidth / 2,
      border: style.borderTopColor,
      width: style.borderTopWidth,
      height: style.height,
    };
  });
  assert.deepEqual(searchDefault, {
    shared: true,
    iconOnRight: true,
    border: "rgba(36, 46, 67, 0.2)",
    width: "1px",
    height: "32px",
  });
  const trigger = p.locator(".glass-select").filter({ has: resolution });
  const transparent = "rgba(0, 0, 0, 0)";
  assert.equal(
    await p.locator(".media-catalog-tools .glass-select").count(),
    0,
  );
  await p.getByRole("button", { name: "添加时间 ↓" }).waitFor();
  await captureUi(p, "admin-light-catalog-toolbar");
  await search.focus();
  const searchFocus = await search.evaluate(async (input) => {
    const wrapper = input.closest(".glass-search");
    await Promise.all(
      [...input.getAnimations(), ...wrapper.getAnimations()].map(
        (animation) => animation.finished,
      ),
    );
    const field = getComputedStyle(input);
    const container = getComputedStyle(wrapper);
    return [
      field.borderTopWidth,
      field.outlineStyle,
      field.boxShadow,
      container.borderTopWidth,
      container.borderColor,
      container.boxShadow,
    ];
  });
  const focusBorder = "rgb(37, 90, 167)";
  assert.deepEqual(searchFocus, [
    "0px",
    "none",
    "none",
    "1px",
    focusBorder,
    "none",
  ]);
  await captureUi(p, "admin-light-search-focus");
  const panel = await openFilmFilters(p);
  const dropdowns = panel.locator(".glass-select");
  await assertBorderedSimpleTriggers(dropdowns, 4);
  assert.deepEqual(
    await dropdowns.evaluateAll((nodes) =>
      nodes.map((el) => getComputedStyle(el).height),
    ),
    Array(4).fill(searchDefault.height),
  );
  await resolution.press("ArrowDown");
  const listbox = p.getByRole("listbox");
  await listbox.waitFor();
  await assertFloatingGlass(p.locator(".glass-select-dropdown"), "浅色");
  const triggerFocus = await trigger.evaluate(async (element) => {
    await Promise.all(
      element.getAnimations().map((animation) => animation.finished),
    );
    const style = getComputedStyle(element);
    return [
      style.borderTopWidth,
      style.borderColor,
      style.outlineStyle,
      style.boxShadow,
    ];
  });
  assert.deepEqual(triggerFocus, ["1px", focusBorder, "none", "none"]);
  assert.notEqual(
    await trigger.evaluate((el) => getComputedStyle(el).backgroundColor),
    transparent,
  );
  const selected = listbox.getByRole("option", { selected: true });
  assert.equal(await selected.innerText(), "全部分辨率");
  assert.ok(await selected.locator("svg").isVisible());
  await resolution.press("ArrowDown");
  const activeOption = listbox.locator(".glass-select-item-option-active");
  assert.equal(await activeOption.innerText(), "4K / 2160p");
  assert.notEqual(
    await activeOption.evaluate((el) => getComputedStyle(el).backgroundColor),
    await selected.evaluate((el) => getComputedStyle(el).backgroundColor),
  );
  const options = listbox.getByRole("option");
  for (const option of await options.all()) await textContrast(option);
  await captureUi(p, "admin-light-select-focus");
  await options.filter({ hasText: "2160p" }).click();
  assert.match(await trigger.textContent(), /2160p/);
});

test("录入、片库复用导航，平铺工具与结果对齐并保留返回位置", async (t) => {
  const p = await openPage(t, batchPath);
  const workbench = p.locator(".ig-page .glass-page-layout");
  const header = workbench.locator("header");
  const intakeTitle = header.getByRole("heading", {
    name: "录入工作台",
    level: 1,
  });
  const results = workbench.locator(".queue-content");
  const actions = header;
  const directory = header.locator(".inbox-location");
  const entry = actions.getByRole("button", { name: "继续添加文件" });
  await entry.waitFor();
  assert.equal(await directory.textContent(), "测试盘 / Download");
  assert.ok(await directory.locator('svg[aria-hidden="true"]').isVisible());
  const titleFontSize = await intakeTitle.evaluate(
    (element) => getComputedStyle(element).fontSize,
  );
  assert.equal(titleFontSize, "24px");
  const icon = await entry.locator("svg").boundingBox();
  assert.ok(icon.width <= 24 && icon.height <= 24);
  const queueToolbar = workbench.getByRole("group", { name: "搜索与筛选" });
  const queueStatus = queueToolbar.getByRole("radiogroup", {
    name: "录入队列状态",
  });
  const allStages = queueStatus.getByRole("radio", { name: "全部 0" });
  assert.ok(await allStages.isChecked());
  assert.equal(await queueStatus.getAttribute("data-variant"), "segmented");
  assert.equal(await queueStatus.getByRole("radio").count(), 4);
  const statusGroup = queueToolbar.getByRole("group", { name: "状态筛选" });
  const queueMore = queueToolbar.getByRole("combobox", { name: "更多状态" });
  const queueSearch = queueToolbar.getByRole("search");
  const input = queueSearch.getByRole("searchbox", { name: "搜索录入队列" });
  const dividers = await queueToolbar.locator(".glass-divider").all();
  const surface = await queueToolbar.evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.backgroundColor, style.borderWidth, style.backdropFilter];
  });
  assert.deepEqual(surface, ["rgba(0, 0, 0, 0)", "0px", "none"]);
  const queue = await queueToolbar.boundingBox();
  const statusBounds = await queueStatus.boundingBox();
  const moreBounds = await statusGroup.locator(".glass-select").boundingBox();
  const searchBounds = await queueSearch.boundingBox();
  const entryBounds = await entry.boundingBox();
  const directoryBounds = await directory.boundingBox();
  const titleBounds = await intakeTitle.boundingBox();
  const headerBounds = await header.boundingBox();
  const resultBounds = await results.boundingBox();
  const scopeRow = await workbench.locator(".intake-navigation").boundingBox();
  assert.equal(scopeRow.y - headerBounds.y - headerBounds.height, 16);
  assert.ok(queue.y >= scopeRow.y + scopeRow.height);
  assert.equal(resultBounds.y - queue.y - queue.height, 16);
  assert.deepEqual([headerBounds.x, queue.x], [resultBounds.x, resultBounds.x]);
  assert.ok(directoryBounds.x > titleBounds.x + titleBounds.width);
  assert.ok(directoryBounds.x + directoryBounds.width < entryBounds.x);
  const baseline = (locator) =>
    locator.evaluate((element) => {
      // A zero-height inline box sits on the text baseline, independent of line height.
      const marker = document.createElement("i");
      marker.style.cssText =
        "display:inline-block;width:0;height:0;vertical-align:baseline";
      element.append(marker);
      const y = marker.getBoundingClientRect().top;
      marker.remove();
      return y;
    });
  assert.equal(
    await baseline(directory.locator("span")),
    await baseline(intakeTitle),
  );
  const folder = await directory.locator("svg").boundingBox();
  assert.equal(
    folder.y + folder.height / 2,
    directoryBounds.y + directoryBounds.height / 2,
  );
  assert.equal(
    entryBounds.x + entryBounds.width,
    headerBounds.x + headerBounds.width,
  );
  assert.ok(searchBounds.x > queue.x);
  assert.ok(statusBounds.x > searchBounds.x + searchBounds.width);
  assert.ok(moreBounds.x > statusBounds.x + statusBounds.width);
  assert.ok(moreBounds.x - (statusBounds.x + statusBounds.width) <= 12);
  assert.equal(moreBounds.x + moreBounds.width, queue.x + queue.width);
  assert.equal(moreBounds.height, 32);
  assert.equal(searchBounds.height, moreBounds.height);
  assert.equal(dividers.length, 1);
  const line = await dividers[0].boundingBox();
  assert.ok(
    line.x > searchBounds.x + searchBounds.width && line.x < statusBounds.x,
  );
  assert.equal(line.width, 1);
  assert.ok(await input.evaluate((node) => node.matches(".glass-input")));
  assert.equal(await input.getAttribute("maxlength"), "200");
  const searchFocusStyle = (field) =>
    field.evaluate(async (element) => {
      const form = element.closest(".glass-search") ?? element.form;
      await Promise.all(
        form.getAnimations().map((animation) => animation.finished),
      );
      const style = getComputedStyle(form);
      return [style.borderColor, style.boxShadow];
    });
  await input.focus();
  const sharedFocus = await searchFocusStyle(input);
  const waitForSearch = (value) =>
    p.waitForRequest((request) => {
      const url = new URL(request.url());
      return (
        url.pathname === "/api/imports" &&
        url.searchParams.get("page") === "1" &&
        url.searchParams.get("q") === value
      );
    });
  await input.fill("  示例影片  ");
  await Promise.all([waitForSearch("示例影片"), input.press("Enter")]);
  await input.fill("示例文件");
  await Promise.all([
    waitForSearch("示例文件"),
    queueSearch.getByRole("button", { name: "执行录入搜索" }).click(),
  ]);
  await queueSearch.getByRole("button", { name: "清除搜索" }).click();
  assert.equal(await input.inputValue(), "");
  await queueMore.press("ArrowDown");
  const queueOptions = p.getByRole("listbox");
  await assertFloatingGlass(p.locator(".glass-select-dropdown"));
  await p.keyboard.press("Escape");
  await queueOptions.waitFor({ state: "hidden" });
  await p.waitForFunction(
    () => document.activeElement?.getAttribute("aria-label") === "更多状态",
  );
  await queueMore.click();
  await Promise.all([
    p.waitForRequest((request) => {
      const query = new URL(request.url());
      return (
        query.pathname === "/api/imports" &&
        query.searchParams.get("pageSize") === "20" &&
        query.searchParams.get("status") === "missing" &&
        !query.searchParams.has("q")
      );
    }),
    queueOptions.getByRole("option", { name: "缺少资料" }).click(),
  ]);
  await queueOptions.waitFor({ state: "hidden" });
  assert.equal(
    await statusGroup.locator(".glass-select").innerText(),
    "缺少资料",
  );
  await Promise.all([
    p.waitForRequest((request) => {
      const url = new URL(request.url());
      return (
        url.pathname === "/api/imports" &&
        url.searchParams.get("stage") === "pending" &&
        url.searchParams.get("status") === "missing" &&
        url.searchParams.get("page") === "1"
      );
    }),
    allStages.press("ArrowRight"),
  ]);
  assert.ok(
    await queueStatus.getByRole("radio", { name: "待核对 0" }).isChecked(),
  );
  await entry.click();
  const picker = p.getByRole("dialog", { name: "从下载目录导入" });
  await picker.waitFor();
  await p.keyboard.press("Escape");
  await picker.waitFor({ state: "hidden" });
  await p.waitForFunction(
    () => document.activeElement?.textContent === "继续添加文件",
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByRole("button", { name: "打开侧栏" }).waitFor();
  const narrowQueue = await queueToolbar.boundingBox();
  const narrowStatus = await statusGroup.boundingBox();
  const narrowSearch = await queueSearch.boundingBox();
  const narrowEntry = await entry.boundingBox();
  const narrowDirectory = await directory.boundingBox();
  const narrowRight = narrowQueue.x + narrowQueue.width;
  assert.equal(narrowStatus.x + narrowStatus.width, narrowRight);
  assert.equal(narrowEntry.x + narrowEntry.width, narrowRight);
  assert.equal(narrowSearch.x + narrowSearch.width, narrowRight);
  assert.equal(narrowSearch.width, narrowQueue.width);
  assert.ok(narrowStatus.y >= narrowSearch.y + narrowSearch.height);
  assert.ok(narrowDirectory.x >= narrowQueue.x);
  assert.ok(narrowDirectory.x + narrowDirectory.width <= narrowRight);
  assert.ok(narrowDirectory.y + narrowDirectory.height <= narrowQueue.y);
  assert.ok(narrowEntry.y + narrowEntry.height <= narrowQueue.y);
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  for (const divider of dividers)
    assert.equal(await divider.isVisible(), false);
  await captureUi(workbench, "admin-intake-page-layout-narrow");
  await p.setViewportSize({ width: 1280, height: 760 });
  const nav = p.getByRole("navigation", { name: "管理导航" });
  const rail = await nav.boundingBox();
  await nav.getByRole("link", { name: "影片资料库", exact: true }).click();
  const card = p.getByRole("button", { name: "编辑资料：" + film.title });
  await card.waitFor();
  const catalogTitle = p.getByRole("heading", {
    name: "影片资料库",
    level: 1,
  });
  assert.equal(
    await catalogTitle.evaluate(
      (element) => getComputedStyle(element).fontSize,
    ),
    titleFontSize,
  );
  const next = await nav.boundingBox();
  assert.deepEqual([next.x, next.width], [rail.x, rail.width]);
  const main = p.getByRole("main", { includeHidden: true });
  const closed = await main.boundingBox();
  const catalogLayout = main.locator(".catalog-index .glass-page-layout");
  const catalogHeader = catalogLayout.locator(":scope > header");
  const subtitle = catalogHeader.locator("div > span");
  assert.equal(await subtitle.textContent(), "24 部");
  const catalogResults = catalogLayout.locator(".media-catalog-results");
  assert.ok(
    await catalogResults
      .getByRole("list", { name: "影片资料卡片" })
      .isVisible(),
  );
  const toolbar = catalogLayout.locator(".glass-page-filters");
  const searchFilters = toolbar.getByRole("group", { name: "影片筛选条件" });
  const [catalogHeaderBounds, filterBounds, catalogResultBounds] =
    await Promise.all([
      catalogHeader.boundingBox(),
      toolbar.boundingBox(),
      catalogResults.boundingBox(),
    ]);
  assert.equal(headerBounds.height, titleBounds.height);
  assert.ok(headerBounds.height >= entryBounds.height);
  assert.equal(catalogHeaderBounds.height, headerBounds.height);
  assert.equal(
    filterBounds.y - catalogHeaderBounds.y - catalogHeaderBounds.height,
    16,
  );
  assert.equal(
    catalogResultBounds.y - filterBounds.y - filterBounds.height,
    16,
  );
  assert.deepEqual(
    [catalogHeaderBounds.x, filterBounds.x],
    [catalogResultBounds.x, catalogResultBounds.x],
  );
  const sort = toolbar.getByRole("button", { name: "添加时间 ↓" });
  const views = toolbar.getByRole("radiogroup", { name: "影片展示方式" });
  const selects = await toolbar.getByRole("combobox").all();
  assert.equal(selects.length, 0);
  const aligned = [
    searchFilters.getByRole("search"),
    sort,
    toolbar.getByRole("button", { name: "筛选", exact: true }),
    views,
  ];
  const bottoms = await Promise.all(
    aligned.map(async (control) => {
      const { y, height } = await control.boundingBox();
      assert.equal(height, 32);
      return y + height;
    }),
  );
  assert.ok(Math.max(...bottoms) - Math.min(...bottoms) <= 1);
  const firstCard = await main
    .locator(".catalog-film-card")
    .first()
    .boundingBox();
  assert.ok(firstCard.y > Math.max(...bottoms));
  assert.ok((await searchFilters.boundingBox()).x > firstCard.x);
  const right = await views.boundingBox();
  const toolbarBounds = await toolbar.boundingBox();
  assert.equal(right.x + right.width, toolbarBounds.x + toolbarBounds.width);
  await captureUi(p, "admin-media-page-layout");
  const lines = await toolbar.locator(".glass-divider").all();
  assert.equal(lines.length, 2);
  for (const [index, group] of [sort, views].entries()) {
    const divider = await lines[index].boundingBox();
    assert.equal(divider.width, 1);
    assert.equal(divider.height, 20);
    assert.ok(divider.x < (await group.boundingBox()).x);
  }
  const search = searchFilters.getByRole("searchbox");
  await search.focus();
  assert.equal(
    await search.evaluate((el) => getComputedStyle(el).outlineStyle),
    "none",
  );
  assert.deepEqual(await searchFocusStyle(search), sharedFocus);
  assert.equal(
    await toolbar.getByRole("combobox", { name: "每页条数" }).count(),
    0,
  );
  const panel = await openFilmFilters(p);
  const select = (name) =>
    panel.locator(".glass-select").filter({
      has: p.getByRole("combobox", { name, exact: true }),
    });
  for (const [label, value] of [
    ["所属分类", "全部分类"],
    ["分辨率", "全部分辨率"],
    ["发行年份", "全部年份"],
    ["我的评分", "全部评分"],
  ]) {
    assert.equal(await select(label).textContent(), value);
    assert.ok(
      await select(label)
        .locator(".glass-select-label")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
  }
  await select("所属分类").click();
  await p.getByRole("option", { name: "全部分类", exact: true }).waitFor();
  await assertFloatingGlass(p.locator(".glass-select-dropdown"));
  await select("分辨率").click();
  const selected = p.getByRole("option", { name: "全部分辨率", exact: true });
  await selected.waitFor();
  await selected.hover();
  await p
    .getByRole("option", { name: "全部分类", exact: true })
    .waitFor({ state: "hidden" });
  assert.equal(await p.getByRole("listbox").count(), 1);
  assert.ok((await selected.boundingBox()).height < 42);
  assert.deepEqual(
    await selected.evaluate((el) => {
      const style = getComputedStyle(el);
      return [style.boxShadow, style.backgroundColor];
    }),
    ["none", "rgba(255, 112, 150, 0.12)"],
  );
  await sort.click();
  const sortMenu = p.getByRole("dialog", { name: "排序方式" });
  await assertSortSelection(sortMenu);
  await selected.waitFor({ state: "hidden" });
  await panel.waitFor({ state: "hidden" });
  assert.equal((await main.boundingBox()).width, closed.width);
  await p.keyboard.press("Escape");
  await sortMenu.waitFor({ state: "hidden" });
  assert.ok(await sort.evaluate((el) => el === document.activeElement));
  await p.locator("body[data-scroll-locked]").waitFor({ state: "detached" });
  await card.scrollIntoViewIfNeeded();
  const scroll = await p.evaluate(() => window.scrollY);
  assert.ok(scroll > 0);
  await card.click();
  await jumpToEditorSection(p, "播放版本");
  assert.ok(await p.getByRole("button", { name: "追加版本" }).isEnabled());
  await p.getByRole("button", { name: "← 返回资料列表" }).click();
  await card.waitFor();
  assert.equal(
    await card.evaluate((el) => el === document.activeElement),
    true,
  );
  const restoredScroll = await p.evaluate(() => window.scrollY);
  assert.ok(
    Math.abs(restoredScroll - scroll) <= 1,
    `${scroll} → ${restoredScroll}`,
  );

  for (const width of [1440, 1920, 2560]) {
    await p.setViewportSize({ width, height: 900 });
    const panel = await main.boundingBox();
    const bar = await p.getByRole("banner").boundingBox();
    assert.equal(panel.x, 184);
    assert.equal(bar.x, panel.x);
    assert.equal(bar.width, panel.width);
    const contentWidth = Math.min(panel.width - 36, 1536);
    for (const region of [catalogHeader, toolbar, catalogResults]) {
      const box = await region.boundingBox();
      assert.equal(box.width, contentWidth);
      assert.equal(box.x - panel.x, (panel.width - contentWidth) / 2);
    }
  }
});

test("片库下拉切换时保持网格宽度，点空白处收起时不突出触发按钮", async (t) => {
  const session = await chromium.launch({
    ...browserOptions,
    ignoreDefaultArgs: ["--hide-scrollbars"],
  });
  t.after(() => session.close());
  const p = await openPage(t, "/manage/#media", { session });
  const grid = p.getByRole("list", {
    name: "影片资料卡片",
    includeHidden: true,
  });
  await grid.waitFor();
  assert.ok(
    await p.evaluate(() => innerWidth > document.documentElement.clientWidth),
  );
  const startingWidth = (await grid.boundingBox()).width;
  const select = (name) => p.getByRole("combobox", { name, exact: true });

  const panel = await openFilmFilters(p);
  await select("所属分类").click();
  await p.getByRole("option", { name: "全部分类", exact: true }).waitFor();
  assert.equal((await grid.boundingBox()).width, startingWidth);

  const resolution = select("分辨率");
  await resolution.click();
  const option = p.getByRole("option", { name: "全部分辨率", exact: true });
  await option.waitFor();
  await p
    .getByRole("option", { name: "全部分类", exact: true })
    .waitFor({ state: "hidden" });
  assert.equal((await grid.boundingBox()).width, startingWidth);

  await panel.getByText("筛选影片", { exact: true }).click();
  await option.waitFor({ state: "hidden" });
  await p.locator("body[data-scroll-locked]").waitFor({ state: "detached" });
  assert.equal((await grid.boundingBox()).width, startingWidth);
  assert.equal(
    await resolution.evaluate((el) => el.matches(":focus-visible")),
    false,
  );

  await resolution.focus();
  await p.keyboard.press("ArrowDown");
  await option.waitFor();
  await p.keyboard.press("Escape");
  await p.waitForFunction(
    () => document.activeElement?.getAttribute("aria-label") === "分辨率",
  );
  assert.ok(await resolution.evaluate((el) => el.matches(":focus-visible")));
  await option.waitFor({ state: "hidden" });

  await p.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  const toolbar = p.locator(".media-catalog-tools");
  const viewport = p.viewportSize();
  const margins = viewport.width - (await toolbar.boundingBox()).width;
  for (const width of [704, 710, 932, 940]) {
    await p.setViewportSize({
      ...viewport,
      width: Math.round(margins + width),
    });
    const bounds = await toolbar.boundingBox();
    const search = await toolbar.getByRole("search").boundingBox();
    assert.ok(search.x >= bounds.x, "换行前后搜索框都应留在工具栏内");
  }
});

test("管理影片按分辨率与中文字幕筛选，清除保留排序", async (t) => {
  const fixtures = new Map(responses);
  const queries = [];
  fixtures.set("/api/manage/media", (route) => {
    const query = new URL(route.request().url()).searchParams;
    const empty = query.get("q") === "没有匹配的影片";
    if (query.get("pageSize") !== "1") queries.push(Object.fromEntries(query));
    return route.fulfill({
      json: {
        ...pageOf(empty ? [] : catalog.slice(0, 2)),
        total: empty ? 0 : 143,
        page: Number(query.get("page")),
        pageSize: Number(query.get("pageSize")),
      },
    });
  });
  const p = await openPage(t, "/manage/#media", {
    fixtures,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  await p.evaluate(() => {
    history.replaceState(
      { catalog: { kind: "media", sort: "name", toolsOpen: false } },
      "",
    );
  });
  await p.reload();
  const subtitle = p.locator(".catalog-index .glass-header > div > span");
  await p.getByText("143 部", { exact: true }).waitFor();
  const box = (name) => p.getByRole("combobox", { name, exact: true });
  async function choose(field, value) {
    await box(field).click();
    await p.getByRole("option", { name: value, exact: true }).click();
  }
  const panel = await openFilmFilters(p);
  await box("所属分类").tap();
  await p.getByRole("option", { name: "全部分类", exact: true }).waitFor();
  await box("发行年份").tap();
  await p.getByRole("option", { name: "全部年份", exact: true }).waitFor();
  await p
    .getByRole("option", { name: "全部分类", exact: true })
    .waitFor({ state: "hidden" });
  assert.equal(await p.getByRole("combobox", { expanded: true }).count(), 1);
  await p.keyboard.press("Escape");
  await panel.getByRole("button", { name: "关闭", exact: true }).click();
  await panel.waitFor({ state: "hidden" });
  await p.getByRole("button", { name: "添加时间 ↓" }).tap();
  const sortMenu = p.getByRole("dialog", { name: "排序方式" });
  await sortMenu.getByRole("button", { name: "发行年份" }).tap();
  await sortMenu.getByRole("button", { name: "升序 ↑" }).tap();
  assert.equal(
    await sortMenu.getByRole("button", { name: /名称|评分/ }).count(),
    0,
  );
  assert.equal(queries.at(-1).sort, "createdAt");
  await sortMenu.getByRole("button", { name: "确认" }).tap();
  await sortMenu.waitFor({ state: "hidden" });
  await p.getByRole("button", { name: "发行年份 ↑" }).waitFor();
  await openFilmFilters(p);
  await choose("分辨率", "1080p");
  await panel.getByText("不支持", { exact: true }).tap();
  await panel.getByRole("button", { name: "查看 143 部影片" }).tap();
  await p.getByRole("list", { name: "影片资料卡片" }).waitFor();
  assert.deepEqual(
    ["page", "sort", "direction", "resolution", "chineseSubtitles"].map(
      (name) => queries.at(-1)[name],
    ),
    ["1", "year", "asc", "1080p", "unsupported"],
  );
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.reload();
  const summary = p.getByRole("group", { name: "已选筛选条件" });
  await summary.getByText("中文字幕 · 不支持").waitFor();
  await summary.getByRole("button", { name: "移除分辨率 · 1080p" }).tap();
  await p.getByRole("list", { name: "影片资料卡片" }).waitFor();
  assert.equal(queries.at(-1).resolution, undefined);
  assert.equal(queries.at(-1).chineseSubtitles, "unsupported");
  await p.getByRole("button", { name: "清除筛选" }).click();
  await p.getByRole("list", { name: "影片资料卡片" }).waitFor();
  assert.equal(queries.at(-1).chineseSubtitles, undefined);
  assert.equal(queries.at(-1).sort, "year");
  assert.equal(queries.at(-1).direction, "asc");

  const search = p.getByRole("searchbox", { name: "搜索资料" });
  await search.fill("样片");
  await search.press("Enter");
  const pagination = p.getByRole("group", { name: "影片分页" });
  await pagination.getByRole("button", { name: "下一页" }).click();
  const jump = pagination.getByRole("textbox", { name: "跳至" });
  await jump.waitFor();
  assert.equal(await jump.inputValue(), "2");
  assert.equal(queries.at(-1).page, "2");
  await jump.fill("6");
  await jump.press("Enter");
  const next = pagination.getByRole("button", { name: "下一页" });
  await next.waitFor();
  assert.equal(queries.at(-1).page, "6");
  assert.ok(await next.isDisabled());
  const pageSize = pagination.getByRole("combobox", { name: "每页条数" });
  await p.setViewportSize({ width: 320, height: 844 });
  await openFilmFilters(p);
  assert.ok(
    await p
      .locator(".work-filter-selects .glass-select-label")
      .evaluateAll(
        (labels) =>
          labels.length === 4 &&
          labels.every((label) => label.scrollWidth <= label.clientWidth),
      ),
  );
  await panel.getByRole("button", { name: "关闭", exact: true }).tap();
  await panel.waitFor({ state: "hidden" });
  const narrowFooter = await pagination.boundingBox();
  assert.equal(narrowFooter.height, 44);
  assert.ok(narrowFooter.x + narrowFooter.width <= 320);
  assert.equal((await next.boundingBox()).y, narrowFooter.y);
  assert.equal((await jump.boundingBox()).y, narrowFooter.y);
  await pageSize.click();
  await p.getByRole("option", { name: "50 条 / 页", exact: true }).click();
  await jump.waitFor();
  assert.equal(await jump.inputValue(), "1");
  assert.deepEqual(
    ["page", "pageSize", "q", "sort", "direction"].map(
      (name) => queries.at(-1)[name],
    ),
    ["1", "50", "样片", "year", "asc"],
  );
  assert.equal(await p.evaluate(() => window.scrollY), 0);
  await search.fill("搜索示例");
  await Promise.all([
    p.waitForRequest((request) => {
      const url = new URL(request.url());
      return (
        url.pathname === "/api/manage/media" &&
        url.searchParams.get("q") === "搜索示例"
      );
    }),
    p
      .getByRole("search")
      .getByRole("button", { name: "搜索", exact: true })
      .click(),
  ]);
  await p.getByRole("button", { name: "清除搜索" }).click();
  await p.waitForFunction(() => history.state.catalog.q === "");
  assert.equal(await search.inputValue(), "");
  await search.fill("没有匹配的影片");
  await search.press("Enter");
  const results = p.locator(".media-catalog-results");
  await results.getByText("暂时没有符合条件的资料", { exact: true }).waitFor();
  assert.equal(await subtitle.textContent(), "0 部");
  assert.equal(await pagination.count(), 0);
  await results.getByRole("button", { name: "清除搜索与筛选" }).click();
  await pagination.waitFor();
  assert.equal(await search.inputValue(), "");
  assert.equal(await subtitle.textContent(), "143 部");
});

test("管理片库叠加搜索和七项筛选，切换视图与编辑返回保留条件", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/categories", [{ id: "drama", name: "剧情" }]);
  const previews = [],
    results = [];
  fixtures.set("/api/manage/media", (route) => {
    const query = Object.fromEntries(
      new URL(route.request().url()).searchParams,
    );
    (query.pageSize === "1" ? previews : results).push(query);
    return route.fulfill({
      json: { ...pageOf([film]), total: query.chineseSubtitles ? 1 : 8 },
    });
  });
  const p = await openPage(t, "/manage/#media", { fixtures });
  const search = p.getByRole("searchbox", { name: "搜索资料" });
  await search.fill("测试");
  await search.press("Enter");
  await p.getByText("8 部", { exact: true }).waitFor();
  const panel = await openFilmFilters(p);
  for (const [name, option] of [
    ["所属分类", "剧情"],
    ["发行年份", "2026"],
    ["我的评分", "5 星"],
    ["分辨率", "4K / 2160p"],
  ]) {
    await panel.getByRole("combobox", { name, exact: true }).click();
    await p.getByRole("option", { name: option, exact: true }).click();
  }
  for (const label of ["未收藏", "已看", "支持"])
    await panel.getByText(label, { exact: true }).click();
  const apply = panel.getByRole("button", { name: "查看 1 部影片" });
  await apply.waitFor();
  const criteria = {
    q: "测试",
    categoryId: "drama",
    year: "2026",
    ratingMin: "5",
    resolution: "2160p",
    favorite: "false",
    watched: "true",
    chineseSubtitles: "supported",
  };
  assert.deepEqual(previews.at(-1), { ...criteria, pageSize: "1" });
  assert.equal(results.at(-1).chineseSubtitles, undefined);
  await apply.click();
  await p.getByText("1 部", { exact: true }).waitFor();
  assert.deepEqual(results.at(-1), {
    ...criteria,
    page: "1",
    pageSize: "24",
    sort: "createdAt",
    direction: "desc",
  });
  await p
    .getByRole("radiogroup", { name: "影片展示方式" })
    .getByText("列表")
    .click();
  const edit = p.getByRole("button", { name: "编辑资料", exact: true });
  await edit.click();
  await p.getByRole("button", { name: "← 返回资料列表" }).click();
  await edit.waitFor();
  const summary = p.getByRole("group", { name: "已选筛选条件" });
  assert.equal(await summary.getByRole("button", { name: /^移除/ }).count(), 7);
  await summary.getByRole("button", { name: "清除筛选" }).click();
  await p.getByText("8 部", { exact: true }).waitFor();
  assert.equal(await search.inputValue(), "测试");
  assert.ok(await p.getByRole("radio", { name: "列表" }).isChecked());
});

test("管理片库分页支持点页码、原页重试、编辑后返回，切换分类回到首页", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/categories", [{ id: "movies", name: "电影" }]);
  let failLastPage = true;
  const requests = [];
  fixtures.set("/api/manage/media", (route) => {
    const params = new URL(route.request().url()).searchParams;
    const page = Number(params.get("page"));
    requests.push(Object.fromEntries(params));
    if (page === 16 && failLastPage) {
      failLastPage = false;
      return route.fulfill({ status: 503, json: { message: "片库暂不可用" } });
    }
    return route.fulfill({
      json: {
        ...pageOf(page === 16 ? [film] : catalog),
        total: params.has("categoryId") ? 24 : 361,
        page,
      },
    });
  });
  const p = await openPage(t, "/manage/#media", {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  const footer = p.getByRole("group", { name: "影片分页" });
  const pager = footer.getByRole("navigation", { name: "分页" });
  const next = pager.getByRole("button", { name: "下一页" });
  await pager.getByText("1–24 / 361 条").waitFor();
  assert.ok(await pager.getByRole("button", { name: "上一页" }).isDisabled());
  await pager.getByRole("button", { name: "页 5", exact: true }).click();
  await pager.getByText("97–120 / 361 条").waitFor();
  assert.equal(await p.evaluate(() => window.scrollY), 0);
  assert.equal(await pager.locator('[aria-current="page"]').innerText(), "5");
  assert.equal((await footer.boundingBox()).height, 32);
  await pager.getByRole("button", { name: "页 16", exact: true }).click();
  await p.getByRole("alert").getByText("片库暂不可用").waitFor();
  await p.getByRole("button", { name: "重试", exact: true }).click();
  await pager.getByText("361–361 / 361 条").waitFor();
  assert.ok(await next.isDisabled());
  assert.deepEqual(
    requests.map((query) => query.page),
    ["1", "5", "16", "16"],
  );
  await p
    .getByRole("radiogroup", { name: "影片展示方式" })
    .getByText("列表")
    .click();
  const edit = p.getByRole("button", { name: "编辑资料", exact: true });
  await edit.click();
  await p.getByRole("button", { name: "← 返回资料列表" }).click();
  await edit.waitFor();
  assert.ok(await edit.evaluate((node) => node === document.activeElement));
  assert.ok(await p.getByRole("radio", { name: "列表" }).isChecked());
  assert.equal(await pager.locator('[aria-current="page"]').innerText(), "16");
  const panel = await openFilmFilters(p);
  await panel.getByRole("combobox", { name: "所属分类", exact: true }).click();
  await p.getByRole("option", { name: "电影", exact: true }).click();
  await panel.getByRole("button", { name: "查看 24 部影片" }).click();
  await pager.getByText("1–24 / 24 条").waitFor();
  assert.equal(requests.at(-1).page, "1");
  assert.equal(requests.at(-1).categoryId, "movies");
  assert.ok(await next.isDisabled());
});

test("管理片库横图居中铺满卡片，缺图和图片请求失败可回退", async (t) => {
  const fixtures = new Map(responses);
  const covers = [
    { posterId: "poster", backdropId: "scene" },
    { posterId: "poster" },
    { backdropId: "scene" },
    { posterId: "poster", backdropId: "broken" },
    {},
  ];
  fixtures.set(
    "/api/manage/media",
    pageOf(
      covers.map((art, i) => ({
        ...catalog[i],
        identifier: null,
        ...art,
      })),
    ),
  );
  for (const [id, width, height] of [
    ["poster", 60, 90],
    ["scene", 108, 60],
  ]) {
    fixtures.set("/api/art/" + id, (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="tan"/></svg>`,
      }),
    );
  }
  fixtures.set("/api/art/broken", (route) => route.fulfill({ status: 404 }));
  const page = await openPage(t, "/manage/#media", { fixtures });
  const group = page.getByRole("radiogroup", { name: "影片展示方式" });
  const pick = (name) => group.getByRole("radio", { name, exact: true });
  const boxes = page.locator(".film-cover");

  async function checkCovers(name, ratio, ids) {
    assert.ok(await pick(name).isChecked());
    await page.waitForFunction((ids) => {
      const boxes = Array.from(document.querySelectorAll(".film-cover"));
      return ids.every((id, i) => {
        const img = boxes[i]?.querySelector("img");
        return img?.naturalWidth > 0 && img.src.endsWith("/api/art/" + id);
      });
    }, ids);
    assert.equal(await boxes.last().innerText(), "暂无封面");
    assert.equal(await boxes.last().locator("img").count(), 0);
    for (const box of await boxes.all()) {
      const rect = await box.boundingBox();
      assert.ok(Math.abs(rect.width / rect.height - ratio) < 0.02);
    }
    for (const img of await boxes.locator("img").all()) {
      const art = await img.evaluate((el) => {
        const style = getComputedStyle(el);
        const frame = el.closest(".film-cover");
        return {
          fit: style.objectFit,
          position: style.objectPosition,
          fills:
            el.clientWidth === frame.clientWidth &&
            el.clientHeight === frame.clientHeight,
        };
      });
      assert.deepEqual(art, { fit: "cover", position: "50% 50%", fills: true });
    }
  }

  await checkCovers("横图", 3 / 2, ["scene", "poster", "scene", "poster"]);
  assert.equal(await pick("海报").count(), 0);
  await page.evaluate(() => {
    history.replaceState(
      { catalog: { ...history.state.catalog, filmView: "poster" } },
      "",
    );
  });
  await page.reload();
  await checkCovers("横图", 3 / 2, ["scene", "poster", "scene", "poster"]);
  await pick("横图").press("ArrowRight");
  assert.ok(await pick("列表").isChecked());
  await page.getByRole("table", { name: "影片资料" }).waitFor();
  const thumbnail = page.locator(".catalog-art img").first();
  assert.equal(await thumbnail.getAttribute("src"), "/api/art/scene");
  assert.equal(
    await thumbnail.evaluate((el) => getComputedStyle(el).objectFit),
    "contain",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await group.getByText("横图", { exact: true }).click();
  await checkCovers("横图", 3 / 2, ["scene", "poster", "scene", "poster"]);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
});

test("管理演员默认女性，按分类、收藏、性别与搜索组合查询并保留排序和返回位置", async (t) => {
  const fixtures = new Map(responses);
  const people = Promise.withResolvers();
  const queries = [],
    previews = [];
  const person = {
    id: "21111111-1111-4111-8111-111111111111",
    fullName: "林夏",
    gender: "female",
    categoryId: "drama",
    categoryName: "剧情",
    portraitId: "actor-sample",
    workCount: 23,
    isFavorite: true,
  };
  const more = {
    ...person,
    id: "31111111-1111-4111-8111-111111111111",
    fullName: "长名称测试演员".repeat(4),
    categoryName: "长分类名称".repeat(4),
    workCount: 0,
    portraitId: null,
  };
  fixtures.set("/api/categories", [{ id: "drama", name: "剧情" }]);
  fixtures.set("/api/people/" + person.id, { record: person, cast: [] });
  fixtures.set("/api/art/actor-sample", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="160"><rect width="120" height="160" fill="#315774"/></svg>',
    }),
  );
  fixtures.set("/api/people", async (route) => {
    await people.promise;
    const params = Object.fromEntries(
      new URL(route.request().url()).searchParams,
    );
    (params.pageSize === "1" ? previews : queries).push(params);
    const empty = params.q === "没有匹配的演员";
    return route.fulfill({
      json: {
        items: empty ? [] : [person, more],
        total: empty ? 0 : params.gender === "unknown" ? 2 : 32,
        page: Number(params.page),
        pageSize: Number(params.pageSize),
      },
    });
  });
  const p = await openPage(t, "/manage/#actors", { fixtures });
  const placeholder = p
    .getByRole("status", { name: "正在加载演员" })
    .locator("i")
    .first();
  await placeholder.waitFor();
  const initial = await placeholder.boundingBox();
  people.resolve();
  const header = p.locator(".glass-page-layout > .glass-header");
  await header.getByText("32 人").waitFor();
  assert.equal(
    await header
      .getByRole("heading", { name: "演员" })
      .evaluate((n) => getComputedStyle(n).fontSize),
    "24px",
  );
  assert.deepEqual(queries[0], {
    gender: "female",
    sort: "count",
    direction: "desc",
    page: "1",
    pageSize: "24",
  });
  const cards = p.getByRole("group", { name: "演员资料卡片" });
  const first = cards.getByRole("link", { name: "查看林夏" });
  assert.equal(await first.getAttribute("href"), "#actors/" + person.id);
  const caption = cards.locator(".g2-actor-copy").first();
  await caption.getByText("剧情").waitFor();
  await caption.getByText("23 部").waitFor();
  await caption.getByRole("img", { name: "已收藏" }).waitFor();
  await cards.getByText("0 部").waitFor();
  const card = await first.boundingBox();
  for (const key of ["x", "y", "width", "height"]) {
    assert.ok(
      Math.abs(card[key] - initial[key]) < 0.5,
      "骨架与肖像卡未对齐 " + key,
    );
  }
  for (const mode of ["浅色", "深色"]) {
    await setAdminAppearance(p, mode);
    const light = mode === "浅色";
    const style = await caption.evaluate((el) => {
      const css = getComputedStyle(el);
      return {
        background: css.backgroundColor,
        image: css.backgroundImage,
        filter: css.backdropFilter,
        cardShadow: getComputedStyle(el.parentElement).boxShadow,
        border: css.borderWidth,
        shadow: css.boxShadow,
        title: getComputedStyle(el.querySelector("strong")).color,
        meta: getComputedStyle(el.querySelector(".actor-summary span")).color,
      };
    });
    assert.deepEqual(style, {
      background: "rgba(0, 0, 0, 0)",
      image: "none",
      filter: "none",
      cardShadow: "none",
      border: "0px",
      shadow: "none",
      title: light ? "rgb(35, 41, 56)" : "rgb(244, 245, 248)",
      meta: light ? "rgb(78, 89, 107)" : "rgb(188, 194, 206)",
    });
  }
  const checkPortrait = async () => {
    const photo = cards.locator(".g2-portrait .g2-art img:last-child").first();
    const bounds = await photo.evaluate(async (img) => {
      await img.decode();
      await Promise.all(
        img.getAnimations().map((animation) => animation.finished),
      );
      const { width, height, bottom } = img.getBoundingClientRect();
      return { width, height, bottom, fit: getComputedStyle(img).objectFit };
    });
    const footer = await caption.boundingBox();
    assert.equal(bounds.fit, "contain");
    assert.ok(
      bounds.width > 0 && Math.abs(bounds.width - bounds.height) < 1,
      "头像应完整显示在正方形内",
    );
    assert.ok(
      await cards.locator(".g2-portrait").evaluateAll((nodes) =>
        nodes.every((node) => {
          const { width, height } = node.getBoundingClientRect();
          const radius = parseFloat(getComputedStyle(node).borderTopLeftRadius);
          return (
            Math.abs(width - height) < 1 && radius > 0 && radius < width / 2
          );
        }),
      ),
      "照片和缺图占位都应使用圆角正方形",
    );
    assert.ok(bounds.bottom <= footer.y + 0.5, "信息栏不得遮挡头像");
  };
  await first.hover();
  await checkPortrait();
  const toolbar = p.getByRole("group", { name: "搜索与筛选" });
  const open = toolbar.getByRole("button", { name: /^筛选/ });
  const panel = p.getByRole("dialog", { name: "筛选演员" });
  const summary = p.getByRole("group", { name: "已选筛选条件" });
  const apply = async (total = 32) => {
    await panel
      .getByRole("button", { name: "查看 " + total + " 位演员" })
      .click();
    await panel.waitFor({ state: "hidden" });
    await first.waitFor();
  };
  await summary.getByText("性别 · 女").waitFor();
  assert.equal(await toolbar.getByRole("combobox").count(), 0);
  await p
    .getByRole("group", { name: "演员分页" })
    .getByRole("button", { name: "下一页" })
    .click();
  await first.waitFor();
  assert.equal(queries.at(-1).page, "2");
  await open.click();
  await panel.getByText("已收藏", { exact: true }).click();
  await panel.getByRole("button", { name: "查看 32 位演员" }).waitFor();
  assert.deepEqual(previews.at(-1), {
    gender: "female",
    favorite: "true",
    pageSize: "1",
  });
  await p.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  assert.equal(queries.at(-1).page, "2");
  await open.click();
  await panel.getByRole("combobox", { name: "所属分类" }).click();
  await p.getByRole("option", { name: "剧情", exact: true }).click();
  await panel.getByText("未收藏", { exact: true }).click();
  await panel.getByText("男", { exact: true }).click();
  assert.equal(queries.at(-1).page, "2");
  await apply();
  assert.equal(queries.at(-1).page, "1");
  assert.equal(queries.at(-1).favorite, "false");
  const order = toolbar.getByRole("button", { name: "作品数量 ↓" });
  const menu = p.getByRole("dialog", { name: "排序方式" });
  await order.click();
  await menu.getByRole("button", { name: "作品数量", pressed: true }).waitFor();
  assert.equal(
    await menu.getByRole("button", { name: /名称|评分|发行年份/ }).count(),
    0,
  );
  await menu.getByRole("button", { name: "添加时间" }).click();
  await menu.getByRole("button", { name: "升序 ↑" }).click();
  assert.equal(queries.at(-1).sort, "count");
  await menu.getByRole("button", { name: "确认" }).click();
  await menu.waitFor({ state: "hidden" });
  await first.waitFor();
  const input = toolbar.getByRole("searchbox");
  await input.fill("  林  ");
  await input.press("Enter");
  await first.waitFor();
  assert.deepEqual(queries.at(-1), {
    gender: "male",
    categoryId: "drama",
    favorite: "false",
    q: "林",
    sort: "createdAt",
    direction: "asc",
    page: "1",
    pageSize: "24",
  });
  await first.click();
  await p.getByRole("link", { name: "返回演员列表" }).click();
  await first.waitFor();
  await p.waitForFunction(() =>
    document.activeElement?.id.startsWith("catalog-"),
  );
  assert.equal(await input.inputValue(), "  林  ");
  await summary.getByText("未收藏", { exact: true }).waitFor();
  await summary.getByText("性别 · 男").waitFor();
  await toolbar.getByRole("button", { name: "添加时间 ↑" }).click();
  await menu.getByRole("button", { name: "重置" }).click();
  await menu.getByRole("button", { name: "作品数量", pressed: true }).waitFor();
  await menu.getByRole("button", { name: "降序 ↓", pressed: true }).waitFor();
  await p.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  await summary.getByRole("button", { name: "移除未收藏" }).click();
  await first.waitFor();
  assert.equal(queries.at(-1).favorite, undefined);
  assert.equal(queries.at(-1).gender, "male");
  await summary.getByRole("button", { name: "清除筛选" }).click();
  await first.waitFor();
  assert.deepEqual(queries.at(-1), {
    q: "林",
    sort: "createdAt",
    direction: "asc",
    page: "1",
    pageSize: "24",
  });
  await p.reload();
  await first.waitFor();
  assert.equal(queries.at(-1).gender, undefined);
  await p.setViewportSize({ width: 320, height: 820 });
  await open.click();
  await panel.getByText("未填写", { exact: true }).click();
  await apply(2);
  assert.deepEqual(previews.at(-1), {
    q: "林",
    gender: "unknown",
    pageSize: "1",
  });
  assert.equal(queries.at(-1).gender, "unknown");
  await open.click();
  await panel.getByRole("button", { name: "重置" }).click();
  await panel.getByRole("button", { name: "查看 32 位演员" }).waitFor();
  await panel
    .getByRole("radiogroup", { name: "演员性别" })
    .getByRole("radio", { name: "全部", checked: true })
    .waitFor();
  assert.equal(queries.at(-1).gender, "unknown");
  await apply();
  assert.equal(await summary.count(), 0);
  await toolbar.getByRole("button", { name: "添加时间 ↑" }).click();
  await menu.getByRole("button", { name: "重置" }).click();
  await menu.getByRole("button", { name: "确认" }).click();
  await menu.waitFor({ state: "hidden" });
  await first.waitFor();
  assert.deepEqual(queries.at(-1), {
    q: "林",
    sort: "count",
    direction: "desc",
    page: "1",
    pageSize: "24",
  });
  await input.fill("没有匹配的演员");
  await input.press("Enter");
  await p.getByText("没有符合条件的演员", { exact: true }).waitFor();
  await p.getByRole("button", { name: "清除搜索与筛选" }).click();
  await first.waitFor();
  assert.equal(queries.at(-1).q, undefined);
  for (const width of [1440, 900, 390, 320]) {
    await p.setViewportSize({ width, height: 844 });
    // AppShell and pagination measure their containers in separate ResizeObservers.
    await p.waitForFunction((width) => {
      const shell = document.querySelector(".g2-app-shell");
      const footer = document.querySelector(".media-catalog-pagination");
      return (
        innerWidth === width &&
        shell &&
        footer &&
        (shell.dataset.narrow === "true") === shell.clientWidth < 680 &&
        !!footer.querySelector(".glass-pagination-simple-pager") ===
          footer.clientWidth < 800 &&
        document.documentElement.scrollWidth <= innerWidth
      );
    }, width);
    const clipped = await toolbar
      .locator(".glass-button")
      .evaluateAll((nodes) =>
        nodes
          .filter((n) => n.scrollWidth > n.clientWidth)
          .map((n) => [n.innerText, n.scrollWidth, n.clientWidth]),
      );
    assert.deepEqual(clipped, [], "筛选项宽度不足，视口 " + width);
    await checkPortrait();
    assert.ok(
      await cards
        .getByText("0 部")
        .evaluate((n) => n.scrollWidth <= n.clientWidth),
    );
  }
});

test("管理演员详情保留完整资料，横图优先并支持翻页、确认排序与编辑作品", async (t) => {
  const fixtures = new Map(responses);
  const id = "21111111-1111-4111-8111-111111111111";
  const record = {
    id,
    fullName: "林夏",
    detailedName: "Lin Xia",
    gender: "female",
    categoryName: "剧情",
    portraitId: "face",
    workCount: 25,
  };
  fixtures.set("/api/people/" + id, {
    record,
    firstYear: 2011,
    lastYear: 2026,
    cast: ["林远", "李楠"],
  });
  const queries = [];
  const requests = [];
  for (const key of ["face", "wide", "unused", "broken", "fallback"]) {
    fixtures.set("/api/art/" + key, (route) => {
      requests.push(key);
      return key === "broken"
        ? route.fulfill({ status: 404 })
        : route.fulfill({
            contentType: "image/svg+xml",
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="160"><rect width="120" height="160" fill="#315774"/></svg>',
          });
    });
  }
  fixtures.set("/api/media", (route) => {
    const query = Object.fromEntries(
      new URL(route.request().url()).searchParams,
    );
    queries.push(query);
    const page = Number(query.page);
    const items =
      page === 2
        ? [{ ...film, title: "第 25 部" }]
        : [
            { ...film, backdropId: "wide", posterId: "unused" },
            {
              ...film,
              id: "second",
              title: "片名".repeat(40),
              backdropId: "broken",
              posterId: "fallback",
            },
            { ...film, id: "third", title: "缺封面" },
          ];
    return route.fulfill({ json: { ...pageOf(items), page, total: 25 } });
  });
  const p = await openPage(t, "/manage/#actors/" + id, { fixtures });
  const title = p.getByRole("heading", { name: "林夏" });
  await title.waitFor();
  assert.equal(
    await title.evaluate((n) => getComputedStyle(n).fontSize),
    "24px",
  );
  const works = p.getByRole("region", { name: "参演作品" });
  const profile = p.getByRole("region", { name: "演员资料" });
  for (const text of [
    "Lin Xia",
    "演员 · 女 · 剧情",
    "馆藏作品",
    "25 部",
    "馆藏作品年份",
    "2011–2026",
    "合作演员",
    "林远、李楠",
  ])
    await profile.getByText(text, { exact: true }).waitFor();
  await works.getByText("25 部", { exact: true }).waitFor();
  assert.deepEqual(queries[0], {
    actorId: id,
    page: "1",
    pageSize: "24",
    sort: "createdAt",
    direction: "desc",
  });
  assert.deepEqual(
    await profile.evaluate((node) => [
      getComputedStyle(node).backgroundColor,
      getComputedStyle(node).backdropFilter,
    ]),
    ["rgba(0, 0, 0, 0)", "none"],
  );
  const sortButton = works.getByRole("button", { name: "添加时间 ↓" });
  const card = works.getByRole("article").first();
  for (const target of [
    p.getByRole("link", { name: "返回演员列表" }),
    profile.getByRole("button", { name: "编辑演员" }),
    sortButton,
    card.getByRole("button", { name: "编辑" + film.title }),
  ]) {
    await target.hover();
    const paint = await target.evaluate(async (el) => {
      await Promise.allSettled(el.getAnimations().map((a) => a.finished));
      const style = getComputedStyle(el);
      return [
        style.backgroundColor,
        style.backgroundImage,
        style.borderTopWidth,
        style.boxShadow,
      ];
    });
    assert.deepEqual(paint, ["rgba(0, 0, 0, 0)", "none", "0px", "none"]);
  }
  await p.getByRole("tooltip").filter({ hasText: film.title }).waitFor();
  await card.locator('img[src="/api/art/wide"]').last().waitFor();
  await card.getByText(film.title, { exact: true }).waitFor();
  await card.getByText("2026 · 测试").waitFor();
  const menu = p.getByRole("dialog", { name: "排序方式" });
  await sortButton.click();
  await menu.getByRole("button", { name: "我的评分" }).click();
  await p.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  assert.equal(queries.length, 1);
  assert.ok(await sortButton.evaluate((el) => el === document.activeElement));
  await sortButton.click();
  await assertSortSelection(menu);
  await menu.getByRole("button", { name: "我的评分" }).click();
  await menu.getByRole("button", { name: "确认" }).click();
  await menu.waitFor({ state: "hidden" });
  assert.deepEqual(queries.at(-1), { ...queries[0], sort: "rating" });
  await works.getByRole("button", { name: "我的评分 ↓" }).click();
  await menu.getByRole("button", { name: "重置" }).click();
  assert.equal(queries.at(-1).sort, "rating");
  await menu.getByRole("button", { name: "确认" }).click();
  await menu.waitFor({ state: "hidden" });
  await sortButton.waitFor();
  const covers = works.locator(".g2-cover");
  await covers.nth(1).locator('img[src="/api/art/fallback"]').last().waitFor();
  await covers.nth(2).getByText("暂无图片").waitFor();
  assert.ok(requests.includes("wide") && !requests.includes("unused"));
  for (const width of [1920, 1440, 760, 390, 320]) {
    await p.setViewportSize({ width, height: 844 });
    await p.waitForFunction(
      () => document.documentElement.scrollWidth <= innerWidth,
    );
    const heading = await title.boundingBox();
    const facts = await profile.locator("dl").boundingBox();
    if (width >= 1440) {
      assert.ok(facts.x >= heading.x + heading.width);
      assert.ok(
        facts.y < heading.y + heading.height &&
          facts.y + facts.height > heading.y,
      );
      const [count, years, cast] = await profile
        .locator("dt")
        .evaluateAll((labels) =>
          labels.map((label) => label.getBoundingClientRect().left),
        );
      const textRight = await profile
        .locator(
          '.catalog-profile-name :is(small, h1, [aria-label="详细名称"])',
        )
        .evaluateAll((fields) =>
          Math.max(
            ...fields.map((field) => {
              const text = document.createRange();
              text.selectNodeContents(field);
              return text.getBoundingClientRect().right;
            }),
          ),
        );
      const leftGap = facts.x - textRight;
      const rightGap = count - facts.x - 1;
      assert.ok(
        Math.abs(leftGap - rightGap) < 1,
        "姓名与馆藏之间的分割线应两侧等距",
      );
      assert.ok(rightGap >= 20 && rightGap <= 36);
      assert.ok(
        years - count <= 160 && cast - years <= 200,
        "宽屏统计列间距应有上限",
      );
    } else {
      assert.ok(facts.y >= heading.y + heading.height);
      assert.equal(facts.x, (await profile.boundingBox()).x);
    }
    const { width: w, height: h } = await covers.first().boundingBox();
    assert.ok(Math.abs(w / h - 16 / 9) < 0.01);
    const image = p.locator(".actor-portrait img:last-child");
    assert.equal(
      await image.evaluate((n) => getComputedStyle(n).objectFit),
      "contain",
    );
  }
  await works.getByRole("button", { name: "下一页" }).click();
  await works.getByText("第 25 部").waitFor();
  assert.equal(queries.at(-1).page, "2");
  await sortButton.click();
  await menu.getByRole("button", { name: "发行年份" }).click();
  await menu.getByRole("button", { name: /升序/ }).click();
  assert.equal(queries.at(-1).page, "2");
  await menu.getByRole("button", { name: "确认" }).click();
  await menu.waitFor({ state: "hidden" });
  await works.getByRole("button", { name: "发行年份 ↑" }).waitFor();
  assert.deepEqual(queries.at(-1), {
    ...queries[0],
    page: "1",
    sort: "year",
    direction: "asc",
  });
  await works.getByRole("button", { name: "编辑" + film.title }).click();
  await p.getByRole("button", { name: "← 返回资料列表" }).click();
  await title.waitFor();
  assert.equal(new URL(p.url()).hash, "#actors/" + id);
});

test("管理演员筛选和计数限定当前演员，确认后从第一页开始，编辑返回恢复筛选", async (t) => {
  const fixtures = new Map(responses);
  const actorId = "21111111-1111-4111-8111-111111111111";
  fixtures.set("/api/people/" + actorId, {
    record: {
      id: actorId,
      fullName: "林夏",
      categoryName: "剧情",
      workCount: 25,
    },
    cast: [],
  });
  const requests = [];
  for (const path of ["/api/media", "/api/manage/media"]) {
    fixtures.set(path, (route) => {
      const query = Object.fromEntries(
        new URL(route.request().url()).searchParams,
      );
      requests.push({ path, query });
      return route.fulfill({
        json: {
          ...pageOf([film]),
          total: query.chineseSubtitles ? 1 : 25,
          page: Number(query.page ?? 1),
        },
      });
    });
  }
  const p = await openPage(t, "/manage/#actors/" + actorId, { fixtures });
  const works = p.getByRole("region", { name: "参演作品" });
  await works.getByRole("button", { name: "下一页" }).click();
  const edit = works.getByRole("button", { name: "编辑" + film.title });
  await edit.waitFor();
  assert.equal(requests.at(-1).query.page, "2");
  const panel = await openFilmFilters(p);
  await panel.getByText("已收藏", { exact: true }).click();
  await panel.getByText("未标注", { exact: true }).click();
  const apply = panel.getByRole("button", { name: "查看 1 部影片" });
  await apply.waitFor();
  const scope = { actorId, favorite: "true", chineseSubtitles: "unknown" };
  assert.deepEqual(requests.at(-1), {
    path: "/api/manage/media",
    query: { ...scope, pageSize: "1" },
  });
  await apply.click();
  await works.getByText("1 部", { exact: true }).waitFor();
  assert.deepEqual(requests.at(-1), {
    path: "/api/manage/media",
    query: {
      ...scope,
      sort: "createdAt",
      direction: "desc",
      page: "1",
      pageSize: "24",
    },
  });
  await edit.click();
  await p.getByRole("button", { name: "← 返回资料列表" }).click();
  await edit.waitFor();
  await works.getByText("中文字幕 · 未标注").waitFor();
  await works.getByRole("button", { name: "移除中文字幕 · 未标注" }).click();
  await works.getByText("25 部", { exact: true }).waitFor();
  assert.deepEqual(requests.at(-1), {
    path: "/api/media",
    query: {
      actorId,
      favorite: "true",
      sort: "createdAt",
      direction: "desc",
      page: "1",
      pageSize: "24",
    },
  });
  await works.getByRole("button", { name: "清除筛选", exact: true }).click();
  await works.getByRole("button", { name: "筛选", exact: true }).waitFor();
});

test("管理演员编辑保留版本和头像变更，失败后保留输入，成功后刷新资料", async (t) => {
  const fixtures = new Map(responses);
  const id = "21111111-1111-4111-8111-111111111111";
  const record = {
    id,
    fullName: "林夏",
    detailedName: "Xia",
    gender: "female",
    categoryId: "drama",
    categoryName: "剧情",
    portraitId: "face",
    workCount: 0,
    revision: 7,
  };
  const writes = [];
  fixtures.set("/api/categories", [
    { id: "drama", name: "剧情" },
    { id: "other", name: "其他" },
  ]);
  fixtures.set("/api/media", pageOf([]));
  fixtures.set("/api/art/face", (route) => route.fulfill({ status: 404 }));
  const portrait = await readFile(
    new URL(
      "../packages/ui-preview/src/glass-ui/art/sora.jpg",
      import.meta.url,
    ),
  );
  fixtures.set("/api/art", (route) =>
    route.fulfill({ json: { id: "new-face" } }),
  );
  fixtures.set("/api/art/new-face", (route) =>
    route.fulfill({ contentType: "image/jpeg", body: portrait }),
  );
  fixtures.set("/api/people/" + id, (route) => {
    if (route.request().method() === "PATCH") {
      const data = route.request().postDataJSON();
      writes.push(data);
      if (writes.length === 1)
        return route.fulfill({ status: 409, json: { message: "资料已更新" } });
      Object.assign(record, data, { revision: 8, categoryName: "其他" });
      return route.fulfill({ json: record });
    }
    return route.fulfill({ json: { record, cast: [] } });
  });
  const p = await openPage(t, "/manage/#actors/" + id, {
    fixtures,
    viewport: { width: 390, height: 844 },
  });
  await p.getByText("暂无关联作品").waitFor();
  const edit = p.getByRole("button", { name: "编辑演员" });
  await edit.click();
  const dialog = p.getByRole("dialog", { name: "编辑演员" });
  await dialog.getByRole("button", { name: "取消" }).click();
  await p.waitForFunction(
    () => document.activeElement?.textContent === "编辑演员",
  );
  await edit.click();
  const name = dialog.getByRole("textbox", { name: "常用名" });
  await name.fill("  林秋  ");
  await dialog.getByRole("textbox", { name: "详细名称" }).fill("");
  await dialog.getByRole("button", { name: "移除" }).click();
  await dialog.getByRole("combobox", { name: "所属分类" }).click();
  await p.getByRole("option", { name: "其他", exact: true }).click();
  const save = dialog.getByRole("button", { name: "保存资料" });
  await save.click();
  await dialog.getByRole("alert").waitFor();
  assert.equal(await name.inputValue(), "  林秋  ");
  assert.deepEqual(writes[0], {
    fullName: "林秋",
    detailedName: null,
    gender: "female",
    categoryId: "other",
    portraitId: null,
    expectedRevision: 7,
  });
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  await p.getByRole("heading", { name: "林秋" }).waitFor();
  assert.deepEqual(writes[1], writes[0]);
  await edit.click();
  await dialog.locator("input[type=file]").setInputFiles({
    name: "portrait.jpg",
    mimeType: "image/jpeg",
    buffer: portrait,
  });
  await dialog.getByRole("img", { name: "演员头像" }).waitFor();
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(writes[2].portraitId, "new-face");
  assert.equal(writes[2].expectedRevision, 8);
  await p.getByRole("img", { name: "演员头像" }).waitFor();
});

const adminSeries = {
  id: "31111111-1111-4111-8111-111111111111",
  name: "远行三部曲",
  categoryId: "drama",
  categoryName: "剧情",
  workCount: 25,
  revision: 4,
  description: "从群山到海岸。".repeat(60),
};

test("管理系列拼图与文字上下分区，缺图、长标题和窄屏两列保持对齐", async (t) => {
  const fixtures = new Map(responses);
  const name = "远行三部曲".repeat(12);
  fixtures.set(
    "/api/franchises",
    pageOf([
      {
        ...adminSeries,
        name,
        categoryName: "剧情".repeat(20),
        coverIds: ["a", "b", "c"],
      },
      { ...adminSeries, id: "partial", coverIds: ["a", "missing"] },
      { ...adminSeries, id: "empty", coverId: "missing", workCount: 0 },
      { ...adminSeries, id: "pair", coverIds: ["b", "c"] },
    ]),
  );
  for (const id of ["a", "b", "c"])
    fixtures.set("/api/art/" + id, (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="150"/>',
      }),
    );
  fixtures.set("/api/art/missing", (route) => route.fulfill({ status: 404 }));
  const p = await openPage(t, "/manage/#series", { fixtures });
  const tiles = p.locator(".series-tile");
  await tiles.nth(2).locator("svg").waitFor();
  assert.equal(await tiles.first().getAttribute("title"), name);
  await p.waitForFunction(
    () =>
      document.querySelectorAll(".series-tile")[1].querySelectorAll("img")
        .length === 1,
  );
  assert.deepEqual(
    await tiles.evaluateAll((nodes) =>
      nodes.map((node) => node.querySelectorAll("img").length),
    ),
    [3, 1, 0, 2],
  );
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.evaluate(() => document.fonts.ready);
  for (const width of [1440, 390, 320]) {
    await p.setViewportSize({ width, height: 844 });
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    const cards = await tiles.evaluateAll((nodes) =>
      nodes.map((node) => {
        const cover = node.querySelector(".record-art").getBoundingClientRect();
        const caption = node.querySelector(".record-caption");
        const title = node.querySelector("h3");
        const count = node
          .querySelector("p span:last-child")
          .getBoundingClientRect();
        const box = node.getBoundingClientRect();
        return {
          top: box.top,
          height: box.height,
          separate:
            cover.bottom <= caption.getBoundingClientRect().top &&
            title.getBoundingClientRect().top > cover.bottom,
          background: getComputedStyle(caption).backgroundImage,
          ellipsis:
            title.scrollWidth > title.clientWidth &&
            getComputedStyle(title).textOverflow === "ellipsis",
          fits:
            count.right <= box.right + 1 &&
            count.bottom <= box.bottom + 1 &&
            node.scrollWidth <= node.clientWidth,
        };
      }),
    );
    assert.ok(
      cards.every(
        (card) =>
          card.separate &&
          card.fits &&
          card.background === "none" &&
          Math.abs(card.height - cards[0].height) < 1,
      ),
    );
    assert.ok(cards[0].ellipsis);
    assert.equal(cards[0].top, cards[1].top);
    if (width < 500) assert.ok(cards[2].top > cards[0].top);
  }
});

test("管理系列搜索、分类、排序与页码在编辑作品返回后恢复", async (t) => {
  const fixtures = new Map(responses);
  const series = adminSeries;
  const queries = [],
    works = [];
  const pending = Promise.withResolvers();
  fixtures.set("/api/categories", [{ id: "drama", name: "剧情" }]);
  fixtures.set("/api/franchises", async (route) => {
    await pending.promise;
    const query = Object.fromEntries(
      new URL(route.request().url()).searchParams,
    );
    queries.push(query);
    const empty = query.q === "无匹配";
    return route.fulfill({
      json: {
        items: empty ? [] : [series],
        total: empty ? 0 : 60,
        page: Number(query.page),
        pageSize: Number(query.pageSize),
      },
    });
  });
  fixtures.set("/api/franchises/" + series.id, {
    record: series,
    firstYear: 2018,
    lastYear: 2024,
    cast: ["林夏", "周景"],
  });
  fixtures.set("/api/media", (route) => {
    const query = Object.fromEntries(
      new URL(route.request().url()).searchParams,
    );
    works.push(query);
    return route.fulfill({
      json: {
        ...pageOf([{ ...film, backdropId: "wide" }]),
        total: 25,
        page: Number(query.page),
      },
    });
  });
  fixtures.set("/api/art/wide", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"/>',
    }),
  );
  const p = await openPage(t, "/manage/#series", { fixtures });
  const skeleton = p
    .getByRole("status", { name: "正在加载系列" })
    .locator("i")
    .first();
  await skeleton.waitFor();
  const initial = await skeleton.boundingBox();
  pending.resolve();
  const tile = p.locator(".series-tile").first();
  await tile.waitFor();
  assert.deepEqual(await tile.boundingBox(), initial);
  assert.equal(await tile.getAttribute("href"), "#series/" + series.id);
  await tile.getByText("25 部作品").waitFor();
  await p.locator(".glass-header").getByText("60 个").waitFor();
  assert.deepEqual(queries[0], {
    sort: "count",
    direction: "desc",
    page: "1",
    pageSize: "24",
  });
  const toolbar = p.getByRole("group", { name: "搜索与筛选" });
  const input = p.getByPlaceholder("搜索系列名称或说明");
  const pager = p.getByRole("group", { name: "系列分页" });
  for (const width of [320, 390, 900, 1440]) {
    await p.setViewportSize({ width, height: 850 });
    await p.waitForFunction(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        Array.from(
          document.querySelectorAll(".media-catalog-tools .glass-select-label"),
        ).every((el) => el.scrollWidth <= el.clientWidth),
    );
  }
  const choose = async (name, option) => {
    await p.getByRole("combobox", { name, exact: true }).click();
    await p.getByRole("option", { name: option, exact: true }).click();
    await tile.waitFor();
  };
  await input.fill("远行");
  await input.press("Enter");
  await choose("分类", "剧情");
  await toolbar.getByRole("button", { name: "作品数量 ↓" }).click();
  const listSort = p.getByRole("dialog", { name: "排序方式" });
  await listSort
    .getByRole("button", { name: "作品数量", pressed: true })
    .waitFor();
  assert.equal(
    await listSort.getByRole("button", { name: /名称|评分|发行年份/ }).count(),
    0,
  );
  await listSort.getByRole("button", { name: "添加时间" }).click();
  await listSort.getByRole("button", { name: "升序 ↑" }).click();
  assert.equal(queries.at(-1).direction, "desc");
  await listSort.getByRole("button", { name: "确认" }).click();
  await listSort.waitFor({ state: "hidden" });
  await tile.waitFor();
  await choose("每页条数", "50 条 / 页");
  await pager.getByRole("button", { name: "下一页" }).click();
  await tile.waitFor();
  const listQuery = {
    q: "远行",
    categoryId: "drama",
    sort: "createdAt",
    direction: "asc",
    page: "2",
    pageSize: "50",
  };
  assert.deepEqual(queries.at(-1), listQuery);
  await tile.click();
  const profile = p.getByRole("region", { name: "系列资料" });
  for (const text of [
    "系列 · 剧情",
    "馆藏作品",
    "25 部",
    "2018–2024",
    "参演演员",
    "林夏、周景",
  ])
    await profile.getByText(text, { exact: true }).waitFor();
  await profile.getByRole("button", { name: "展开" }).click();
  await profile.getByRole("button", { name: "收起" }).click();
  const films = p.getByRole("region", { name: "系列作品" });
  await films.locator('img[src="/api/art/wide"]').last().waitFor();
  const defaultQuery = {
    franchiseId: series.id,
    page: "1",
    pageSize: "24",
    sort: "year",
    direction: "asc",
  };
  assert.deepEqual(works[0], defaultQuery);
  const search = films.getByPlaceholder("搜索片名、编号或演员");
  await search.fill("  旅程  ");
  await search.press("Enter");
  await films.locator('img[src="/api/art/wide"]').last().waitFor();
  assert.deepEqual(works.at(-1), { ...defaultQuery, q: "旅程" });
  const menu = p.getByRole("dialog", { name: "排序方式" });
  await films.getByRole("button", { name: "发行年份 ↑" }).click();
  await menu.getByRole("button", { name: "我的评分" }).click();
  await menu.getByRole("button", { name: /降序/ }).click();
  assert.equal(works.length, 2);
  await menu.getByRole("button", { name: "确认" }).click();
  await films.getByRole("button", { name: "下一页" }).click();
  const edit = films.getByRole("button", { name: "编辑" + film.title });
  await edit.waitFor();
  assert.deepEqual(works.at(-1), {
    ...defaultQuery,
    q: "旅程",
    page: "2",
    sort: "rating",
    direction: "desc",
  });
  await edit.click();
  await p.getByRole("button", { name: "← 返回资料列表" }).click();
  await edit.waitFor();
  assert.equal(await search.inputValue(), "旅程");
  assert.ok(await edit.evaluate((el) => el === document.activeElement));
  await p.setViewportSize({ width: 390, height: 844 });
  await films.getByRole("button", { name: "我的评分 ↓" }).click();
  await menu.getByRole("button", { name: "重置" }).click();
  await menu.getByRole("button", { name: "确认" }).click();
  await films.getByRole("button", { name: "发行年份 ↑" }).waitFor();
  await p.getByRole("link", { name: "返回系列列表" }).click();
  await tile.waitFor();
  assert.ok(await tile.evaluate((el) => el === document.activeElement));
  assert.equal(await input.inputValue(), "远行");
  assert.deepEqual(queries.at(-1), listQuery);
  await toolbar.getByRole("button", { name: "清除筛选" }).click();
  await tile.waitFor();
  assert.deepEqual(queries.at(-1), {
    q: "远行",
    sort: "createdAt",
    direction: "asc",
    page: "1",
    pageSize: "50",
  });
  await input.fill("无匹配");
  await input.press("Enter");
  await p.getByText("没有符合条件的系列").waitFor();
  assert.equal(await pager.count(), 0);
  await p.getByRole("button", { name: "清除搜索与筛选" }).click();
  await tile.waitFor();
  assert.equal(await input.inputValue(), "");
});

test("管理系列新增和编辑共用表单，保存失败保留输入，未修改的封面不随表单提交", async (t) => {
  const fixtures = new Map(responses);
  const record = {
    ...adminSeries,
    workCount: 0,
    coverId: "broken",
    description: null,
  };
  const writes = [];
  fixtures.set("/api/categories", [{ id: "drama", name: "剧情" }]);
  fixtures.set("/api/art/broken", (route) => route.fulfill({ status: 404 }));
  fixtures.set("/api/media", pageOf([]));
  fixtures.set("/api/franchises", (route) => {
    if (route.request().method() === "POST") {
      writes.push(route.request().postDataJSON());
      return route.fulfill({ json: record });
    }
    return route.fulfill({ json: pageOf([record]) });
  });
  fixtures.set("/api/franchises/" + record.id, (route) => {
    if (route.request().method() === "PATCH") {
      const body = route.request().postDataJSON();
      writes.push(body);
      if (writes.length === 2)
        return route.fulfill({ status: 409, json: { message: "资料已更新" } });
      Object.assign(record, body);
      return route.fulfill({ json: record });
    }
    return route.fulfill({ json: { record, cast: [] } });
  });
  const p = await openPage(t, "/manage/#series", {
    fixtures,
    viewport: { width: 320, height: 844 },
  });
  await p.getByRole("button", { name: "新增系列" }).click();
  const dialog = p.getByRole("dialog");
  const name = dialog.getByRole("textbox", { name: "名称" });
  const save = dialog.getByRole("button", { name: "保存资料" });
  await name.fill(record.name);
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes[0], {
    name: record.name,
    categoryId: "drama",
    description: null,
  });
  await p.locator(".series-tile").click();
  await p.getByText("暂无关联作品").waitFor();
  await p.locator(".series-cover svg").waitFor();
  const edit = p.getByRole("button", { name: "编辑系列" });
  await edit.click();
  await dialog.getByRole("button", { name: "取消" }).click();
  await p.waitForFunction(
    () => document.activeElement?.textContent === "编辑系列",
  );
  await edit.click();
  await name.fill("  远行  ");
  await dialog.getByRole("textbox", { name: "说明" }).fill(" 海岸 ");
  await save.click();
  await dialog.getByRole("alert").waitFor();
  assert.equal(await name.inputValue(), "  远行  ");
  assert.deepEqual(writes[1], {
    name: "远行",
    categoryId: "drama",
    description: "海岸",
    expectedRevision: 4,
  });
  await dialog.getByRole("button", { name: "移除" }).click();
  await save.click();
  await p.getByRole("heading", { name: "远行", exact: true }).waitFor();
  assert.equal(writes[2].coverId, null);
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
});

test("管理系列筛选只在确认时应用七项条件，移除与重置保留关键词和排序", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/franchises/" + adminSeries.id, {
    record: adminSeries,
    cast: [],
    firstYear: 2018,
    lastYear: 2024,
  });
  fixtures.set("/api/categories", [{ id: "drama", name: "剧情" }]);
  fixtures.set("/api/browse/facts", { years: [2024, 2021] });
  const previews = [],
    queries = [];
  for (const path of ["/api/media", "/api/manage/media"]) {
    fixtures.set(path, (route) => {
      const query = Object.fromEntries(
        new URL(route.request().url()).searchParams,
      );
      const preview = query.pageSize === "1";
      (preview ? previews : queries).push(query);
      const total = query.unrated ? 0 : query.chineseSubtitles ? 2 : 8;
      return route.fulfill({ json: { ...pageOf(total ? [film] : []), total } });
    });
  }
  const p = await openPage(t, "/manage/#series/" + adminSeries.id, {
    fixtures,
  });
  const films = p.getByRole("region", { name: "系列作品" });
  const search = films.getByPlaceholder("搜索片名、编号或演员");
  const edit = films.getByRole("button", { name: "编辑" + film.title });
  await edit.waitFor();
  await search.fill("旅行");
  await search.press("Enter");
  await edit.waitFor();
  const original = {
    franchiseId: adminSeries.id,
    q: "旅行",
    page: "1",
    pageSize: "24",
    sort: "year",
    direction: "asc",
  };
  assert.deepEqual(queries.at(-1), original);
  const open = films.getByRole("button", { name: /^筛选/ });
  const panel = p.getByRole("dialog", { name: "筛选影片" });
  const choose = async (name, option) => {
    await panel.getByRole("combobox", { name, exact: true }).click();
    await p.getByRole("option", { name: option, exact: true }).click();
  };
  await p.setViewportSize({ width: 850, height: 500 });
  await open.click();
  await panel.getByText("已看", { exact: true }).click();
  const bounds = await panel.boundingBox();
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 500);
  await panel.getByRole("combobox", { name: "发行年份" }).click();
  await p.getByRole("option", { name: "2024" }).waitFor();
  await p.keyboard.press("Escape");
  await p.getByRole("option", { name: "2024" }).waitFor({ state: "hidden" });
  assert.ok(await panel.isVisible());
  await p.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  await p.setViewportSize({ width: 1280, height: 760 });
  await open.click();
  await choose("发行年份", "2024");
  await choose("所属分类", "剧情");
  await choose("我的评分", "3 星及以上");
  await choose("分辨率", "1080p");
  await panel.getByText("未收藏", { exact: true }).click();
  await panel.getByText("未看", { exact: true }).click();
  await panel.getByText("支持", { exact: true }).click();
  const view = panel.getByRole("button", { name: "查看 2 部影片" });
  await view.waitFor();
  const filters = {
    year: "2024",
    categoryId: "drama",
    ratingMin: "3",
    resolution: "1080p",
    favorite: "false",
    watched: "false",
    chineseSubtitles: "supported",
  };
  assert.deepEqual(previews.at(-1), {
    franchiseId: adminSeries.id,
    q: "旅行",
    ...filters,
    pageSize: "1",
  });
  assert.equal(queries.length, 2);
  assert.deepEqual(queries.at(-1), original);
  await view.click();
  await edit.waitFor();
  assert.deepEqual(queries.at(-1), { ...original, ...filters });
  await edit.click();
  await p.getByRole("button", { name: "← 返回资料列表" }).click();
  await edit.waitFor();
  const summary = films.getByRole("group", { name: "已选筛选条件" });
  await summary.getByRole("button", { name: "移除未看" }).click();
  await edit.waitFor();
  delete filters.watched;
  assert.deepEqual(queries.at(-1), { ...original, ...filters });
  await p.setViewportSize({ width: 390, height: 844 });
  await open.click();
  await choose("我的评分", "未评分");
  await panel.getByRole("button", { name: "查看 0 部影片" }).click();
  await films.getByText("没有符合条件的系列作品").waitFor();
  assert.equal(queries.at(-1).unrated, "true");
  assert.equal(queries.at(-1).ratingMin, undefined);
  await open.click();
  await panel.getByRole("button", { name: "重置" }).click();
  await panel.getByRole("button", { name: "查看 8 部影片" }).click();
  await edit.waitFor();
  await films.getByText("8 部", { exact: true }).waitFor();
  await films.getByRole("button", { name: "发行年份 ↑" }).waitFor();
  assert.equal(await search.inputValue(), "旅行");
  assert.equal(await summary.count(), 0);
});

const adminFolder = {
  id: "41111111-1111-4111-8111-111111111111",
  name: "周末观影",
  description: "公路电影",
  workCount: 3,
  coverIds: [],
  revision: 4,
};

test("管理收藏夹按名称或说明查询，确认排序后分页，编辑影片返回时保留两级条件", async (t) => {
  const fixtures = new Map(responses);
  const lists = [],
    films = [],
    previews = [];
  fixtures.set("/api/manage/collections", (route) => {
    const q = Object.fromEntries(new URL(route.request().url()).searchParams);
    lists.push(q);
    return route.fulfill({
      json:
        q.q === "无匹配"
          ? pageOf([])
          : { ...pageOf([adminFolder]), page: Number(q.page), total: 27 },
    });
  });
  fixtures.set("/api/manage/collections/" + adminFolder.id, adminFolder);
  for (const path of ["/api/manage/media", "/api/media"]) {
    fixtures.set(path, (route) => {
      const q = Object.fromEntries(new URL(route.request().url()).searchParams);
      (q.pageSize === "1" ? previews : films).push(q);
      return route.fulfill({
        json: { ...pageOf([film]), total: q.chineseSubtitles ? 2 : 3 },
      });
    });
  }
  const p = await openPage(t, "/manage/#collections", { fixtures });
  const tile = p.getByRole("link", { name: /周末观影/ });
  await tile.waitFor();
  assert.deepEqual(lists[0], {
    page: "1",
    pageSize: "24",
    sort: "createdAt",
    direction: "desc",
  });
  assert.equal(await p.locator('[data-work-menu="filter"]').count(), 0);
  const input = p.getByPlaceholder("搜索收藏夹名称或说明");
  await input.fill(" 公路 ");
  await input.press("Enter");
  await tile.waitFor();
  const menu = p.getByRole("dialog", { name: "排序方式" });
  await p.getByRole("button", { name: "创建时间 ↓" }).click();
  await menu.getByRole("button", { name: "影片数量" }).click();
  await menu.getByRole("button", { name: /升序/ }).click();
  assert.equal(lists.at(-1).sort, "createdAt");
  await menu.getByRole("button", { name: "确认" }).click();
  await p.getByRole("button", { name: "下一页" }).click();
  await tile.click();
  const saved = {
    q: "公路",
    page: "2",
    pageSize: "24",
    sort: "count",
    direction: "asc",
  };
  assert.deepEqual(lists.at(-1), saved);
  const works = p.getByRole("region", { name: "收藏夹影片" });
  const edit = works.getByRole("button", { name: "编辑" + film.title });
  await edit.waitFor();
  assert.deepEqual(films[0], {
    collectionId: adminFolder.id,
    page: "1",
    pageSize: "24",
    sort: "createdAt",
    direction: "desc",
  });
  const search = works.getByPlaceholder("搜索片名、编号或演员");
  await search.fill("双版本");
  await search.press("Enter");
  await edit.waitFor();
  await works.getByRole("button", { name: "添加时间 ↓" }).click();
  await menu.getByRole("button", { name: "我的评分" }).click();
  await menu.getByRole("button", { name: "确认" }).click();
  await edit.waitFor();
  await works.getByRole("button", { name: "筛选", exact: true }).click();
  const panel = p.getByRole("dialog", { name: "筛选影片" });
  await panel.getByText("支持", { exact: true }).click();
  await panel.getByRole("button", { name: "查看 2 部影片" }).click();
  const scoped = {
    collectionId: adminFolder.id,
    q: "双版本",
    chineseSubtitles: "supported",
  };
  assert.deepEqual(previews.at(-1), { ...scoped, pageSize: "1" });
  await edit.click();
  assert.deepEqual(films.at(-1), { ...films[0], ...scoped, sort: "rating" });
  await p.getByRole("button", { name: "← 返回资料列表" }).click();
  await edit.waitFor();
  assert.equal(await search.inputValue(), "双版本");
  assert.ok(await edit.evaluate((el) => el === document.activeElement));
  assert.deepEqual(films.at(-1), { ...films[0], ...scoped, sort: "rating" });
  await p.getByRole("link", { name: "返回收藏夹列表" }).click();
  await tile.waitFor();
  assert.ok(await tile.evaluate((el) => el === document.activeElement));
  assert.deepEqual(lists.at(-1), saved);
  await input.fill("无匹配");
  await input.press("Enter");
  await p.getByRole("button", { name: "清除关键词" }).click();
  await tile.waitFor();
  assert.equal(lists.at(-1).page, "1");
  assert.equal(lists.at(-1).sort, "count");
});

test("管理收藏夹窄屏新建与编辑保留说明和版本，空夹与保存失败均可恢复", async (t) => {
  const fixtures = new Map(responses),
    writes = [];
  const record = { ...adminFolder, workCount: 0, description: null };
  fixtures.set("/api/manage/collections", (route) =>
    route.fulfill({ json: pageOf(writes.length ? [record] : []) }),
  );
  fixtures.set("/api/media", pageOf([]));
  for (const path of [
    "/api/collections",
    "/api/manage/collections/" + record.id,
  ]) {
    fixtures.set(path, (route) => {
      if (route.request().method() === "GET")
        return route.fulfill({ json: record });
      const body = route.request().postDataJSON();
      writes.push(body);
      if (writes.length === 2)
        return route.fulfill({ status: 409, json: { message: "重名" } });
      Object.assign(record, body);
      return route.fulfill({ json: record });
    });
  }
  const p = await openPage(t, "/manage/#collections", {
    fixtures,
    viewport: { width: 320, height: 844 },
  });
  await p.getByText("还没有收藏夹").waitFor();
  await p.getByRole("button", { name: "新建收藏夹" }).click();
  const dialog = p.getByRole("dialog");
  const name = dialog.getByRole("textbox", { name: "名称" });
  const save = dialog.getByRole("button", { name: "保存" });
  await name.fill(record.name);
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes[0], { name: record.name, description: null });
  await p.locator(".collection-grid a").click();
  await p.getByText("收藏夹里还没有影片").waitFor();
  await p.getByRole("button", { name: "编辑收藏夹" }).click();
  await name.fill("  海边  ");
  await dialog.getByRole("textbox", { name: "说明" }).fill(" 夏天 ");
  await save.click();
  await dialog.getByRole("alert").waitFor();
  assert.equal(await name.inputValue(), "  海边  ");
  assert.deepEqual(writes[1], {
    name: "海边",
    description: "夏天",
    expectedRevision: 4,
  });
  await name.fill("海岸");
  await save.click();
  await p.getByRole("heading", { name: "海岸" }).waitFor();
  await p.getByText("夏天", { exact: true }).waitFor();
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.getByRole("link", { name: "返回收藏夹列表" }).click();
  await p.getByRole("link", { name: /海岸/ }).waitFor();
});

test("管理标签默认选中第一个分类，按当前分类搜索和统计，空分类不展示其他分类", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/categories", [
    { id: "scifi", name: "科幻" },
    { id: "anime", name: "动画" },
    { id: "empty", name: "剧情" },
  ]);
  const topics = ["anime", "scifi"].map((categoryId) => ({
    id: categoryId + "-quality",
    name: "画质",
    categoryId,
    isEnabled: true,
    revision: 1,
  }));
  fixtures.set("/api/tag-topics", topics);
  fixtures.set(
    "/api/dictionary",
    ["anime", "scifi", "anime"].map((categoryId, i) => ({
      id: "tag-" + i,
      kind: "tag",
      name: ["高清", "杜比视界", "蓝光"][i],
      categoryId,
      topicId: categoryId + "-quality",
      isVisible: true,
      workCount: 1,
      revision: 1,
    })),
  );
  const p = await openPage(t, "/manage/#tags", { fixtures });
  const filters = p.getByRole("radiogroup", { name: "标签分类" });
  const tag = (name) =>
    p.getByRole("button", { name: "编辑标签 " + name, exact: true });
  await tag("杜比视界").waitFor();
  assert.ok(await filters.getByRole("radio", { name: "科幻" }).isChecked());
  assert.equal(await filters.getByText("全部分类").count(), 0);
  assert.equal(await tag("高清").count(), 0);
  await p.getByText("1 个主题 · 1 个标签").waitFor();
  const search = p.getByRole("searchbox", { name: "搜索主题或标签" });
  await search.fill("高清");
  await p.getByText("没有匹配的主题或标签").waitFor();
  await search.fill("");
  await filters.getByText("动画").click();
  await tag("高清").waitFor();
  await p.getByText("1 个主题 · 2 个标签").waitFor();
  assert.equal(await tag("杜比视界").count(), 0);
  await filters.getByText("剧情").click();
  await p.getByText("暂无主题").waitFor();
  assert.equal(await p.locator(".tag-topic").count(), 0);
  await p.reload();
  await tag("杜比视界").waitFor();
  assert.ok(await filters.getByRole("radio", { name: "科幻" }).isChecked());
});

test("管理标签按分类和主题展示，新建空主题后新增标签，改名、禁用和恢复均保留关联", async (t) => {
  const fixtures = new Map(responses);
  const topics = [
    {
      id: "audio",
      name: "音轨",
      isEnabled: true,
      revision: 1,
      categoryId: "drama",
    },
  ];
  const entries = [
    {
      id: "mono",
      name: "单声道",
      kind: "tag",
      topicId: "audio",
      categoryId: "drama",
      isVisible: true,
      workCount: 3,
      revision: 1,
    },
  ];
  fixtures.set("/api/categories", [
    { id: "drama", name: "剧情" },
    { id: "anime", name: "动画" },
  ]);
  const writes = [];
  function resource(path, list, id, defaults) {
    fixtures.set(path, (route) => {
      if (route.request().method() === "GET")
        return route.fulfill({ json: list });
      const body = route.request().postDataJSON();
      writes.push(body);
      const row = { ...defaults, ...body, id, revision: 1 };
      list.push(row);
      return route.fulfill({ json: row });
    });
    fixtures.set(path + "/" + id, (route) => {
      const body = route.request().postDataJSON();
      writes.push(body);
      const row = list.find((r) => r.id === id);
      Object.assign(row, body, { revision: row.revision + 1 });
      return route.fulfill({ json: row });
    });
  }
  resource("/api/tag-topics", topics, "quality", { isEnabled: true });
  resource("/api/dictionary", entries, "hd", { workCount: 8 });
  const p = await openPage(t, "/manage/#tags", {
    fixtures,
    viewport: { width: 320, height: 744 },
    hasTouch: true,
  });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const dialog = p.getByRole("dialog");
  const save = async () => {
    await button("保存").click();
    await dialog.waitFor({ state: "hidden" });
  };
  await button("编辑标签 单声道").waitFor();
  await p
    .getByRole("radiogroup", { name: "标签分类" })
    .getByText("动画")
    .click();
  await p.getByText("暂无主题", { exact: true }).waitFor();
  await button("新增主题").click();
  const name = dialog.getByRole("textbox");
  await name.fill("   ");
  assert.ok(await button("保存").isDisabled());
  await name.fill(" 画质 ");
  await save();
  await p.getByText("暂无标签", { exact: true }).waitFor();
  await button("在画质下新增标签").click();
  await name.fill("1080p");
  await save();
  const search = p.getByRole("searchbox", { name: "搜索主题或标签" });
  await search.fill("音轨");
  await p.getByText("没有匹配的主题或标签").waitFor();
  await search.fill("画质");
  await button("编辑标签 1080p").click();
  await name.fill("全高清");
  await dialog.getByRole("switch", { name: "启用标签" }).click();
  assert.equal(await dialog.getByText(/删除/).count(), 0);
  await save();
  await button("编辑标签 全高清").getByText("已禁用").waitFor();
  await button("编辑主题 画质").click();
  await name.fill("清晰度");
  await dialog.getByRole("switch", { name: "启用主题" }).click();
  await save();
  await button("编辑主题 清晰度").waitFor();
  assert.equal(await button("在清晰度下新增标签").count(), 0);
  await button("编辑主题 清晰度").click();
  await dialog.getByRole("switch", { name: "启用主题" }).click();
  await save();
  await button("在清晰度下新增标签").waitFor();
  await button("编辑标签 全高清").getByText("已禁用").waitFor();
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(writes, [
    { categoryId: "anime", name: "画质" },
    {
      categoryId: "anime",
      topicId: "quality",
      name: "1080p",
      kind: "tag",
      isVisible: true,
    },
    {
      categoryId: "anime",
      topicId: "quality",
      name: "全高清",
      kind: "tag",
      isVisible: false,
      expectedRevision: 1,
    },
    { name: "清晰度", isEnabled: false, expectedRevision: 1 },
    { name: "清晰度", isEnabled: true, expectedRevision: 2 },
  ]);
});

test("管理标签编辑发生版本冲突保留输入，重新读取可恢复", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/categories", [{ name: "动画", id: "anime" }]);
  const topic = {
    id: "audio",
    categoryId: "anime",
    name: "音轨",
    revision: 3,
    isEnabled: true,
  };
  fixtures.set("/api/tag-topics", [topic]);
  fixtures.set("/api/dictionary", []);
  fixtures.set("/api/tag-topics/audio", (route) => {
    topic.revision++;
    topic.name = "音效";
    return route.fulfill({
      status: 409,
      json: { code: "REVISION_CONFLICT", message: "主题已被修改" },
    });
  });
  const p = await openPage(t, "/manage/#tags", { fixtures });
  await p.getByRole("button", { name: "编辑主题 音轨" }).click();
  const input = p.getByRole("textbox", { name: "主题名称" });
  await input.fill("配音");
  await p.getByRole("button", { name: "保存" }).click();
  await p.getByText("主题已被修改").waitFor();
  assert.equal(await input.inputValue(), "配音");
  await p.getByRole("button", { name: "重新读取" }).click();
  await p.getByRole("button", { name: "编辑主题 音效" }).waitFor();
});

test("管理分类表格可改名、取消隐藏并确认隐藏和显示", async (t) => {
  const fixtures = new Map(responses);
  let pendingReads = 0;
  fixtures.set("/api/imports/summary", (route) => {
    pendingReads++;
    return route.fulfill({ json: emptySummary });
  });
  const row = {
    id: "drama",
    parentId: "film",
    name: "剧情",
    isVisible: true,
    createdAt: "2026-01-01T12:30:00Z",
    revision: 2,
  };
  fixtures.set("/api/categories", [
    { ...row, id: "film", name: "电影", parentId: null },
    row,
  ]);
  const writes = [],
    counts = [];
  fixtures.set("/api/media", (route) => {
    counts.push(
      Object.fromEntries(new URL(route.request().url()).searchParams),
    );
    return route.fulfill({ json: { ...pageOf([film]), total: 23 } });
  });
  const patch = (route) => {
    const body = route.request().postDataJSON();
    writes.push([
      route.request().method(),
      new URL(route.request().url()).pathname,
      body,
    ]);
    if (writes.length === 1)
      return route.fulfill({ status: 500, json: { message: "暂时无法保存" } });
    const { expectedRevision, ...fields } = body;
    Object.assign(row, fields, { revision: expectedRevision + 1 });
    return route.fulfill({ json: row });
  };
  fixtures.set("/api/categories/drama", patch);
  fixtures.set("/api/categories/drama/visibility", patch);
  const p = await openPage(t, "/manage/#categories", { fixtures });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const dialog = p.getByRole("dialog");
  await button("编辑分类名称 剧情").waitFor();
  assert.deepEqual(await p.locator(".category-page th").allTextContents(), [
    "分类名称",
    "状态",
    "创建时间",
    "操作",
  ]);
  assert.equal(await p.locator(".category-name span").innerText(), "电影");
  assert.equal(
    await p.locator("time").last().getAttribute("datetime"),
    row.createdAt,
  );
  assert.deepEqual(counts, []);
  await button("编辑分类名称 剧情").click();
  const input = dialog.getByRole("textbox", { name: "分类名称" });
  assert.equal(await input.inputValue(), "剧情");
  assert.equal(await button("保存").isDisabled(), true);
  await input.fill(" 文艺 ");
  await button("保存").click();
  await dialog.getByText("暂时无法保存").waitFor();
  assert.equal(await input.inputValue(), " 文艺 ");
  await button("保存").click();
  await button("隐藏分类 文艺").click();
  await dialog.getByText(/23 部影片/).waitFor();
  await button("取消").click();
  assert.equal(writes.length, 2);
  for (const action of ["隐藏", "显示"]) {
    await button(action + "分类 文艺").click();
    await dialog.getByText(/23 部影片/).waitFor();
    await button("确认" + action).click();
    await dialog.waitFor({ state: "hidden" });
    assert.equal(
      await p.locator("tbody tr").last().locator("td").nth(1).innerText(),
      action,
    );
  }
  assert.equal(counts.length, 3);
  assert.equal(pendingReads, 1);
  for (const query of counts)
    assert.deepEqual(query, {
      categoryId: "drama",
      pageSize: "1",
      includeEpisodes: "true",
    });
  const rename = [
    "PATCH",
    "/api/categories/drama",
    { name: "文艺", expectedRevision: 2 },
  ];
  assert.deepEqual(writes, [
    rename,
    rename,
    [
      "PATCH",
      "/api/categories/drama/visibility",
      { isVisible: false, expectedRevision: 3 },
    ],
    [
      "PATCH",
      "/api/categories/drama/visibility",
      { isVisible: true, expectedRevision: 4 },
    ],
  ]);
});

test("管理分类在窄屏可从空表新增，编辑冲突时保留输入并重新读取", async (t) => {
  const fixtures = new Map(responses);
  let row, created;
  fixtures.set("/api/categories", (route) => {
    if (route.request().method() === "POST") {
      created = route.request().postDataJSON();
      row = {
        ...created,
        id: "travel",
        isVisible: true,
        revision: 1,
        createdAt: "2026-01-01T12:30:00Z",
      };
      return route.fulfill({ json: row });
    }
    return route.fulfill({ json: row ? [row] : [] });
  });
  fixtures.set("/api/categories/travel", (route) => {
    row = { ...row, revision: 2, name: "自然探索" };
    return route.fulfill({
      status: 409,
      json: { code: "REVISION_CONFLICT", message: "资料已被修改" },
    });
  });
  const p = await openPage(t, "/manage/#categories", {
    fixtures,
    viewport: { width: 320, height: 740 },
    hasTouch: true,
  });
  await p.getByText("暂无分类").waitFor();
  await p.getByRole("button", { name: "新增分类" }).click();
  const input = p.getByRole("textbox", { name: "分类名称" });
  const save = p.getByRole("button", { name: "保存" });
  await input.fill("   ");
  assert.equal(await save.isDisabled(), true);
  await input.fill(" 旅行与自然纪录片 ");
  await save.click();
  const edit = p.getByRole("button", { name: "编辑分类名称 旅行与自然纪录片" });
  await edit.waitFor();
  assert.deepEqual(created, { name: "旅行与自然纪录片" });
  assert.ok((await edit.boundingBox()).width >= 44);
  assert.ok(
    await p.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll(".category-page td")].every(
          (cell) => cell.scrollWidth <= cell.clientWidth,
        ),
    ),
  );
  await edit.click();
  await input.fill("自然风光");
  await save.click();
  await p.getByText("资料已被修改").waitFor();
  assert.equal(await input.inputValue(), "自然风光");
  await p.getByRole("button", { name: "重新读取" }).click();
  await p.getByRole("button", { name: "编辑分类名称 自然探索" }).waitFor();
});

test("管理菜单按任务分组，新增演员按钮在静止与悬浮时都能读清", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/people", pageOf([]));
  fixtures.set("/api/categories", [
    { id: "another-category", name: "未分类" },
    { id: "20000000-0000-4000-8000-000000000001", name: "待归类" },
  ]);
  const page = await openPage(t, "/manage/#actors", { fixtures });
  const nav = page.getByRole("navigation", { name: "管理导航" });
  await nav.waitFor();
  const groups = await nav.getByRole("group").evaluateAll((sections) =>
    sections.map((section) => ({
      name: section.getAttribute("aria-label"),
      routes: Array.from(section.querySelectorAll("a"), (link) => link.hash),
    })),
  );
  assert.deepEqual(groups, [
    { name: "工作区", routes: ["#ingest", "#media"] },
    {
      name: "资料维护",
      routes: [
        "#actors",
        "#series",
        "#specials",
        "#collections",
        "#categories",
        "#tags",
        "#organizations",
      ],
    },
    { name: "运行", routes: ["#jobs", "#settings"] },
  ]);
  const button = page.getByRole("button", { name: /新增演员/ });
  async function assertReadable(state) {
    const ratio = await button.evaluate(async (el) => {
      const style = getComputedStyle(el);
      // 先结算当前样式，再读取过渡完成后的实际前景与底色。
      void style.backgroundColor;
      await Promise.all(el.getAnimations().map((a) => a.finished));
      const ctx = document.createElement("canvas").getContext("2d");
      function luminance(color) {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, (n) => {
          const v = n / 255;
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }
      const bg = luminance(style.backgroundColor);
      const fg = luminance(style.color);
      return (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
    });
    assert.ok(ratio >= 4.5, state + " 的文字对比度为 " + ratio.toFixed(2));
  }
  await assertReadable("默认");
  await button.hover();
  await assertReadable("悬浮");
  await button.click();
  const dialog = page.getByRole("dialog", { name: "新增演员" });
  assert.equal(
    await dialog
      .locator(".glass-select-frame")
      .filter({ has: page.getByRole("combobox", { name: "所属分类" }) })
      .innerText(),
    "待归类",
  );
});

test("窄屏无封面影片可选版本，关闭收藏夹回到影片，退出回到列表", async (t) => {
  const p = await openPage(t, "/", { viewport: { width: 390, height: 844 } });
  const card = p.getByRole("button", {
    name: "查看" + film.title,
    exact: true,
  });
  await card.click({ position: { x: 8, y: 8 } });
  const dialog = p.getByRole("dialog", { name: film.title });
  const picker = dialog.getByRole("combobox", { name: "播放版本" });
  await picker.click();
  await p.getByRole("option", { name: "4K", exact: true }).click();
  assert.equal(
    await dialog
      .locator(".detail-edition-compact .glass-select-label")
      .innerText(),
    "4K",
  );
  await picker.click();
  await p.getByRole("listbox").waitFor();
  await p.keyboard.press("Escape");
  await p.getByRole("listbox").waitFor({ state: "hidden" });
  await dialog.waitFor();
  assert.ok(await picker.evaluate((node) => node === document.activeElement));
  assert.equal(await dialog.locator(".detail-hero img").count(), 0);
  assert.equal(
    await dialog.getByRole("heading", { name: "故事简介" }).count(),
    0,
  );
  assert.equal(await dialog.getByRole("heading", { name: "剧照" }).count(), 0);
  assert.ok(await dialog.evaluate((n) => n.scrollWidth <= n.clientWidth));
  await dialog.getByRole("button", { name: "收藏夹", exact: true }).click();
  await p.getByRole("dialog", { name: "加入收藏夹" }).waitFor();
  await p.keyboard.press("Escape");
  await picker.waitFor();
  assert.equal(
    await dialog
      .locator(".detail-edition-compact .glass-select-label")
      .innerText(),
    "4K",
  );
  await dialog.getByRole("button", { name: "片库", exact: true }).click();
  await card.waitFor();
});

test("影片详情从演员作品逐层返回，保留演员位置和原影片焦点", async (t) => {
  const actor = { id: "a", fullName: "演员甲", workCount: 2 };
  const other = { ...film, id: "another", title: "演员的另一部作品" };
  const item = {
    ...film,
    actors: [actor],
    summary: "第一幕。第二幕。".repeat(85),
  };
  const fixtures = new Map(responses)
    .set("/api/franchises", pageOf([]))
    .set("/api/media", pageOf([item, other]))
    .set("/api/media/" + film.id, item)
    .set("/api/media/" + other.id, other)
    .set("/api/people/a", {
      record: actor,
      firstYear: 2025,
      lastYear: 2026,
      cast: [],
    });
  const p = await openPage(t, "/#/library", {
    fixtures,
    viewport: { width: 390, height: 680 },
  });
  const card = p.getByRole("button", {
    name: "查看" + film.title,
    exact: true,
  });
  await card.click({ position: { x: 8, y: 8 } });
  const details = p.getByRole("dialog", { name: film.title, exact: true });
  const person = details.getByRole("button", { name: /演员甲/ });
  await person.scrollIntoViewIfNeeded();
  const top = await details.evaluate((el) => el.scrollTop);
  assert.ok(top > 0);
  await person.click();
  await p.getByRole("heading", { name: "参演作品" }).waitFor();
  await p
    .getByRole("button", { name: "查看" + other.title, exact: true })
    .click({ position: { x: 8, y: 8 } });
  await p.getByRole("dialog", { name: other.title, exact: true }).waitFor();
  await p.keyboard.press("Escape");
  await p.getByRole("button", { name: "返回上一页" }).click();
  await person.and(p.locator(":focus")).waitFor();
  assert.equal(await details.evaluate((el) => el.scrollTop), top);
  await p.keyboard.press("Escape");
  await card.and(p.locator(":focus")).waitFor();
});

async function assertSortSelection(menu) {
  const selected = menu.getByRole("button", {
    name: "添加时间",
    pressed: true,
  });
  await selected.waitFor();
  assert.equal(await selected.getAttribute("data-variant"), "option");
  assert.ok(
    await selected.evaluate((el) => {
      const style = getComputedStyle(el);
      return (
        style.justifyContent === "space-between" &&
        style.backgroundColor !== "rgba(0, 0, 0, 0)"
      );
    }),
  );
}

async function assertEditionHeaderSpacing(picker) {
  const gap = await picker.evaluate((node) => {
    const title = node.closest(".detail-editions").querySelector("h3");
    return (
      node.getBoundingClientRect().top - title.getBoundingClientRect().bottom
    );
  });
  assert.equal(gap, 0, "播放版本标题与选项之间不留额外间距");
}

test("影片详情窄屏长资料可换版本，喜欢、评分和已看独立更新", async (t) => {
  let item = {
    ...film,
    title: "影片" + "LongTitle".repeat(12),
    directors: [{ id: "director", fullName: "Director".repeat(12) }],
    franchises: [{ id: "series", name: "系列".repeat(40), workCount: 1 }],
    collections: [{ id: "folder", name: "收藏".repeat(40) }],
    actors: [{ id: "actor", fullName: "演员".repeat(24), workCount: 1 }],
    stateRevision: 1,
    rating: null,
    isFavorite: false,
  };
  const changes = [];
  const fixtures = new Map(responses)
    .set("/api/media/" + film.id, (route) => route.fulfill({ json: item }))
    .set("/api/media/" + film.id + "/state", (route) => {
      const { expectedRevision, watched, ...patch } = route
        .request()
        .postDataJSON();
      changes.push([expectedRevision, watched, patch]);
      item = { ...item, ...patch, stateRevision: item.stateRevision + 1 };
      if (watched !== undefined)
        item.watchedAt = watched ? "2026-12-23T00:00:00Z" : null;
      return route.fulfill({ json: item });
    });
  const p = await openPage(t, "/#/film/" + film.id, {
    fixtures,
    viewport: { width: 320, height: 568 },
    hasTouch: true,
  });
  const detail = p.getByRole("dialog", { name: item.title });
  const button = (name) => detail.getByRole("button", { name, exact: true });
  await detail.getByRole("combobox", { name: "播放版本" }).waitFor();
  await assertEditionHeaderSpacing(detail.locator(".detail-edition-compact"));
  assert.ok(await detail.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await button("喜欢影片").tap();
  await detail
    .getByRole("button", { name: "喜欢影片", pressed: true })
    .waitFor();
  await button("标记已看").tap();
  await button("已看过").waitFor();
  await button("4 星").tap();
  await detail.getByRole("button", { name: "4 星", pressed: true }).waitFor();
  await button("4 星").tap();
  await detail.getByRole("button", { name: "4 星", pressed: false }).waitFor();
  assert.deepEqual(changes, [
    [1, undefined, { isFavorite: true }],
    [2, true, {}],
    [3, undefined, { rating: 4 }],
    [4, undefined, { rating: null }],
  ]);
  assert.ok(item.watchedAt && item.isFavorite);
  assert.ok(await detail.evaluate((el) => el.scrollWidth <= el.clientWidth));
});

test("观看端影片卡片保留图下标题、进度和独立操作，横图失败后回退海报", async (t) => {
  let item = {
    ...film,
    posterId: "poster",
    backdropId: "unavailable",
    rating: 4.5,
    resumeMs: 30000,
    durationMs: 120000,
    watchedAt: "2026-12-20T10:00:00Z",
    stateRevision: 1,
    isFavorite: false,
  };
  const fixtures = new Map(responses)
    .set("/api/franchises", pageOf([]))
    .set("/api/media", (route) => route.fulfill({ json: pageOf([item]) }))
    .set("/api/media/" + film.id + "/state", (route) => {
      const { isFavorite } = route.request().postDataJSON();
      item = { ...item, isFavorite, stateRevision: item.stateRevision + 1 };
      return route.fulfill({ json: item });
    })
    .set("/api/art/unavailable", (route) => route.fulfill({ status: 404 }))
    .set("/api/art/poster", (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="90" />',
      }),
    );
  const p = await openPage(t, "/#/library", { fixtures });
  await p.emulateMedia({ reducedMotion: "reduce" });
  const card = p.locator(".vx-film-grid article").first();
  const button = (name) => card.getByRole("button", { name, exact: true });
  const cover = button("查看" + film.title);
  const img = cover.locator('img[src="/api/art/poster"]');
  await img.waitFor();
  assert.equal(
    await img.evaluate((n) => getComputedStyle(n).objectFit),
    "cover",
  );
  await cover.getByText("2 分钟").waitFor();
  await cover.getByText("4.5").waitFor();
  const actions = card.locator(".g2-film-actions");
  const filters = () =>
    card
      .locator(".g2-action, .g2-film-duration, .g2-film-rating")
      .evaluateAll((nodes) =>
        nodes.map((node) => getComputedStyle(node).backdropFilter),
      );
  await cover.focus();
  assert.equal(
    await actions.evaluate((el) => getComputedStyle(el).backdropFilter),
    "blur(12px) saturate(1.55)",
  );
  assert.ok((await filters()).every((value) => value === "none"));
  const time = card.locator(".g2-film-duration");
  const strip = await actions.boundingBox();
  assert.ok(strip.x + strip.width <= (await time.boundingBox()).x);
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  await cover.hover();
  await assertGlassMaterial(actions, "rgb(17, 18, 31)", "none");
  await assertGlassMaterial(time, "rgb(17, 18, 31)", "none");
  assert.ok((await filters()).every((value) => value === "none"));
  await cdp.send("Emulation.setEmulatedMedia", { features: [] });
  const progress = card.getByRole("progressbar");
  assert.equal(await progress.getAttribute("aria-valuenow"), "25");
  assert.equal(
    (await progress.locator(".glass-progress-fill").boundingBox()).height,
    3,
  );
  const box = await cover.boundingBox();
  assert.ok(Math.abs(box.width / box.height - 1.5) < 0.01);
  assert.equal(
    Math.round((await button(film.title).boundingBox()).y - box.y - box.height),
    9,
  );
  assert.match(
    await card.locator(".g2-film-meta").textContent(),
    /2026.*测试.*已看/,
  );
  await p.getByRole("button", { name: "切换为海报" }).click();
  await p.getByRole("button", { name: "切换为横图" }).waitFor();
  await cover.hover();
  const like = button("喜欢" + film.title);
  const play = button("播放" + film.title);
  const [heart, triangle] = await Promise.all([
    like.boundingBox(),
    play.boundingBox(),
  ]);
  assert.ok(heart.x + heart.width <= triangle.x);
  await like.click();
  assert.equal(
    await button("取消喜欢" + film.title).getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(await p.getByRole("dialog").count(), 0);
  await button("把" + film.title + "加入收藏夹").focus();
  await p.keyboard.press("Enter");
  await p.getByRole("dialog", { name: /加入收藏夹/ }).waitFor();
  await p.keyboard.press("Escape");
  await button("查看" + film.title + "详情").click();
  await p.locator(".film-detail").waitFor();
});

test("卡片快捷播放后可点击播放器控件并返回当前片库", async (t) => {
  const fixtures = new Map(responses)
    .set("/api/franchises", pageOf([]))
    .set("/api/playback/plans", {
      mode: "play",
      mime: "video/webm",
      positionMs: 0,
    })
    .set("/api/playback/sessions", {
      sessionId: "card",
      streamUrl: "/api/playback/card-stream",
      positionMs: 0,
      durationMs: 60000,
    })
    .set("/api/playback/card-stream", (route) => route.fulfill({ status: 204 }))
    .set("/api/playback/sessions/card/close", { status: "closed" });
  // A LAN viewer can open playback over HTTP without crypto.randomUUID.
  const p = await openPage(t, "/#/library", { fixtures });
  const cover = p.getByRole("button", {
    name: "查看" + film.title,
    exact: true,
  });
  await cover.hover();
  await p
    .getByRole("button", { name: "播放" + film.title, exact: true })
    .click();
  const player = p.getByRole("dialog", { name: /正在播放/ });
  await assertNativeScrim(player);
  const transparency = await p.context().newCDPSession(p);
  await transparency.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  await assertNativeScrim(player, true);
  await transparency.send("Emulation.setEmulatedMedia", { features: [] });
  await player.getByRole("button", { name: "播放列表" }).click();
  const queue = player.getByRole("dialog", { name: "播放列表" });
  await queue.getByText("播放列表为空").waitFor();
  await assertOverlayGlass(queue);
  await p.keyboard.press("Escape");
  await queue.waitFor({ state: "hidden" });
  await player.getByRole("button", { name: "退出播放" }).click();
  await player.waitFor({ state: "hidden" });
  await cover.waitFor();
  assert.equal(new URL(p.url()).hash, "#/library");
});

async function samplePlayback(t, subtitles) {
  const dir = await mkdtemp(join(tmpdir(), "vx-player-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const fixtures = new Map(responses).set("/api/franchises", pageOf([]));
  for (const [id, width] of [
    ["one", 160],
    ["two", 320],
  ]) {
    const path = join(dir, id + ".webm");
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      `testsrc2=size=${width}x90:rate=5:duration=40`,
      "-c:v",
      "libvpx",
      "-g",
      "5",
      "-threads",
      "1",
      path,
    ]);
    const data = await readFile(path);
    fixtures.set("/api/stream/" + id, (route) => {
      const start = Number(
        route
          .request()
          .headers()
          .range?.match(/^bytes=(\d+)-/)?.[1] ?? 0,
      );
      return route.fulfill({
        status: 206,
        headers: {
          "accept-ranges": "bytes",
          "content-range": `bytes ${start}-${data.length - 1}/${data.length}`,
        },
        contentType: "video/webm",
        body: data.subarray(start),
      });
    });
  }
  const saved = new Map();
  const starts = [];
  let seq = 0;
  function position({ mediaId, editionId, intent }) {
    return intent === "restart"
      ? 0
      : (saved.get(mediaId + "/" + editionId) ?? 0);
  }
  fixtures.set("/api/playback/plans", (route) => {
    const positionMs = position(route.request().postDataJSON());
    return route.fulfill({
      json: {
        mode: positionMs ? "resume" : "play",
        mime: "video/webm",
        positionMs,
      },
    });
  });
  fixtures.set("/api/playback/sessions", (route) => {
    const body = route.request().postDataJSON();
    const { mediaId, editionId, intent } = body;
    const sessionId = "test-" + ++seq;
    const endpoint = "/api/playback/sessions/" + sessionId;
    fixtures.set(endpoint + "/events", (r) => {
      const { kind, positionMs } = r.request().postDataJSON();
      if (kind === "start")
        starts.push({ mediaId, editionId, intent, positionMs });
      saved.set(mediaId + "/" + editionId, positionMs);
      return r.fulfill({ json: { status: "ack" } });
    });
    if (subtitles) {
      fixtures.set(endpoint + "/subtitles", { status: "saved" });
      fixtures.set(endpoint + "/subtitles/sample", {
        encoding: "utf-8",
        cues: [{ startMs: 1000, endMs: 10000, text: "测试字幕" }],
      });
    }
    fixtures.set(endpoint + "/close", { status: "closed" });
    return route.fulfill({
      json: {
        sessionId,
        subtitles,
        partId: editionId,
        streamUrl: "/api/stream/" + editionId,
        positionMs: position(body),
        durationMs: 40000,
      },
    });
  });
  return { fixtures, starts };
}

test("外挂字幕按视频时间显示，切换、偏移和关闭不会重启播放", async (t) => {
  const { fixtures, starts } = await samplePlayback(t, {
    tracks: [
      {
        id: "sample",
        language: "简体中文",
        label: "中文",
        isDefault: true,
        offsetMs: 0,
      },
    ],
    selectedId: "sample",
  });
  const p = await openPage(t, "/#/library", {
    fixtures,
    origin: "https://video-x.test",
  });
  await p
    .getByRole("button", { name: "查看" + film.title, exact: true })
    .click({ position: { x: 8, y: 8 } });
  await p
    .getByRole("dialog", { name: film.title, exact: true })
    .getByRole("button", { name: "播放", exact: true })
    .click();
  const player = p.getByRole("dialog", { name: /正在播放/ });
  const video = player.locator("video");
  await p.waitForFunction(
    () =>
      document.querySelector("video")?.textTracks[0]?.activeCues?.length === 1,
  );
  await video.evaluate((v) => {
    v.pause();
    v.currentTime = 1.25;
  });
  await player.getByRole("button", { name: "外挂字幕" }).click();
  const panel = player.getByRole("dialog", { name: "外挂字幕" });
  await panel.getByText("延后 0.5 秒", { exact: true }).click();
  await p.waitForFunction(
    () =>
      document.querySelector("video").textTracks[0].cues[0]?.startTime === 1.5,
  );
  await panel.getByText("关闭字幕", { exact: true }).click();
  await p.waitForFunction(
    () => document.querySelector("video").textTracks[0].mode === "disabled",
  );
  await p.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  assert.equal(await video.evaluate((v) => v.currentTime), 1.25);
  assert.equal(starts.length, 1);
  await player.getByRole("button", { name: "退出播放" }).click();
});
test("双版本样片实播、全屏、快捷键与独立断点续播", async (t) => {
  const { fixtures, starts } = await samplePlayback(t);
  const p = await openPage(t, "/#/library", {
    fixtures,
    origin: "https://video-x.test",
  });
  const card = p.getByRole("button", {
    name: "查看" + film.title,
    exact: true,
  });
  await card.click({ position: { x: 8, y: 8 } });
  const detail = p.getByRole("dialog", { name: film.title, exact: true });
  await detail.getByRole("button", { name: "播放", exact: true }).click();
  const player = p.getByRole("dialog", { name: /正在播放/ });
  const video = player.locator("video");
  const button = (name) => player.getByRole("button", { name, exact: true });
  const version = player.getByRole("combobox", { name: "播放版本" });
  async function playing(width, seconds, count) {
    await t.waitFor(() => assert.equal(starts.length, count));
    await p.waitForFunction(
      ([w, s]) => {
        const v = document.querySelector("video");
        return (
          v?.videoWidth === w &&
          v.readyState >= 2 &&
          !v.paused &&
          v.currentTime > s
        );
      },
      [width, seconds],
    );
  }
  await playing(160, 0, 1);
  assert.equal(await button("外挂字幕").count(), 0);
  await player.locator('.g2-player[data-controls="hidden"]').waitFor();
  await p.mouse.move(200, 200);
  await player.locator('.g2-player:not([data-controls="hidden"])').waitFor();
  await p.keyboard.press("Space");
  await button("播放").waitFor();
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("ArrowRight");
  await p.waitForFunction(
    () => document.querySelector("video").currentTime >= 20,
  );
  await p.keyboard.press("ArrowLeft");
  await p.waitForFunction(
    () => document.querySelector("video").currentTime < 15,
  );
  await p.keyboard.press("m");
  await button("恢复音量").waitFor();
  await button("恢复音量").click();
  await button("静音").waitFor();
  await player.getByRole("slider", { name: "音量" }).press("ArrowLeft");
  assert.equal(await video.evaluate((v) => v.volume), 0.99);
  await button("切换倍速，当前 1.0 倍").click();
  assert.equal(await video.evaluate((v) => v.playbackRate), 1.25);
  await p.keyboard.press("f");
  await button("退出全屏").waitFor();
  assert.ok(
    await video.evaluate((v) => {
      const rect = v.getBoundingClientRect();
      return rect.width === innerWidth && rect.height === innerHeight;
    }),
  );
  await version.click();
  await player.getByRole("option", { name: "4K", exact: true }).waitFor();
  await p.keyboard.press("Escape");
  await player.getByRole("listbox").waitFor({ state: "hidden" });
  await button("播放列表").click();
  const drawer = player.getByRole("dialog", { name: "播放列表" });
  await drawer.getByRole("button", { name: "关闭" }).click();
  await drawer.waitFor({ state: "hidden" });
  await button("退出全屏").click();
  await button("全屏").waitFor();
  assert.equal(await p.evaluate(() => !!document.fullscreenElement), false);
  await button("前进 10 秒").click();
  await p.waitForFunction(
    () => document.querySelector("video").currentTime >= 20,
  );
  await version.click();
  await player.getByRole("option", { name: "4K", exact: true }).click();
  await playing(320, 0, 2);
  assert.ok(await video.evaluate((v) => v.currentTime < 5));
  await p.keyboard.press("k");
  await button("播放").waitFor();
  await version.click();
  await player.getByRole("option", { name: /原版/ }).click();
  await playing(160, 20, 3);
  await button("退出播放").click();
  const resume = detail.getByRole("button", { name: /继续播放/ });
  await resume.and(p.locator(":focus")).waitFor();
  await resume.click();
  await playing(160, 20, 4);
  await p.keyboard.press("Escape");
  await player.waitFor({ state: "hidden" });
  await resume.waitFor();
  assert.deepEqual(
    starts.map((s) => [s.editionId, s.intent]),
    [
      ["one", "play"],
      ["two", "play"],
      ["one", "resume"],
      ["one", "resume"],
    ],
  );
  assert.ok(
    starts.slice(2).every((s) => s.positionMs >= 20000 && s.positionMs < 25000),
  );
  await p.keyboard.press("Escape");
  await card.and(p.locator(":focus")).waitFor();
});

test("双版本样片在窄屏播放列表中选播、播完接续并返回对应影片", async (t) => {
  const { fixtures, starts } = await samplePlayback(t);
  const other = { ...film, id: "second", title: "第二部样片" };
  fixtures.set("/api/media", pageOf([film, other]));
  fixtures.set("/api/media/" + other.id, other);
  const p = await openPage(t, "/#/library", {
    fixtures,
    viewport: { width: 320, height: 568 },
    hasTouch: true,
  });
  for (const item of [film, other]) {
    await p
      .getByRole("button", { name: "查看" + item.title, exact: true })
      .tap({ position: { x: 8, y: 8 } });
    await p.getByRole("button", { name: "加入队列" }).tap();
    if (item === film) await p.keyboard.press("Escape");
  }
  await p
    .getByRole("dialog", { name: other.title })
    .getByRole("button", { name: "播放", exact: true })
    .tap();
  const player = p.getByRole("dialog", { name: /正在播放/ });
  const list = player.getByRole("dialog", { name: "播放列表" });
  await player.getByRole("button", { name: "播放列表" }).tap();
  await list.getByText("正在播放", { exact: true }).waitFor();
  await list.getByRole("button", { name: "播放 " + film.title }).tap();
  await p.getByRole("dialog", { name: film.title + " · 正在播放" }).waitFor();
  await p.waitForFunction(
    () => document.querySelector("video")?.currentTime > 0,
  );
  assert.equal(new URL(p.url()).hash, "#/film/" + film.id);
  assert.ok(
    await player.evaluate((node) => node.scrollWidth <= node.clientWidth),
  );
  await player.locator("video").evaluate((v) => {
    v.currentTime = v.duration - 0.25;
  });
  await p.getByRole("dialog", { name: other.title + " · 正在播放" }).waitFor();
  await p.waitForFunction(
    () => document.querySelector("video")?.currentTime > 0,
  );
  await player.getByRole("button", { name: "退出播放" }).tap();
  await p.getByRole("dialog", { name: other.title, exact: true }).waitFor();
  assert.equal(new URL(p.url()).hash, "#/film/" + other.id);
  assert.deepEqual(
    starts.slice(-2).map((s) => s.mediaId),
    [film.id, other.id],
  );
});

test("影片列表默认横图，切换海报只影响当前列表", async (t) => {
  const fixtures = new Map(responses);
  const illustrated = {
    ...film,
    isFavorite: true,
    posterId: "poster",
    backdropId: "landscape",
  };
  const posterOnly = { ...film, id: "poster-only", posterId: "poster" };
  fixtures.set("/api/media", (route) => {
    const params = new URL(route.request().url()).searchParams;
    const items = params.has("resumable") ? [] : [illustrated, posterOnly];
    return route.fulfill({ json: pageOf(items) });
  });
  fixtures.set("/api/people/actor", {
    record: { id: "actor", fullName: "示例演员", workCount: 1 },
    cast: [],
  });
  fixtures.set("/api/franchises/series", {
    record: { id: "series", name: "示例系列", workCount: 1 },
    cast: [],
  });
  const folder = {
    id: "folder",
    name: "示例收藏夹",
    workCount: 1,
    coverIds: [],
  };
  fixtures.set("/api/manage/collections", {
    ...pageOf([folder]),
    pageSize: 48,
  });
  fixtures.set("/api/manage/collections/folder", folder);
  for (const [id, width, height] of [
    ["poster", 60, 90],
    ["landscape", 90, 60],
  ]) {
    fixtures.set("/api/art/" + id, (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`,
      }),
    );
  }
  const p = await openPage(t, "/#/discover", { fixtures });
  const grid = p.locator(".vx-film-grid");
  const cover = grid.locator(".g2-film-cover").first();
  async function checkCover(locator, id, wide) {
    const box = await locator.boundingBox();
    assert.ok(box && (wide ? box.width > box.height : box.width < box.height));
    assert.equal(
      await locator.locator("img").getAttribute("src"),
      "/api/art/" + id,
    );
  }
  const columnCount = () =>
    grid.evaluate(
      (node) => getComputedStyle(node).gridTemplateColumns.split(" ").length,
    );
  const toLandscape = p.getByRole("button", { name: "切换为横图" });
  const toPoster = p.getByRole("button", { name: "切换为海报" });

  await p
    .getByRole("region", { name: "最近添加" })
    .locator(".g2-film-cover")
    .first()
    .waitFor();
  await checkCover(cover, "landscape", true);
  await checkCover(grid.locator(".g2-film-cover").nth(1), "poster", true);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".vx-mobile").waitFor();
  assert.equal(await columnCount(), 2);
  await checkCover(cover, "landscape", true);
  await p.setViewportSize({ width: 1280, height: 760 });
  await p.locator(".vx-desktop").waitFor();

  for (const [hash, title] of [
    ["#/library", null],
    ["#/library/person/actor", "示例演员"],
    ["#/library/series/series", "示例系列"],
    [
      "#/collections/folder?name=" + encodeURIComponent("示例收藏夹"),
      "示例收藏夹",
    ],
    ["#/collections", "收藏"],
  ]) {
    await p.evaluate((hash) => {
      location.hash = hash;
    }, hash);
    if (title)
      await p.getByRole("heading", { name: title, exact: true }).waitFor();
    if (hash === "#/collections")
      await p.getByRole("radio", { name: /喜欢的影片/ }).check();
    await toPoster.waitFor();
    await cover.waitFor();
    await checkCover(cover, "landscape", true);
    const landscapeColumns = await columnCount();
    await toPoster.click();
    await toLandscape.waitFor();
    await checkCover(cover, "poster", false);
    assert.ok((await columnCount()) > landscapeColumns);
  }

  await toLandscape.click();
  await toPoster.waitFor();
  await checkCover(cover, "landscape", true);
});

test("收藏夹面包屑显示当前位置并返回收藏夹列表", async (t) => {
  const fixtures = new Map(responses);
  const name = "收藏夹长名称".repeat(12);
  const record = { id: "folder", name, workCount: 0, coverIds: [] };
  const folders = [
    ...Array.from({ length: 84 }, (_, index) => ({
      id: `folder-${index}`,
      name: `片单 ${index + 1}`,
      workCount: 0,
      coverIds: [],
    })),
    record,
  ];
  fixtures.set("/api/manage/collections", (route) => {
    const q = new URL(route.request().url()).searchParams;
    const page = Number(q.get("page")),
      pageSize = Number(q.get("pageSize"));
    return route.fulfill({
      json: {
        page,
        pageSize,
        total: folders.length,
        items: folders.slice((page - 1) * pageSize, page * pageSize),
      },
    });
  });
  fixtures.set("/api/manage/collections/folder", record);
  const p = await openPage(t, "/#/collections", {
    viewport: { width: 390, height: 844 },
    fixtures,
  });
  const main = p.getByRole("main");
  const folder = main.getByRole("button", { name: new RegExp(name) });
  const breadcrumb = main.getByRole("navigation", { name: "收藏位置" });
  const parent = breadcrumb.getByRole("button", { name: "收藏", exact: true });
  await main.getByRole("button", { name: "下一页" }).click();
  await folder.scrollIntoViewIfNeeded();
  const scrollTop = await main.evaluate((element) => element.scrollTop);
  assert.ok(scrollTop > 0);
  await folder.focus();
  await p.keyboard.press("Enter");
  await main.getByRole("heading", { name, exact: true }).waitFor();
  const current = breadcrumb.getByText(name, { exact: true });
  assert.equal(await current.getAttribute("aria-current"), "page");
  assert.ok(
    await current.evaluate(
      (element) => element.scrollWidth > element.clientWidth,
    ),
  );
  assert.ok(
    await main.evaluate(
      (element) => element.scrollWidth === element.clientWidth,
    ),
  );
  await parent.focus();
  await p.keyboard.press("Enter");
  await folder.and(p.locator(":focus")).waitFor();
  assert.equal(await main.evaluate((element) => element.scrollTop), scrollTop);

  await folder.evaluate((element) => {
    element.blur();
    element.click();
  });
  await parent.click();
  await folder.and(p.locator(":focus")).waitFor();

  await main.getByRole("radio", { name: /喜欢的影片/ }).check();
  await p.evaluate(() => {
    location.hash = "#/collections/folder?name=" + encodeURIComponent("旧名称");
  });
  await breadcrumb.getByText(name, { exact: true }).waitFor();
  await parent.click();
  await main.getByRole("button", { name: "下一页" }).click();
  await folder.waitFor();
  assert.equal(new URL(p.url()).hash, "#/collections");
});

test("影片详情用封面补齐横幅，播放失败提示浮在操作区之外", async (t) => {
  const fixtures = new Map(responses);
  const withCover = {
    ...film,
    posterId: "poster",
    createdAt: "2026-01-01T00:00:00Z",
  };
  fixtures.set("/api/media/" + film.id, withCover);
  fixtures.set("/api/media", pageOf([withCover]));
  fixtures.set("/api/art/poster", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="90"><rect width="60" height="90" fill="tan"/></svg>',
    }),
  );
  const message = "视频离线，即使从头播放也需要重新挂载。";
  let playbackFailure;
  fixtures.set("/api/playback/plans", (route) =>
    playbackFailure
      ? route.fulfill({
          status: 409,
          json: playbackFailure,
        })
      : route.fulfill({ json: { mode: "fresh", positionMs: 0 } }),
  );
  const p = await openPage(t, "/#/film/" + film.id, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  await p.getByRole("dialog", { name: film.title }).waitFor();
  const banner = p.locator(".detail-scenery img");
  await banner.evaluate((image) => image.decode());
  assert.equal(await banner.getAttribute("src"), "/api/art/poster");
  const versions = p.locator(".detail-edition-rows");
  await assertEditionHeaderSpacing(versions);
  const original = versions.getByRole("radio", { name: /原版/ });
  const alternative = versions.getByRole("radio", { name: /4K/ });
  async function checkSelection(selected, other) {
    assert.equal(await selected.isChecked(), true);
    assert.equal(await other.isChecked(), false);
    const background = (radio) =>
      radio.evaluate(
        (input) => getComputedStyle(input.closest("label")).backgroundColor,
      );
    assert.notEqual(await background(selected), await background(other));
  }
  await checkSelection(original, alternative);
  await alternative.locator("xpath=..").click();
  await checkSelection(alternative, original);
  await original.locator("xpath=..").click();
  const actions = p.locator(".detail-play-controls");
  const play = actions.getByRole("button", { name: "播放", exact: true });
  await play.scrollIntoViewIfNeeded();
  const initial = await actions.boundingBox();
  playbackFailure = { code: "FILE_UNAVAILABLE", message };
  await play.click();
  const notice = p.getByRole("status").filter({ hasText: message });
  await notice.waitFor();
  await assertGlassMaterial(notice);
  assert.equal(
    await notice.evaluate((el) => getComputedStyle(el).position),
    "fixed",
  );
  assert.deepEqual(await actions.boundingBox(), initial);
  const restart = p.getByRole("button", { name: "从头播放", exact: true });
  assert.equal(await restart.count(), 0);
  await p.getByRole("button", { name: "关闭播放提示" }).click();
  await notice.waitFor({ state: "hidden" });

  playbackFailure = {
    code: "PLAYBACK_RESTART_REQUIRED",
    message: "原有播放记录已失效。",
  };
  await play.click();
  await restart.waitFor();
  await Promise.all([
    p.waitForRequest(
      (request) =>
        new URL(request.url()).pathname === "/api/playback/plans" &&
        request.postDataJSON()?.intent === "restart",
    ),
    restart.click(),
  ]);
});

test("影片详情只有一条区块分割线，横竖剧照在毛玻璃弹窗内完整显示", async (t) => {
  const fixtures = new Map(responses);
  const detail = {
    ...film,
    createdAt: "2026-01-01T00:00:00Z",
    posterId: "portrait",
    stillIds: ["portrait", "landscape"],
    actors: [{ id: "actor", fullName: "测试演员", workCount: 1 }],
  };
  fixtures.set("/api/media/" + film.id, detail);
  fixtures.set(
    "/api/media",
    pageOf([
      detail,
      { ...catalog[0], posterId: "portrait", backdropId: "landscape" },
    ]),
  );
  for (const [id, width, height] of [
    ["portrait", 360, 720],
    ["landscape", 900, 420],
  ]) {
    fixtures.set("/api/art/" + id, (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="tan"/></svg>`,
      }),
    );
  }
  const p = await openPage(t, "/#/film/" + film.id, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  const details = p.getByRole("dialog", { name: film.title });
  const stills = details.getByRole("region", { name: "剧照" });
  await stills.waitFor();
  const layout = await details.evaluate((dialog) => {
    const box = (selector) =>
      dialog.querySelector(selector).getBoundingClientRect();
    const style = (selector) =>
      getComputedStyle(dialog.querySelector(selector));
    return {
      tagsGap:
        box(".detail-play-tags").top - box(".detail-play-controls").bottom,
      lowerGap: box(".detail-lower").top - box(".detail-art-column").bottom,
      headerRule: style(".detail-lower").borderTopWidth,
      stillBottom: style('section[aria-label="剧照"]').borderBottomWidth,
      relatedTop: style(".detail-related").borderTopWidth,
    };
  });
  assert.deepEqual(layout, {
    tagsGap: 14,
    lowerGap: 22,
    headerRule: "1px",
    stillBottom: "0px",
    relatedTop: "1px",
  });
  const relatedCover = details.locator(".detail-related-art");
  const relatedBox = await relatedCover.boundingBox();
  assert.ok(relatedBox && relatedBox.width > relatedBox.height);
  assert.equal(
    await relatedCover.locator("img").getAttribute("src"),
    "/api/art/landscape",
  );

  const firstStill = stills.getByRole("button", { name: "查看第 1 张剧照" });
  await firstStill.click();
  const preview = p.getByRole("dialog", { name: "剧照预览" });
  await assertOverlayGlass(preview.locator(".glass-dialog-container"));
  assert.equal(await preview.locator(".glass-dialog-footer").count(), 0);
  async function checkImage(index, width, height) {
    const image = preview.getByRole("img", { name: `第 ${index} 张剧照` });
    await image.waitFor();
    await p.waitForFunction(
      (node) => node.complete && node.naturalWidth > 0,
      await image.elementHandle(),
    );
    const result = await image.evaluate(async (node) => {
      await node.decode();
      const { width, height } = node.getBoundingClientRect();
      return {
        naturalWidth: node.naturalWidth,
        naturalHeight: node.naturalHeight,
        fill: getComputedStyle(node).objectFit,
        width,
        height,
      };
    });
    assert.deepEqual(
      [result.naturalWidth, result.naturalHeight, result.fill],
      [width, height, "contain"],
    );
    const counter = preview.getByText(`剧照 ${index} / 2`, { exact: true });
    await counter.waitFor();
    const panel = await preview.boundingBox();
    const desktop = p.viewportSize().width === 1440;
    for (const [label, actual, expected] of [
      ["弹窗宽度", panel.width, desktop ? 920 : 362],
      ["弹窗高度", panel.height, desktop ? 700 : 535],
      ["剧照高度", result.height, desktop ? 620 : 455],
    ]) {
      assert.ok(
        Math.abs(actual - expected) <= 0.5,
        `${label}应为 ${expected} ± 0.5px，实际为 ${actual}px`,
      );
    }
    const toolbar = await preview.evaluate((dialog) => {
      const box = (selector) =>
        dialog.querySelector(selector).getBoundingClientRect();
      const image = box("img");
      const count = box('[aria-live="polite"]');
      const buttons = ["上一张", "下一张", "关闭"].map((label) =>
        box(`button[aria-label="${label}"]`),
      );
      return (
        count.left === image.left &&
        count.right <= buttons[0].left &&
        buttons[0].right <= buttons[1].left &&
        buttons[1].right <= buttons[2].left &&
        buttons[2].right === image.right &&
        buttons.every(
          (button) =>
            button.top === buttons[0].top &&
            button.bottom <= image.top &&
            button.width >= 44 &&
            button.height >= 44,
        )
      );
    });
    assert.ok(toolbar, "剧照计数靠左，翻页与关闭按钮在图片上方靠右对齐");
    assert.ok(
      await preview.evaluate((node) => {
        const box = node.getBoundingClientRect();
        return (
          box.top >= 0 &&
          box.left >= 0 &&
          box.bottom <= innerHeight &&
          box.right <= innerWidth &&
          node.scrollHeight <= node.clientHeight
        );
      }),
    );
  }
  await checkImage(1, 360, 720);
  await p.keyboard.press("ArrowRight");
  await checkImage(2, 900, 420);
  await p.setViewportSize({ width: 390, height: 650 });
  await preview.getByRole("button", { name: "上一张" }).click();
  await checkImage(1, 360, 720);
  await p.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });
  assert.equal(
    await firstStill.evaluate((node) => node === document.activeElement),
    true,
  );
});

test("追加首个播放版本直接选下载文件和入库目录，自动命名并设为默认", async (t) => {
  const fixtures = new Map(responses);
  const media = "/api/media/" + film.id;
  const endpoint = media + "/editions";
  const selection = {
    volumeId: "test-disk",
    relativePath: "Download/修复.4K.mp4",
    expectedRevision: 3,
  };
  let current = {
    ...film,
    revision: 3,
    editions: [],
    releaseDate: "2026-04-20",
  };
  fixtures.set(media, (route) => route.fulfill({ json: current }));
  fixtures.set("/api/storage/browse", (route) => {
    const query = new URL(route.request().url()).searchParams;
    const entries =
      query.get("area") === "inbox"
        ? [{ name: "修复.4K.mp4", folder: false }]
        : query.get("area") === "target" && !query.get("dir")
          ? [{ name: "经典影片", folder: true, videoCount: 2 }]
          : [];
    return route.fulfill({
      json: {
        volume: "下载盘",
        inbox: "Download",
        inboxVolumeId: selection.volumeId,
        targets: [{ key: "movies", label: "电影" }],
        entries,
        used: 2,
        limit: 50,
      },
    });
  });
  const destination = { target: "movies", dir: "经典影片" };
  const file = { requestId: "first-version", fileVersion: "100:200" };
  const targetPath = "影片盘 / 电影/经典影片/修复.4K.mp4";
  fixtures.set(endpoint + "/inspect", (route) => {
    const body = route.request().postDataJSON();
    if (body.destination.dir === "")
      return route.fulfill({
        status: 409,
        json: { message: "该目录已有同名文件。" },
      });
    assert.deepEqual(body, { ...selection, destination });
    return route.fulfill({ json: { ...file, targetPath } });
  });
  const requests = [];
  fixtures.set(endpoint, (route) => {
    requests.push(route.request().postDataJSON());
    current = {
      ...current,
      revision: 4,
      editions: [
        {
          id: "first",
          isDefault: true,
          name: "4K 修复版",
          filename: "电影/经典影片/修复.4K.mp4",
          partCount: 1,
          availability: "present",
        },
      ],
    };
    return route.fulfill({
      json: { id: file.requestId, publishedMediaId: film.id },
    });
  });
  const page = await openPage(t, "/manage/#media/" + film.id, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  await jumpToEditorSection(page, "播放版本");
  await page.getByRole("button", { name: "追加版本" }).click();
  const dialog = page.getByRole("dialog", { name: "追加播放版本" });
  await assertOverlayGlass(dialog.locator(".glass-dialog-container"));
  const confirm = dialog.getByRole("button", { name: "确认追加", exact: true });
  assert.ok(await confirm.isDisabled());
  assert.equal(await dialog.getByRole("checkbox").count(), 0);
  assert.equal(await dialog.getByText("录入工作台").count(), 0);
  await dialog.getByRole("button", { name: "选择目录" }).waitFor();
  await dialog.evaluate((node) =>
    Promise.all(
      node
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished),
    ),
  );
  await captureUi(dialog, "first-version-empty");
  await dialog.getByRole("button", { name: "选择目录" }).click();
  await dialog.getByText("经典影片", { exact: true }).waitFor();
  await dialog.getByText("电影", { exact: true }).click();
  await dialog.getByRole("button", { name: "选用目录" }).click();
  assert.ok(await confirm.isDisabled());
  await dialog.getByRole("button", { name: "取消" }).click();
  await dialog.waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "追加版本" }).click();
  await dialog.getByRole("button", { name: "选择文件" }).click();
  await dialog
    .locator(".glass-tree")
    .getByText("修复.4K.mp4", { exact: true })
    .click();
  await dialog.getByRole("button", { name: "选用文件" }).click();
  const name = dialog.getByLabel("版本名称");
  assert.equal(await name.inputValue(), "修复.4K");
  await name.fill("4K 修复版");
  assert.ok(await confirm.isDisabled());
  await dialog.getByRole("button", { name: "选择目录" }).click();
  await dialog.getByText("电影", { exact: true }).click();
  await dialog.getByRole("button", { name: "选用目录" }).click();
  await dialog.getByText("该目录已有同名文件。", { exact: false }).waitFor();
  assert.ok(await confirm.isDisabled());
  await dialog.getByRole("button", { name: "更换目录" }).click();
  await dialog.getByText("经典影片", { exact: true }).click();
  await dialog.getByRole("button", { name: "选用目录" }).click();
  await dialog.getByText(targetPath, { exact: true }).waitFor();
  assert.equal(await name.inputValue(), "4K 修复版");
  assert.ok(
    await dialog
      .getByRole("button", { name: "更换目录" })
      .evaluate((node) => node === document.activeElement),
  );
  await captureUi(dialog, "first-version-ready");
  await page.setViewportSize({ width: 390, height: 760 });
  await dialog.getByRole("button", { name: "更换目录" }).click();
  await dialog.getByText("经典影片", { exact: true }).waitFor();
  await captureUi(dialog, "first-version-tree");
  await page.keyboard.press("Escape");
  await dialog.getByText(targetPath, { exact: true }).waitFor();
  assert.ok(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  );
  await captureUi(dialog, "first-version-phone");
  await confirm.click();
  await page.getByText("新版本已发布", { exact: true }).waitFor();
  await page
    .getByRole("list", { name: "播放版本" })
    .getByText("默认播放", { exact: true })
    .waitFor();
  assert.deepEqual(requests, [
    {
      ...selection,
      destination,
      ...file,
      name: "4K 修复版",
      makeDefault: true,
    },
  ]);
});

test("片库读取失败后可以重试，成功后恢复影片卡片", async (t) => {
  const fixtures = new Map(responses);
  let recovered = false;
  fixtures.set("/api/media", (route) =>
    recovered
      ? route.fulfill({ json: pageOf([film]) })
      : route.fulfill({ status: 503, json: { message: "暂时无法读取" } }),
  );
  const p = await openPage(t, "/#/library", { fixtures });
  const error = p.getByRole("alert").filter({ hasText: "影片加载失败" });
  await error.waitFor();
  assert.equal(await p.getByText("没有符合条件的影片").count(), 0);
  recovered = true;
  await error.getByRole("button", { name: "重新加载" }).click();
  await p
    .getByRole("button", { name: "查看" + film.title, exact: true })
    .waitFor();
  assert.equal(await error.count(), 0);
});
test("分集容器优先展示自有剧照，空时可按集序预览分集精选", async (t) => {
  const item = {
    ...film,
    kind: "group",
    editions: [],
    linkedFileCount: 0,
    episodes: [],
    stillIds: [],
    episodeStillIds: ["first", "last"],
  };
  const fixtures = new Map(responses).set("/api/media/" + film.id, item);
  for (const id of ["first", "last", "manual"])
    fixtures.set("/api/art/" + id, (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="52"><rect width="80" height="52" fill="tan"/></svg>',
      }),
    );
  const p = await openPage(t, "/#/film/" + film.id, {
    fixtures,
    viewport: { width: 390, height: 844 },
  });
  const gallery = p.getByRole("region", { name: "剧照", exact: true });
  const first = gallery.getByRole("button", { name: "查看第 1 张剧照" });
  await first.click();
  const preview = p.getByRole("dialog", { name: "剧照预览" }).getByRole("img");
  assert.equal(await preview.getAttribute("src"), "/api/art/first");
  await p.keyboard.press("ArrowRight");
  assert.equal(await preview.getAttribute("src"), "/api/art/last");
  await p.keyboard.press("Escape");
  item.stillIds = ["manual"];
  await p.reload();
  await first.click();
  assert.equal(await preview.getAttribute("src"), "/api/art/manual");
  assert.equal(
    await gallery.getByRole("button", { name: "查看第 2 张剧照" }).count(),
    0,
  );
});

test("有图与无图续播共用固定缩略图区，桌面详情与来源卡片衔接", async (t) => {
  const fixtures = new Map(responses);
  const plain = {
    ...film,
    title: "长片名验收-ABCDEFGHIJKLMNOPQRSTUVWXYZ-作品终章",
    durationMs: 12000,
    resumeMs: 6000,
  };
  const featured = {
    ...film,
    id: "featured",
    title: "有剧照的影片",
    backdropId: "scene",
    posterId: "poster",
    linkedFileCount: 0,
    durationMs: 12000,
    resumeMs: 4500,
  };
  fixtures.set("/api/media", pageOf([plain, featured]));
  fixtures.set(
    "/api/discover/history",
    pageOf(
      [plain, featured].map((item) => ({
        ...item,
        playedAt: "2026-12-16T12:34:00Z",
        completed: false,
      })),
    ),
  );
  fixtures.set("/api/media/featured", {
    ...featured,
    summary: "从第一幕到终场。\n第二幕。",
    stillIds: ["still-b", "still-a"],
  });
  for (const id of ["scene", "poster", "still-a", "still-b"])
    fixtures.set("/api/art/" + id, (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="52"><rect width="80" height="52" fill="tan"/></svg>',
      }),
    );
  const p = await openPage(t, "/", {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  await p
    .getByRole("navigation", { name: "观看端导航" })
    .getByRole("button", { name: "发现", exact: true })
    .click();
  await p
    .getByRole("button", { name: "查看" + featured.title, exact: true })
    .waitFor();
  const shelf = p.getByRole("region", { name: "最近观看" });
  await shelf.getByRole("progressbar").last().waitFor();
  const [a, b] = await shelf.locator(".vx-continue").evaluateAll((cards) =>
    cards.map((card) => {
      const box = card.getBoundingClientRect();
      const art = card.querySelector(".resume-art").getBoundingClientRect();
      const copy = card.querySelector(".resume-copy").getBoundingClientRect();
      return {
        y: box.y,
        height: box.height,
        artWidth: art.width,
        artHeight: art.height,
        textWidth: copy.width,
      };
    }),
  );
  for (const key of Object.keys(a))
    assert.ok(Math.abs(a[key] - b[key]) < 1, key);
  assert.ok(
    a.artWidth >= 60 &&
      a.artWidth < 120 &&
      a.artHeight <= 64 &&
      a.textWidth > 100,
  );
  const trigger = p.getByRole("button", {
    name: "查看" + featured.title,
    exact: true,
  });
  await trigger.click();
  const dialog = p.getByRole("dialog", { name: featured.title });
  await dialog.getByText("尚未关联视频").waitFor();
  await dialog.getByText("从第一幕到终场。 第二幕。").waitFor();
  const firstStill = dialog.getByRole("button", { name: "查看第 1 张剧照" });
  await firstStill.click();
  const preview = p.getByRole("dialog", { name: "剧照预览" });
  assert.equal(
    await preview.getByRole("img").getAttribute("src"),
    "/api/art/still-b",
  );
  await p.keyboard.press("ArrowRight");
  assert.equal(
    await preview.getByRole("img").getAttribute("src"),
    "/api/art/still-a",
  );
  await p.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });
  assert.ok(await firstStill.evaluate((el) => el === document.activeElement));
  const hero = await dialog.locator(".detail-hero").boundingBox(),
    poster = await dialog.locator(".detail-poster").boundingBox(),
    title = await dialog
      .getByRole("heading", { name: featured.title })
      .boundingBox();
  assert.ok(hero.width > 1440 * 0.84 && poster.x + poster.width <= title.x);
  await p.keyboard.press("Escape");
  await p.waitForFunction(
    (label) => document.activeElement?.getAttribute("aria-label") === label,
    "查看" + featured.title,
  );
});

test("演员详情采用开放式头部，在窄屏保留收藏和作品入口", async (t) => {
  const fixtures = new Map(responses);
  const actor = {
    id: "actor-profile",
    fullName: "示例演员",
    detailedName: "示例演员别名 · Sample Actor",
    workCount: 1,
    isFavorite: false,
  };
  fixtures.set("/api/people", pageOf([actor]));
  fixtures.set("/api/people/" + actor.id, (route) =>
    route.fulfill({
      json: {
        record: actor,
        firstYear: 2003,
        lastYear: 2026,
        cast: ["同片演员"],
      },
    }),
  );
  fixtures.set("/api/people/" + actor.id + "/favorite", (route) => {
    assert.equal(route.request().method(), "PUT");
    actor.isFavorite = route.request().postDataJSON().isFavorite;
    return route.fulfill({ json: actor });
  });
  const p = await openPage(t, "/#/library/person/" + actor.id, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  const profile = p.locator('.work-profile[data-kind="actor"]');
  await profile.getByRole("heading", { name: actor.fullName }).waitFor();
  await profile.getByText(actor.detailedName, { exact: true }).waitFor();
  await profile.getByText("馆藏作品年份 2003–2026").waitFor();
  await profile.getByText("合作演员 · 同片演员").waitFor();
  const archive = profile.getByText("馆藏 1 部", { exact: true });
  assert.ok(
    await archive.evaluate(
      (el) =>
        getComputedStyle(el).color !== getComputedStyle(el.parentElement).color,
    ),
  );
  assert.equal(
    await profile.evaluate((node) => getComputedStyle(node).borderTopWidth),
    "0px",
  );
  const favorite = profile.getByRole("button", { name: "收藏演员" });
  await favorite.click();
  await p.waitForFunction(
    () =>
      document.querySelector(".actor-favorite").getAttribute("aria-pressed") ===
      "true",
  );
  const works = p.getByRole("heading", { name: "参演作品" });
  await works.waitFor();
  await p
    .locator(".vx-list-controls .glass-header")
    .getByText("1 部")
    .waitFor();
  assert.equal(
    await p
      .locator(".vx-film-grid")
      .evaluate(
        (node) => getComputedStyle(node).gridTemplateColumns.split(" ").length,
      ),
    5,
  );
  await p.setViewportSize({ width: 320, height: 700 });
  await favorite.waitFor();
  assert.ok(
    await p
      .locator(".vx-main")
      .evaluate((node) => node.scrollWidth <= node.clientWidth),
  );
  await p.getByRole("button", { name: "全部演员", exact: true }).click();
  assert.equal(
    await p.getByRole("tab", { name: /演员/ }).getAttribute("aria-selected"),
    "true",
  );
  await profile.waitFor({ state: "hidden" });
});

test("系列详情头部适配横图，展示已有资料和作品", async (t) => {
  const fixtures = new Map(responses);
  const series = {
    id: "series-profile",
    name: "示例系列",
    description: "仅用于资料维护的描述",
    categoryName: "犯罪",
    workCount: 1,
    coverIds: ["series-cover"],
  };
  fixtures.set("/api/franchises/" + series.id, {
    record: series,
    firstYear: 2003,
    lastYear: 2022,
    cast: ["示例演员"],
  });
  fixtures.set("/api/art/series-cover", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="100%" height="100%" fill="tan"/></svg>',
    }),
  );
  const p = await openPage(t, "/#/library/series/" + series.id, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  const header = p.locator('.work-profile[data-kind="series"]');
  await header.getByRole("heading", { name: series.name }).waitFor();
  await header.getByText("1 部馆藏 · 犯罪 · 馆藏年份 2003–2022").waitFor();
  await header.getByText("参演演员 · 示例演员").waitFor();
  assert.equal(await header.getByText(series.description).count(), 0);
  assert.equal(await header.getByText(/从头开始|续播定位|系列进度/).count(), 0);
  assert.equal(
    await header.locator(".series-profile-band img").getAttribute("src"),
    "/api/art/series-cover",
  );
  const ratio = await header
    .locator(".work-profile-art img")
    .evaluate(async (img) => {
      await img.decode();
      return img.width / img.height;
    });
  assert.ok(Math.abs(ratio - 1.5) < 0.03);
  await p.getByRole("heading", { name: "系列作品" }).waitFor();
  await p
    .getByRole("button", { name: "查看" + film.title, exact: true })
    .waitFor();
  await p.setViewportSize({ width: 320, height: 700 });
  assert.ok(
    await p
      .locator(".vx-main")
      .evaluate((node) => node.scrollWidth <= node.clientWidth),
  );
});

test("演员、系列键盘切换并打开各自的资料和作品，返回时恢复原入口", async (t) => {
  const fixtures = new Map(responses);
  const actor = {
    id: "a",
    fullName: "示例演员",
    detailedName: "Sample Actor",
    workCount: 1,
  };
  const series = {
    id: "s",
    name: "示例系列",
    description: "系列介绍",
    workCount: 1,
  };
  for (const [path, record] of [
    ["people", actor],
    ["franchises", series],
  ]) {
    fixtures.set("/api/" + path, pageOf([record]));
    fixtures.set("/api/" + path + "/" + record.id, {
      record,
      firstYear: 2026,
      lastYear: 2026,
      cast: ["同片演员"],
    });
  }
  const p = await openPage(t, "/#/library", { fixtures });
  const actorTab = p.getByRole("tab", { name: /演员/ });
  await actorTab.hover();
  assert.equal(
    await actorTab.evaluate((e) => getComputedStyle(e).backgroundColor),
    "rgba(0, 0, 0, 0)",
  );
  const filmTab = p.getByRole("tab", { name: /影片/ });
  await filmTab.focus();
  for (const [previous, name, kind, id, param, label] of [
    [filmTab, actor.fullName, "演员", "a", "actorId", "参演作品"],
    [actorTab, series.name, "系列", "s", "franchiseId", "系列作品"],
  ]) {
    await previous.press("ArrowRight");
    await p.getByRole("tab", { name: kind }).and(p.locator(":focus")).waitFor();
    await p.keyboard.press("Enter");
    await p.waitForFunction((tabKind) => {
      const tab = [...document.querySelectorAll('[role="tab"]')].find((el) =>
        new RegExp(tabKind).test(el.textContent || ""),
      );
      return tab?.getAttribute("aria-selected") === "true";
    }, kind);
    assert.equal(
      await p
        .getByRole("tab", { name: new RegExp(kind) })
        .getAttribute("aria-selected"),
      "true",
    );
    const entry = p.getByRole("button", { name: new RegExp(name) });
    await Promise.all([
      p.waitForRequest((r) => new URL(r.url()).searchParams.get(param) === id),
      entry.evaluate((element) => {
        element.setAttribute("aria-label", "改过的入口文案");
        element.focus();
        element.click();
      }),
    ]);
    await p.getByRole("heading", { name, exact: true }).waitFor();
    const segment = param === "actorId" ? "person" : "series";
    await p.waitForURL((url) =>
      url.hash.startsWith(`#/library/${segment}/${id}`),
    );
    await p.getByText(/同片演员/).waitFor();
    await p.getByRole("heading", { name: label }).waitFor();
    await p
      .getByRole("button", { name: "查看" + film.title, exact: true })
      .waitFor();
    assert.equal(
      await p.getByRole("button", { name: "筛选", exact: true }).count(),
      0,
    );
    assert.equal(await p.locator(".vx-category-bar").count(), 0);
    await p.getByRole("button", { name: "返回上一页" }).click();
    await entry.and(p.locator(":focus")).waitFor();
    await entry.click();
    await p.waitForURL((url) =>
      url.hash.startsWith(`#/library/${segment}/${id}`),
    );
    await p.goBack();
    await entry.and(p.locator(":focus")).waitFor();
  }
});

test("手机发现页搜索进入片库，收藏筛选与新建收藏夹遵循当前上下文", async (t) => {
  const p = await openPage(t, "/", { viewport: { width: 390, height: 844 } });
  const nav = p.getByRole("navigation", { name: "主导航" });
  await nav.getByRole("button", { name: "发现" }).click();
  assert.equal(await p.locator(".vx-discover-hero").count(), 0);
  await p.getByRole("button", { name: "搜索片库" }).click();
  const query = p.getByRole("searchbox", { name: "搜索片库" });
  await Promise.all([
    p.waitForRequest((r) => new URL(r.url()).searchParams.get("q") === "测试"),
    query.fill("测试"),
  ]);
  assert.equal(
    await nav
      .getByRole("button", { name: "片库" })
      .getAttribute("aria-current"),
    "page",
  );
  await p.getByRole("button", { name: "取消" }).click();
  await nav.getByRole("button", { name: "收藏" }).click();
  await p.getByRole("button", { name: "新建收藏夹" }).waitFor();
  const folderScope = p.getByRole("radio", { name: /收藏夹 ·/ });
  assert.equal(await folderScope.isChecked(), true);
  assert.ok(
    await folderScope.evaluate(
      (input) => input.closest("label").offsetHeight >= 44,
    ),
  );
  assert.equal(
    await p
      .getByRole("button", { name: "查看" + film.title, exact: true })
      .count(),
    0,
  );
  await p.getByRole("radio", { name: /喜欢的影片/ }).check();
  await p.getByRole("button", { name: "筛选", exact: true }).click();
  const filters = p.getByRole("dialog", { name: "筛选影片" });
  await filters.waitFor();
  assert.equal(await filters.getByRole("radio", { name: "未喜欢" }).count(), 0);
  const mobileFilterMetrics = await filters.evaluate((dialog) => ({
    width: Math.round(dialog.getBoundingClientRect().width),
    chipHeight: dialog.querySelector(".glass-segmented-item").offsetHeight,
    primaryHeight: dialog.querySelector('footer [data-variant="primary"]')
      .offsetHeight,
  }));
  assert.equal(mobileFilterMetrics.width, 390);
  assert.ok(mobileFilterMetrics.chipHeight >= 44);
  assert.ok(mobileFilterMetrics.primaryHeight >= 44);
  await assertOverlayGlass(filters);
  const mobileYear = filters.getByRole("combobox", { name: "发行年份" });
  await mobileYear.click();
  const mobileYears = filters.getByRole("listbox");
  await mobileYears.waitFor();
  assert.ok(
    await mobileYears.evaluate(
      (list) => !!list.closest(".glass-select-dropdown.glass-ui-surface"),
    ),
  );
  await Promise.all([
    p.waitForRequest((request) => {
      const { pathname, searchParams } = new URL(request.url());
      return (
        pathname === "/api/media" &&
        searchParams.get("year") === "2026" &&
        searchParams.get("favorite") === "true" &&
        searchParams.get("pageSize") === "1"
      );
    }),
    mobileYears.getByRole("option", { name: "2026", exact: true }).click(),
  ]);
  await mobileYears.waitFor({ state: "hidden" });
  await filters.locator(".glass-select-label").getByText("2026").waitFor();
  await p.keyboard.press("Escape");
  await p
    .getByRole("button", { name: "查看" + film.title, exact: true })
    .click({ position: { x: 8, y: 8 } });
  const detail = p.getByRole("dialog", { name: film.title });
  await detail.getByRole("button", { name: "收藏夹", exact: true }).click();
  const picker = p.getByRole("dialog", { name: "加入收藏夹" });
  await picker.getByRole("button", { name: "新建收藏夹" }).click();
  await p.getByRole("dialog", { name: "新建收藏夹" }).waitFor();
  await p.keyboard.press("Escape");
  await picker.waitFor();
  await p.keyboard.press("Escape");
  await detail.getByRole("combobox", { name: "播放版本" }).waitFor();
});

test("管理片商使用表格、服务端搜索筛选排序与分页，编辑保留条件，新增回到首屏", async (t) => {
  const fixtures = new Map(responses),
    queries = [],
    writes = [];
  const row = {
    id: "studio-a",
    name: "星海影业",
    detail: "独立制片",
    workCount: 0,
    revision: 4,
    createdAt: "2026-12-01T12:00:00Z",
  };
  fixtures.set("/api/manage/organizations", (route) => {
    const query = Object.fromEntries(
      new URL(route.request().url()).searchParams,
    );
    if (query.pageSize !== "1") queries.push(query);
    return route.fulfill({
      json: {
        items: [row],
        total: query.hasWorks ? 1 : 30,
        page: Number(query.page ?? 1),
        pageSize: Number(query.pageSize),
      },
    });
  });
  for (const path of ["/api/dictionary/studio-a", "/api/dictionary"])
    fixtures.set(path, (route) => {
      writes.push(route.request().postDataJSON());
      return route.fulfill({ json: row });
    });
  const p = await openPage(t, "/manage/#organizations", {
    fixtures,
    viewport: { width: 1280, height: 800 },
  });
  const table = p.getByRole("table", { name: "片商列表" });
  const first = table.getByText(row.name, { exact: true });
  await first.waitFor();
  assert.deepEqual(await table.getByRole("columnheader").allTextContents(), [
    "片商名称",
    "作品数量",
    "创建时间",
    "操作",
  ]);
  assert.equal(
    await table.locator("time").getAttribute("datetime"),
    row.createdAt,
  );
  assert.deepEqual(queries.at(-1), {
    page: "1",
    pageSize: "24",
    sort: "createdAt",
    direction: "desc",
  });
  await p.getByRole("button", { name: "下一页" }).click();
  await first.waitFor();
  assert.equal(queries.at(-1).page, "2");
  const toolbar = p.getByRole("group", { name: "片商搜索与筛选" });
  const input = toolbar.getByRole("searchbox");
  await input.fill("  独立  ");
  await input.press("Enter");
  await first.waitFor();
  assert.equal(queries.at(-1).q, "独立");
  assert.equal(queries.at(-1).page, "1");
  await toolbar.getByRole("button", { name: /^筛选/ }).click();
  const panel = p.getByRole("dialog", { name: "筛选片商" });
  await panel.getByText("无作品", { exact: true }).click();
  await panel.getByRole("button", { name: "查看 1 家片商" }).click();
  await first.waitFor();
  assert.equal(queries.at(-1).hasWorks, "false");
  await toolbar.getByRole("button", { name: "创建时间 ↓" }).click();
  const order = p.getByRole("dialog", { name: "排序方式" });
  await order.getByRole("button", { name: "作品数量" }).click();
  await order.getByRole("button", { name: "确认" }).click();
  await first.waitFor();
  assert.equal(queries.at(-1).sort, "count");
  await table.getByRole("button", { name: "编辑片商 星海影业" }).click();
  const dialog = p.getByRole("dialog", { name: /^(编辑|新增)片商$/ });
  const save = dialog.getByRole("button", { name: "保存", exact: true });
  assert.ok(await save.isDisabled());
  await dialog.getByRole("textbox", { name: "说明" }).fill("独立发行");
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes[0], {
    kind: "studio",
    name: row.name,
    detail: "独立发行",
    expectedRevision: 4,
  });
  assert.equal(queries.at(-1).hasWorks, "false");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByRole("button", { name: "新增片商" }).click();
  await dialog.getByRole("textbox", { name: /片商名称/ }).fill("  云帆  ");
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  await first.waitFor();
  assert.deepEqual(writes[1], { kind: "studio", name: "云帆", detail: null });
  assert.deepEqual(queries.at(-1), queries[0]);
  assert.equal(await input.inputValue(), "");
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
});

test("后台任务展示扫描、探测和录入状态，翻页及刷新保留页码", async (t) => {
  const fixtures = new Map(responses),
    pages = [];
  fixtures.set("/api/imports", (route) => {
    const q = new URL(route.request().url()).searchParams;
    const page = Number(q.get("page"));
    if (q.get("pageSize") === "25") pages.push(page);
    const items =
      page === 2
        ? [
            {
              id: "last",
              relativePath: "最后一条.mkv",
              probeStatus: "failed",
              reviewed: true,
            },
          ]
        : [
            {
              id: "first",
              relativePath: "示例".repeat(45) + ".mkv",
              probeStatus: "succeeded",
              publishedMediaId: "abc",
            },
          ];
    return route.fulfill({
      json: { items, page, total: 26, pageSize: 25, scanning: true },
    });
  });
  const p = await openPage(t, "/manage/#jobs", {
    fixtures,
    viewport: { width: 390, height: 844 },
  });
  const table = p.getByRole("table", { name: "最近文件探测" });
  await p.getByText("文件扫描 · 执行中").waitFor();
  await table.getByText("探测成功").waitFor();
  await table.getByText("已发布").waitFor();
  await p.getByRole("button", { name: "下一页" }).click();
  await table.getByText("探测失败").waitFor();
  await table.getByText("已确认").waitFor();
  assert.equal(pages.at(-1), 2);
  const refreshed = p.waitForResponse(
    (r) => r.url().includes("/api/imports?") && r.url().includes("pageSize=25"),
  );
  await p.getByRole("button", { name: "刷新", exact: true }).click();
  await refreshed;
  assert.equal(pages.at(-1), 2);
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
});

test("系统状态分开显示录入工作区、图片仓库与已登记的影片盘", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/system/status", {
    checkedAt: "2026-11-25T10:00:00Z",
    media: {
      path: "/media/library",
      state: "online",
      space: { total: 126e12, used: 72e12, available: 54e12 },
    },
    disks: [],
    mediaRoots: [
      {
        name: "样本盘 A",
        path: "/legacy/A",
        state: "online",
        space: { total: 12e12, used: 9e12, available: 3e12 },
        capacityCheckedAt: "2026-11-25T10:00:00Z",
      },
      {
        name: "样本盘 B",
        path: "/legacy/B",
        state: "online",
        playbackOnly: true,
        space: null,
        capacityCheckedAt: null,
      },
      {
        name: "样本盘 C",
        path: "/legacy/C",
        state: "offline",
        space: null,
        capacityCheckedAt: null,
      },
    ],
    art: { path: "/var/lib/video-x/art", bytes: 100, state: "writable" },
    pending: 0,
    postgres: "16",
    worker: null,
    ffprobe: null,
    ffmpeg: null,
    version: "0.1.0",
    compose: true,
    listenHost: "0.0.0.0",
    origins: [],
    sources: [],
  });
  const page = await openPage(t, "/manage/#settings", { fixtures });
  await page.getByText("录入工作区", { exact: true }).waitFor();
  await page.getByText("图片存储", { exact: true }).waitFor();
  await page.locator(".sys-page .glass-page-layout").waitFor();
  assert.deepEqual(
    await page
      .locator(".sys-grid .glass-card > header")
      .evaluateAll((headers) =>
        headers.map((el) => getComputedStyle(el).borderBottomWidth),
      ),
    ["0px", "0px", "0px", "0px"],
  );
  const disks = page.getByRole("region", { name: "影片盘" });
  assert.equal(await disks.getByRole("listitem").count(), 3);
  assert.equal(
    await disks.getByRole("progressbar", { name: "样本盘 A已用空间" }).count(),
    1,
  );
  assert.equal(
    await disks.getByRole("progressbar").getAttribute("aria-valuenow"),
    "75",
  );
  assert.ok(await disks.getByText("暂无可信的容量读数").isVisible());
  const playbackDisk = disks
    .getByRole("listitem")
    .filter({ hasText: "样本盘 B" });
  assert.ok(
    await playbackDisk.getByText("可读取", { exact: true }).isVisible(),
  );
  assert.ok(
    await playbackDisk
      .getByText("/legacy/B · 仅供播放读取", { exact: true })
      .isVisible(),
  );
  assert.ok(await disks.getByText("离线或缺少标识").isVisible());
  assert.equal(await page.getByText(/126 TB/).count(), 0);
});

test("系统状态检测 JavDB 登录并在验证后保存新 Cookie", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/system/status", {
    checkedAt: "2026-11-25T10:00:00Z",
    media: { path: "/media/library", state: "online" },
    mediaRoots: [],
    art: { path: "/art", bytes: 0, state: "writable" },
    postgres: "16",
    pending: 0,
    worker: null,
    version: "test",
    origins: [],
    sources: ["JavDB"],
  });
  const endpoint = "/api/sources/javdb/session";
  const status = {
    state: "unchecked",
    credential: "environment",
    checkedAt: null,
    loginUrl: "https://example.test/login",
    canSave: true,
  };
  const attempts = [];
  fixtures.set(endpoint, (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({ json: status });
    const { cookie } = route.request().postDataJSON();
    attempts.push(cookie);
    if (attempts.length === 1)
      return route.fulfill({
        status: 409,
        json: { code: "JAVDB_COOKIE_UNVERIFIED", message: "JavDB 登录已失效" },
      });
    return route.fulfill({
      json: {
        ...status,
        state: "authenticated",
        credential: "saved",
        checkedAt: "2026-11-25T10:00:00Z",
      },
    });
  });
  fixtures.set(endpoint + "/check", {
    ...status,
    state: "login_required",
    checkedAt: "2026-11-25T10:00:00Z",
  });
  const page = await openPage(t, "/manage/#settings", { fixtures });
  await page.getByRole("button", { name: "检测登录" }).click();
  await page.getByText("需要重新登录", { exact: true }).waitFor();
  const update = page.getByRole("button", { name: "更新 Cookie" });
  await update.click();
  const dialog = page.getByRole("dialog", { name: "配置 JavDB Cookie" });
  await assertOverlayGlass(dialog.locator(".glass-dialog-container"));
  const field = dialog.getByLabel("JavDB Cookie", { exact: true });
  const save = dialog.getByRole("button", { name: "验证并保存" });
  assert.equal(await field.getAttribute("type"), "password");
  assert.ok(await save.isDisabled());
  await field.fill("test_session=expired");
  await save.click();
  await dialog.getByRole("alert").getByText("JavDB 登录已失效").waitFor();
  assert.equal(await field.inputValue(), "test_session=expired");
  await field.fill("test_session=new");
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  await page.getByText("已登录", { exact: true }).waitFor();
  assert.deepEqual(attempts, ["test_session=expired", "test_session=new"]);
  await update.click();
  assert.equal(await field.inputValue(), "");
});

async function jumpToEditorSection(page, name) {
  const nav = page.getByRole("navigation", { name: "影片编辑分区" });
  const jump = page.getByRole("combobox", { name: "影片编辑分区" });
  await page.locator(".editor-panels").waitFor();
  if (await nav.isVisible()) {
    await nav.getByRole("link", { name, exact: true }).click();
    await nav
      .locator("[aria-current=location]")
      .filter({ hasText: name })
      .waitFor();
  } else {
    await jump.press("Enter");
    await page
      .locator(".glass-select-dropdown")
      .getByText(name, { exact: true })
      .click();
    await page.locator(".glass-select-dropdown").waitFor({ state: "hidden" });
  }
}

test("影片编辑与完整草稿共用五个连续分区，保留各自的版本与操作", async (t) => {
  const { fixtures, draft } = draftEditorFixture();
  const movie = {
    ...film,
    ...draft.fields,
    categoryName: draft.categoryName,
    releaseYear: 2025,
    revision: 4,
  };
  fixtures.set("/api/manage/media", pageOf([movie]));
  fixtures.set("/api/media/" + movie.id, movie);
  const shared = ["基本资料", "封面", "剧照", "演职员", "归类与关联"];
  async function checkSections(page, extra) {
    const titles = page.locator(".editor-panels .editor-section-title:visible");
    await titles.first().waitFor();
    assert.deepEqual(await titles.allTextContents(), [...shared, ...extra]);
    await page.getByLabel("作品标题").fill("云海之上 · 冬日");
    await jumpToEditorSection(page, "封面");
    assert.equal(
      await page.getByLabel("作品标题").inputValue(),
      "云海之上 · 冬日",
    );
    await page.locator(".editor-aside").getByText("云海之上 · 冬日").waitFor();
  }
  const editor = await openPage(t, "/manage/#draft/" + draft.id, { fixtures });
  await checkSections(editor, ["版本与文件", "来源核对"]);
  assert.equal(
    await editor.getByRole("button", { name: "保存资料" }).count(),
    0,
  );

  const page = await openPage(t, "/manage/#media", {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  await page.getByRole("button", { name: "编辑资料：" + movie.title }).click();
  await page.getByLabel("作品标题").waitFor();
  await setAdminAppearance(page, "浅色", "翡翠");
  await jumpToEditorSection(page, "基本资料");
  await page.mouse.move(0, 0);
  await page
    .locator(".editor-aside img")
    .first()
    .evaluate((img) => img.decode());
  await captureUi(page, "continuous-desktop");
  await setAdminAppearance(page, "深色", "翡翠");
  await checkSections(page, ["播放版本"]);
  await page.mouse.move(0, 0);
  assert.equal(
    await page.getByRole("button", { name: "核对并确认" }).count(),
    0,
  );
  await captureUi(page, "continuous-cover");
  await page.setViewportSize({ width: 1280, height: 510 });
  await jumpToEditorSection(page, "播放版本");
  const actions = await page
    .getByRole("group", { name: "影片资料操作" })
    .boundingBox();
  assert.ok(actions.y >= 0 && actions.y + actions.height <= 510);
  await page.setViewportSize({ width: 390, height: 844 });
  await jumpToEditorSection(page, "剧照");
  // Re-selecting a long section should take the editor back to its heading.
  await page.evaluate(() => window.scrollBy(0, 148));
  await jumpToEditorSection(page, "剧照");
  const heading = page.locator(
    "#film-section-stills .editor-section-title:focus",
  );
  await heading.waitFor();
  const controls = await page
    .getByRole("group", { name: "影片资料操作" })
    .boundingBox();
  assert.ok((await heading.boundingBox()).y >= controls.y + controls.height);
  await captureUi(page, "continuous-phone");
});

test("影片编辑预览与表单对齐，深浅模式主按钮为纯色且禁用时可读", async (t) => {
  const page = await openPage(t, "/manage/#media/" + film.id, {
    viewport: { width: 1440, height: 900 },
  });
  const preview = page.getByRole("region", { name: "观看端预览" });
  const panels = page.locator(".editor-panels");
  const save = page.getByRole("button", { name: "保存资料", exact: true });
  const title = page.getByLabel("作品标题");
  await title.waitFor();
  for (const theme of ["深色", "浅色"]) {
    await setAdminAppearance(page, theme, "翡翠");
    await jumpToEditorSection(page, "基本资料");
    assert.ok(await save.isDisabled());
    await textContrast(save);
    const disabled = await save.evaluate((button) => {
      const style = getComputedStyle(button);
      return [
        style.backgroundImage,
        style.boxShadow,
        style.opacity,
        style.backgroundColor,
      ];
    });
    assert.deepEqual(disabled.slice(0, 3), ["none", "none", "1"]);
    await title.fill(film.title + " 修订");
    assert.ok(await save.isEnabled());
    for (const hover of [false, true]) {
      if (hover) await save.hover();
      const enabled = await save.evaluate(async (button) => {
        await Promise.all(button.getAnimations().map((a) => a.finished));
        const style = getComputedStyle(button);
        return [style.backgroundImage, style.boxShadow, style.backgroundColor];
      });
      assert.deepEqual(enabled.slice(0, 2), ["none", "none"]);
      assert.notEqual(enabled[2], disabled[3]);
      assert.notEqual(enabled[2], "rgba(0, 0, 0, 0)");
    }
    await page.mouse.move(0, 0);
    await title.fill(film.title);
    for (const name of ["基本资料", "播放版本"]) {
      await jumpToEditorSection(page, name);
      const panel = panels.getByRole("region", { name, exact: true });
      const form = await panel.boundingBox();
      const aside = await preview.boundingBox();
      const nav = await page
        .getByRole("navigation", { name: "影片编辑分区" })
        .boundingBox();
      const actions = await page
        .getByRole("group", { name: "影片资料操作" })
        .boundingBox();
      assert.ok(nav.x + nav.width < form.x && aside.x > form.x + form.width);
      assert.equal(aside.y, nav.y);
      if (name === "基本资料") assert.equal(aside.y, form.y);
      assert.ok(form.y >= aside.y && form.y < page.viewportSize().height);
      assert.equal(actions.x, aside.x);
      assert.equal(actions.width, aside.width);
      assert.ok(
        actions.y >= aside.y + aside.height &&
          actions.y + actions.height <= page.viewportSize().height,
      );
      for (const card of [panel, preview]) {
        const style = await card.evaluate((el) => {
          const s = getComputedStyle(el);
          return [s.borderTopWidth, s.backdropFilter, s.backgroundColor];
        });
        assert.deepEqual(style.slice(0, 2), [
          "0px",
          "blur(18px) saturate(1.55)",
        ]);
        assert.match(style[2], /\/ 0\.68\)$/);
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("combobox", { name: "影片编辑分区" }).waitFor();
  // Read both positions together while the browser restores the scroll anchor.
  const previewGap = await panels.evaluate((form) => {
    const aside = form.closest(".editor-layout").querySelector(".editor-aside");
    return (
      aside.getBoundingClientRect().top - form.getBoundingClientRect().bottom
    );
  });
  assert.ok(previewGap >= 0);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  await assertGlassMaterial(preview, "rgb(255, 255, 255)", "none");
});

test("影片资料库复用 v2 列表进入聚焦详情页", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/manage/media", pageOf([film]));
  const page = await openPage(t, "/manage/#media", { fixtures });
  const entry = page.getByRole("button", {
    name: "编辑资料：" + film.title,
  });
  await entry.click();
  await page.getByRole("heading", { name: film.title, level: 1 }).waitFor();
  assert.ok(page.url().endsWith("#media/" + film.id));
  assert.ok(await page.getByText("观看端预览").isVisible());
  assert.equal(
    await page
      .locator(".film-editor .glass-page-layout > .glass-header .glass-actions")
      .getByText("已发布影片", { exact: true })
      .count(),
    0,
  );
  assert.ok(
    await page
      .locator(".editor-aside .glass-card")
      .getByText("已发布", { exact: true })
      .isVisible(),
  );
  const nav = page.getByRole("navigation", { name: "影片编辑分区" });
  assert.deepEqual(
    await nav
      .getByRole("link")
      .evaluateAll((links) => links.map((link) => link.lastChild.textContent)),
    ["基本资料", "封面", "剧照", "演职员", "归类与关联", "播放版本"],
  );
  assert.ok(await page.getByText("必填 2").isVisible());
  const editor = page.locator(".film-editor .glass-page-layout");
  assert.equal(
    await editor.locator("h1").evaluate((el) => getComputedStyle(el).fontSize),
    "24px",
  );
  assert.equal(
    await editor.locator("#film-section-basic .glass-field").count(),
    6,
  );
  assert.ok(
    await editor.locator("#film-section-basic .glass-picker").isVisible(),
  );
  assert.ok(
    await editor.locator("#film-section-basic .glass-select").isVisible(),
  );
  assert.ok(await editor.locator(".g2-media").isVisible());
  assert.equal(
    await editor.locator(".vx-btn, .vx-card, .vx-input, .vx-tabs").count(),
    0,
  );
  const reset = page.getByRole("button", { name: "重置" });
  assert.ok(await reset.isDisabled());
  const preview = page.getByRole("link", { name: "预览" });
  assert.equal(await preview.getAttribute("target"), "_blank");
  assert.ok((await preview.getAttribute("href")).endsWith("#/film/" + film.id));
  const title = page.getByLabel("作品标题");
  await title.fill(film.title + "（修改）");
  await page.getByText("有未保存修改", { exact: true }).waitFor();
  assert.ok(await reset.isEnabled());
  await reset.click();
  await page.getByRole("button", { name: "确认重置" }).click();
  await page.waitForFunction(
    (expected) => document.querySelector("#film-title")?.value === expected,
    film.title,
  );
  assert.equal(
    await page.getByText("有未保存修改", { exact: true }).count(),
    0,
  );
  await jumpToEditorSection(page, "封面");
  await page.getByText("竖版海报").waitFor();
  await jumpToEditorSection(page, "剧照");
  assert.ok(await title.isVisible());
  assert.equal(await page.locator(".editor-section:visible").count(), 6);
  assert.equal(new URL(page.url()).hash, "#media/" + film.id);
  assert.equal(
    await page.locator(".editor-section-title:focus").innerText(),
    "剧照",
  );
  const stillsSection = page.locator("#film-section-stills .glass-card");
  await stillsSection
    .locator(":scope > header .glass-tag")
    .getByText("0 张", { exact: true })
    .waitFor();
  assert.equal(
    await stillsSection.locator(".glass-card-body .glass-header").count(),
    0,
  );
  assert.ok(
    await stillsSection
      .locator(".glass-card-body")
      .getByRole("button", { name: "添加剧照" })
      .isVisible(),
  );
});

test("窄屏编辑有封面的长片名时可从分区选择器往返，已填内容和预览保持一致", async (t) => {
  const { fixtures, draft } = draftEditorFixture();
  fixtures.set("/api/media/" + film.id, {
    ...film,
    posterId: draft.fields.posterId,
  });
  const page = await openPage(t, "/manage/#media/" + film.id, {
    fixtures,
    viewport: { width: 320, height: 844 },
    hasTouch: true,
  });
  const name = "海上列车".repeat(28);
  await page.getByLabel("作品标题").fill(name);
  await page.getByLabel("主编号 / 番号").fill("VX-".repeat(48));
  const controls = page.getByRole("group", { name: "影片资料操作" });
  assert.ok((await page.locator(".editor-head-art").boundingBox()).width > 0);
  assert.ok(
    (await page.locator(".editor-description").boundingBox()).width > 0,
  );
  assert.ok((await page.locator(".editor-title").boundingBox()).height < 45);
  await captureUi(page, "continuous-long-title");
  for (const label of ["播放版本", "基本资料"]) {
    await jumpToEditorSection(page, label);
    const region = await page
      .getByRole("region", { name: label, exact: true })
      .boundingBox();
    const actions = await controls.boundingBox();
    assert.ok(
      region.y >= actions.y + actions.height &&
        region.y < page.viewportSize().height,
    );
    assert.equal(await page.locator(".editor-section:visible").count(), 6);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  assert.equal(await page.getByLabel("作品标题").inputValue(), name);
  assert.equal(
    await page.locator(".g2-media-caption strong").innerText(),
    name,
  );
});

test("影片封面操作靠右，确认后才移除，缺图时只显示上传入口", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/media/" + film.id, (route) => {
    assert.equal(route.request().method(), "GET");
    return route.fulfill({ json: { ...film, posterId: "poster" } });
  });
  for (const [id, width, height] of [
    ["poster", 200, 300],
    ["landscape", 320, 180],
  ]) {
    fixtures.set("/api/art/" + id, (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="tan"/></svg>`,
      }),
    );
  }
  fixtures.set("/api/art", (route) => {
    assert.equal(route.request().method(), "POST");
    return route.fulfill({ json: { id: "landscape" } });
  });
  const page = await openPage(t, "/manage/#media/" + film.id, {
    viewport: { width: 1440, height: 900 },
    fixtures,
  });
  await jumpToEditorSection(page, "封面");
  const portrait = page.getByRole("region", { name: "竖版海报" });
  const landscape = page.getByRole("region", { name: "横版封面" });
  await landscape.getByText("未设置横图，暂用竖版海报").waitFor();
  assert.equal(
    await portrait.locator('.glass-tag[data-tone="neutral"]').innerText(),
    "2∶3 预览",
  );
  assert.equal(
    await landscape.locator('.glass-tag[data-tone="neutral"]').innerText(),
    "16∶9 预览",
  );
  const coverMetrics = await page
    .locator(".cover-asset")
    .evaluateAll((covers) =>
      covers.map((cover) => {
        const heading = cover.querySelector("header").getBoundingClientRect();
        const preview = cover
          .querySelector(".cover-media")
          .getBoundingClientRect();
        const actions = cover.querySelector("footer").getBoundingClientRect();
        const lastButton = cover
          .querySelector("footer button:last-child")
          .getBoundingClientRect();
        return {
          headingBottom: heading.bottom,
          previewTop: preview.top,
          previewBottom: preview.bottom,
          actionsTop: actions.top,
          actionsRight: actions.right,
          lastButtonRight: lastButton.right,
        };
      }),
    );
  for (const metrics of coverMetrics) {
    assert.ok(metrics.headingBottom <= metrics.previewTop);
    assert.ok(metrics.previewBottom <= metrics.actionsTop);
    assert.ok(Math.abs(metrics.lastButtonRight - metrics.actionsRight) <= 1);
  }
  assert.ok(
    Math.abs(coverMetrics[0].actionsTop - coverMetrics[1].actionsTop) <= 1,
  );
  assert.deepEqual(await portrait.getByRole("button").allInnerTexts(), [
    "移除",
    "预览",
    "替换",
  ]);
  assert.equal(await landscape.getByRole("button").count(), 1);

  await portrait.getByRole("button", { name: "预览竖版海报" }).click();
  const preview = page.getByRole("dialog", { name: "竖版海报" });
  await assertOverlayGlass(preview.locator(".glass-dialog-container"));
  await preview.getByRole("img", { name: "竖版海报" }).waitFor();
  await page.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });

  await setAdminAppearance(page, "浅色");
  await portrait.getByRole("button", { name: "预览竖版海报" }).click();
  await assertOverlayGlass(preview.locator(".glass-dialog-container"), "浅色");
  await page.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });
  await setAdminAppearance(page, "深色");

  await page.setViewportSize({ width: 560, height: 900 });
  assert.ok(
    (await portrait.boundingBox()).y < (await landscape.boundingBox()).y,
  );
  const save = page.getByRole("button", { name: "保存资料", exact: true });
  const remove = portrait.getByRole("button", { name: "移除竖版海报" });
  assert.equal(await remove.getAttribute("data-variant"), "danger");
  await remove.click();
  const confirmation = page.getByRole("dialog", { name: "移除竖版海报？" });
  await assertOverlayGlass(confirmation.locator(".glass-dialog-container"));
  const cancel = confirmation.getByRole("button", { name: "取消" });
  await cancel.and(page.locator(":focus")).waitFor();
  await page.keyboard.press("Enter");
  await confirmation.waitFor({ state: "hidden" });
  await remove.and(page.locator(":focus")).waitFor();
  await portrait.getByRole("img", { name: "竖版海报" }).waitFor();
  await landscape.getByText("未设置横图，暂用竖版海报").waitFor();
  assert.ok(await save.isDisabled());

  await remove.click();
  const confirm = confirmation.getByRole("button", { name: "确认移除" });
  assert.equal(await confirm.getAttribute("data-variant"), "danger");
  await confirm.click();
  await confirmation.waitFor({ state: "hidden" });
  await portrait
    .getByRole("button", { name: "选择竖版海报" })
    .and(page.locator(":focus"))
    .waitFor();
  assert.equal(await portrait.getByRole("button").count(), 1);
  assert.ok(await save.isEnabled());
  await landscape.getByText("未设置", { exact: true }).waitFor();
  const emptyPreviews = await page
    .locator(".cover-media")
    .evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().height),
    );
  assert.ok(emptyPreviews.every((height) => height <= 160));
  const choose = landscape.getByRole("button", { name: "选择横版封面" });
  assert.equal(await choose.count(), 1);
  const [fileChooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    choose.click(),
  ]);
  await fileChooser.setFiles({
    name: "sample.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await landscape.getByRole("img", { name: "横版封面" }).waitFor();
  await landscape.getByRole("button", { name: "替换横版封面" }).waitFor();
  assert.equal(
    await portrait.getByRole("button", { name: "选择竖版海报" }).count(),
    1,
  );
});

test("旧的影片资料库 v2 链接重定向到影片资料库", async (t) => {
  const page = await openPage(t, "/manage/#media-v2/" + film.id, {
    fixtures: new Map(responses),
  });
  await page.getByRole("heading", { name: film.title, level: 1 }).waitFor();
  await page.waitForFunction((id) => location.hash === "#media/" + id, film.id);
  assert.ok(page.url().endsWith("#media/" + film.id));
});

test("发行日期可键盘选闰日，拒绝无效日期并保留跨分区修改", async (t) => {
  const fixtures = new Map(responses);
  let current = { ...film, releaseDate: "2024-10-18", revision: 4 };
  const writes = [];
  fixtures.set("/api/media/" + film.id, (route) => {
    if (route.request().method() !== "PATCH")
      return route.fulfill({ json: current });
    const patch = route.request().postDataJSON();
    writes.push(patch);
    if (writes.length === 1)
      return route.fulfill({
        status: 503,
        json: { message: "测试保存失败，请重试" },
      });
    current = { ...current, ...patch, revision: 5 };
    return route.fulfill({ json: current });
  });
  const page = await openPage(t, "/manage/#media/" + film.id, { fixtures });
  const date = page.locator("#film-release-date");
  const calendar = page.locator(".glass-picker-dropdown");
  const identifier = await page.getByLabel("主编号 / 番号").boundingBox();
  const dateField = await page
    .locator(".glass-picker")
    .filter({ has: date })
    .boundingBox();
  assert.ok(
    identifier && dateField && Math.abs(identifier.y - dateField.y) <= 3,
  );
  await date.click();
  await assertGlassMaterial(calendar);
  await calendar.locator('[title="2024-10-17"]').click();
  assert.equal(await date.inputValue(), "2024-10-17");
  await date.fill("1984-02-29");
  await date.press("Enter");
  assert.equal(await date.inputValue(), "1984-02-29");
  await date.click();
  await calendar
    .locator('.glass-picker-cell-selected[title="1984-02-29"]')
    .waitFor();
  await page.keyboard.press("Escape");
  await calendar.waitFor({ state: "hidden" });
  assert.ok(await date.evaluate((node) => document.activeElement === node));
  await page.setViewportSize({ width: 844, height: 410 });
  await date.click();
  const bounds = await calendar.boundingBox();
  assert.ok(
    bounds && bounds.y >= 0 && bounds.y + bounds.height <= 410,
    JSON.stringify(bounds),
  );
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1280, height: 760 });
  await date.fill("1900-02-29");
  assert.equal(await date.inputValue(), "1900-02-29");
  await jumpToEditorSection(page, "封面");
  const save = page.getByRole("button", { name: "保存资料", exact: true });
  await save.click();
  await page.getByText("请填写完整有效的发行日期。").waitFor();
  await date.and(page.locator(":focus")).waitFor();
  assert.equal(writes.length, 0);
  const number = page.locator("#film-identifier");
  await number.fill("   ");
  await save.click();
  await number.and(page.locator(":focus")).waitFor();
  assert.equal(writes.length, 0);
  await number.fill(film.identifier);
  await date.fill("1984/2/29");
  await page.getByLabel("我的资料备注").fill("跨分区保存");
  assert.equal(await date.inputValue(), "1984-02-29");
  await jumpToEditorSection(page, "剧照");
  await save.click();
  await page.getByText("测试保存失败，请重试").waitFor();
  assert.ok(await page.getByText("保存失败，修改已保留").isVisible());
  await save.click();
  await page.getByText("已保存", { exact: true }).waitFor();
  assert.deepEqual(writes, [
    { expectedRevision: 4, releaseDate: "1984-02-29", notes: "跨分区保存" },
    { expectedRevision: 4, releaseDate: "1984-02-29", notes: "跨分区保存" },
  ]);
  await date.fill("");
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "PATCH"),
    save.click(),
  ]);
  assert.deepEqual(writes.at(-1), { expectedRevision: 5, releaseDate: null });
});

test("影片剧照可直接重排，演员选择跨页保留，单集返回和取消追加后恢复原分区", async (t) => {
  const groupId = "22222222-2222-4222-8222-222222222222";
  const fixtures = new Map(responses);
  const category = { id: "drama", name: "剧情" };
  fixtures.set("/api/categories", [category]);
  const stills = ["photo-1", "photo-2", "photo-3"];
  for (const id of stills) {
    fixtures.set("/api/art/" + id, (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect width="60" height="40" fill="#638da1"/></svg>',
      }),
    );
  }
  let current = {
    ...film,
    kind: "episode",
    categoryId: category.id,
    releaseDate: "2024-10-18",
    revision: 4,
    stillIds: stills,
  };
  fixtures.set("/api/media/" + film.id, (route) => {
    if (route.request().method() === "PATCH") {
      current = { ...current, ...route.request().postDataJSON(), revision: 5 };
    }
    return route.fulfill({ json: current });
  });
  fixtures.set("/api/media/" + groupId, {
    ...film,
    id: groupId,
    title: "北岸分集",
    kind: "group",
    episodes: [{ ...film, title: film.title, episodeNumber: 1 }],
  });
  fixtures.set("/api/people", (route) => {
    const params = new URL(route.request().url()).searchParams;
    const page = Number(params.get("page") || 1);
    if (params.get("categoryId") === category.id) {
      assert.equal(page, 1);
      return route.fulfill({
        json: pageOf([{ id: "person-3", fullName: "周三" }]),
      });
    }
    return route.fulfill({
      json: {
        items: [
          { id: "actor-" + page, fullName: page === 1 ? "徐一" : "陈二" },
        ],
        page,
        pageSize: 16,
        total: 17,
      },
    });
  });
  const p = await openPage(t, "/manage/#media/" + groupId, { fixtures });
  await p
    .locator(".film-editor .glass-page-layout > .glass-header")
    .getByText(/分集容器/)
    .waitFor();
  await jumpToEditorSection(p, "分集");
  const episode = p.getByRole("link", { name: film.title });
  await episode.click();
  await p
    .locator(".film-editor .glass-page-layout > .glass-header")
    .getByText(/单集/)
    .waitFor();
  await p.getByRole("button", { name: "← 返回分集列表" }).click();
  await episode.waitFor();
  await p.waitForFunction(
    () => document.activeElement?.textContent === "双版本测试片",
  );
  await p
    .locator(".editor-navigation [aria-current=location]")
    .filter({ hasText: "分集" })
    .waitFor();
  assert.ok((await episode.boundingBox()).y < p.viewportSize().height);
  await episode.click();
  await jumpToEditorSection(p, "剧照");
  const stillSection = p.getByRole("region", { name: "剧照", exact: true });
  const stillHeader = stillSection.locator(":scope > header");
  const stillBody = stillSection.locator(".glass-card-body");
  await stillHeader
    .locator('.glass-tag[data-tone="neutral"]')
    .getByText("3 张", { exact: true })
    .waitFor();
  assert.equal(await stillHeader.getByRole("button").count(), 0);
  assert.equal(await stillBody.getByText("3 张", { exact: true }).count(), 0);
  assert.equal(
    await stillSection.getByText("拖动排序", { exact: true }).count(),
    0,
  );
  const sort = stillBody.getByRole("button", { name: "调整顺序" });
  const addStill = stillBody.getByRole("button", { name: "添加剧照" });
  assert.ok(await addStill.isVisible());
  const addBounds = await addStill.boundingBox();
  const gridBounds = await stillBody.getByRole("list").boundingBox();
  assert.ok(addBounds.y + addBounds.height <= gridBounds.y);
  assert.ok(
    Math.abs(addBounds.x + addBounds.width - gridBounds.x - gridBounds.width) <=
      1,
  );
  await sort.click();
  await stillBody.getByRole("button", { name: "完成整理" }).waitFor();
  await p.getByRole("button", { name: "调整第 3 张剧照的位置" }).click();
  await assertOverlayGlass(
    p
      .getByRole("dialog", { name: "调整剧照位置" })
      .locator(".glass-dialog-container"),
  );
  await p.getByRole("spinbutton", { name: /移动到第几位/ }).fill("1");
  await p.getByRole("button", { name: "移动", exact: true }).click();
  assert.match(
    await p
      .getByRole("button", { name: "预览第 1 张剧照" })
      .locator("img")
      .last()
      .getAttribute("src"),
    /photo-3$/,
  );
  await jumpToEditorSection(p, "演职员");
  const add = p.getByRole("button", { name: "添加演员" });
  await add.click();
  const picker = p.getByRole("dialog", { name: "添加演员" });
  await assertOverlayGlass(picker.locator(".glass-dialog-container"));
  const actorCategories = picker.getByRole("group", { name: "演员分类" });
  const allActors = actorCategories.getByRole("button", { name: "全部分类" });
  assert.equal(await allActors.getAttribute("aria-pressed"), "true");
  await picker.getByRole("checkbox", { name: /徐一/ }).press("Space");
  await picker.getByRole("button", { name: "下一页" }).click();
  await picker.getByRole("checkbox", { name: /陈二/ }).press("Space");
  assert.ok(
    await picker.getByRole("button", { name: "取消选择 徐一" }).isVisible(),
  );
  const dramaActors = actorCategories.getByRole("button", { name: "剧情" });
  await dramaActors.press("Space");
  assert.equal(await dramaActors.getAttribute("aria-pressed"), "true");
  await picker.getByRole("checkbox", { name: /周三/ }).waitFor();
  await picker.getByText("已选 2 项", { exact: true }).waitFor();
  assert.equal(
    await picker
      .locator(".picker-footer")
      .evaluate((footer) => getComputedStyle(footer).backgroundColor),
    "rgba(0, 0, 0, 0)",
  );
  await picker.getByRole("button", { name: "确认选择" }).click();
  await p.waitForFunction(
    () => document.activeElement?.textContent === "添加演员",
  );
  const credits = p.getByRole("region", { name: "演职员", exact: true });
  assert.equal(await credits.getByText("拖动排序", { exact: true }).count(), 0);
  await credits.getByRole("button", { name: "调整陈二顺序" }).press("ArrowUp");
  await credits.getByRole("button", { name: "添加导演" }).click();
  const directors = p.getByRole("dialog", { name: "添加导演" });
  await assertOverlayGlass(directors.locator(".glass-dialog-container"));
  await directors.getByText("从共用人物库选择本片导演").waitFor();
  const directorCategories = directors.getByRole("group", { name: "导演分类" });
  assert.equal(
    await directorCategories
      .getByRole("button", { name: "全部分类" })
      .getAttribute("aria-pressed"),
    "true",
  );
  await directorCategories.getByRole("button", { name: "剧情" }).click();
  await directors.getByRole("checkbox", { name: /周三/ }).press("Space");
  await directors.getByRole("button", { name: "确认选择" }).click();
  const save = p.getByRole("button", { name: "保存资料", exact: true });
  await save.click();
  await p.getByText("已保存", { exact: true }).waitFor();
  assert.deepEqual(current.actorIds, ["actor-2", "actor-1"]);
  assert.deepEqual(current.directorIds, ["person-3"]);
  assert.deepEqual(current.stillIds, ["photo-3", "photo-1", "photo-2"]);
  await jumpToEditorSection(p, "播放版本");
  await p.getByRole("button", { name: "追加版本" }).click();
  const dialog = p.getByRole("dialog", { name: "追加播放版本" });
  await dialog.getByRole("button", { name: "取消" }).click();
  await dialog.waitFor({ state: "hidden" });
  const append = p.getByRole("button", { name: "追加版本" });
  await append.waitFor();
  assert.ok(await append.evaluate((node) => document.activeElement === node));
  await p
    .locator(".editor-navigation [aria-current=location]")
    .filter({ hasText: "播放版本" })
    .waitFor();
  assert.ok((await append.boundingBox()).y < p.viewportSize().height);
});

test("演员与导演弹窗回显原关联，允许取消、撤销和清空，保留演职顺序", async (t) => {
  const fixtures = new Map(responses);
  const people = ["陆遥", "陈川", "林夏", "沈安"].map((fullName, i) => ({
    id: "person-" + i,
    fullName,
    categoryName: "电影",
  }));
  const current = {
    ...film,
    releaseDate: "2025-11-09",
    revision: 4,
    actors: [people[2], people[0], people[1]],
    directors: [people[1]],
  };
  const writes = [];
  fixtures.set("/api/people", pageOf(people));
  fixtures.set("/api/media/" + film.id, (route) => {
    if (route.request().method() === "PATCH") {
      const body = route.request().postDataJSON();
      writes.push(body);
      current.revision++;
      current.actors = body.actorIds.map((id) =>
        people.find((item) => item.id === id),
      );
      current.directors = [];
    }
    return route.fulfill({ json: current });
  });
  const p = await openPage(t, "/manage/#media/" + film.id, { fixtures });
  await jumpToEditorSection(p, "演职员");
  const button = (name) => p.getByRole("button", { name, exact: true });
  const picker = p.getByRole("dialog", { name: "添加演员" });
  const apply = button("确认选择");
  await button("添加演员").click();
  const actor = picker.getByRole("checkbox", { name: /林夏/ });
  await actor.waitFor();
  await picker.getByText("已选 3 项").waitFor();
  assert.ok(await actor.isChecked());
  assert.ok(await actor.isEnabled());
  await captureUi(picker, "actor-preselected");
  await actor.uncheck();
  await button("取消选择 陈川").click();
  await button("取消").click();
  await button("添加演员").click();
  await picker.getByText("已选 3 项").waitFor();
  await actor.uncheck();
  await actor.check();
  assert.ok(await apply.isDisabled());
  await button("取消选择 陈川").click();
  assert.ok(
    !(await picker.getByRole("checkbox", { name: /陈川/ }).isChecked()),
  );
  await picker.getByRole("checkbox", { name: /沈安/ }).check();
  await apply.click();
  await button("添加导演").click();
  const director = p.getByRole("dialog", { name: "添加导演" });
  await director.getByText("已选 1 项").waitFor();
  await director.getByRole("checkbox", { name: /陈川/ }).uncheck();
  await director.getByText("已选 0 项").waitFor();
  await apply.click();
  assert.deepEqual(writes, []);
  await button("保存资料").click();
  await p.getByText("已保存", { exact: true }).waitFor();
  assert.deepEqual(writes[0].actorIds, ["person-2", "person-0", "person-3"]);
  assert.deepEqual(writes[0].directorIds, []);
});

test("影片主分类的滑块在单行和换行后均能移到所选分类", async (t) => {
  const fixtures = new Map(responses);
  const categories = [
    "电影",
    "剧集",
    "动画",
    "纪录片",
    "综艺",
    "现场演出",
    "未分类",
  ];
  fixtures.set(
    "/api/categories",
    categories.map((name) => ({ id: name, name })),
  );
  fixtures.set("/api/media/" + film.id, { ...film, categoryId: "电影" });
  const page = await openPage(t, "/manage/#media/" + film.id, { fixtures });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await jumpToEditorSection(page, "归类与关联");
  const group = page.getByRole("radiogroup", { name: "主分类" });
  await group.evaluate((el) => {
    window.thumbTransitions = [];
    el.addEventListener("transitionrun", (event) => {
      if (
        event.target.matches(".glass-segmented-thumb") &&
        getComputedStyle(event.target).visibility === "visible"
      )
        window.thumbTransitions.push(event.propertyName);
    });
  });
  for (const [name, property] of [
    ["剧集", "transform"],
    ["现场演出", "top"],
  ]) {
    if (property === "top")
      await page.setViewportSize({ width: 390, height: 844 });
    await group.getByText(name, { exact: true }).click();
    await page.waitForFunction(
      (key) => window.thumbTransitions.includes(key),
      property,
    );
    await group
      .locator(".glass-segmented-thumb")
      .waitFor({ state: "detached" });
    assert.ok(
      await group.getByRole("radio", { name, exact: true }).isChecked(),
    );
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => {
    window.thumbTransitions = [];
  });
  await group.getByText("电影", { exact: true }).click();
  await group
    .locator(".glass-segmented-item-selected")
    .getByText("电影")
    .waitFor();
  assert.deepEqual(await page.evaluate(() => window.thumbTransitions), []);
});

test("影片系列和片商显示文本，标签高度与 Glass UI 示例一致", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/media/" + film.id, {
    ...film,
    franchises: [{ id: "series", name: "山海纪事" }],
    tagIds: ["restored"],
    studioIds: ["studio"],
  });
  fixtures.set(
    "/api/dictionary/choices",
    pageOf([
      { id: "restored", name: "修复版" },
      { id: "studio", name: "蓝岸影业" },
    ]),
  );
  const p = await openPage(t, "/manage/#media/" + film.id, { fixtures });
  await jumpToEditorSection(p, "归类与关联");
  const rows = p.locator(".meta-properties");
  await rows.getByText("蓝岸影业", { exact: true }).waitFor();
  await rows.getByText("山海纪事", { exact: true }).waitFor();
  assert.equal(
    await rows.evaluate((el) => getComputedStyle(el).rowGap),
    "20px",
  );
  assert.equal(await rows.locator(".glass-tag").count(), 1);
  const preview = await openPage(t, "/manage/glass-ui.html#component-tag", {
    fixtures: new Map(),
  });
  const height = (page) =>
    page
      .locator(".glass-tag")
      .filter({ hasText: "修复版" })
      .first()
      .evaluate((el) => el.getBoundingClientRect().height);
  assert.equal(await height(rows), await height(preview));
  for (const name of ["添加系列", "添加标签", "添加片商"]) {
    const add = rows.getByRole("button", { name, exact: true });
    assert.equal(await add.getAttribute("data-size"), "xs");
    assert.equal((await add.boundingBox()).height, await height(rows));
  }
  for (const text of ["山海纪事", "蓝岸影业", "修复版"]) {
    await rows
      .getByRole("button", { name: "移除 " + text, exact: true })
      .click();
    assert.equal(await rows.getByText(text, { exact: true }).count(), 0);
  }
});

test("影片主分类可直接单选、保存和重置，系列及标签带入当前分类", async (t) => {
  const fixtures = new Map(responses);
  const drama = { id: "drama", name: "剧情" };
  const animation = { id: "animation", name: "动画" };
  const longCategory = "适合周末一起看的超长分类名".repeat(8);
  fixtures.set("/api/categories", [
    drama,
    animation,
    { id: "uncategorized", name: "未分类" },
    { id: "long-category", name: longCategory },
  ]);
  let current = {
    ...film,
    categoryId: drama.id,
    revision: 3,
    releaseDate: "2024-10-18",
  };
  const writes = [];
  fixtures.set("/api/media/" + film.id, (route) => {
    if (route.request().method() === "PATCH") {
      const changes = route.request().postDataJSON();
      writes.push(changes);
      current = { ...current, ...changes, revision: 4 };
    }
    return route.fulfill({ json: current });
  });
  fixtures.set("/api/dictionary", [
    {
      id: "theme-coast",
      kind: "tag",
      name: "海岸",
      detail: "theme",
      isVisible: true,
      categoryId: animation.id,
    },
    {
      id: "disabled-topic-tag",
      kind: "tag",
      name: "停用主题的标签",
      detail: "旧主题",
      topicId: "inactive",
      topicEnabled: false,
      isVisible: true,
      categoryId: animation.id,
    },
    {
      id: "legacy-theme-lighthouse",
      kind: "tag",
      name: "灯塔",
      detail: "主题",
      isVisible: true,
      categoryId: animation.id,
    },
    {
      id: "place-coast",
      kind: "tag",
      name: "海岸",
      detail: "place",
      isVisible: true,
      categoryId: animation.id,
    },
    {
      id: "crew",
      kind: "tag",
      name: "探险队",
      detail: "role",
      isVisible: true,
      categoryId: animation.id,
    },
    {
      id: "custom",
      kind: "tag",
      name: "旅行",
      detail: "自定义组",
      isVisible: true,
      categoryId: animation.id,
    },
    {
      id: "hidden",
      kind: "tag",
      name: "隐藏标签",
      detail: "other",
      isVisible: false,
      categoryId: animation.id,
    },
    {
      id: "stage",
      kind: "tag",
      name: "舞台",
      detail: "place",
      isVisible: true,
      categoryId: drama.id,
    },
    { id: "studio", kind: "studio", name: "制作机构", isVisible: true },
  ]);
  const seriesScopes = [];
  fixtures.set("/api/franchises", (route) => {
    const scope = new URL(route.request().url()).searchParams.get("categoryId");
    seriesScopes.push(scope);
    const category = scope === animation.id ? animation : drama;
    const name = scope === animation.id ? "动画系列" : "剧情系列";
    return route.fulfill({
      json: pageOf([{ id: category.id, name, categoryName: category.name }]),
    });
  });
  const p = await openPage(t, "/manage/#media/" + film.id, {
    fixtures,
    viewport: { width: 390, height: 760 },
  });
  await jumpToEditorSection(p, "归类与关联");
  const mainCategory = p.getByRole("radiogroup", {
    name: "主分类",
    exact: true,
  });
  assert.equal(await mainCategory.getAttribute("data-variant"), "segmented");
  const dramaOption = mainCategory.getByRole("radio", {
    name: "剧情",
    exact: true,
  });
  const animationOption = mainCategory.getByRole("radio", {
    name: "动画",
    exact: true,
  });
  assert.ok(await dramaOption.isChecked());
  await mainCategory.getByText("动画", { exact: true }).click();
  assert.ok(!(await dramaOption.isChecked()));
  assert.ok(await animationOption.isChecked());
  assert.equal(writes.length, 0);
  assert.ok(
    await mainCategory
      .getByText(longCategory, { exact: true })
      .evaluate(
        (label) =>
          label.scrollWidth <= label.clientWidth &&
          label.getBoundingClientRect().right <=
            document.documentElement.clientWidth,
      ),
  );

  const seriesTrigger = p.getByRole("button", {
    name: "添加系列",
    exact: true,
  });
  await seriesTrigger.click();
  const series = p.getByRole("dialog", { name: "添加系列" });
  await assertOverlayGlass(series.locator(".glass-dialog-container"));
  const seriesCategory = series.getByRole("group", { name: "系列分类" });
  assert.equal(
    await seriesCategory
      .getByRole("button", { name: "动画" })
      .getAttribute("aria-pressed"),
    "true",
  );
  await series.getByRole("radio", { name: /动画系列/ }).press("Space");
  await seriesCategory.getByRole("button", { name: "剧情" }).click();
  await series.getByRole("button", { name: "取消选择 动画系列" }).waitFor();
  await series.getByRole("radio", { name: /剧情系列/ }).press("Space");
  await series.getByText("已选 1 项", { exact: true }).waitFor();
  assert.equal(
    await series.getByRole("button", { name: "取消选择 动画系列" }).count(),
    0,
  );
  assert.ok(
    await series.getByRole("button", { name: "取消选择 剧情系列" }).isVisible(),
  );
  assert.deepEqual(seriesScopes.slice(0, 2), [animation.id, drama.id]);
  await series.getByRole("button", { name: "取消", exact: true }).click();
  await p.waitForFunction(
    () => document.activeElement?.getAttribute("aria-label") === "添加系列",
  );

  await p.getByRole("button", { name: "添加标签", exact: true }).click();
  const tags = p.getByRole("dialog", { name: "添加标签" });
  await assertOverlayGlass(tags.locator(".glass-dialog-container"));
  const tagCategory = tags.getByRole("radiogroup", { name: "标签分类" });
  const theme = tags.getByRole("region", { name: "主题", exact: true });
  const place = tags.getByRole("region", { name: "地点", exact: true });
  await theme.first().waitFor();
  assert.equal(await theme.count(), 1);
  assert.ok(
    await theme.getByRole("button", { name: "灯塔", exact: true }).isVisible(),
  );
  assert.equal(
    await tagCategory.getByRole("radio", { name: "动画" }).isChecked(),
    true,
  );
  assert.equal(await tags.getByText("停用主题的标签").count(), 0);
  const tagSearch = tags.getByRole("searchbox", { name: "搜索标签" });
  await tagSearch.fill("主题");
  assert.equal(await place.count(), 0);
  assert.equal(await theme.getByRole("button").count(), 2);
  await tagSearch.fill("");
  await theme.getByRole("button", { name: "海岸", exact: true }).press("Space");
  await place.getByRole("button", { name: "海岸", exact: true }).click();
  assert.equal(
    await theme
      .getByRole("button", { name: "海岸", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  const chosen = tags.getByRole("list", { name: "本次已选" });
  assert.ok(await chosen.getByText("动画 · 主题", { exact: true }).isVisible());
  assert.ok(await chosen.getByText("动画 · 地点", { exact: true }).isVisible());
  assert.equal(
    await tags.getByRole("button", { name: "隐藏标签", exact: true }).count(),
    0,
  );
  assert.equal(
    await tags.getByRole("button", { name: "舞台", exact: true }).count(),
    0,
  );

  await tagCategory.getByRole("radio", { name: "全部分类" }).click();
  assert.ok(await place.getByRole("button", { name: "舞台 剧情" }).isVisible());
  await chosen
    .getByRole("button", { name: "取消选择 海岸，动画 · 地点" })
    .click();
  await tags.getByRole("searchbox", { name: "搜索标签" }).fill("没有匹配");
  await tags.getByText("没有匹配的标签", { exact: true }).waitFor();
  await tags.getByText("已选 1 项", { exact: true }).waitFor();
  await tags.getByRole("button", { name: "确认选择" }).click();
  await tags.waitFor({ state: "hidden" });
  assert.ok(await p.getByRole("button", { name: "移除 海岸" }).isVisible());
  await p.getByRole("button", { name: "保存资料", exact: true }).click();
  await p.getByText("已保存", { exact: true }).waitFor({ state: "attached" });
  assert.deepEqual(writes, [
    {
      expectedRevision: 3,
      releaseDate: "2024-10-18",
      categoryId: animation.id,
      tagIds: ["theme-coast"],
    },
  ]);
  await dramaOption.press("Space");
  assert.ok(await dramaOption.isChecked());
  assert.ok(!(await animationOption.isChecked()));
  await p.getByRole("button", { name: "重置", exact: true }).click();
  await p.getByRole("button", { name: "确认重置" }).click();
  await mainCategory
    .getByRole("radio", { name: "动画", checked: true })
    .waitFor();
  assert.equal(writes.length, 1);
  assert.ok(
    await p.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  );
});

test("添加标签可取消已有选择、撤销和清空，保存资料后才写入完整列表", async (t) => {
  const fixtures = new Map(responses);
  const tags = [
    { id: "restored", name: "修复版", categoryId: "drama", detail: "版本" },
    { id: "uhd", name: "4K UHD", categoryId: "drama", detail: "画质" },
    { id: "hd", name: "1080p", categoryId: "drama", detail: "画质" },
    {
      id: "mono",
      name: "单声道",
      categoryId: "anime",
      detail: "音轨",
      topicEnabled: false,
    },
  ].map((item) => ({ ...item, kind: "tag", isVisible: true }));
  const current = {
    ...film,
    categoryId: "drama",
    tagIds: ["restored", "uhd", "mono"],
    revision: 3,
    releaseDate: "2024-10-18",
  };
  const writes = [];
  fixtures.set("/api/media/" + film.id, (route) => {
    if (route.request().method() === "PATCH") {
      const body = route.request().postDataJSON();
      writes.push(body);
      current.tagIds = body.tagIds;
      current.revision++;
    }
    return route.fulfill({ json: current });
  });
  fixtures.set("/api/categories", [
    { id: "drama", name: "剧情" },
    { id: "anime", name: "动画" },
  ]);
  fixtures.set("/api/dictionary", tags);
  fixtures.set("/api/dictionary/choices", pageOf(tags));
  const p = await openPage(t, "/manage/#media/" + film.id, {
    fixtures,
    viewport: { width: 390, height: 780 },
  });
  const button = (name) => p.getByRole("button", { name, exact: true });
  await jumpToEditorSection(p, "归类与关联");
  const dialog = p.getByRole("dialog", { name: "添加标签" });
  const open = async () => {
    await button("添加标签").click();
    await dialog.getByRole("heading", { name: "画质" }).waitFor();
  };
  const apply = button("确认选择");
  await open();
  await dialog.getByText("已选 3 项").waitFor();
  assert.ok(await apply.isDisabled());
  await button("修复版").press("Space");
  assert.equal(await button("修复版").getAttribute("aria-pressed"), "false");
  assert.ok(await apply.isEnabled());
  await button("修复版").click();
  assert.ok(await apply.isDisabled());
  await button("取消选择 4K UHD").click();
  await p.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await button("移除 4K UHD").waitFor();
  await open();
  await button("修复版").click();
  await button("取消选择 4K UHD").click();
  await button("1080p").click();
  await dialog
    .getByRole("radiogroup", { name: "标签分类" })
    .getByText("动画")
    .click();
  await dialog.getByText("没有匹配的标签").waitFor();
  await dialog.getByText("已选 2 项").waitFor();
  await apply.click();
  await button("移除 1080p").waitFor();
  assert.equal(await button("移除 修复版").count(), 0);
  assert.deepEqual(writes, []);
  await button("保存资料").click();
  await p.getByText("已保存", { exact: true }).waitFor({ state: "attached" });
  assert.deepEqual(writes, [
    {
      expectedRevision: 3,
      releaseDate: current.releaseDate,
      tagIds: ["mono", "hd"],
    },
  ]);
  await open();
  await button("1080p").click();
  await button("取消选择 单声道").click();
  await dialog.getByText("已选 0 项").waitFor();
  assert.ok(await apply.isEnabled());
  await apply.click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(writes.length, 1);
  await Promise.all([
    p.waitForResponse((r) => r.request().method() === "PATCH"),
    button("保存资料").click(),
  ]);
  assert.deepEqual(writes[1], {
    expectedRevision: 4,
    releaseDate: current.releaseDate,
    tagIds: [],
  });
});

test("影片关联弹窗在深浅主题使用共享控件，版本卡使用实底", async (t) => {
  const fixtures = new Map(responses);
  const category = { id: "drama", name: "剧情" };
  fixtures.set("/api/categories", [category]);
  fixtures.set("/api/media/" + film.id, {
    ...film,
    releaseDate: "2024-10-18",
    categoryId: category.id,
    tagIds: ["restored"],
    editions: film.editions.map((edition) => ({
      ...edition,
      filename: "测试影片/" + edition.id + ".mp4",
      availability: "present",
      partCount: 1,
      width: 1920,
    })),
  });
  fixtures.set("/api/people", pageOf([{ id: "actor", fullName: "示例演员" }]));
  fixtures.set("/api/franchises", pageOf([{ id: "sample", name: "海岸纪事" }]));
  fixtures.set("/api/dictionary/choices", (route) =>
    route.fulfill({
      json: pageOf(
        new URL(route.request().url()).searchParams.has("q")
          ? []
          : [{ id: "studio", name: "蓝岸影业" }],
      ),
    }),
  );
  fixtures.set(
    "/api/dictionary",
    [
      { id: "restored", name: "修复版", detail: "版本" },
      { id: "hd", name: "1080p", detail: "画质" },
      { id: "uhd", name: "4K UHD", detail: "画质" },
      { id: "cantonese", name: "粤语原声", detail: "音轨" },
    ].map((tag) => ({
      ...tag,
      kind: "tag",
      isVisible: true,
      categoryId: category.id,
    })),
  );
  const p = await openPage(t, "/manage/#media/" + film.id, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  for (const mode of ["dark", "light"]) {
    if (mode === "light") {
      await setAdminAppearance(p, "浅色");
    }
    const panelColor = await p
      .locator("#film-title")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.match(panelColor, /^rgb\(/);
    for (const [tab, label] of [
      ["演职员", "演员"],
      ["演职员", "导演"],
      ["归类与关联", "系列"],
      ["归类与关联", "标签"],
      ["归类与关联", "片商"],
    ]) {
      await jumpToEditorSection(p, tab);
      const trigger = p.getByRole("button", {
        name: "添加" + label,
        exact: true,
      });
      await trigger.click();
      const picker = p.getByRole("dialog", { name: "添加" + label });
      await assertOverlayGlass(
        picker.locator(".glass-dialog-container"),
        mode === "light" ? "浅色" : "深色",
      );
      const search = picker.getByRole("searchbox", { name: "搜索" + label });
      await search.waitFor();
      await search.and(p.locator(":focus")).waitFor();
      const field = await search.evaluate((input) => {
        const wrapper = getComputedStyle(input.parentElement);
        const inner = getComputedStyle(input);
        return {
          focused: document.activeElement === input,
          shared: input.parentElement.matches(".glass-search"),
          background: wrapper.backgroundColor,
          outline: inner.outlineStyle,
          shadow: inner.boxShadow,
          border: wrapper.borderTopWidth,
        };
      });
      assert.deepEqual(field, {
        focused: true,
        shared: true,
        background: panelColor,
        outline: "none",
        shadow: "none",
        border: "1px",
      });
      const submit = picker.getByRole("button", {
        name: "确认选择",
      });
      assert.ok(await submit.isDisabled());
      assert.equal(await submit.getAttribute("data-variant"), "primary");
      if (label === "标签") {
        const option = picker.getByRole("button", {
          name: "1080p",
          exact: true,
        });
        const restored = picker.getByRole("button", {
          name: "修复版",
          exact: true,
        });
        await restored.waitFor();
        assert.equal(await restored.getAttribute("aria-pressed"), "true");
        assert.ok(await restored.isEnabled());
        await textContrast(option);
        const width = (await option.boundingBox()).width;
        await option.press("Space");
        assert.equal((await option.boundingBox()).width, width);
        assert.equal(await option.getAttribute("aria-pressed"), "true");
        assert.ok(await submit.isEnabled());
        await captureUi(picker, "admin-film-tags-" + mode);
      }
      if (label !== "标签") {
        await picker
          .getByRole(
            label === "系列" || label === "片商" ? "radio" : "checkbox",
          )
          .first()
          .check();
      }
      const selection = picker.getByRole("list", { name: "本次已选" });
      assert.ok(await selection.isVisible());
      assert.ok(
        await selection.evaluate((list) => {
          const results = list
            .closest(".relation-picker")
            .querySelector(".picker-results");
          return (
            list.getBoundingClientRect().bottom <=
            results.getBoundingClientRect().top
          );
        }),
      );
      assert.equal(
        await picker.locator(".picker-footer .glass-tag").count(),
        0,
      );
      if (label === "片商") {
        await search.fill("未收录的片商");
        await picker.getByText("没有匹配的片商").waitFor();
        await picker.getByRole("button", { name: "清除搜索" }).click();
        assert.equal(await search.inputValue(), "");
        await p.waitForFunction(() =>
          document.activeElement?.matches(".glass-search input"),
        );
      }
      await p.keyboard.press("Escape");
      await picker.waitFor({ state: "hidden" });
      await p.waitForFunction(
        (button) => document.activeElement === button,
        await trigger.elementHandle(),
      );
    }
    await jumpToEditorSection(p, "播放版本");
    const version = p
      .getByRole("list", { name: "播放版本" })
      .getByRole("listitem")
      .first();
    const toggle = version.getByRole("button", { name: /文件详情/ });
    if ((await toggle.getAttribute("aria-expanded")) !== "true")
      await toggle.click();
    await version.getByText("媒体相对路径").waitFor();
    await assertGlassMaterial(
      version.locator(".glass-card"),
      panelColor,
      "none",
    );
    if (mode === "light") await captureUi(version, "admin-film-version-light");
  }
});

function failedAppendFixture() {
  const { draft, fixtures } = draftEditorFixture();
  const row = {
    ...draft,
    reviewed: true,
    editionTarget: { mediaId: film.id, name: "修复版", makeDefault: true },
    move: {
      state: "failed",
      canCancelAppend: true,
      error: "目标目录视频数量超过 50 个。",
      source: draft.relativePath,
      target: "电影",
      directory: "电影/已满/VX-237.mp4",
      selection: { target: "movies", dir: "已满" },
    },
  };
  const media = {
    ...film,
    revision: 4,
    editions: [
      {
        ...film.editions[0],
        filename: "电影/已满/原版.mp4",
        partCount: 1,
        availability: "present",
      },
    ],
  };
  const path = "/api/media/" + film.id;
  fixtures.set(path, (route) => route.fulfill({ json: media }));
  fixtures.set("/api/imports/" + row.id, row);
  fixtures.set("/api/storage/browse", (route) => {
    const q = new URL(route.request().url()).searchParams;
    const inbox = q.get("area") === "inbox";
    const dir = q.get("dir");
    return route.fulfill({
      json: {
        volume: "测试盘",
        inbox: "Download",
        inboxVolumeId: "disk",
        targets: [{ key: "movies", label: "电影" }],
        entries: inbox
          ? [{ name: "VX-237.mp4", folder: false }]
          : dir
            ? []
            : [
                { name: "已满", folder: true, videoCount: 49 },
                { name: "新目录", folder: true, videoCount: 0 },
              ],
        used: dir === "已满" ? 49 : 0,
        pending: dir === "已满" ? 2 : 0,
        limit: 50,
      },
    });
  });
  return { row, media, fixtures, path };
}

test("追加版本目录已满时保留输入，禁用满目录，后台失败后可重新选目录并发布", async (t) => {
  const { row, media, fixtures, path } = failedAppendFixture();
  const api = path + "/editions";
  const destination = { target: "movies", dir: "新目录" };
  fixtures.set(api + "/inspect", (route) => {
    if (!route.request().postDataJSON().destination)
      return route.fulfill({
        status: 409,
        json: {
          code: "TARGET_FULL",
          message:
            "「电影 / 已满」已达 50 个视频的上限（含待移入文件），请更换目录。",
        },
      });
    return route.fulfill({
      json: {
        requestId: row.id,
        fileVersion: "123:456",
        targetPath: "电影 / 新目录/VX-237.mp4",
      },
    });
  });
  const writes = [];
  fixtures.set(api, (route) => {
    writes.push(route.request().postDataJSON());
    return route.fulfill({ json: { ...row, move: { state: "queued" } } });
  });
  fixtures.set("/api/imports/" + row.id + "/publish-edition", (route) => {
    writes.push(route.request().postDataJSON());
    return route.fulfill({ json: { ...row, publishedMediaId: media.id } });
  });
  const p = await openPage(t, "/manage/#media/" + media.id, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  await jumpToEditorSection(p, "播放版本");
  const button = (name) => p.getByRole("button", { name, exact: true });
  await button("追加版本").click();
  const dialog = p.getByRole("dialog");
  await dialog.getByLabel("版本名称").fill("修复版");
  await dialog.getByRole("checkbox").check();
  await button("选择文件").click();
  await dialog.getByText("VX-237.mp4", { exact: true }).click();
  await button("选用文件").click();
  await dialog.getByText(/请更换目录/).waitFor();
  assert.ok(await button("确认追加").isDisabled());
  await captureUi(dialog, "append-full");
  await button("更换目录").click();
  await dialog.getByText("已满", { exact: true }).click();
  await dialog.getByText(/请选择其他目录/).waitFor();
  assert.ok(await button("选用目录").isDisabled());
  await dialog.getByText("新目录", { exact: true }).click();
  await button("选用目录").click();
  await dialog.getByText(/新目录\/VX-237/).waitFor();
  assert.equal(await dialog.getByLabel("版本名称").inputValue(), "修复版");
  assert.ok(await dialog.getByRole("checkbox").isChecked());
  await button("确认追加").click();
  await button("重新选择目录").click();
  await dialog.getByText(/目录已满/).waitFor();
  assert.ok(await button("重试整理").isDisabled());
  await dialog.getByText("新目录", { exact: true }).click();
  await button("更换目录并追加").click();
  await p.getByText("新版本已发布").waitFor();
  assert.deepEqual(writes[0].destination, destination);
  assert.deepEqual(writes[1], {
    ...row.editionTarget,
    expectedRevision: row.revision,
    destination,
  });
});

test("取消失败追加需确认，刷新影片后不再显示旧任务，工作台可删同类草稿", async (t) => {
  const { row, media, fixtures } = failedAppendFixture();
  media.pendingEdition = { id: row.id, replacement: false };
  const writes = [];
  fixtures.set("/api/imports/delete", (route) => {
    writes.push(route.request().postDataJSON());
    media.pendingEdition = null;
    return route.fulfill({ json: { count: 1 } });
  });
  const p = await openPage(t, "/manage/#media/" + media.id, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  await jumpToEditorSection(p, "播放版本");
  const button = (name) => p.getByRole("button", { name, exact: true });
  await button("取消追加").waitFor();
  assert.equal(await button("重试整理").count(), 0);
  await captureUi(p, "append-failed");
  await button("取消追加").click();
  await button("保留任务").click();
  assert.equal(writes.length, 0);
  await p.setViewportSize({ width: 390, height: 844 });
  await button("取消追加").click();
  const dialog = p.getByRole("dialog", { name: "取消这次追加？" });
  await dialog.getByText(row.relativePath).waitFor();
  assert.ok(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  );
  await dialog.evaluate((el) =>
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
  );
  await captureUi(dialog, "append-cancel");
  await button("确认取消追加").click();
  await p.waitForFunction(
    () => document.activeElement?.id === "append-version",
  );
  await p.reload();
  await jumpToEditorSection(p, "播放版本");
  assert.equal(await button("取消追加").count(), 0);
  fixtures.set("/api/imports", (route) =>
    route.fulfill({ json: pageOf(writes.length === 1 ? [row] : []) }),
  );
  const queue = await openPage(t, batchPath, { fixtures });
  await queue.getByRole("button", { name: "更多草稿操作" }).click();
  await queue.getByRole("button", { name: "删除草稿" }).click();
  await queue.getByRole("button", { name: "确认删除" }).click();
  await queue.getByText(/已删除 1 条草稿/).waitFor();
  assert.deepEqual(
    writes,
    Array(2).fill({ members: [{ id: row.id, revision: row.revision }] }),
  );
});

test("播放版本分卡显示，可设默认并从下载目录直接追加", async (t) => {
  const fixtures = new Map(responses);
  const endpoint = "/api/media/" + film.id;
  const version = (id, name, filename, isDefault) => ({
    id,
    name,
    filename,
    isDefault,
    availability: "present",
    partCount: 1,
    revision: 1,
    width: 1920,
    height: 1080,
  });
  let current = {
    ...film,
    revision: 6,
    releaseDate: "2026-04-20",
    editions: [
      version("one", "原版", "资料/原版.mp4", true),
      version("two", "高清版", "资料/高清版.mp4", false),
    ],
  };
  fixtures.set(endpoint, (route) => route.fulfill({ json: current }));
  fixtures.set(endpoint + "/editions/two/default", (route) => {
    assert.deepEqual(route.request().postDataJSON(), { expectedRevision: 6 });
    current = {
      ...current,
      revision: 7,
      editions: [
        { ...current.editions[1], isDefault: true },
        { ...current.editions[0], isDefault: false },
      ],
    };
    return route.fulfill({ json: current });
  });
  const selection = {
    volumeId: "test-disk",
    relativePath: "Download/修复.mp4",
  };
  fixtures.set("/api/storage/browse", (route) =>
    route.fulfill({
      json: {
        volume: "测试下载盘",
        inbox: "Download",
        inboxVolumeId: selection.volumeId,
        targets: [],
        entries: new URL(route.request().url()).searchParams.has("area")
          ? [{ name: "修复.mp4", folder: false }]
          : [],
      },
    }),
  );
  fixtures.set(endpoint + "/editions/inspect", (route) => {
    assert.deepEqual(route.request().postDataJSON(), {
      ...selection,
      expectedRevision: 7,
    });
    return route.fulfill({
      json: {
        requestId: "append-id",
        fileVersion: "100:200",
        targetPath: "影片盘 / 资料/修复.mp4",
      },
    });
  });
  const requests = [];
  fixtures.set(endpoint + "/editions", (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({
      json: { id: "append-id", move: { state: "queued" } },
    });
  });
  fixtures.set("/api/imports/append-id", (route) => {
    current = {
      ...current,
      revision: 8,
      editions: [
        version("three", "修复版", "资料/修复.mp4", true),
        ...current.editions.map((edition) => ({
          ...edition,
          isDefault: false,
        })),
      ],
    };
    return route.fulfill({
      json: { id: "append-id", publishedMediaId: film.id },
    });
  });
  const page = await openPage(t, "/manage/#media/" + film.id, { fixtures });
  await jumpToEditorSection(page, "播放版本");
  const list = page.getByRole("list", { name: "播放版本", exact: true });
  const cards = list.getByRole("listitem");
  const add = page.getByRole("button", { name: "追加版本", exact: true });
  const first = await cards.first().boundingBox();
  const second = await cards.nth(1).boundingBox();
  const toolbar = await add.boundingBox();
  assert.ok(first.y - (toolbar.y + toolbar.height) >= 12);
  assert.ok(second.y - (first.y + first.height) >= 10);
  await list.getByRole("button", { name: "高清版设为默认播放" }).click();
  await cards.first().getByText("默认播放", { exact: true }).waitFor();
  await cards.first().getByRole("heading", { name: "高清版" }).waitFor();
  assert.equal(await list.getByText("默认播放", { exact: true }).count(), 1);
  await add.click();
  const dialog = page.getByRole("dialog", { name: "追加播放版本" });
  await assertOverlayGlass(dialog.locator(".glass-dialog-container"));
  const confirm = dialog.getByRole("button", { name: "确认追加", exact: true });
  const makeDefault = dialog.getByRole("checkbox", {
    name: "设为默认播放版本",
  });
  assert.ok(await confirm.isDisabled());
  assert.equal(await makeDefault.isChecked(), false);
  await dialog.getByRole("button", { name: "选择文件", exact: true }).click();
  await dialog
    .locator(".glass-tree")
    .getByText("修复.mp4", { exact: true })
    .click();
  await dialog.getByRole("button", { name: "选用文件" }).click();
  await dialog.getByText("影片盘 / 资料/修复.mp4", { exact: true }).waitFor();
  assert.equal(await dialog.getByLabel("版本名称").inputValue(), "修复");
  assert.ok(await confirm.isEnabled());
  assert.equal(
    await dialog.getByRole("button", { name: "选择目录" }).count(),
    0,
  );
  await dialog.getByLabel("版本名称").fill("修复版");
  await makeDefault.press("Space");
  assert.ok(await makeDefault.isChecked());
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  );
  await confirm.click();
  await page.getByText("新版本已发布", { exact: true }).waitFor();
  await cards.first().getByRole("heading", { name: "修复版" }).waitFor();
  assert.deepEqual(requests, [
    {
      ...selection,
      requestId: "append-id",
      fileVersion: "100:200",
      expectedRevision: 7,
      name: "修复版",
      makeDefault: true,
    },
  ]);
});

test("替换直接从下载盘选文件，入库位置固定且文件名出错可更正", async (t) => {
  const fixtures = new Map(responses);
  const old = {
    id: "one",
    name: "原版",
    filename: "资料/原版.mp4",
    height: 1080,
    width: 1920,
    isDefault: true,
    availability: "present",
    revision: 4,
    partCount: 1,
    replacedEdition: { name: "历史版本", filename: "历史版本.mp4" },
  };
  fixtures.set("/api/media/" + film.id, { ...film, editions: [old] });
  const volumeId = "test-disk-a";
  const storage = {
    volume: "媒体盘 A",
    inbox: "Download",
    inboxVolumeId: volumeId,
    targets: [],
    entries: [],
  };
  fixtures.set("/api/storage/browse", (route) => {
    const { searchParams } = new URL(route.request().url());
    if (searchParams.get("area") === "inbox") {
      assert.equal(searchParams.get("volumeId"), volumeId);
      return route.fulfill({
        json: {
          ...storage,
          entries: [{ name: "random(2).mp4", folder: false }],
        },
      });
    }
    return route.fulfill({ json: storage });
  });
  const apiPath = "/api/media/" + film.id + "/editions/one/replacement";
  const requests = [];
  fixtures.set(apiPath + "/inspect", (route) => {
    const body = route.request().postDataJSON();
    assert.equal(body.relativePath, "Download/random(2).mp4");
    assert.equal(body.volumeId, volumeId);
    assert.equal(body.expectedRevision, 4);
    return route.fulfill({
      json: {
        relativePath: body.relativePath,
        volume: "媒体盘 A",
        requestId: "test-request",
        fileVersion: "111:222",
        format: "mp4",
        width: 3840,
        height: 2160,
        videoCodec: "h264",
        durationMs: 29900,
        extension: ".mp4",
        suggestedStem: film.title,
        targetDirectory: "媒体盘 B / 资料",
      },
    });
  });
  fixtures.set(apiPath + "/name", (route) => {
    const { stem } = route.request().postDataJSON();
    return route.fulfill({
      json:
        stem === "原版"
          ? { path: null, error: "已有同名文件" }
          : { path: "资料/" + stem + ".mp4", error: null },
    });
  });
  fixtures.set(apiPath, (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({
      json: {
        id: "done",
        publishedMediaId: film.id,
        editionTarget: { replacement: { editionId: "one" } },
      },
    });
  });
  const page = await openPage(t, "/manage/#media/" + film.id, {
    fixtures,
    viewport: { width: 390, height: 844 },
  });
  await jumpToEditorSection(page, "播放版本");
  await page.getByRole("button", { name: "原版文件详情" }).click();
  await page.getByRole("button", { name: "恢复原文件" }).click();
  const restore = page.getByRole("dialog", { name: "恢复原播放文件" });
  await assertOverlayGlass(restore.locator(".glass-dialog-container"));
  await restore.getByRole("button", { name: "取消", exact: true }).click();
  await page.getByRole("button", { name: "替换文件", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "替换播放文件" });
  await assertOverlayGlass(dialog.locator(".glass-dialog-container"));
  await dialog.getByRole("button", { name: "选择文件", exact: true }).click();
  await dialog.getByText("random(2).mp4", { exact: true }).click();
  await dialog.getByRole("button", { name: "选用文件" }).click();
  const filename = dialog.getByLabel(/入库文件名/);
  assert.equal(await filename.inputValue(), film.title);
  await dialog.getByText("媒体盘 B / 资料", { exact: true }).waitFor();
  assert.deepEqual(
    await dialog
      .locator(".edition-comparison-grid .glass-card > header")
      .evaluateAll((nodes) =>
        nodes.map((node) => getComputedStyle(node).borderBottomWidth),
      ),
    ["1px", "1px"],
  );
  assert.ok(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  );
  await filename.fill("原版");
  await dialog.getByText("已有同名文件").waitFor();
  assert.ok(
    await dialog.getByRole("button", { name: "确认替换" }).isDisabled(),
  );
  await filename.fill("资料 4K");
  await dialog.getByText("入库为 资料 4K.mp4").waitFor();
  await dialog.getByRole("button", { name: "确认替换" }).click();
  await page.getByText("播放文件已替换", { exact: true }).waitFor();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].stem, "资料 4K");
  assert.equal(requests[0].volumeId, volumeId);
  assert.equal(requests[0].targetDirectory, undefined);
});

test("下载目录设置在切换媒体盘后重新浏览，并提交盘身份", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/system/status", {
    checkedAt: new Date().toISOString(),
    media: { path: "/media/library", state: "online" },
    mediaRoots: [],
    art: { path: "/art", bytes: 0, state: "writable" },
    pending: 0,
    worker: null,
    version: "test",
    origins: [],
    sources: [],
  });
  const volumes = [
    { id: "disk-a", name: "媒体盘 A", status: "online" },
    { id: "disk-b", name: "媒体盘 B", status: "online" },
  ];
  const layout = {
    inbox: null,
    inboxVolumes: volumes,
    targets: [],
    entries: [],
  };
  fixtures.set("/api/storage/browse", (route) => {
    const q = new URL(route.request().url()).searchParams;
    const id = q.get("volumeId");
    if (!id) return route.fulfill({ json: layout });
    const name = id === "disk-a" ? "下载 A" : "下载 B";
    return route.fulfill({
      json: {
        ...layout,
        entries: q.get("dir") ? [] : [{ name, folder: true }],
      },
    });
  });
  const writes = [];
  fixtures.set("/api/storage/inbox", (route) => {
    writes.push(route.request().postDataJSON());
    return route.fulfill({
      json: {
        ...layout,
        inbox: "下载 B",
        volume: "媒体盘 B",
        inboxVolumeId: "disk-b",
      },
    });
  });
  const page = await openPage(t, "/manage/#settings", { fixtures });
  await page.getByRole("button", { name: "选择下载目录" }).click();
  const dialog = page.getByRole("dialog", { name: "选择下载目录" });
  const save = dialog.getByRole("button", { name: "保存下载目录" });
  assert.ok(await save.isDisabled());
  await dialog.getByRole("button", { name: /媒体盘 A/ }).click();
  await dialog.getByText("下载 A", { exact: true }).click();
  await dialog.getByRole("button", { name: /媒体盘 B/ }).click();
  assert.ok(await save.isDisabled());
  await dialog.getByText("下载 B", { exact: true }).click();
  await save.click();
  await page.getByText("下载目录已保存。").waitFor();
  assert.deepEqual(writes, [
    {
      volumeId: "disk-b",
      dir: "下载 B",
      expected: null,
      expectedVolumeId: null,
    },
  ]);
});

test("管理端全局顶栏只放路径和头像，侧栏收起与窄屏抽屉保留当前页", async (t) => {
  const page = await openPage(t, "/manage/#media", {
    viewport: { width: 1440, height: 900 },
  });
  const bar = page.getByRole("banner");
  const menu = page.getByRole("navigation", { name: "管理导航" });
  const rail = page.locator(".g2-side-menu");
  const current = menu.locator('[aria-current="page"]');
  const search = page
    .getByRole("main")
    .getByRole("searchbox", { name: "搜索资料" });
  await search.waitFor();
  assert.equal(await bar.locator("input").count(), 0);
  assert.equal(await bar.getByRole("button").count(), 1);
  assert.equal(
    await bar.getByRole("img", { name: "验收" }).textContent(),
    "验",
  );
  assert.equal(await bar.locator("[aria-current]").textContent(), "影片资料库");
  assert.equal((await bar.boundingBox()).height, 46);
  assert.equal((await rail.boundingBox()).width, 184);
  assert.equal(await current.getAttribute("href"), "#media");
  await menu.getByRole("link", { name: "录入工作台 · 0" }).waitFor();
  await captureUi(page, "admin-shell");
  await page.evaluate(() => window.scrollTo(0, 400));
  assert.ok(await page.evaluate(() => window.scrollY > 0));
  assert.equal((await bar.boundingBox()).y, 0);
  assert.equal((await rail.boundingBox()).y, 0);
  const footer = rail.locator(".g2-side-footer");
  const collapse = footer.getByRole("button", { name: "收起侧栏" });
  const trigger = await collapse.boundingBox();
  const sidebar = await rail.boundingBox();
  assert.ok(sidebar.x + sidebar.width - trigger.x - trigger.width <= 16);
  assert.ok(sidebar.y + sidebar.height - trigger.y - trigger.height <= 16);
  await collapse.click();
  assert.equal(
    await footer
      .getByRole("button", { name: "展开侧栏" })
      .getAttribute("aria-expanded"),
    "false",
  );
  assert.equal((await rail.boundingBox()).width, 60);
  assert.equal(await current.getAttribute("href"), "#media");
  await menu.getByRole("link", { name: "演员", exact: true }).press("Enter");
  await page.getByRole("button", { name: /新增演员/ }).waitFor();
  assert.equal(await current.getAttribute("href"), "#actors");
  assert.equal(await bar.locator("[aria-current]").textContent(), "演员");
  await page.setViewportSize({ width: 390, height: 844 });
  const open = bar.getByRole("button", { name: "打开侧栏" });
  const drawer = page.getByRole("dialog", { name: "管理导航" });
  await open.click();
  await drawer.waitFor();
  await assertOverlayGlass(drawer);
  assert.equal(
    await drawer.getByRole("button", { name: /收起侧栏|展开侧栏/ }).count(),
    0,
  );
  assert.equal(await current.getAttribute("href"), "#actors");
  await drawer.getByRole("link", { name: "影片资料库" }).click();
  await drawer.waitFor({ state: "hidden" });
  await search.waitFor();
  await page.waitForFunction(
    () => document.activeElement?.getAttribute("aria-label") === "打开侧栏",
  );
  assert.equal(await bar.locator("[aria-current]").textContent(), "影片资料库");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await open.click();
  await drawer.getByRole("link", { name: /管理端首页/ }).click();
  await drawer.waitFor({ state: "hidden" });
  await page.getByRole("heading", { name: "录入工作台" }).waitFor();
});

function draftEditorFixture() {
  const fixtures = new Map(responses);
  const draft = {
    id: "12111111-1111-4111-8111-111111111111",
    batchId: testBatchId,
    revision: 3,
    fields: {
      title: "云海之上",
      identifier: "VX-237",
      categoryId: "film",
      releaseDate: "2025-11-09",
      supportsChinese: true,
      summary:
        "摄影师林夏回到阔别多年的雪山。她想在第一场大雪之前，拍下父亲镜头里的那片云海。",
      posterId: "summit",
      backdropId: "summit",
      stillIds: ["summer", "rain"],
      actorIds: [],
      directorIds: [],
      franchiseIds: [],
      studioIds: [],
      tagIds: [],
    },
    relativePath: "Download/山野纪录片/云海之上 (2025)/VX-237.mp4",
    categoryName: "电影",
    actors: [],
    series: [],
    availability: "present",
    probeStatus: "succeeded",
    format: "mp4",
    videoCodec: "HEVC",
    sizeBytes: "4733219968",
    durationMs: 5451020,
    reviewed: false,
    lookup: {
      id: "source",
      provider: "示例资料库",
      state: "succeeded",
      appliedFields: [],
      candidate: {
        title: "云海之上",
        identifier: "VX-237",
        releaseDate: "2025-11-10",
        directors: ["周扬"],
        tags: ["山峰", "自然"],
        url: "https://example.org/movie",
      },
    },
  };
  for (const name of ["summit", "summer", "rain"]) {
    fixtures.set("/api/art/" + name, (route) =>
      route.fulfill({
        path: "packages/ui-preview/src/glass-ui/art/" + name + ".jpg",
        contentType: "image/jpeg",
      }),
    );
  }
  const path = "/api/imports/" + draft.id;
  fixtures.set("/api/sources", []);
  fixtures.set("/api/categories", [
    { id: "film", name: "电影" },
    { id: "series", name: "剧集" },
  ]);
  fixtures.set("/api/imports", { ...pageOf([draft]), groups: [] });
  fixtures.set(path, draft);
  return { fixtures, draft, path };
}

test("视频封面换批、逐帧、取消和失败重试不改动其他资料", async (t) => {
  const { fixtures, draft, path } = draftEditorFixture();
  const requests = [];
  let uploads = 0,
    saved;
  const jpeg = (
    await readFile("packages/ui-preview/src/glass-ui/art/summer.jpg")
  ).toString("base64");
  fixtures.set("/api/art/frame", (route) => {
    const input = route.request().postDataJSON();
    requests.push(input);
    const timeUs =
      input.fraction !== undefined
        ? Math.round(input.fraction * 10000000)
        : input.timeUs +
          (input.mode === "next"
            ? 40000
            : input.mode === "previous"
              ? -40000
              : 0);
    return route.fulfill({ json: { timeUs, durationMs: 10000, jpeg } });
  });
  fixtures.set("/api/art", (route) => {
    uploads++;
    assert.equal(route.request().postDataBuffer().readUInt16BE(0), 0xffd8);
    return uploads === 1
      ? route.fulfill({ status: 409, json: { message: "图片服务暂不可用" } })
      : route.fulfill({ json: { id: "rain" } });
  });
  fixtures.set(path, (route) => {
    if (route.request().method() === "PUT")
      saved = route.request().postDataJSON();
    return route.fulfill({ json: draft });
  });
  const page = await openPage(t, "/manage/#draft/" + draft.id, { fixtures });
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.getByLabel("作品标题").fill("保留手工修改");
  const trigger = button("从视频截取");
  await trigger.click();
  const dialog = page.getByRole("dialog");
  const ready = dialog.getByText("选择一张画面，可继续逐帧微调。");
  await ready.waitFor();
  assert.equal(requests.length, 12);
  assert.equal(requests[0].kind, "draft");
  assert.equal(requests[0].id, draft.id);
  assert.equal(await dialog.locator(".frame-grid button").count(), 1);
  await button("换一批").click();
  await page.waitForFunction(
    () =>
      document.querySelector(".frame-grid time")?.textContent !==
      "00:00:00.875",
  );
  await ready.waitFor();
  assert.notEqual(requests[0].fraction, requests[12].fraction);
  await dialog.locator(".frame-grid button").first().click();
  await dialog.getByRole("img", { name: "当前视频帧" }).waitFor();
  await button("下一帧").click();
  await button("上一帧").click();
  await button("截取当前画面").click();
  await dialog.getByRole("img", { name: "片库卡片预览" }).waitFor();
  assert.deepEqual(
    requests.slice(-3).map((r) => r.mode),
    ["frame", "next", "previous"],
  );
  assert.equal(requests.at(-1).timeUs, requests.at(-2).timeUs + 40000);
  await button("重新选图").click();
  await dialog.getByRole("radio", { name: "自动选帧" }).check();
  await ready.waitFor();
  assert.equal(requests.length, 27);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert(await trigger.evaluate((el) => el === document.activeElement));
  assert.equal(uploads, 0);
  assert.equal(saved, undefined);
  await page.setViewportSize({ width: 390, height: 844 });
  await button("从剧照选择").click();
  await button("选择剧照 1").click();
  await dialog.getByRole("radio", { name: "竖版海报" }).check();
  const crop = dialog.locator(".crop-window");
  const x = await crop.locator("img").evaluate((el) => el.style.left);
  await crop.press("ArrowLeft");
  assert.notEqual(await crop.locator("img").evaluate((el) => el.style.left), x);
  await button("重置取景").click();
  assert.equal(await crop.locator("img").evaluate((el) => el.style.left), x);
  assert(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await button("设为竖版海报").click();
  await dialog.getByText("图片服务暂不可用").waitFor();
  assert.equal(saved, undefined);
  await button("设为竖版海报").click();
  await dialog.waitFor({ state: "hidden" });
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "PUT"),
    button("保存草稿").click(),
  ]);
  assert.equal(saved.fields.title, "保留手工修改");
  assert.equal(saved.fields.posterId, "rain");
  assert.equal(saved.fields.backdropId, "summit");
  assert.deepEqual(saved.fields.stillIds, ["summer", "rain"]);
});

async function stillPreviewFrames(page, fixtures, requests) {
  const images = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 36;
    const ctx = canvas.getContext("2d");
    return Array.from({ length: 12 }, (_, i) => {
      for (let x = 0; x < 64; x++) {
        const value = 22 + 15 * i + (x % 2) * 40;
        ctx.fillStyle = "rgb(" + value + " " + value + " " + value + ")";
        ctx.fillRect(x, 0, 1, 36);
      }
      return canvas.toDataURL("image/jpeg").split(",")[1];
    });
  });
  fixtures.set("/api/art/frame", (route) => {
    const input = route.request().postDataJSON();
    requests.push(input);
    const timeUs =
      input.mode === "thumbnail"
        ? Math.round(input.fraction * 12000000)
        : input.timeUs;
    const index = Math.floor(((timeUs / 12000000 - 0.05) * 12) / 0.9);
    return route.fulfill({
      json: { timeUs, durationMs: 12000, jpeg: images[index] },
    });
  });
}

test("草稿可用文件添加日期或首次扫描日期填入发行日期，保存前只改表单", async (t) => {
  const { fixtures, draft, path } = draftEditorFixture();
  const writes = [],
    reads = [];
  fixtures.set(path, (route) => {
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON();
      writes.push(body);
      draft.fields = body.fields;
      draft.revision++;
    }
    return route.fulfill({ json: draft });
  });
  fixtures.set(path + "/file-date", (route) => {
    reads.push(
      new URL(route.request().url()).searchParams.get("expectedRevision"),
    );
    return route.fulfill({
      json:
        reads.length === 1
          ? { source: "folder", addedAt: "2020-02-29T03:00:00.000Z" }
          : { source: "scan", addedAt: "2023-12-31T18:30:00.000Z" },
    });
  });
  const session = await browser.newContext({ timezoneId: "Asia/Shanghai" });
  t.after(() => session.close());
  const page = await openPage(t, "/manage/#draft/" + draft.id, {
    fixtures,
    session,
    viewport: { width: 390, height: 844 },
  });
  const input = page.locator("#film-release-date");
  const action = page.getByRole("button", { name: "使用文件添加日期" });
  await input.waitFor();
  assert.equal(await action.count(), 0);
  assert.equal(reads.length, 0);
  await input.fill("");
  await input.blur();
  await action.click();
  await page.getByText("已填入文件加入当前文件夹的日期。").waitFor();
  assert.equal(await input.inputValue(), "2020-02-29");
  await input.fill("");
  await input.blur();
  await action.click();
  await page.getByText(/已填入平台首次扫描日期/).waitFor();
  assert.equal(await input.inputValue(), "2024-01-01");
  assert.deepEqual(reads, ["3", "3"]);
  assert.equal(writes.length, 0);
  await page.getByRole("button", { name: "保存草稿", exact: true }).click();
  await page.getByText("已保存草稿").waitFor();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].fields.releaseDate, "2024-01-01");
  assert.equal(writes[0].fields.releaseYear, 2024);
});

async function batchMetadataPage(t, fields, viewport) {
  const { draft, fixtures } = draftEditorFixture();
  const writes = [];
  const rows = fields.map((data, i) => ({
    ...draft,
    id: "meta-" + i,
    lookup: null,
    relativePath: "访谈 " + i + ".mp4",
    fields: {
      ...draft.fields,
      title: "访谈 " + i,
      releaseDate: null,
      releaseYear: null,
      ...data,
    },
  }));
  fixtures.set("/api/imports", pageOf(rows));
  for (const row of rows) {
    const path = "/api/imports/" + row.id;
    fixtures.set(path, row);
    fixtures.set(path + "/fill-metadata", (route) => {
      const body = route.request().postDataJSON();
      writes.push([row.id, body]);
      if (body.title) row.fields.title = body.title;
      else if (body.releaseDate) row.fields.releaseDate = body.releaseDate;
      else if ("supportsChinese" in body)
        row.fields.supportsChinese = body.supportsChinese;
      else if (body.covers) {
        const { overwrite: _overwrite, ...images } = body.covers;
        Object.assign(row.fields, images);
      } else row.fields.actorIds.push(...body.actorIds);
      row.revision++;
      return route.fulfill({ json: row });
    });
  }
  const session = await browser.newContext({
    timezoneId: "Asia/Shanghai",
    viewport,
  });
  t.after(() => session.close());
  const p = await openPage(t, batchPath, { fixtures, session, viewport });
  await p.getByRole("checkbox", { name: "选择当前页可操作草稿" }).check();
  return { p, rows, fixtures, writes };
}

test("草稿生成编号先确认换号，预览保留输入，保存时才标记本地编号", async (t) => {
  const { fixtures, draft, path } = draftEditorFixture();
  const saves = [],
    previews = [];
  fixtures.set(path, (route) => {
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON();
      saves.push(body);
      draft.fields = body.fields;
      draft.revision++;
    }
    return route.fulfill({ json: draft });
  });
  fixtures.set(path + "/local-identifier/preview", (route) => {
    previews.push(route.request().postDataJSON());
    return route.fulfill({
      json: {
        identifier: previews.length === 1 ? "VX-A23BC45D" : "VX-23ABCDEF",
      },
    });
  });
  const p = await openPage(t, "/manage/#draft/" + draft.id, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  const trigger = p.getByRole("button", { name: "生成编号", exact: true }),
    input = p.locator("#film-identifier");
  await p.locator("#film-title").fill("云海新标题");
  await trigger.click();
  await p.getByRole("button", { name: "保留原编号" }).click();
  assert.equal(await input.inputValue(), "VX-237");
  assert.equal(previews.length, 0);
  await trigger.click();
  await p.getByRole("button", { name: "生成新编号" }).click();
  await p.waitForFunction(
    () => document.querySelector("#film-identifier").value === "VX-A23BC45D",
  );
  assert.deepEqual(previews, [{ expectedRevision: 3 }]);
  assert.equal(await p.locator("#film-title").inputValue(), "云海新标题");
  assert.equal(saves.length, 0);
  const save = p
    .getByRole("group", { name: "草稿操作" })
    .getByRole("button", { name: "保存草稿" });
  await save.click();
  await p.getByText("已保存草稿").waitFor();
  assert.equal(saves[0].fields.identifier, "VX-A23BC45D");
  assert.equal(saves[0].generatedIdentifier, "VX-A23BC45D");
  await input.fill("");
  await trigger.click();
  await p.waitForFunction(
    () => document.querySelector("#film-identifier").value === "VX-23ABCDEF",
  );
  assert.equal(saves.length, 1);
  await input.fill("REAL-202");
  await save.click();
  await p.getByText("已保存草稿").waitFor();
  assert.equal(saves[1].generatedIdentifier, undefined);
  assert.equal(saves[1].fields.identifier, "REAL-202");
});

test("批量生成编号只补空白，取消不写，冲突后保留他人补入的编号", async (t) => {
  const { p, rows, fixtures, writes } = await batchMetadataPage(
    t,
    [
      { identifier: "REAL-201" },
      { identifier: "VX-A23BC45D" },
      { identifier: null },
      { identifier: " " },
    ],
    { width: 390, height: 844 },
  );
  for (const row of rows)
    fixtures.set("/api/imports/" + row.id + "/local-identifier", (route) => {
      writes.push([row.id, route.request().postDataJSON()]);
      row.revision++;
      if (row === rows[3]) {
        row.fields.identifier = "REAL-202";
        return route.fulfill({
          status: 409,
          json: { code: "REVISION_CONFLICT", message: "草稿已更新" },
        });
      }
      row.fields.identifier = "VX-23ABCDEF";
      row.localIdentifier = true;
      return route.fulfill({ json: row });
    });
  const open = async () => {
    await (await openMoreActions(p))
      .getByRole("button", { name: "批量生成编号" })
      .click();
    return p.getByRole("dialog", { name: "批量生成编号" });
  };
  const dialog = await open();
  await dialog.getByText(/待生成 2 项 · 跳过 2 项/).waitFor();
  await dialog.getByRole("button", { name: "取消" }).click();
  assert.equal(writes.length, 0);
  await open();
  await dialog.getByRole("button", { name: /确认生成（2）/ }).click();
  await dialog.getByText(/已保存 1 项 · 失败 0 项 · 跳过 3 项/).waitFor();
  await dialog.getByText("VX-23ABCDEF").waitFor();
  assert.deepEqual(writes, [
    ["meta-2", { expectedRevision: 3 }],
    ["meta-3", { expectedRevision: 3 }],
  ]);
  await dialog.getByRole("button", { name: "完成" }).click();
  await open();
  await dialog.getByText(/待生成 0 项 · 跳过 4 项/).waitFor();
  assert.equal(
    await dialog.getByRole("button", { name: /确认生成/ }).count(),
    0,
  );
});

test("批量补发行日期预览两种来源，取消不写，跳过已有日期、年份和并发变更", async (t) => {
  const { p, rows, fixtures, writes } = await batchMetadataPage(
    t,
    [{ releaseDate: "2019-05-12" }, { releaseYear: 2021 }, {}, {}, {}],
    { width: 390, height: 844 },
  );
  const reads = [];
  for (const row of rows)
    fixtures.set("/api/imports/" + row.id + "/file-date", (route) => {
      reads.push(row.id);
      return route.fulfill({
        json:
          row === rows[2]
            ? { source: "folder", addedAt: "2024-02-29T03:00:00.000Z" }
            : { source: "scan", addedAt: "2023-12-31T18:30:00.000Z" },
      });
    });
  fixtures.set("/api/imports/meta-4/fill-metadata", (route) => {
    rows[4].revision++;
    rows[4].fields.releaseDate = "2015-09-01";
    return route.fulfill({
      status: 409,
      json: { code: "REVISION_CONFLICT", message: "已修改" },
    });
  });
  const button = p.getByRole("button", { name: "批量补发行日期" });
  await openMoreActions(p);
  await button.click();
  const dialog = p.getByRole("dialog", { name: "批量补发行日期" });
  const submit = dialog.getByRole("button", { name: /确认填写（3）/ });
  await submit.waitFor();
  assert.deepEqual(reads, ["meta-2", "meta-3", "meta-4"]);
  await dialog.getByText("跳过 · 已有发行年份").waitFor();
  await dialog.getByText("2024-02-29 · 文件夹添加日期").waitFor();
  assert.equal(
    await dialog.getByText("2024-01-01 · 平台首次扫描日期").count(),
    2,
  );
  await dialog.getByRole("button", { name: "取消" }).click();
  assert.deepEqual(writes, []);
  await openMoreActions(p);
  await button.click();
  await submit.click();
  await dialog.getByText(/已保存 2 项 · 失败 0 项 · 跳过 3 项/).waitFor();
  assert.deepEqual(writes, [
    ["meta-2", { expectedRevision: 3, releaseDate: "2024-02-29" }],
    ["meta-3", { expectedRevision: 3, releaseDate: "2024-01-01" }],
  ]);
  await dialog.getByRole("button", { name: "完成" }).click();
  await openMoreActions(p);
  await button.click();
  await dialog.getByText(/待填写 0 项 · 跳过 5 项/).waitFor();
  assert.equal(await submit.count(), 0);
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
});

test("批量添加演员可重选，命中任一演员或同分类来源名则跳过整条，保留其余演员", async (t) => {
  const { p, rows, fixtures, writes } = await batchMetadataPage(t, [
    { actorIds: ["b"] },
    {
      sourceNames: {
        actors: ["林悦"],
        directors: [],
        tags: [],
        series: [],
        studios: [],
      },
    },
    { actorIds: ["c"] },
    {
      categoryId: "series",
      sourceNames: {
        actors: ["林悦"],
        directors: [],
        tags: [],
        series: [],
        studios: [],
      },
    },
  ]);
  fixtures.set(
    "/api/people",
    pageOf([
      { id: "a", fullName: "林悦", categoryId: "film", categoryName: "电影" },
      { id: "b", fullName: "周澄", categoryId: "film", categoryName: "电影" },
    ]),
  );
  const button = p.getByRole("button", { name: "批量添加演员" });
  await openMoreActions(p);
  await button.click();
  const dialog = p.getByRole("dialog", { name: "批量添加演员" });
  await dialog.getByRole("checkbox", { name: /林悦/ }).check();
  await dialog.getByRole("button", { name: "确认选择" }).click();
  await dialog.getByText(/待添加 3 项 · 跳过 1 项/).waitFor();
  await dialog.getByRole("button", { name: "重新选择" }).click();
  await dialog.getByRole("checkbox", { name: /周澄/ }).check();
  await dialog.getByRole("button", { name: "确认选择" }).click();
  await dialog.getByText(/待添加 2 项 · 跳过 2 项/).waitFor();
  assert.deepEqual(writes, []);
  await dialog.getByRole("button", { name: /确认添加（2）/ }).click();
  await dialog.getByText(/已保存 2 项 · 失败 0 项 · 跳过 2 项/).waitFor();
  assert.deepEqual(
    writes,
    ["meta-2", "meta-3"].map((id) => [
      id,
      { expectedRevision: 3, actorIds: ["a", "b"] },
    ]),
  );
  assert.deepEqual(rows[0].fields.actorIds, ["b"]);
  assert.deepEqual(rows[2].fields.actorIds, ["c", "a", "b"]);
  await dialog.getByRole("button", { name: "完成" }).click();
  await openMoreActions(p);
  await button.click();
  await dialog.getByRole("checkbox", { name: /林悦/ }).check();
  await dialog.getByRole("checkbox", { name: /周澄/ }).check();
  await dialog.getByRole("button", { name: "确认选择" }).click();
  await dialog.getByText(/待添加 0 项 · 跳过 4 项/).waitFor();
  assert.equal(
    await dialog.getByRole("button", { name: /确认添加/ }).count(),
    0,
  );
});

async function openBatchStills(t, drafts, viewport) {
  const { fixtures, draft } = draftEditorFixture();
  const rows = drafts.map((data, i) => ({
    ...draft,
    id: "draft-" + i,
    relativePath: "视频 " + i + ".mp4",
    lookup: null,
    fields: {
      ...draft.fields,
      title: "样片 " + i,
      identifier: null,
      stillIds: [],
    },
    ...data,
  }));
  fixtures.set("/api/imports", pageOf(rows));
  for (const row of rows) fixtures.set("/api/imports/" + row.id, row);
  const frames = [],
    writes = [];
  let uploaded = 0;
  fixtures.set("/api/art", (route) =>
    route.fulfill({ json: { id: "asset-" + ++uploaded } }),
  );
  for (const row of rows) {
    fixtures.set("/api/imports/" + row.id + "/generated-stills", (route) => {
      const body = route.request().postDataJSON();
      writes.push([row.id, body]);
      row.fields.stillIds = body.stillIds;
      row.revision++;
      row.reviewed = false;
      return route.fulfill({ json: row });
    });
  }
  const p = await openPage(t, batchPath, { fixtures, viewport });
  await stillPreviewFrames(p, fixtures, frames);
  await p.getByRole("checkbox", { name: "选择当前页可操作草稿" }).check();
  const action = p.getByRole("button", { name: "批量生成剧照" });
  await openMoreActions(p);
  await action.click();
  const dialog = p.getByRole("dialog", { name: "批量从视频生成剧照" });
  await dialog.waitFor();
  return { p, fixtures, rows, frames, writes, dialog, action };
}

test("批量生成剧照仅补空缺，跳过已有和并发补图，失败后只重试失败项", async (t) => {
  const { p, fixtures, rows, frames, writes, dialog, action } =
    await openBatchStills(t, [
      { fields: { title: "有图", categoryId: "film", stillIds: ["summer"] } },
      { reviewed: true },
      {},
      { availability: "unbound" },
      {},
      {},
    ]);
  await dialog.getByText(/待生成 4 项 · 跳过 2 项/).waitFor();
  await dialog.getByRole("button", { name: "取消" }).click();
  assert.deepEqual(frames, []);
  assert.deepEqual(writes, []);
  await openMoreActions(p);
  await action.click();
  rows[2].fields.stillIds = ["rain"];
  rows[2].revision++;
  const save = "/api/imports/draft-4/generated-stills";
  fixtures.set(save, (route) => {
    rows[4].fields.stillIds = ["summer", "rain"];
    rows[4].revision++;
    return route.fulfill({
      status: 409,
      json: { code: "REVISION_CONFLICT", message: "已修改" },
    });
  });
  const upload = fixtures.get("/api/art");
  let attempts = 0;
  fixtures.set("/api/art", (route) => {
    if (++attempts === 2)
      return route.fulfill({ status: 503, json: { message: "暂时无法上传" } });
    return upload(route);
  });
  await dialog.getByRole("button", { name: /开始生成/ }).click();
  await dialog.getByRole("button", { name: /重试失败项/ }).waitFor();
  await dialog.getByText(/已保存 1 项 · 失败 1 项 · 跳过 4 项/).waitFor();
  assert.deepEqual(
    writes.map(([id]) => id),
    ["draft-5"],
  );
  assert.deepEqual(
    [...new Set(frames.map((f) => f.id))],
    ["draft-1", "draft-4", "draft-5"],
  );
  assert.equal(await dialog.getByText("跳过 · 已有剧照").count(), 3);
  await dialog.getByRole("button", { name: /重试失败项/ }).click();
  await dialog.getByText(/已保存 2 项 · 失败 0 项 · 跳过 4 项/).waitFor();
  assert.deepEqual(
    writes.map(([id]) => id),
    ["draft-5", "draft-1"],
  );
  assert.equal(writes[1][1].expectedRevision, 3);
  assert.equal(writes[1][1].stillIds.length, 12);
  assert.equal(writes[1][1].stillIds[0], "asset-1");
  assert.equal(attempts, 37);
  await dialog.getByRole("button", { name: "完成" }).click();
  await openMoreActions(p);
  await action.click();
  await dialog.getByText(/待生成 0 项 · 跳过 6 项/).waitFor();
  assert.equal(
    await dialog.getByRole("button", { name: /开始生成/ }).count(),
    0,
  );
});

test("批量生成剧照可停止和继续，不保存半组剧照", async (t) => {
  const { p, fixtures, dialog, writes } = await openBatchStills(t, [{}, {}], {
    width: 390,
    height: 844,
  });
  const { promise, resolve } = Promise.withResolvers();
  const upload = fixtures.get("/api/art");
  let count = 0;
  fixtures.set("/api/art", async (route) => {
    if (++count === 14) await promise;
    return upload(route);
  });
  await dialog.getByRole("button", { name: /开始生成/ }).click();
  try {
    await dialog.getByText(/正在生成 2 \/ 12 · 样片 1/).waitFor();
    await dialog.getByRole("button", { name: "停止生成" }).click();
    await dialog.getByText(/已停止，已保存/).waitFor();
  } finally {
    resolve();
  }
  assert.deepEqual(
    writes.map(([id]) => id),
    ["draft-0"],
  );
  assert.ok(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
  await dialog.getByRole("button", { name: /继续生成/ }).click();
  await dialog.getByText(/已保存 2 项 · 失败 0 项/).waitFor();
  assert.deepEqual(
    writes.map(([id]) => id),
    ["draft-0", "draft-1"],
  );
});

test("从视频生成剧照可换批和取消，按时间追加高清帧，失败只重试未完成项", async (t) => {
  const { fixtures, draft, path } = draftEditorFixture();
  draft.fields.stillIds = ["rain"];
  const requests = [],
    uploads = [];
  let saved;
  fixtures.set(path, (route) => {
    if (route.request().method() === "PUT")
      saved = route.request().postDataJSON();
    return route.fulfill({ json: draft });
  });
  fixtures.set("/api/art", (route) => {
    uploads.push(route.request().postDataBuffer());
    if (uploads.length === 2)
      return route.fulfill({
        status: 503,
        json: { message: "图片服务暂不可用" },
      });
    return route.fulfill({
      json: { id: ["summer", null, "rain", "summit"][uploads.length - 1] },
    });
  });
  const p = await openPage(t, "/manage/#draft/" + draft.id, { fixtures });
  await stillPreviewFrames(p, fixtures, requests);
  const trigger = p.getByRole("button", { name: "从视频生成剧照" });
  const dialog = p.getByRole("dialog", { name: "从视频生成剧照" });
  const action = (name) => dialog.getByRole("button", { name, exact: true });
  const choices = dialog.locator(".still-choices button");
  await p.getByLabel("作品标题").fill("保留当前标题");
  await trigger.click();
  await action("添加 12 张剧照").waitFor();
  assert.equal(await choices.count(), 12);
  assert.equal(await dialog.locator("[aria-pressed=true]").count(), 12);
  const firstTime = await choices.first().innerText();
  await action("换一批").click();
  await action("添加 12 张剧照").waitFor();
  assert.notEqual(await choices.first().innerText(), firstTime);
  await p.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(uploads.length, 0);
  assert(requests.every((r) => r.mode === "thumbnail"));
  assert(await trigger.evaluate((el) => document.activeElement === el));
  await p.setViewportSize({ width: 390, height: 844 });
  await trigger.click();
  await action("添加 12 张剧照").waitFor();
  assert.equal(requests.length, 36);
  assert(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await action("取消全选").click();
  assert(await action("添加剧照").isDisabled());
  await action("全选").click();
  await action("取消全选").click();
  for (const i of [9, 1, 6]) await choices.nth(i).click();
  await action("添加 3 张剧照").click();
  await dialog.getByText(/图片服务暂不可用/).waitFor();
  assert.equal(await p.locator(".editor-still-grid > li").count(), 1);
  assert.equal(saved, undefined);
  await action("重试添加").click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(uploads.length, 4);
  assert(uploads.every((data) => data.readUInt16BE(0) === 0xffd8));
  assert.deepEqual(
    requests.filter((r) => r.mode === "frame").map((r) => r.timeUs),
    [1950000, 6450000, 6450000, 9150000],
  );
  assert(
    requests.every(
      (r) =>
        r.kind === "draft" &&
        r.id === draft.id &&
        r.revision === draft.revision,
    ),
  );
  assert.equal(saved, undefined);
  await Promise.all([
    p.waitForResponse((r) => r.request().method() === "PUT"),
    p.getByRole("button", { name: "保存草稿", exact: true }).first().click(),
  ]);
  assert.deepEqual(saved.fields.stillIds, ["rain", "summer", "summit"]);
  assert.equal(saved.fields.title, "保留当前标题");
  assert.equal(saved.fields.posterId, draft.fields.posterId);
  assert.equal(saved.fields.backdropId, draft.fields.backdropId);
});

test("从视频生成剧照按正式影片版本和段号取帧，尊重剩余容量并跳过重复图", async (t) => {
  const { fixtures, draft } = draftEditorFixture();
  const movie = {
    ...film,
    ...draft.fields,
    revision: 4,
    stillIds: Array.from({ length: 99 }, (_, i) => "still-" + i),
    editions: film.editions.map((e, i) => ({
      ...e,
      revision: i + 2,
      partCount: i + 1,
    })),
  };
  fixtures.set("/api/media/" + movie.id, movie);
  for (const id of movie.stillIds)
    fixtures.set("/api/art/" + id, fixtures.get("/api/art/rain"));
  let count = 0;
  fixtures.set("/api/art", (route) =>
    route.fulfill({ json: { id: ++count === 1 ? "still-0" : "summer" } }),
  );
  const p = await openPage(t, "/manage/#media/" + movie.id, { fixtures });
  const requests = [];
  await stillPreviewFrames(p, fixtures, requests);
  const trigger = p.getByRole("button", { name: "从视频生成剧照" });
  await trigger.click();
  const dialog = p.getByRole("dialog", { name: "从视频生成剧照" });
  const select = dialog.getByRole("combobox", { name: "截取视频版本" });
  const add = dialog.getByRole("button", { name: "添加 1 张剧照" });
  await add.waitFor();
  await select.press("Enter");
  await p.locator(".glass-select-dropdown").getByText("4K · 第 2 段").click();
  await add.waitFor();
  await dialog.getByText(/还可添加 1 张/).waitFor();
  const choices = dialog.locator(".still-choices button");
  assert(await choices.nth(1).isDisabled());
  await add.click();
  await dialog.getByText(/所选画面已在剧照中/).waitFor();
  assert.equal(await p.locator(".editor-still-grid > li").count(), 99);
  await choices.first().click();
  await choices.nth(1).click();
  await add.click();
  await dialog.waitFor({ state: "hidden" });
  assert(
    requests
      .filter((r) => r.mode === "frame")
      .every(
        (r) =>
          r.kind === "edition" &&
          r.id === "two" &&
          r.revision === 3 &&
          r.part === 2,
      ),
  );
  assert.equal(await p.locator(".editor-still-grid > li").count(), 100);
  assert(await trigger.isDisabled());
});

test("从视频生成剧照中途取消不追加已上传的部分，返回原表单继续编辑", async (t) => {
  const { fixtures, draft } = draftEditorFixture();
  draft.fields.stillIds = [];
  const p = await openPage(t, "/manage/#draft/" + draft.id, { fixtures });
  const requests = [];
  await stillPreviewFrames(p, fixtures, requests);
  const { promise: held, resolve: started } = Promise.withResolvers();
  const { promise: resume, resolve: release } = Promise.withResolvers();
  let uploads = 0;
  fixtures.set("/api/art", async (route) => {
    if (++uploads === 2) {
      started();
      await resume;
    }
    return route.fulfill({ json: { id: uploads === 1 ? "rain" : "summer" } });
  });
  const trigger = p.getByRole("button", { name: "从视频生成剧照" });
  const dialog = p.getByRole("dialog", { name: "从视频生成剧照" });
  await trigger.click();
  await dialog.getByRole("button", { name: "添加 12 张剧照" }).click();
  try {
    await Promise.race([held, p.waitForTimeout(4000)]);
    assert.equal(uploads, 2);
    await dialog.getByRole("button", { name: "取消", exact: true }).click();
    await dialog.waitFor({ state: "hidden" });
  } finally {
    release();
  }
  await p.getByLabel("作品标题").fill("继续编辑");
  await p.locator("#film-section-stills").getByText("还没有剧照").waitFor();
  assert.equal(requests.filter((r) => r.mode === "frame").length, 2);
  assert.equal(uploads, 2);
});

test("视频封面按正式版本和文件段切换，离线可重试，未绑定草稿仍能选剧照", async (t) => {
  const { fixtures, draft } = draftEditorFixture();
  draft.availability = "unbound";
  const editor = await openPage(t, "/manage/#draft/" + draft.id, { fixtures });
  assert(await editor.getByRole("button", { name: "从视频截取" }).isDisabled());
  assert(
    await editor.getByRole("button", { name: "从视频生成剧照" }).isDisabled(),
  );
  assert(await editor.getByRole("button", { name: "从剧照选择" }).isEnabled());
  const movie = {
    ...film,
    ...draft.fields,
    revision: 4,
    editions: film.editions.map((edition, i) => ({
      ...edition,
      revision: i + 2,
      partCount: i + 1,
    })),
  };
  fixtures.set("/api/media/" + movie.id, movie);
  const requests = [];
  fixtures.set("/api/art/frame", (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({
      status: 409,
      json: { code: "ROOT_OFFLINE", message: "样片离线" },
    });
  });
  const page = await openPage(t, "/manage/#media/" + movie.id, { fixtures });
  await page.getByRole("button", { name: "从视频截取" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("样片离线").waitFor();
  assert.equal(requests[0].kind, "edition");
  assert.equal(requests[0].id, "one");
  await dialog.getByRole("combobox", { name: "截取视频版本" }).press("Enter");
  await page
    .locator(".glass-select-dropdown")
    .getByText("4K · 第 2 段")
    .click();
  await dialog.getByText("样片离线").waitFor();
  await dialog.getByRole("button", { name: "重试" }).click();
  await dialog.getByText("样片离线").waitFor();
  assert.equal(requests.length, 3);
  assert.deepEqual(
    requests.map((r) => [r.id, r.revision, r.part]),
    [
      ["one", 2, 1],
      ["two", 3, 2],
      ["two", 3, 2],
    ],
  );
});

test("抓取完成后草稿自动显示剧照，保存时保留未提交的编辑和新剧照", async (t) => {
  const { draft, fixtures, path } = draftEditorFixture();
  draft.lookup.state = "running";
  const completed = draft.lookup.candidate;
  draft.lookup.candidate = null;
  let saved;
  fixtures.set(path, (route) => {
    if (route.request().method() === "PUT")
      saved = route.request().postDataJSON();
    return route.fulfill({ json: draft });
  });
  const page = await openPage(t, "/manage/#draft/" + draft.id, { fixtures });
  const number = page.locator("#film-identifier");
  await number.fill("VX-EDIT");
  draft.fields.stillIds.push("summit");
  draft.revision++;
  draft.lookup = {
    ...draft.lookup,
    state: "succeeded",
    candidate: completed,
    message: "已追加 1 张剧照。",
  };
  await page.getByRole("button", { name: "预览第 3 张剧照" }).waitFor();
  await page.getByText("已追加 1 张剧照。").waitFor();
  assert.equal(await number.inputValue(), "VX-EDIT");
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "PUT"),
    page.getByRole("button", { name: "保存草稿", exact: true }).click(),
  ]);
  assert.equal(saved.expectedRevision, draft.revision);
  assert.deepEqual(saved.fields.stillIds, ["summer", "rain", "summit"]);
  assert.equal(saved.fields.identifier, "VX-EDIT");
});

test("草稿保存要求非空主编号，允许清空发行日期", async (t) => {
  const { draft, fixtures, path } = draftEditorFixture();
  const writes = [];
  fixtures.set(path, (route) => {
    if (route.request().method() === "PUT") {
      const { fields } = route.request().postDataJSON();
      writes.push(fields);
      draft.fields = fields;
      draft.revision++;
    }
    return route.fulfill({ json: draft });
  });
  const page = await openPage(t, "/manage/#draft/" + draft.id, { fixtures });
  const number = page.locator("#film-identifier");
  const save = page.getByRole("button", { name: "保存草稿", exact: true });
  await number.fill("   ");
  await page.locator("#film-release-date").fill("");
  await save.click();
  await number.and(page.locator(":focus")).waitFor();
  assert.equal(await number.getAttribute("aria-invalid"), "true");
  assert.equal(writes.length, 0);
  await number.fill("QA-123");
  await captureUi(
    page.locator(".editor-form-grid").first(),
    "draft-optional-date",
  );
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "PUT"),
    save.click(),
  ]);
  assert.equal(writes[0].identifier, "QA-123");
  assert.equal(writes[0].releaseDate, null);
  assert.equal(writes[0].releaseYear, null);
});

test("手动发布分行展示原路径与整理目标，混合批次只统计移动文件，失败后仅重试剩余草稿", async (t) => {
  const { fixtures, draft } = draftEditorFixture();
  draft.reviewed = true;
  draft.sizeBytes = "617220000";
  draft.move = {
    state: "planned",
    target: "影片盘 · 纪录片",
    selection: { target: "films", dir: "自然", newFolder: "雪山" },
    directory: "纪录片/自然/雪山/VX-237.mp4",
    source: "Download/山野纪录片/VX-237.mp4",
  };
  const local = {
    ...draft,
    id: "in-place",
    fields: {
      ...draft.fields,
      title: "雨夜列车",
      identifier: "VX-201",
      posterId: "rain",
    },
    move: null,
    relativePath: "影片盘/剧情/雨夜列车/VX-201.mp4",
    sizeBytes: "2815000000",
  };
  fixtures.set("/api/imports", pageOf([draft, local]));
  const writes = [];
  for (const row of [draft, local]) {
    fixtures.set("/api/imports/" + row.id + "/publish", (route) => {
      writes.push([row.id, route.request().postDataJSON()]);
      if (writes.length === 2)
        return route.fulfill({
          status: 409,
          json: { message: "文件暂时不可用" },
        });
      return route.fulfill({ json: { id: row.id } });
    });
  }
  const p = await openPage(t, batchPath, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await setAdminAppearance(p, "浅色", "珊瑚");
  const trigger = p
    .getByRole("row")
    .filter({ hasText: "云海之上" })
    .getByRole("button", { name: "手动发布", exact: true });
  const modal = p.getByRole("dialog", { name: "手动发布所选资料" });
  const footer = modal.locator(".glass-dialog-footer");
  const items = modal.getByRole("listitem");
  await trigger.click();
  await assertOverlayGlass(modal.locator(".glass-dialog-container"), "浅色");
  await modal.getByText("待移动 1 个文件 · 617.22 MB").waitFor();
  await items.getByText(draft.move.source, { exact: true }).waitFor();
  await items
    .getByText("影片盘 · 纪录片 / 自然 / 雪山 / VX-237.mp4", { exact: true })
    .waitFor();
  await assertGlassLayer(items.locator(".glass-card"));
  const offsets = await items
    .locator(".intake-file-locations dt")
    .evaluateAll((labels) =>
      labels.map((label) => {
        const center = (el) => {
          const { y, height } = el.getBoundingClientRect();
          return y + height / 2;
        };
        return Math.abs(
          center(label.firstElementChild) -
            center(label.nextElementSibling.firstElementChild),
        );
      }),
    );
  assert.equal(offsets.length, 2);
  assert.ok(
    offsets.every((delta) => delta <= 1),
    JSON.stringify(offsets),
  );
  await captureIntakeDialog(modal, "publish-single");
  await footer.getByRole("button", { name: "取消" }).click();
  await trigger.and(p.locator(":focus")).waitFor();
  assert.deepEqual(writes, []);
  await p.getByRole("checkbox", { name: "选择当前页可操作草稿" }).check();
  const batch = p.getByRole("group", { name: "批量操作" });
  await batch.getByRole("button", { name: "移动并发布" }).click();
  await modal.getByText("共 2 条草稿").waitFor();
  await modal.getByText("待移动 1 个文件 · 617.22 MB").waitFor();
  await items.nth(1).getByText(local.relativePath, { exact: true }).waitFor();
  assert.equal(await items.nth(1).getByText("整理目标").count(), 0);
  await items.nth(1).getByText("原位发布", { exact: true }).waitFor();
  await captureIntakeDialog(modal, "publish-mixed");
  await p.keyboard.press("Escape");
  await modal.waitFor({ state: "hidden" });
  assert.deepEqual(writes, []);
  await setAdminAppearance(p, "深色");
  await batch.getByRole("button", { name: "移动并发布" }).click();
  await assertOverlayGlass(modal.locator(".glass-dialog-container"));
  await p.setViewportSize({ width: 390, height: 844 });
  await captureIntakeDialog(modal, "publish-mobile");
  await p.setViewportSize({ width: 320, height: 480 });
  const body = modal.locator(".glass-dialog-body");
  assert.ok(
    await body.evaluate(
      (node) =>
        node.scrollHeight > node.clientHeight &&
        node.scrollWidth <= node.clientWidth,
    ),
  );
  const bounds = await footer.boundingBox();
  assert.ok(
    bounds.x >= 0 &&
      bounds.x + bounds.width <= 320 &&
      bounds.y + bounds.height <= 480,
  );
  await body.evaluate((node) => {
    node.scrollTop = node.scrollHeight;
  });
  assert.deepEqual(await footer.boundingBox(), bounds);
  await footer.getByRole("button", { name: "移动并发布" }).click();
  await modal.getByRole("alert").waitFor();
  assert.equal(await items.count(), 1);
  await items.getByText("雨夜列车", { exact: true }).waitFor();
  await footer.getByRole("button", { name: "确认发布" }).click();
  await modal.waitFor({ state: "hidden" });
  assert.deepEqual(writes, [
    [draft.id, { expectedRevision: 3 }],
    [local.id, { expectedRevision: 3 }],
    [local.id, { expectedRevision: 3 }],
  ]);
});

test("手动发布展开整个分集容器，未核对和离线分集在清单中标明原因", async (t) => {
  const { fixtures, draft } = draftEditorFixture();
  draft.reviewed = true;
  draft.group = { id: "season", title: "山间四季", position: 1 };
  const readGroups = Promise.withResolvers();
  fixtures.set("/api/imports", async (route) => {
    const grouped = new URL(route.request().url()).searchParams.has("groupId");
    if (grouped) await readGroups.promise;
    const items = grouped
      ? [
          draft,
          {
            ...draft,
            id: "ep2",
            group: { ...draft.group, position: 2 },
            reviewed: false,
          },
          {
            ...draft,
            id: "ep3",
            group: { ...draft.group, position: 3 },
            availability: "offline",
          },
        ]
      : [draft];
    return route.fulfill({ json: pageOf(items) });
  });
  const p = await openPage(t, batchPath, { fixtures });
  const trigger = p.getByRole("button", { name: "发布整个容器", exact: true });
  await trigger.click();
  const modal = p.getByRole("dialog", { name: "手动发布所选资料" });
  await modal.getByRole("status", { name: "正在读取分集清单" }).waitFor();
  assert.equal(
    await modal.getByRole("button", { name: "确认发布" }).count(),
    0,
  );
  await modal.getByRole("button", { name: "取消" }).click();
  await trigger.and(p.locator(":focus")).waitFor();
  readGroups.resolve();
  await trigger.click();
  await modal.getByText("共 3 条草稿").waitFor();
  await modal.getByText(/有 2 条草稿暂时无法发布/).waitFor();
  const items = modal.getByRole("listitem");
  await items
    .nth(1)
    .getByText(/山间四季 · 第 2 集/)
    .waitFor();
  await items.nth(1).getByText("待核对", { exact: true }).waitFor();
  await items.nth(2).getByText("文件离线", { exact: true }).waitFor();
  assert.ok(await modal.getByRole("button", { name: "确认发布" }).isDisabled());
  await modal.getByRole("button", { name: "取消" }).click();
  await modal.waitFor({ state: "hidden" });
  await trigger.and(p.locator(":focus")).waitFor();
});

test("录入列表快捷编辑只修改基本资料，取消、冲突和保存都留在原队列", async (t) => {
  const { fixtures, draft, path } = draftEditorFixture();
  draft.reviewed = true;
  draft.fields.sourceNames = {
    actors: ["林夏"],
    directors: [],
    series: [],
    studios: ["北方影业"],
    tags: [],
  };
  const writes = [];
  fixtures.set(path, (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({ json: draft });
    const body = route.request().postDataJSON();
    writes.push(body);
    if (writes.length === 1) {
      draft.revision++;
      draft.fields = {
        ...draft.fields,
        title: "云海之上 · 新版",
        stillIds: ["rain"],
      };
      return route.fulfill({
        status: 409,
        json: { code: "REVISION_CONFLICT", message: "草稿已更新" },
      });
    }
    draft.revision++;
    draft.fields = body.fields;
    draft.reviewed = false;
    return route.fulfill({ json: draft });
  });
  const page = await openPage(t, batchPath, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  await setAdminAppearance(page, "浅色", "翡翠");
  const trigger = page.getByRole("button", { name: "快捷编辑", exact: true });
  const modal = page.getByRole("dialog", { name: "快捷编辑 · 基本资料" });
  const save = modal.getByRole("button", { name: "保存草稿" });
  const title = modal.getByLabel("作品标题");
  await page.getByRole("checkbox", { name: "选择云海之上" }).check();
  await trigger.click();
  await title.and(page.locator(":focus")).waitFor();
  assert.ok(await save.isDisabled());
  assert.equal(await modal.locator(".glass-field").count(), 6);
  assert.equal(await modal.getByText(/归类与关联|演职员|剧照/).count(), 0);
  await assertOverlayGlass(modal.locator(".glass-dialog-container"), "浅色");
  await assertGlassLayer(title);
  await captureIntakeDialog(modal, "queue-basic-edit");
  await title.fill("放弃改名");
  await page.keyboard.press("Escape");
  await trigger.and(page.locator(":focus")).waitFor();
  assert.deepEqual(writes, []);
  await trigger.click();
  assert.equal(await title.inputValue(), "云海之上");
  const code = modal.getByLabel("主编号 / 番号");
  await code.fill("  ");
  await save.click();
  await code.and(page.locator(":focus")).waitFor();
  assert.deepEqual(writes, []);
  await code.fill("VX-200");
  await save.click();
  await modal.getByText(/重新读取会替换/).waitFor();
  assert.equal(await code.inputValue(), "VX-200");
  await modal.getByRole("button", { name: "重新读取" }).click();
  await modal.getByText("云海之上 · 新版", { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 620 });
  await captureIntakeDialog(modal, "queue-basic-edit-narrow");
  const body = modal.locator(".glass-dialog-body");
  assert.ok(
    await body.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth && el.scrollHeight > el.clientHeight,
    ),
  );
  await title.fill("云海新篇");
  await modal.getByLabel("我的资料备注").fill("已核对来源");
  const bounds = await save.boundingBox();
  assert.ok(bounds.y + bounds.height <= 620);
  await save.click();
  await modal.waitFor({ state: "hidden" });
  assert.ok(
    await page.getByRole("checkbox", { name: "选择云海新篇" }).isChecked(),
  );
  await page
    .getByRole("row")
    .filter({ hasText: "云海新篇" })
    .getByText("待核对", { exact: true })
    .waitFor();
  assert.equal(page.url(), base + batchPath);
  assert.deepEqual(
    writes.map((w) => w.expectedRevision),
    [3, 4],
  );
  assert.deepEqual(writes[1].fields, {
    ...writes[0].fields,
    title: "云海新篇",
    identifier: "VX-237",
    notes: "已核对来源",
    stillIds: ["rain"],
  });
});

test("批量核对预先定位同名草稿的片商和系列，修正后重试只提交剩余项", async (t) => {
  const { fixtures, draft } = draftEditorFixture();
  const rows = [
    draft,
    {
      ...structuredClone(draft),
      id: "second",
      relativePath: "Download/冬季/VX-238.mp4",
    },
    {
      ...structuredClone(draft),
      id: "third",
      relativePath: "Download/春季/VX-239.mp4",
    },
  ];
  rows[1].fields.identifier = "VX-238";
  rows[1].fields.sourceNames = {
    actors: ["林夏"],
    directors: [],
    series: [],
    studios: ["北方影业", "山海制片厂"],
    tags: [],
  };
  rows[2].fields.identifier = "VX-239";
  rows[2].fields.franchiseIds = ["s1", "s2"];
  rows[2].series = ["山野四季", "雪山日记"];
  fixtures.set("/api/imports", { ...pageOf(rows), groups: [] });
  const writes = [],
    reviewed = [];
  for (const row of rows) {
    const path = "/api/imports/" + row.id;
    fixtures.set(path, (route) => {
      const body = route.request().postDataJSON();
      writes.push(body);
      row.fields = body.fields;
      row.revision++;
      if (row.id === "third") row.series = ["雪山日记"];
      return route.fulfill({ json: row });
    });
    fixtures.set(path + "/review", (route) => {
      reviewed.push([row.id, route.request().postDataJSON().expectedRevision]);
      if (reviewed.length === 2)
        return route.fulfill({
          status: 400,
          json: { message: "标签已停用，请检查关联。" },
        });
      row.reviewed = true;
      row.revision++;
      return route.fulfill({ json: row });
    });
  }
  const p = await openPage(t, batchPath, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  await setAdminAppearance(p, "深色");
  await p.getByRole("checkbox", { name: "选择当前页可操作草稿" }).check();
  await captureUi(p, "queue-with-conflicts");
  const conflict = p.getByRole("row").filter({ hasText: "VX-238" });
  const resolve = conflict.getByRole("button", { name: "选择片商" });
  const picker = p.getByRole("dialog", { name: "选择片商", exact: true });
  // The focus tooltip wraps close to the right edge while the button is pressed.
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.setViewportSize({ width: 390, height: 780 });
  await p.getByRole("button", { name: "打开侧栏" }).waitFor();
  await resolve.scrollIntoViewIfNeeded();
  await resolve.click();
  await picker.getByText("VX-238 · Download/冬季/VX-238.mp4").waitFor();
  await picker.getByRole("button", { name: "取消" }).click();
  await resolve.and(p.locator(":focus")).waitFor();
  assert.equal(writes.length, 0);
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.getByRole("button", { name: "批量核对", exact: true }).click();
  const modal = p.getByRole("dialog", { name: /核对所选/ });
  const issues = modal.getByRole("region", { name: "核对前需修正" });
  const confirm = modal.getByRole("button", { name: "确认所选草稿" });
  await issues.getByText(/有 2 条草稿需要修正/).waitFor();
  assert.ok(await confirm.isDisabled());
  const studio = issues
    .getByRole("listitem")
    .filter({ hasText: "冬季" })
    .getByRole("button", { name: "选择片商" });
  await captureIntakeDialog(modal, "queue-review-issues");
  await studio.click();
  const apply = picker.getByRole("button", { name: "保存草稿" });
  await picker.getByRole("radio", { name: "北方影业" }).waitFor();
  assert.equal(await picker.getByRole("radio", { checked: true }).count(), 0);
  assert.ok(await apply.isDisabled());
  await picker.getByRole("radio", { name: "北方影业" }).check();
  await p.keyboard.press("Escape");
  await studio.and(p.locator(":focus")).waitFor();
  assert.equal(writes.length, 0);
  await studio.click();
  await picker.getByRole("radio", { name: "山海制片厂" }).check();
  await captureIntakeDialog(picker, "queue-select-studio");
  await apply.click();
  await issues.getByText(/有 1 条草稿需要修正/).waitFor();
  assert.deepEqual(writes[0].fields.sourceNames.studios, ["山海制片厂"]);
  assert.deepEqual(writes[0].fields.sourceNames.actors, ["林夏"]);
  assert.deepEqual(writes[0].fields.studioIds, []);
  await p.setViewportSize({ width: 390, height: 680 });
  await issues.getByRole("button", { name: "选择系列" }).click();
  const series = p.getByRole("dialog", { name: "选择系列", exact: true });
  await series.getByRole("radio", { name: "雪山日记" }).check();
  await series.getByRole("button", { name: "保存草稿" }).click();
  await issues.waitFor({ state: "hidden" });
  assert.equal(reviewed.length, 0);
  assert.deepEqual(writes[1].fields.franchiseIds, ["s2"]);
  assert.ok(await confirm.isEnabled());
  await confirm.click();
  await modal
    .getByRole("alert")
    .filter({ hasText: "VX-238" })
    .filter({ hasText: "冬季" })
    .filter({ hasText: "标签已停用" })
    .waitFor();
  assert.equal(await modal.getByRole("article").count(), 2);
  await modal.getByRole("button", { name: "定位草稿" }).click();
  await modal
    .getByRole("article")
    .filter({ hasText: "VX-238" })
    .and(p.locator(":focus"))
    .waitFor();
  await confirm.click();
  await modal.waitFor({ state: "hidden" });
  assert.deepEqual(reviewed, [
    [draft.id, 3],
    ["second", 4],
    ["second", 4],
    ["third", 4],
  ]);
  assert.equal(await p.getByRole("checkbox", { checked: true }).count(), 4);
});

test("核对时先补主编号，遇到并发修改后重新核对最新片商", async (t) => {
  const { fixtures, draft, path } = draftEditorFixture();
  draft.fields.identifier = null;
  draft.fields.sourceNames = {
    actors: [],
    directors: [],
    studios: ["北方影业", "山海制片厂"],
    series: [],
    tags: [],
  };
  const saves = [],
    checks = [];
  fixtures.set(path, (route) => {
    if (route.request().method() === "PUT") {
      const { fields, expectedRevision } = route.request().postDataJSON();
      saves.push(expectedRevision);
      draft.revision++;
      draft.fields = fields;
    }
    return route.fulfill({ json: draft });
  });
  fixtures.set(path + "/review", (route) => {
    checks.push(route.request().postDataJSON().expectedRevision);
    draft.revision++;
    if (checks.length === 1) {
      draft.fields.sourceNames.studios = ["南山影业", "西海影业"];
      return route.fulfill({
        status: 409,
        json: { code: "REVISION_CONFLICT", message: "草稿已更新" },
      });
    }
    draft.reviewed = true;
    return route.fulfill({ json: draft });
  });
  const p = await openPage(t, batchPath, { fixtures });
  await p.getByRole("checkbox", { name: "选择云海之上" }).check();
  await p.getByRole("button", { name: "核对确认", exact: true }).click();
  const review = p.getByRole("dialog", { name: "核对当前草稿" });
  const single = review.getByRole("button", { name: "确认这份资料" });
  assert.ok(await single.isDisabled());
  await review.getByRole("button", { name: "补充编号" }).click();
  const edit = p.getByRole("dialog", { name: "快捷编辑 · 基本资料" });
  const code = edit.getByLabel("主编号 / 番号");
  await code.and(p.locator(":focus")).waitFor();
  await code.fill("VX-777");
  await edit.getByRole("button", { name: "保存草稿" }).click();
  async function resolve(parent, name) {
    await parent.getByRole("button", { name: "选择片商" }).click();
    const picker = p.getByRole("dialog", { name: "选择片商" });
    await picker.getByRole("radio", { name }).check();
    await picker.getByRole("button", { name: "保存草稿" }).click();
    await picker.waitFor({ state: "hidden" });
  }
  await resolve(review, "北方影业");
  assert.ok(await single.isEnabled());
  await review.getByRole("button", { name: "返回", exact: true }).click();
  await p.getByRole("button", { name: "批量核对", exact: true }).click();
  const batch = p.getByRole("dialog", { name: /核对所选/ });
  const confirm = batch.getByRole("button", { name: "确认所选草稿" });
  await confirm.click();
  await batch.getByRole("alert").filter({ hasText: "重新读取" }).waitFor();
  assert.ok(await confirm.isDisabled());
  await resolve(batch, "南山影业");
  await confirm.click();
  await batch.waitFor({ state: "hidden" });
  assert.deepEqual(saves, [3, 4, 6]);
  assert.deepEqual(checks, [5, 7]);
  assert.deepEqual(draft.fields.sourceNames.studios, ["南山影业"]);
  assert.equal(draft.fields.identifier, "VX-777");
});

test("录入单条核对用共享草稿预览和固定页脚，返回不提交，窄屏仍可确认", async (t) => {
  const { fixtures, draft, path } = draftEditorFixture();
  draft.fields.supportsChinese = null;
  draft.fields.actorIds = ["actor-1"];
  draft.actors = ["林夏"];
  draft.fields.sourceNames = {
    actors: ["周远", "叶晴"],
    directors: [],
    series: ["山间四季"],
    tags: [],
    studios: ["北方影业"],
  };
  draft.move = {
    state: "planned",
    target: "影片盘 · 纪录片",
    selection: { target: "films", dir: "自然/山川" },
    directory: "纪录片/自然/山川/VX-237.mp4",
    source: draft.relativePath,
  };
  const writes = [];
  fixtures.set(path + "/review", (route) => {
    writes.push(route.request().postDataJSON());
    draft.reviewed = true;
    return route.fulfill({ json: draft });
  });
  const p = await openPage(t, batchPath, { fixtures });
  await setAdminAppearance(p, "浅色", "珊瑚");
  const review = p.getByRole("button", { name: "核对确认", exact: true });
  const modal = p.getByRole("dialog", { name: "核对当前草稿" });
  await review.click();
  await assertOverlayGlass(modal.locator(".glass-dialog-container"), "浅色");
  const footer = modal.locator(".glass-dialog-footer");
  const confirm = footer.getByRole("button", { name: "确认这份资料" });
  await confirm.waitFor();
  await modal.getByText("林夏、周远、叶晴", { exact: true }).waitFor();
  await modal
    .getByText("影片盘 · 纪录片 / 自然/山川 / VX-237.mp4", { exact: true })
    .waitFor();
  await modal.getByText("发行日期、导演、标签", { exact: true }).waitFor();
  await modal.getByText("中文支持", { exact: true }).waitFor();
  assert.equal(
    await modal.getByRole("link", { name: "完整编辑" }).getAttribute("href"),
    "#draft/" + draft.id,
  );
  const cover = modal.getByRole("button", { name: "放大云海之上的封面" });
  await assertGlassLayer(modal.locator(".glass-card"));
  await captureIntakeDialog(modal, "draft-review-queue");
  await cover.click();
  const preview = p.getByRole("dialog", { name: "封面预览 · 云海之上" });
  await preview.getByRole("img").waitFor();
  await p.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });
  await cover.and(p.locator(":focus")).waitFor();
  await footer.getByRole("button", { name: "返回", exact: true }).click();
  await review.and(p.locator(":focus")).waitFor();
  assert.deepEqual(writes, []);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await setAdminAppearance(p, "深色");
  await review.click();
  await assertOverlayGlass(modal.locator(".glass-dialog-container"));
  await p.setViewportSize({ width: 390, height: 844 });
  await captureIntakeDialog(modal, "draft-review-mobile");
  await p.setViewportSize({ width: 320, height: 480 });
  const body = modal.locator(".glass-dialog-body");
  assert.ok(
    await body.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth && el.scrollHeight > el.clientHeight,
    ),
  );
  const bounds = await footer.boundingBox();
  assert.ok(
    bounds.x >= 0 &&
      bounds.x + bounds.width <= 320 &&
      bounds.y + bounds.height <= 480,
    JSON.stringify(bounds),
  );
  await body.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  assert.deepEqual(await footer.boundingBox(), bounds);
  await confirm.click();
  await p.getByText("已人工确认，可以手动发布。").waitFor();
  assert.deepEqual(writes, [{ expectedRevision: 3 }]);
});

test("草稿系列先选定一个来源，手选系列跨页替换，取消不改草稿", async (t) => {
  const { draft, fixtures, path } = draftEditorFixture();
  draft.fields.sourceNames = {
    actors: ["林夏"],
    directors: [],
    series: ["山间四季", "北境之旅"],
    tags: [],
    studios: [],
  };
  draft.lookup.candidate.series = ["山间四季", "北境之旅"];
  const writes = [];
  fixtures.set(path, (route) => {
    if (route.request().method() === "PUT") {
      const { fields } = route.request().postDataJSON();
      writes.push(fields);
      draft.fields = fields;
      draft.series = fields.franchiseIds.length ? ["远方的家"] : [];
      draft.revision++;
    }
    return route.fulfill({ json: draft });
  });
  const names = [
    "雪山日记",
    "蓝色星球",
    "云端漫步",
    "灯塔纪事",
    "追光者",
    "山川与河流",
    "地球脉动",
    "荒野探险",
    "风的旅程",
    "春天的故事",
    "海岸线",
    "破晓",
    "极地之光",
    "西行记",
    "生命之歌",
    "源头",
    "远方的家",
  ];
  fixtures.set("/api/franchises", (route) => {
    const page = Number(
      new URL(route.request().url()).searchParams.get("page"),
    );
    const items = names.map((name, i) => ({
      id: "franchise-" + i,
      name,
      categoryName: "电影",
    }));
    return route.fulfill({
      json: {
        items: items.slice((page - 1) * 16, page * 16),
        page,
        pageSize: 16,
        total: items.length,
      },
    });
  });
  const p = await openPage(t, "/manage/#draft/" + draft.id, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  await p.getByLabel("作品标题").waitFor();
  await setAdminAppearance(p, "浅色", "翡翠");
  const open = p.getByRole("button", { name: "添加系列", exact: true });
  await p.getByRole("button", { name: "核对并确认" }).click();
  await open.and(p.locator(":focus")).waitFor();
  assert.equal(writes.length, 0);
  const picker = p.getByRole("dialog", { name: "添加系列" });
  const confirm = picker.getByRole("button", { name: "确认选择" });
  const save = p.getByRole("button", { name: "保存草稿", exact: true });
  await open.click();
  assert.ok(await confirm.isDisabled());
  assert.equal(await picker.getByRole("checkbox").count(), 0);
  await picker.getByRole("radio", { name: /北境之旅/ }).check();
  await picker.getByRole("radio", { name: /雪山日记/ }).waitFor();
  await captureUi(picker, "series-source");
  await confirm.click();
  assert.equal(writes.length, 0);
  await save.click();
  await p.getByText("已保存草稿", { exact: true }).waitFor();
  assert.deepEqual(writes[0].franchiseIds, []);
  assert.deepEqual(writes[0].sourceNames.series, ["北境之旅"]);
  await open.click();
  assert.ok(await picker.getByRole("radio", { name: /北境之旅/ }).isChecked());
  await picker.getByRole("radio", { name: /雪山日记/ }).check();
  await picker.getByRole("button", { name: "下一页" }).click();
  await picker.getByRole("button", { name: "取消选择 雪山日记" }).waitFor();
  await picker.getByRole("radio", { name: /远方的家/ }).check();
  assert.equal(await picker.getByRole("radio", { checked: true }).count(), 1);
  await confirm.click();
  await open.click();
  await picker.getByRole("radio", { name: /灯塔纪事/ }).check();
  await p.keyboard.press("Escape");
  await picker.waitFor({ state: "hidden" });
  await p.getByRole("button", { name: "移除 远方的家" }).waitFor();
  await p.getByRole("button", { name: "核对并确认" }).click();
  const review = p.getByRole("dialog", { name: "核对当前草稿" });
  await review.getByText("远方的家", { exact: true }).waitFor();
  assert.equal(await review.getByText("北境之旅").count(), 0);
  await review.getByRole("button", { name: "返回编辑" }).click();
  assert.equal(writes.length, 1);
  await save.click();
  await p.getByText("已保存草稿", { exact: true }).waitFor();
  assert.deepEqual(writes[1].franchiseIds, ["franchise-16"]);
  assert.deepEqual(writes[1].sourceNames.series, []);
  assert.deepEqual(writes[1].sourceNames.actors, ["林夏"]);
  await jumpToEditorSection(p, "来源核对");
  assert.ok(await p.getByRole("checkbox", { name: "采用系列" }).isDisabled());
});

test("编辑影片不自动修改历史系列和片商，确认单选时替换，允许清空", async (t) => {
  const fixtures = new Map(responses);
  const choices = ["初夏", "晚秋", "冬日"].map((name, i) => ({
    id: "id-" + i,
    name,
    categoryName: "电影",
  }));
  const current = {
    ...film,
    releaseDate: "2024-01-20",
    categoryId: "film",
    revision: 2,
    franchises: choices.slice(0, 2),
    studioIds: ["north", "south"],
  };
  const writes = [];
  fixtures.set("/api/categories", [{ id: "film", name: "电影" }]);
  fixtures.set("/api/franchises", pageOf(choices));
  fixtures.set(
    "/api/dictionary/choices",
    pageOf([
      { id: "north", name: "北方影业" },
      { id: "south", name: "南方影业" },
    ]),
  );
  fixtures.set("/api/media/" + film.id, (route) => {
    if (route.request().method() === "PATCH") {
      const change = route.request().postDataJSON();
      writes.push(change);
      if (change.franchiseIds)
        current.franchises = choices.filter((item) =>
          change.franchiseIds.includes(item.id),
        );
      if (change.studioIds) current.studioIds = change.studioIds;
      current.title = change.title ?? current.title;
      current.revision++;
    }
    return route.fulfill({ json: current });
  });
  const p = await openPage(t, "/manage/#media/" + film.id, {
    fixtures,
    viewport: { width: 390, height: 780 },
  });
  const open = p.getByRole("button", { name: "添加系列", exact: true });
  const picker = p.getByRole("dialog", { name: "添加系列" });
  const confirm = picker.getByRole("button", { name: "确认选择" });
  const save = async () => {
    await p.getByRole("button", { name: "保存资料", exact: true }).click();
    await p.getByText("已保存", { exact: true }).waitFor({ state: "attached" });
  };
  await p.locator("#film-title").fill("四季");
  await save();
  assert.ok(!("franchiseIds" in writes[0]));
  assert.ok(!("studioIds" in writes[0]));
  await jumpToEditorSection(p, "归类与关联");
  await open.click();
  assert.ok(await confirm.isDisabled());
  await picker.getByRole("radio", { name: /冬日/ }).check();
  await picker.getByRole("radio", { name: /晚秋/ }).check();
  assert.equal(await picker.getByRole("radio", { checked: true }).count(), 1);
  await captureUi(picker, "series-mobile");
  await confirm.click();
  await save();
  assert.deepEqual(writes[1].franchiseIds, ["id-1"]);
  await open.click();
  assert.ok(await picker.getByRole("radio", { name: /晚秋/ }).isChecked());
  assert.ok(await confirm.isDisabled());
  await picker.getByRole("button", { name: "取消选择 晚秋" }).click();
  await confirm.click();
  await save();
  assert.deepEqual(writes[2].franchiseIds, []);
  const addStudio = p.getByRole("button", { name: "添加片商" });
  const studios = p.getByRole("dialog", { name: "添加片商" });
  const apply = studios.getByRole("button", { name: "确认选择" });
  await addStudio.click();
  await studios.getByText("已选 2 项").waitFor();
  assert.ok(await apply.isDisabled());
  await studios.getByRole("button", { name: "取消选择 北方影业" }).click();
  assert.ok(await studios.getByRole("radio", { name: "南方影业" }).isChecked());
  await apply.click();
  await save();
  assert.deepEqual(writes[3].studioIds, ["south"]);
  await addStudio.click();
  await studios.getByRole("button", { name: "取消选择 南方影业" }).click();
  await apply.click();
  await save();
  assert.deepEqual(writes[4].studioIds, []);
});

test("草稿标签同时回显来源和库内已选，同名只匹配主分类，保存保留来源", async (t) => {
  const { draft, fixtures, path } = draftEditorFixture();
  draft.fields.tagIds = ["cloud"];
  draft.fields.sourceNames = {
    actors: [],
    directors: [],
    series: [],
    tags: ["山峰", "自然", "旅行"],
    studios: ["云海影业"],
  };
  const tags = [
    { id: "peak", name: "山峰" },
    { id: "cloud", name: "云海" },
    { id: "wild", name: "野外" },
    { id: "other", name: "山峰", categoryId: "series" },
    { id: "trip", name: "旅行", detail: "类型" },
    { id: "travel", name: "旅行", detail: "主题" },
  ].map((item) => ({
    kind: "tag",
    categoryId: "film",
    isVisible: true,
    detail: "景观",
    ...item,
  }));
  fixtures.set("/api/dictionary", tags);
  fixtures.set("/api/dictionary/choices", pageOf(tags));
  const writes = [];
  fixtures.set(path, (route) => {
    if (route.request().method() === "PUT") {
      draft.fields = route.request().postDataJSON().fields;
      writes.push(draft.fields);
      draft.revision++;
    }
    return route.fulfill({ json: draft });
  });
  const p = await openPage(t, "/manage/#draft/" + draft.id, { fixtures });
  await p.getByLabel("作品标题").waitFor();
  await setAdminAppearance(p, "浅色");
  await jumpToEditorSection(p, "归类与关联");
  const row = p.locator('.meta-property[data-kind="tags"]');
  const button = (name) => p.getByRole("button", { name, exact: true });
  await button("移除 云海").waitFor();
  assert.equal(await row.locator(".meta-label small").innerText(), "4");
  assert.equal(
    await row.locator('.editor-options .glass-tag[data-tone="accent"]').count(),
    4,
  );
  await captureUi(p.locator(".meta-properties"), "draft-taxonomy");
  await button("添加标签").click();
  const picker = p.getByRole("dialog", { name: "添加标签" });
  await picker.getByText("已选 4 项").waitFor();
  assert.equal(await button("山峰").getAttribute("aria-pressed"), "true");
  assert.equal(await button("自然").getAttribute("aria-pressed"), "true");
  assert.equal(await button("云海").getAttribute("aria-pressed"), "true");
  assert.equal(
    await picker
      .locator('.picker-results [aria-pressed="true"]')
      .filter({ hasText: "旅行" })
      .count(),
    1,
  );
  await captureUi(picker, "draft-tag-selection");
  await button("山峰").click();
  await picker.getByText("已选 3 项").waitFor();
  await button("山峰").click();
  assert.ok(await button("确认选择").isDisabled());
  await picker
    .getByRole("radiogroup", { name: "标签分类" })
    .getByText("剧集")
    .click();
  assert.equal(await button("山峰").getAttribute("aria-pressed"), "false");
  await button("取消选择 自然").click();
  await p.keyboard.press("Escape");
  await button("移除 自然").waitFor();
  await button("添加标签").click();
  await button("取消选择 自然").click();
  await button("云海").click();
  await button("野外").click();
  await button("确认选择").click();
  await button("移除 旅行").click();
  assert.equal(await row.locator(".meta-label small").innerText(), "2");
  assert.equal(writes.length, 0);
  await button("保存草稿").click();
  await p.getByText("已保存草稿", { exact: true }).waitFor();
  assert.deepEqual(writes[0].tagIds, ["wild"]);
  assert.deepEqual(writes[0].sourceNames.tags, ["山峰"]);
  assert.deepEqual(writes[0].sourceNames.studios, ["云海影业"]);
  await p.reload();
  await button("添加标签").click();
  await picker.getByText("已选 2 项").waitFor();
  await button("取消选择 山峰").click();
  await button("野外").click();
  await button("确认选择").click();
  await button("保存草稿").click();
  await p.getByText("已保存草稿", { exact: true }).waitFor();
  assert.deepEqual(writes[1].tagIds, []);
  assert.deepEqual(writes[1].sourceNames.tags, []);
});

test("草稿片商分组回显，来源和资料库单选替换，可取消和清空", async (t) => {
  const { draft, fixtures, path } = draftEditorFixture();
  draft.fields.sourceNames = {
    actors: ["周晨"],
    directors: [],
    series: [],
    tags: [],
    studios: ["云海影业", "青山影业"],
  };
  draft.lookup.candidate.studios = ["云海影业", "青山影业"];
  const choices = [
    { id: "coast", name: "蓝岸影业" },
    { id: "light", name: "晨光影业" },
  ];
  fixtures.set("/api/dictionary/choices", pageOf(choices));
  const writes = [];
  fixtures.set(path, (route) => {
    if (route.request().method() === "PUT") {
      draft.fields = route.request().postDataJSON().fields;
      writes.push(draft.fields);
      draft.revision++;
    }
    return route.fulfill({ json: draft });
  });
  const p = await openPage(t, "/manage/#draft/" + draft.id, {
    fixtures,
    viewport: { width: 390, height: 844 },
  });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const open = button("添加片商");
  await button("核对并确认").click();
  await open.and(p.locator(":focus")).waitFor();
  const candidates = p.getByRole("list", { name: "来源候选片商" });
  assert.equal(await candidates.getByRole("img").count(), 2);
  await open.click();
  const picker = p.getByRole("dialog", { name: "添加片商" });
  const apply = button("确认选择");
  const radio = (name) => picker.getByRole("radio", { name: new RegExp(name) });
  await radio("蓝岸影业").waitFor();
  assert.equal(await picker.getByRole("checkbox").count(), 0);
  assert.ok(await apply.isDisabled());
  await radio("青山影业").check();
  await apply.click();
  assert.equal(await candidates.getByRole("img").count(), 1);
  await open.click();
  assert.ok(await radio("青山影业").isChecked());
  await radio("蓝岸影业").check();
  await radio("晨光影业").check();
  assert.equal(await picker.getByRole("radio", { checked: true }).count(), 1);
  await captureUi(picker, "studio-mobile");
  await button("取消").click();
  await candidates.getByRole("img", { name: "青山影业" }).waitFor();
  await open.click();
  await radio("蓝岸影业").check();
  await apply.click();
  const picked = p.getByRole("list", { name: "已选片商" });
  await picked.getByRole("button", { name: "移除 蓝岸影业" }).waitFor();
  assert.equal(
    await picked.locator("[draggable=true],.credit-drag").count(),
    0,
  );
  assert.equal(await candidates.count(), 0);
  assert.equal(writes.length, 0);
  await button("保存草稿").click();
  await p
    .getByText("已保存草稿", { exact: true })
    .waitFor({ state: "attached" });
  assert.deepEqual(writes[0].studioIds, ["coast"]);
  assert.deepEqual(writes[0].sourceNames.studios, []);
  assert.deepEqual(writes[0].sourceNames.actors, ["周晨"]);
  assert.ok(await p.getByRole("checkbox", { name: "采用片商" }).isDisabled());
  await open.click();
  assert.ok(await radio("蓝岸影业").isChecked());
  await button("取消选择 蓝岸影业").click();
  await apply.click();
  await button("保存草稿").click();
  await p
    .getByText("已保存草稿", { exact: true })
    .waitFor({ state: "attached" });
  assert.deepEqual(writes[1].studioIds, []);
  assert.ok(await p.getByRole("checkbox", { name: "采用片商" }).isEnabled());
});

test("草稿演职员分组展示来源候选和库内已选，独立移除并只给已选人员排序", async (t) => {
  const { fixtures, draft, path } = draftEditorFixture();
  draft.fields.sourceNames = {
    actors: ["林夏", "陆遥", "周晨"],
    directors: ["陈川"],
    tags: ["雪山"],
    series: [],
    studios: [],
  };
  const cast = [
    { id: "lin", fullName: "林夏", portraitId: "lin" },
    { id: "noah", fullName: "沈安", portraitId: "noah" },
  ];
  fixtures.set("/api/people", pageOf(cast));
  for (const { portraitId } of cast) {
    fixtures.set("/api/art/" + portraitId, (route) =>
      route.fulfill({
        path: "packages/ui-preview/src/glass-ui/art/" + portraitId + ".jpg",
        contentType: "image/jpeg",
      }),
    );
  }
  const writes = [];
  fixtures.set(path, (route) => {
    if (route.request().method() === "PUT") {
      const { fields } = route.request().postDataJSON();
      writes.push(fields);
      draft.fields = fields;
      draft.actors = fields.actorIds.map(
        (id) => cast.find((person) => person.id === id).fullName,
      );
      draft.revision++;
    }
    return route.fulfill({ json: draft });
  });
  const page = await openPage(t, batchPath, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  await page.getByRole("button", { name: "完整编辑", exact: true }).click();
  await page.getByLabel("作品标题").waitFor();
  await setAdminAppearance(page, "浅色", "翡翠");
  await jumpToEditorSection(page, "演职员");
  const credits = page.getByRole("region", { name: "演职员", exact: true });
  const source = credits.getByRole("list", { name: "来源候选演员" });
  const picked = credits.getByRole("list", { name: "已选演员" });
  const director = credits.getByRole("list", { name: "来源候选导演" });
  assert.equal(await source.getByRole("img").count(), 3);
  assert.equal(
    await source.getByRole("img", { name: "陆遥" }).innerText(),
    "陆",
  );
  assert.equal(
    await source.locator('img, [draggable="true"], .credit-drag').count(),
    0,
  );
  assert.equal(await credits.getByText("尚未关联演员").count(), 0);
  assert.equal(await picked.count(), 0);
  await credits.getByRole("button", { name: "添加演员" }).click();
  const picker = page.getByRole("dialog", { name: "添加演员" });
  for (const { fullName } of cast) {
    await picker.getByRole("checkbox", { name: new RegExp(fullName) }).check();
  }
  await picker.getByRole("button", { name: "确认选择" }).click();
  await picker.waitFor({ state: "hidden" });
  assert.equal(await picked.getByRole("img").count(), 2);
  assert.equal(await picked.locator("img").count(), 2);
  assert.equal(await picked.locator('[draggable="true"]').count(), 2);
  await picked
    .locator("img")
    .evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
  const first = await source.getByRole("img").first().boundingBox();
  const second = await picked.getByRole("img").first().boundingBox();
  assert.equal(first.x, second.x);
  assert.equal(first.width, 56);
  assert.equal(first.width, second.width);
  assert.ok(first.y + first.height < second.y);
  await page.mouse.move(0, 0);
  await captureUi(page, "credits-desktop");
  await setAdminAppearance(page, "深色", "翡翠");
  await page.setViewportSize({ width: 390, height: 844 });
  await jumpToEditorSection(page, "演职员");
  await captureUi(page, "credits-phone");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await picked.getByRole("button", { name: "调整沈安顺序" }).press("ArrowUp");
  await source.getByRole("button", { name: "移除候选 林夏" }).click();
  assert.ok(await picked.getByRole("img", { name: "林夏" }).isVisible());
  await director.getByRole("button", { name: "移除候选 陈川" }).click();
  await credits.getByText("尚未关联导演").waitFor();
  assert.equal(writes.length, 0);
  await page.getByRole("button", { name: "保存草稿", exact: true }).click();
  await page.getByText("已保存草稿", { exact: true }).waitFor();
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].actorIds, ["noah", "lin"]);
  assert.deepEqual(writes[0].sourceNames.actors, ["陆遥", "周晨"]);
  assert.deepEqual(writes[0].sourceNames.directors, []);
  assert.deepEqual(writes[0].sourceNames.tags, ["雪山"]);
  await picked.getByRole("button", { name: "移除 沈安" }).click();
  assert.equal(await source.getByRole("img").count(), 2);
  assert.equal(await picked.getByRole("img").count(), 1);
  for (const name of ["陆遥", "周晨"])
    await source.getByRole("button", { name: "移除候选 " + name }).click();
  assert.equal(await source.count(), 0);
  assert.ok(await picked.getByRole("img", { name: "林夏" }).isVisible());
  assert.equal(await credits.getByText("资料库已选").count(), 0);
  assert.equal(writes.length, 1);
});

test("完整草稿批量添加剧照时保留成功项，网关错误可读且可重试", async (t) => {
  const { fixtures, draft, path } = draftEditorFixture();
  draft.fields.stillIds = [];
  const html = { contentType: "text/html", body: "<html>gateway</html>" };
  const replies = [
    { status: 413, ...html },
    { json: { id: "summer" } },
    { status: 502, ...html },
    { status: 400, json: { message: "请选择有效的 JPEG 或 PNG 图片。" } },
    { status: 200, ...html },
    { json: { id: "rain" } },
  ];
  const sizes = [];
  fixtures.set("/api/art", (route) => {
    sizes.push(route.request().postDataBuffer().length);
    return route.fulfill(replies.shift());
  });
  fixtures.set(path, (route) => {
    if (route.request().method() === "PUT") {
      draft.fields = route.request().postDataJSON().fields;
      draft.revision++;
    }
    return route.fulfill({ json: draft });
  });
  const p = await openPage(t, "/manage/#draft/" + draft.id, { fixtures });
  const stills = p.locator("#film-section-stills");
  const picker = stills.locator('input[type="file"]');
  const file = (name, size) => ({
    name: name + ".jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.alloc(size),
  });
  const retry = file("rain", 262125);
  await picker.setInputFiles([
    retry,
    file("summer", 207184),
    file("bad-gateway", 100),
    file("invalid", 100),
    file("no-id", 100),
    file("large", 6 * 1024 * 1024 + 1),
  ]);
  const alert = stills.getByRole("alert");
  await alert.waitFor();
  const error = await alert.innerText();
  assert.match(error, /rain.jpg：.*HTTP 413/);
  assert.match(error, /bad-gateway.jpg：.*HTTP 502/);
  assert.match(error, /invalid.jpg：请选择有效的 JPEG 或 PNG 图片/);
  assert.match(error, /no-id.jpg：.*图片编号/);
  assert.match(error, /large.jpg：图片最多 6 MiB/);
  assert.doesNotMatch(error, /Unexpected token|<html>|summer.jpg/);
  assert.equal(await stills.locator(".editor-still-grid > li").count(), 1);
  await picker.setInputFiles(retry);
  await stills.getByRole("button", { name: "预览第 2 张剧照" }).waitFor();
  assert.equal(await alert.count(), 0);
  assert.deepEqual(sizes, [262125, 207184, 100, 100, 100, 262125]);
  const bar = p.getByRole("group", { name: "草稿操作" });
  await bar.getByRole("button", { name: "保存草稿" }).click();
  await bar.getByText("已保存草稿").waitFor();
  assert.deepEqual(draft.fields.stillIds, ["summer", "rain"]);
});

test("完整草稿在版本与文件设置整理目标，回显修改后保留未保存资料并核对最新版本", async (t) => {
  const { fixtures, draft, path } = draftEditorFixture();
  draft.needsTarget = true;
  const storage = {
    inbox: "Download",
    targets: [
      { key: "local", label: "本机资料" },
      { key: "films", label: "影片盘 · 纪录片" },
    ],
    entries: [],
    used: 0,
    limit: 50,
  };
  const browse = [];
  const children = [];
  fixtures.set("/api/storage/target-directories", (route) => {
    const { dir, name } = route.request().postDataJSON();
    children.push(name);
    return route.fulfill({ json: { created: true, dir: dir + "/" + name } });
  });
  fixtures.set("/api/storage/browse", (route) => {
    const query = new URL(route.request().url()).searchParams;
    const target = query.get("target");
    const dir = query.get("dir");
    if (!target || query.get("summaryOnly"))
      return route.fulfill({ json: storage });
    browse.push([target, dir]);
    const folders =
      target === "films"
        ? { "": ["自然"], 自然: ["山川", "风景"], "自然/山川": children }
        : {};
    return route.fulfill({
      json: {
        ...storage,
        entries: (folders[dir] ?? []).map((name) => ({
          name,
          folder: true,
          videoCount: 0,
        })),
      },
    });
  });
  const plans = [],
    writes = [];
  fixtures.set("/api/imports/targets", (route) => {
    const { members, ...selection } = route.request().postDataJSON();
    plans.push({ members, selection });
    draft.move = {
      selection,
      target: "影片盘 · 纪录片",
      state: "planned",
      error: null,
      directory: ["纪录片", selection.dir, selection.newFolder, "VX-237.mp4"]
        .filter(Boolean)
        .join("/"),
      source: draft.relativePath,
    };
    draft.needsTarget = false;
    draft.reviewed = false;
    draft.revision++;
    return route.fulfill({ json: { count: 1 } });
  });
  fixtures.set(path, (route) => {
    if (route.request().method() === "PUT") {
      const { fields, expectedRevision } = route.request().postDataJSON();
      writes.push(["save", expectedRevision]);
      draft.fields = fields;
      draft.revision++;
    }
    return route.fulfill({ json: draft });
  });
  fixtures.set(path + "/review", (route) => {
    writes.push(["review", route.request().postDataJSON().expectedRevision]);
    draft.reviewed = true;
    draft.revision++;
    return route.fulfill({ json: draft });
  });
  const p = await openPage(t, "/manage/#draft/" + draft.id, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  const section = p.locator("#film-section-versions");
  const review = p.getByRole("button", { name: "核对并确认" });
  const trigger = section.getByRole("button", { name: "设置整理目标" });
  const change = section.getByRole("button", { name: "更改目标" });
  const dialog = p.getByRole("dialog", { name: "设置整理目标" });
  const save = dialog.getByRole("button", { name: "保存整理目标" });
  const tree = dialog.getByRole("tree", { name: "整理目标目录树" });
  const child = dialog.getByRole("textbox", { name: "子目录名称" });
  const title = p.locator("#film-title");
  await title.fill("云海之上 · 待保存");
  await setAdminAppearance(p, "浅色", "珊瑚");
  await jumpToEditorSection(p, "版本与文件");
  assert.ok(await review.isDisabled());
  await p
    .getByText("请先在「版本与文件」中设置整理目标。", { exact: true })
    .waitFor();
  await captureUi(section, "draft-target-missing");
  await trigger.click();
  await assertOverlayGlass(dialog.locator(".glass-dialog-container"), "浅色");
  await tree
    .getByRole("treeitem", { name: /影片盘 · 纪录片/ })
    .locator(".glass-tree-switcher")
    .click();
  await tree
    .getByRole("treeitem", { name: /自然/ })
    .locator(".glass-tree-switcher")
    .click();
  await tree
    .getByRole("treeitem", { name: /山川/ })
    .getByRole("button", { name: /新建子目录/ })
    .click();
  await child.fill("雪山");
  assert.ok(await save.isDisabled());
  await dialog.getByRole("button", { name: "创建目录" }).click();
  await tree.getByRole("treeitem", { name: /雪山/, selected: true }).waitFor();
  assert.equal(plans.length, 0);
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  const expected = "影片盘 · 纪录片 / 自然/山川/雪山 / VX-237.mp4";
  await section.getByText(expected, { exact: true }).waitFor();
  assert.deepEqual(plans, [
    {
      members: [{ id: draft.id, revision: 3 }],
      selection: { target: "films", dir: "自然/山川/雪山" },
    },
  ]);
  assert.equal(await title.inputValue(), "云海之上 · 待保存");
  assert.deepEqual(writes, []);
  assert.ok(await review.isEnabled());
  await p.getByText("修改未保存", { exact: true }).waitFor();
  await captureUi(section, "draft-target-section");
  await change.click();
  await tree.getByRole("treeitem", { name: /雪山/, selected: true }).waitFor();
  assert.equal(await child.count(), 0);
  assert.ok(await save.isDisabled());
  assert.ok(
    browse.some(([, dir]) => dir === "自然/山川/雪山") &&
      !browse.some(([, dir]) => dir?.includes(".mp4")),
  );
  await captureUi(dialog, "draft-target-edit");
  await tree.getByRole("treeitem", { name: /风景/ }).click();
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  await change.and(p.locator(":focus")).waitFor();
  assert.equal(plans.length, 1);
  await section.getByText(expected, { exact: true }).waitFor();
  await review.click();
  const modal = p.getByRole("dialog", { name: "核对当前草稿" });
  await modal.getByText(expected, { exact: true }).waitFor();
  await modal.getByText(/确认时会先保存当前修改/).waitFor();
  await captureIntakeDialog(modal, "draft-review-editor");
  await modal
    .locator(".glass-dialog-footer")
    .getByRole("button", { name: "确认这份资料" })
    .click();
  await p
    .getByRole("group", { name: "草稿操作" })
    .getByText("已人工确认")
    .waitFor();
  assert.deepEqual(writes, [
    ["save", 4],
    ["review", 5],
  ]);
  assert.equal(draft.fields.title, "云海之上 · 待保存");
  await p.reload();
  await p.setViewportSize({ width: 390, height: 844 });
  await jumpToEditorSection(p, "版本与文件");
  await change.click();
  await tree.getByRole("treeitem", { name: /雪山/, selected: true }).waitFor();
  assert.equal(await child.count(), 0);
  await tree.getByRole("treeitem", { name: /风景/ }).click();
  assert.equal(await child.count(), 0);
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(plans[1], {
    members: [{ id: draft.id, revision: 6 }],
    selection: { target: "films", dir: "自然/风景" },
  });
  await section.getByText("影片盘 · 纪录片 / 自然/风景 / VX-237.mp4").waitFor();
  assert.ok(await review.isEnabled());
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await captureUi(section, "draft-target-mobile");
  await change.click();
  await tree.getByRole("treeitem", { name: /风景/, selected: true }).waitFor();
  assert.ok(await save.isDisabled());
  await p.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(plans.length, 2);

  await p.getByRole("button", { name: /返回录入队列/ }).click();
  await p.getByRole("region", { name: "录入草稿表格" }).waitFor();
  assert.equal(new URL(p.url()).hash, "#ingest/batch/" + testBatchId);
  await p.getByRole("button", { name: "更改目标", exact: true }).click();
  await tree.getByRole("treeitem", { name: /风景/, selected: true }).waitFor();
  assert.ok(await save.isDisabled());
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  assert.equal(plans.length, 2);
});

test("完整草稿从队列进入，分区跳转、错误定位、保存和核对使用当前版本", async (t) => {
  const { fixtures, draft, path } = draftEditorFixture();
  const writes = [];
  let fail = true;
  fixtures.set(path, (route) => {
    if (route.request().method() === "PUT") {
      const { fields, expectedRevision } = route.request().postDataJSON();
      writes.push(["save", expectedRevision]);
      if (fail) {
        fail = false;
        return route.fulfill({
          status: 409,
          json: { message: "草稿版本已变化" },
        });
      }
      draft.fields = fields;
      draft.revision++;
    }
    return route.fulfill({ json: draft });
  });
  fixtures.set(path + "/review", (route) => {
    writes.push(["review", route.request().postDataJSON().expectedRevision]);
    draft.reviewed = true;
    draft.revision++;
    return route.fulfill({ json: draft });
  });
  const p = await openPage(t, batchPath, {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  await p.getByRole("button", { name: "完整编辑", exact: true }).click();
  const nav = p.getByRole("navigation", { name: "影片编辑分区" });
  const jump = async (name) => {
    await nav.getByRole("link", { name, exact: true }).click();
    await nav
      .locator("[aria-current=location]")
      .filter({ hasText: name })
      .waitFor();
  };
  const controls = p.getByRole("group", { name: "草稿操作" });
  const save = controls.getByRole("button", { name: "保存草稿" });
  const confirm = controls.getByRole("button", { name: "核对并确认" });
  const title = p.locator("#film-title");
  await title.waitFor();
  await setAdminAppearance(p, "浅色", "翡翠");
  await p
    .locator(".draft-artwork img")
    .evaluateAll((images) =>
      Promise.all(images.map((image) => image.decode())),
    );
  await captureUi(p, "draft-basic");
  await jump("来源核对");
  assert.equal(new URL(p.url()).hash, "#draft/" + draft.id);
  const bar = await p.locator(".g2-top-bar").boundingBox();
  const menu = await nav.boundingBox();
  assert.ok(menu.y >= bar.y + bar.height && menu.y < bar.y + bar.height + 20);
  const comparison = p.getByRole("table", { name: "来源字段对比" });
  assert.equal(
    await comparison.getByRole("checkbox", { checked: true }).count(),
    2,
  );
  await comparison.getByText("2025-11-10").click();
  assert.ok(
    await comparison
      .getByRole("checkbox", { name: "采用发行日期" })
      .isChecked(),
  );
  await captureUi(p, "draft-compare");
  await jump("基本资料");
  await title.fill("");
  await jump("版本与文件");
  await p.getByText("01:30:51", { exact: true }).waitFor();
  await save.click();
  await p.waitForFunction(() => document.activeElement?.id === "film-title");
  assert.ok((await title.boundingBox()).y > bar.y + bar.height);
  assert.deepEqual(writes, []);
  await title.fill("云海之上 · 春日篇");
  await p.getByRole("button", { name: /返回录入队列/ }).click();
  await p.getByRole("button", { name: "继续编辑" }).click();
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  await p
    .getByRole("complementary", { name: "影片概况" })
    .getByText("云海之上 · 春日篇")
    .waitFor();
  await jump("来源核对");
  assert.ok(
    await comparison
      .getByRole("checkbox", { name: "采用发行日期" })
      .isDisabled(),
  );
  await save.click();
  await controls.getByRole("alert").waitFor();
  await captureUi(p, "draft-error");
  assert.equal(await title.inputValue(), "云海之上 · 春日篇");
  await save.click();
  await controls.getByText("已保存草稿").waitFor();
  await p.locator("#film-notes").fill("待整理");
  await confirm.click();
  const modal = p.getByRole("dialog", { name: "核对当前草稿" });
  await modal.getByText("云海之上 · 春日篇").waitFor();
  await p.waitForFunction(() => {
    const surface = document.querySelector(".glass-dialog-container");
    return (
      surface &&
      getComputedStyle(surface).opacity === "1" &&
      !surface.getAnimations().length
    );
  });
  await captureUi(p, "draft-review");
  await modal.getByRole("button", { name: "返回编辑" }).click();
  assert.deepEqual(writes, [
    ["save", 3],
    ["save", 3],
  ]);
  await confirm.click();
  await modal.getByRole("button", { name: "确认这份资料" }).click();
  await controls.getByText("已人工确认").waitFor();
  assert.ok(await confirm.isDisabled());
  assert.deepEqual(writes, [
    ["save", 3],
    ["save", 3],
    ["save", 4],
    ["review", 5],
  ]);
  assert.equal(draft.fields.notes, "待整理");
  await p.getByRole("button", { name: /返回录入队列/ }).click();
  await p.getByRole("heading", { name: "录入工作台" }).waitFor();
});

test("完整草稿首次读取可原位重试，采用资料仅写入勾选字段", async (t) => {
  const { fixtures, draft, path } = draftEditorFixture();
  const first = Promise.withResolvers();
  fixtures.set(path, async (route) => {
    await first.promise;
    return route.fulfill({ status: 503, json: { message: "草稿暂时不可用" } });
  });
  let applied;
  fixtures.set(path + "/lookup/apply", (route) => {
    applied = route.request().postDataJSON();
    draft.fields.releaseDate = draft.lookup.candidate.releaseDate;
    draft.revision++;
    draft.lookup.appliedFields = applied.fields;
    return route.fulfill({ json: draft });
  });
  const p = await openPage(t, "/manage/#draft/" + draft.id, { fixtures });
  await p.getByRole("status", { name: "正在读取草稿" }).waitFor();
  first.resolve();
  await p.getByRole("alert").waitFor();
  fixtures.set(path, draft);
  await p.getByRole("button", { name: "重新加载" }).click();
  await p.getByRole("link", { name: "来源核对" }).press("Enter");
  await p.keyboard.press("Tab");
  assert.equal(
    await p.evaluate(() => document.activeElement?.textContent),
    "查看来源详情 ↗",
  );
  const table = p.getByRole("table", { name: "来源字段对比" });
  for (const field of ["导演", "标签", "发行日期"])
    await table.getByRole("checkbox", { name: "采用" + field }).press("Space");
  await p.getByRole("button", { name: "采用所选到草稿" }).click();
  await p.getByText("所选字段已写入草稿，等待人工核对。").waitFor();
  assert.deepEqual(applied, {
    lookupId: "source",
    expectedRevision: 3,
    fields: ["releaseDate"],
  });
  assert.equal(
    await p.locator("#film-release-date").inputValue(),
    "2025-11-10",
  );
  assert.equal(await table.getByRole("checkbox", { checked: true }).count(), 0);
});

test("完整草稿窄屏支持分区选择、长片名、缺图和未绑定文件提示", async (t) => {
  const { fixtures, draft } = draftEditorFixture();
  Object.assign(draft.fields, {
    title: "云海之上 · 在雪山之巅寻找一段失落的记忆",
    posterId: null,
    backdropId: null,
  });
  Object.assign(draft, { availability: "unbound", relativePath: "" });
  const p = await openPage(t, "/manage/#draft/" + draft.id, {
    fixtures,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const jump = p.getByRole("combobox", { name: "影片编辑分区" });
  await jump.waitFor();
  const controls = p.getByRole("group", { name: "草稿操作" });
  assert.ok(
    await controls.getByRole("button", { name: "核对并确认" }).isDisabled(),
  );
  await controls.getByText(/请先在「版本与文件」/).waitFor();
  await captureUi(p, "draft-mobile");
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 844 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.ok((await p.locator(".editor-title").boundingBox()).height < 45);
  }
  await jump.press("Enter");
  await p
    .locator(".glass-select-dropdown")
    .getByText("版本与文件", { exact: true })
    .click();
  const binding = p.getByRole("textbox", { name: /媒体目录中的文件/ });
  await binding.waitFor();
  const box = await binding.boundingBox();
  await p.locator(".glass-select-dropdown").waitFor({ state: "hidden" });
  await captureUi(p, "draft-binding");
  const tools = await controls.boundingBox();
  assert.ok(box.y > tools.y + tools.height);
  assert.ok(box.y + box.height < p.viewportSize().height);
  await p.locator("#film-title").fill("未保存内容");
  await p.getByRole("button", { name: /返回录入队列/ }).click();
  await p.getByRole("button", { name: "放弃修改并返回" }).click();
  await p.getByRole("heading", { name: "录入工作台" }).waitFor();
});

test("管理端草稿左侧导航和概览下方操作随侧栏及窗口适配", async (t) => {
  const { fixtures, draft } = draftEditorFixture();
  const page = await openPage(t, "/manage/#draft/" + draft.id, {
    fixtures,
    viewport: { width: 2560, height: 900 },
  });
  const nav = page.getByRole("navigation", { name: "影片编辑分区" });
  const jump = page.getByRole("combobox", { name: "影片编辑分区" });
  const controls = page.getByRole("group", { name: "草稿操作" });
  const aside = page.getByRole("complementary", { name: "影片概况" });
  const form = page.locator(".editor-panels");
  await nav.waitFor();
  async function checkColumns() {
    const menu = await nav.boundingBox();
    const content = await form.boundingBox();
    const summary = await aside.boundingBox();
    const actions = await controls.boundingBox();
    assert.ok(menu.x + menu.width < content.x);
    assert.ok(content.x + content.width < summary.x);
    assert.equal(actions.x, summary.x);
    assert.equal(actions.width, summary.width);
    assert.ok(actions.y >= summary.y + summary.height);
    assert.ok(actions.y + actions.height <= page.viewportSize().height);
    assert.ok(await jump.isHidden());
  }
  async function checkCompact(expected) {
    await jump.waitFor();
    assert.equal((await page.getByRole("main").boundingBox()).x, expected);
    const actions = await controls.boundingBox();
    const content = await form.boundingBox();
    assert.equal(actions.x, content.x);
    assert.equal(actions.width, content.width);
    assert.ok(await nav.isHidden());
    assert.ok(
      await controls.getByRole("button", { name: "保存草稿" }).isVisible(),
    );
  }
  assert.equal(
    (await page.locator(".editor-layout").boundingBox()).width,
    1536,
  );
  await checkColumns();
  await nav.getByRole("link", { name: "封面" }).click();
  await checkColumns();
  const cover = await page.locator("#film-section-cover").boundingBox();
  assert.ok(Math.abs(cover.y - (await nav.boundingBox()).y) < 2);
  await captureUi(page, "draft-cover-wide");
  await page
    .locator("#film-section-stills")
    .evaluate((section) => section.scrollIntoView());
  await nav
    .locator("[aria-current=location]")
    .filter({ hasText: "剧照" })
    .waitFor();
  await page.getByRole("button", { name: "收起侧栏" }).click();
  await checkColumns();
  await page.setViewportSize({ width: 1280, height: 510 });
  await nav.getByRole("link", { name: "基本资料" }).click();
  await checkColumns();
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  await captureUi(page, "draft-short");
  await page.setViewportSize({ width: 710, height: 844 });
  await checkCompact(60);
  await page.getByRole("button", { name: "展开侧栏" }).click();
  await checkCompact(184);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "打开侧栏" }).waitFor();
  await checkCompact(0);
});

test("管理端从头像面板退出，失败可重试，成功返回登录页", async (t) => {
  const fixtures = new Map(responses);
  let attempts = 0;
  fixtures.set("/api/auth/logout", (route) => {
    assert.equal(route.request().method(), "POST");
    attempts++;
    return attempts === 1
      ? route.fulfill({ status: 503, json: { message: "暂时无法退出" } })
      : route.fulfill({ json: { ok: true } });
  });
  const page = await openPage(t, "/manage/#ingest", {
    fixtures,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  await page.getByRole("button", { name: "用户菜单" }).tap();
  const panel = page.getByRole("dialog", { name: "用户菜单" });
  const logout = panel.getByRole("button", { name: "退出登录" });
  await logout.waitFor();
  const box = await panel.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 390);
  await captureUi(page, "admin-user-menu-phone");
  await logout.tap();
  await panel.getByRole("alert").waitFor();
  await logout.tap();
  await page.getByRole("heading", { name: "登录管理端" }).waitFor();
  assert.equal(attempts, 2);
  assert.equal(await panel.count(), 0);
});

test("管理端头像面板切换并保存主题，可返回同环境观看端", async (t) => {
  const page = await openPage(t, "/manage/#media");
  const trigger = page.getByRole("button", { name: "用户菜单", exact: true });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const panel = page.getByRole("dialog", { name: "用户菜单", exact: true });
  await panel.getByText("我的设置", { exact: true }).waitFor();
  await assertGlassMaterial(panel);
  const light = panel.getByRole("radio", { name: "浅色" });
  await light.check();
  await assertGlassMaterial(panel, lightGlassTint);
  const palette = panel.getByRole("group", { name: "主题色" });
  assert.equal(await palette.getByRole("button").count(), 6);
  await palette.getByRole("button", { name: "天青" }).click();
  await page.locator(".catalog-film-card").first().waitFor();
  for (const selector of [".g2-side-menu", ".g2-top-bar"]) {
    await assertGlassMaterial(
      page.locator(selector),
      "color(srgb 0.984314 0.984314 1 / 0.54)",
      "blur(24px) saturate(1.55)",
    );
  }
  await assertGlassMaterial(
    page.locator(".catalog-film-card").first(),
    lightGlassTint,
  );
  const shell = await page.locator(".vx-admin").evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    return {
      scheme: root.colorScheme,
      accent: root.getPropertyValue("--accent").trim(),
    };
  });
  assert.deepEqual(shell, {
    scheme: "light",
    accent: "#255aa7",
  });
  assert.equal(await panel.getByText("我的资料", { exact: true }).count(), 0);
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  assert.ok(
    await trigger.evaluate((button) => button === document.activeElement),
  );

  await page.reload();
  await page.getByRole("button", { name: "添加时间 ↓" }).click();
  const menu = page.getByRole("dialog", { name: "排序方式" });
  await menu.waitFor();
  await assertGlassMaterial(menu, lightGlassTint);
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  await trigger.click();
  assert.ok(await light.isChecked());
  assert.equal(
    await palette
      .getByRole("button", { name: "天青" })
      .getAttribute("aria-pressed"),
    "true",
  );
  const watch = panel.getByRole("link", { name: "进入观看端" });
  assert.equal(await watch.getAttribute("href"), "/");
  await watch.click();
  await page.getByRole("button", { name: "我的", exact: true }).waitFor();
  assert.equal(
    await page.locator("html").getAttribute("data-vx-appearance"),
    "dark",
  );
});

test("两端共用观看端标志和渐变，观看导航随屏宽切换并保留当前位置", async (t) => {
  const viewer = await openPage(t, "/#/library");
  const admin = await openPage(t, "/manage/#media");
  const appearance = async (page, selector, pseudo) => {
    const mark = page.locator(".layout-brand");
    await mark.waitFor();
    const brand = await mark.evaluate((node) => ({
      text: node.textContent,
      mask: getComputedStyle(node.querySelector("span")).maskImage,
    }));
    const background = await page.locator(selector).evaluate((node, pseudo) => {
      const style = getComputedStyle(node, pseudo);
      return [style.backgroundImage, style.backgroundColor];
    }, pseudo);
    return { brand, background };
  };
  const style = await appearance(viewer, ".vx-design", null);
  assert.equal(style.brand.text, "video×");
  assert.match(style.brand.mask, /^url/);
  assert.match(style.background[0], /radial-gradient/);
  assert.deepEqual(await appearance(admin, ".vx-admin", "::before"), style);
  const bar = viewer.locator(".g2-top-bar");
  const nav = viewer.getByRole("navigation", { name: "观看端导航" });
  assert.equal((await bar.boundingBox()).height, 56);
  assert.equal(await nav.locator("[aria-current]").innerText(), "片库");
  await viewer.getByRole("button", { name: "video-x 首页" }).click();
  await nav
    .getByRole("button", { name: "发现" })
    .and(viewer.locator('[aria-current="page"]'))
    .waitFor();
  await nav.getByRole("button", { name: "片库" }).click();
  await viewer.setViewportSize({ width: 320, height: 568 });
  const dock = viewer.getByRole("navigation", { name: "主导航" });
  await dock.waitFor();
  assert.equal(await dock.locator("[aria-current]").innerText(), "片库");
  for (const row of [bar, dock])
    assert.ok(await row.evaluate((n) => n.scrollWidth <= n.clientWidth));
  const avatar = bar.getByRole("button", { name: "我的设置" });
  await avatar.click();
  const menu = viewer.getByRole("dialog", { name: "我的设置" });
  await assertGlassMaterial(menu);
  assert.equal(
    await menu.locator(".glass-appearance-options button").count(),
    6,
  );
  await menu.getByRole("button", { name: "我的资料" }).click();
  await menu.waitFor({ state: "hidden" });
  assert.equal(await dock.locator("[aria-current]").innerText(), "我的");
  await viewer.setViewportSize({ width: 1024, height: 768 });
  await nav.waitFor();
  assert.equal(await nav.locator("[aria-current]").count(), 0);
  assert.equal(
    await nav.evaluate((n) => getComputedStyle(n, "::after").content),
    "none",
  );
});

test("个人中心从历史、收藏和已看影片返回时恢复原按钮和滚动位置", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/browse/facts", {
    ...responses.get("/api/browse/facts"),
    favorites: 8,
    watched: 17,
  });
  const filters = [];
  fixtures.set("/api/media", (route) => {
    filters.push(new URL(route.request().url()).searchParams);
    return route.fulfill({ json: pageOf([film]) });
  });
  const p = await openPage(t, "/#/me", {
    fixtures,
    viewport: { width: 320, height: 480 },
    hasTouch: true,
  });
  const profile = p.getByRole("region", { name: "我的资料" });
  await profile.getByText("17").waitFor();
  assert.equal(
    await profile
      .getByRole("link", { name: "进入管理端" })
      .getAttribute("href"),
    "/manage/",
  );
  for (const [name, route] of [
    [/已喜欢/, "#/collections"],
    [/已看$/, "#/library"],
    ["观看历史", "#/discover/history"],
    ["我的收藏", "#/collections"],
    ["看过的影片", "#/library"],
  ]) {
    const trigger = profile.getByRole("button", { name });
    await trigger.focus();
    await p.locator("main").evaluate((main) => main.scrollTo(0, 80));
    await p.keyboard.press("Enter");
    await p.waitForURL(base + "/" + route);
    if (route === "#/discover/history") {
      await p.getByRole("button", { name: "返回", exact: true }).click();
    } else {
      if (name === "我的收藏")
        await p.getByRole("button", { name: "新建收藏夹" }).waitFor();
      else {
        await p.getByText(film.title, { exact: true }).first().waitFor();
        const key = route === "#/library" ? "watched" : "favorite";
        assert.equal(filters.at(-1).get(key), "true");
      }
      await p.goBack();
    }
    await p.waitForURL(base + "/#/me");
    await profile.locator("button:focus").waitFor();
    assert.ok(await trigger.evaluate((n) => n === document.activeElement));
    assert.equal(await p.locator("main").evaluate((n) => n.scrollTop), 80);
  }
});

test("个人中心在窄屏使用单列，外观选择刷新后保留，桌面并排显示两组设置", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/auth/me", {
    id: "viewer",
    displayName: "长昵称".repeat(10),
  });
  const p = await openPage(t, "/#/me", {
    fixtures,
    viewport: { width: 320, height: 568 },
    hasTouch: true,
  });
  const profile = p.getByRole("region", { name: "我的资料" });
  const watch = profile.getByRole("heading", { name: "观看与收藏" });
  const appearance = profile.getByRole("heading", { name: "外观" });
  await watch.waitFor();
  const entryLine = () =>
    profile
      .locator(".vx-profile-actions .glass-button")
      .nth(1)
      .evaluate((el) => getComputedStyle(el, "::before").borderTopWidth);
  assert.equal(await entryLine(), "1px");
  assert.equal(
    await profile
      .locator(".vx-profile-stats")
      .evaluate((el) => getComputedStyle(el).borderTopWidth),
    "0px",
  );
  assert.ok((await watch.boundingBox()).y < (await appearance.boundingBox()).y);
  assert.ok(
    await p.locator("main").evaluate((m) => m.scrollWidth <= m.clientWidth),
  );
  const colors = profile.getByRole("group", { name: "主题色" });
  assert.equal(await colors.getByRole("button").count(), 6);
  assert.ok(
    await profile
      .locator("button, a")
      .evaluateAll((items) => items.every((item) => item.offsetHeight >= 44)),
  );
  await profile.getByText("浅色", { exact: true }).tap();
  const coral = colors.getByRole("button", { name: "珊瑚" });
  await coral.tap();
  await p.reload();
  await coral.waitFor();
  assert.equal(await coral.getAttribute("aria-pressed"), "true");
  assert.ok(await profile.getByRole("radio", { name: "浅色" }).isChecked());
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.locator(".vx-desktop").waitFor();
  assert.equal(await entryLine(), "0px");
  assert.equal(
    (await watch.boundingBox()).y,
    (await appearance.boundingBox()).y,
  );
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  assert.equal(
    await profile
      .locator(".vx-profile-summary")
      .evaluate((n) => getComputedStyle(n).backdropFilter),
    "none",
  );
});

test("观看偏好按账号保存，连续切换与失败重试保留最后的选择", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/franchises", pageOf([]));
  const saved = {
    theme: "jade",
    appearance: "light",
    actorWorksCover: "poster",
  };
  let account = {
    id: "first",
    displayName: "用户一",
    viewerPreferences: saved,
  };
  const writes = [];
  const first = Promise.withResolvers();
  fixtures.set("/api/auth/me", (route) => route.fulfill({ json: account }));
  fixtures.set("/api/auth/me/viewer-preferences", async (route) => {
    assert.equal(route.request().method(), "PATCH");
    const patch = route.request().postDataJSON();
    writes.push(patch);
    if (writes.length === 1) {
      await first.promise;
      return route.fulfill({ status: 503, json: { message: "保存失败" } });
    }
    Object.assign(saved, patch);
    return route.fulfill({ json: saved });
  });
  const p = await openPage(t, "/#/me", { fixtures });
  const settings = p.getByRole("region", { name: "我的资料" });
  const select = (name) => settings.getByRole("radio", { name, exact: true });
  assert.ok(await select("浅色").isChecked());
  assert.ok(await select("横版封面").isChecked());
  assert.equal(
    await settings
      .getByRole("button", { name: "翡翠" })
      .getAttribute("aria-pressed"),
    "true",
  );
  await select("竖版海报").check();
  await select("深色").check();
  await settings.getByRole("button", { name: "珊瑚" }).click();
  await settings.getByRole("button", { name: "天青" }).click();
  assert.deepEqual(writes, [{ detailCover: "poster" }]);
  first.resolve();
  const warning = p.getByRole("alert").filter({ hasText: "偏好尚未同步" });
  await warning.getByRole("button", { name: "重试" }).click();
  await warning.waitFor({ state: "hidden" });
  await p
    .getByRole("navigation", { name: "观看端导航" })
    .getByRole("button", { name: "片库" })
    .click();
  const toggle = p.getByRole("button", { name: "切换为海报" });
  await Promise.all([
    p.waitForResponse("**/api/auth/me/viewer-preferences"),
    toggle.click(),
  ]);
  await p.getByRole("tab", { name: /系列/ }).click();
  await Promise.all([
    p.waitForResponse("**/api/auth/me/viewer-preferences"),
    toggle.click(),
  ]);
  assert.deepEqual(saved, {
    theme: "azure",
    appearance: "dark",
    actorWorksCover: "poster",
    detailCover: "poster",
    libraryCover: "poster",
    seriesListCover: "poster",
  });
  assert.deepEqual(writes.slice(1), [
    { detailCover: "poster", appearance: "dark", theme: "azure" },
    { libraryCover: "poster" },
    { seriesListCover: "poster" },
  ]);
  // A separate browser has no appearance or list cache.
  const next = await openPage(t, "/#/library", { fixtures });
  await next.getByRole("button", { name: "切换为横图" }).waitFor();
  await next.getByRole("tab", { name: /系列/ }).click();
  await next.getByRole("button", { name: "切换为横图" }).waitFor();
  await next.goto(base + "/#/me");
  assert.ok(await next.getByRole("radio", { name: "竖版海报" }).isChecked());
  assert.equal(
    await next
      .getByRole("region", { name: "我的资料" })
      .getByRole("button", { name: "天青" })
      .getAttribute("aria-pressed"),
    "true",
  );
  account = { id: "second", displayName: "用户二", viewerPreferences: {} };
  await next.reload();
  assert.ok(await next.getByRole("radio", { name: "横版封面" }).isChecked());
  assert.equal(
    await next
      .getByRole("region", { name: "我的资料" })
      .getByRole("button", { name: "玫瑰" })
      .getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(writes.length, 4);
});

test("详情封面与列表独立，横图和海报覆盖影片、系列、收藏夹与特辑", async (t) => {
  const fixtures = new Map(responses);
  const movie = { ...film, backdropId: "wide", posterId: "tall" };
  const series = {
    id: "series",
    name: "晴天",
    coverId: "wide",
    coverIds: ["tall"],
    workCount: 1,
  };
  const folder = {
    id: "folder",
    name: "纪录片单",
    workCount: 2,
    coverIds: ["tall", "wide"],
  };
  fixtures.set("/api/media/" + film.id, movie);
  fixtures.set("/api/media", pageOf([movie]));
  fixtures.set("/api/franchises/series", { record: series, cast: [] });
  fixtures.set("/api/manage/collections/folder", folder);
  fixtures.set("/api/specials/demo", {
    record: {
      id: "demo",
      title: "片场",
      coverId: "wide",
      workCount: 1,
      watchedCount: 0,
    },
    clips: [{ media: movie, people: [], seen: false }],
    startId: film.id,
  });
  for (const [id, width, height] of [
    ["wide", 300, 200],
    ["tall", 200, 300],
  ])
    fixtures.set("/api/art/" + id, (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`,
      }),
    );
  for (const detailCover of ["backdrop", "poster"]) {
    fixtures.set("/api/auth/me", {
      id: "user",
      displayName: "影迷",
      viewerPreferences: {
        detailCover,
        libraryCover: detailCover === "poster" ? "backdrop" : "poster",
      },
    });
    const p = await openPage(t, "/#/library", { fixtures });
    const portrait = detailCover === "poster";
    await p
      .getByRole("button", { name: portrait ? "切换为海报" : "切换为横图" })
      .waitFor();
    for (const [path, selector] of [
      [
        "library/series/series",
        ".work-profile[data-kind=series] .work-profile-art",
      ],
      ["collections/folder", ".work-profile .vx-folder-art"],
      ["library/special/demo", ".special-directory .work-profile-art"],
      ["film/" + film.id, ".detail-poster"],
    ]) {
      await p.goto(base + "/#/" + path);
      if (path.startsWith("library/")) {
        const back = p.getByRole("button", { name: "返回上一页" });
        await back.hover();
        const background = await back.evaluate(async (el) => {
          void getComputedStyle(el).backgroundColor;
          await Promise.all(el.getAnimations().map((a) => a.finished));
          return getComputedStyle(el).backgroundColor;
        });
        assert.equal(background, "rgba(0, 0, 0, 0)");
      }
      const cover = p.locator(selector);
      const img = cover.locator("img").first();
      await img.waitFor();
      if (path === "collections/folder")
        assert.equal(await cover.locator("img").count(), portrait ? 1 : 2);
      else
        assert.equal(
          await img.getAttribute("src"),
          portrait ? "/api/art/tall" : "/api/art/wide",
        );
      for (const width of [1280, 320]) {
        await p.setViewportSize({ width, height: 740 });
        const box = await cover.boundingBox();
        assert.ok(
          box && (portrait ? box.height > box.width : box.width > box.height),
          path,
        );
        const scrollport = p.locator(
          path.startsWith("film/") ? ".film-detail" : ".vx-main",
        );
        assert.ok(
          await scrollport.evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
          path + " " + width,
        );
      }
    }
    assert.equal(
      await p.locator(".detail-scenery img").getAttribute("src"),
      "/api/art/wide",
    );
  }
});

test("个人中心统计失败可重试，退出失败保留账号，换账号不沿用原统计", async (t) => {
  const fixtures = new Map(responses);
  const facts = { ...responses.get("/api/browse/facts"), films: 1286 };
  fixtures.set("/api/browse/facts", (route) =>
    route.fulfill({ status: 503, json: { message: "统计暂时不可用" } }),
  );
  const p = await openPage(t, "/#/me", { fixtures });
  const profile = p.getByRole("region", { name: "我的资料" });
  await profile.getByText("统计暂时不可用").waitFor();
  fixtures.set("/api/browse/facts", facts);
  await profile.getByRole("button", { name: "重试" }).click();
  await profile.getByText("1286").waitFor();
  const pending = Promise.withResolvers();
  fixtures.set("/api/auth/logout", async (route) => {
    await pending.promise;
    return route.fulfill({ status: 503, json: { message: "退出失败" } });
  });
  const logout = profile.getByRole("button", { name: "退出登录" });
  await logout.click();
  await profile
    .getByRole("button", { name: "正在退出…", disabled: true })
    .waitFor();
  pending.resolve();
  await profile.getByRole("alert").getByText("退出失败").waitFor();
  fixtures.set("/api/auth/logout", { ok: true });
  await logout.click();
  const form = p.getByRole("form", { name: "回到你的片库" });
  await form.waitFor();
  fixtures.set("/api/auth/login", {
    profile: { id: "second", username: "second", displayName: "另一位观众" },
    token: null,
  });
  fixtures.set("/api/browse/facts", {
    ...facts,
    films: 0,
    favorites: 0,
    watched: 0,
  });
  await form.getByLabel("账号", { exact: true }).fill("second");
  await form.getByLabel("密码", { exact: true }).fill("test-only");
  await form.getByRole("button", { name: "登录", exact: true }).click();
  await profile.getByRole("heading", { name: "另一位观众" }).waitFor();
  await profile.getByText("0", { exact: true }).first().waitFor();
  assert.equal(await profile.getByText("1286").count(), 0);
});

test("观看端搜索沿用通透面板，左侧展示海报，右侧保留资料和进入箭头", async (t) => {
  const art = (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="26" height="38" />',
    });
  const fixtures = new Map(responses)
    .set(
      "/api/media",
      pageOf([{ ...film, posterId: "poster", backdropId: "backdrop" }]),
    )
    .set("/api/art/poster", art)
    .set("/api/art/backdrop", art)
    .set(
      "/api/people",
      pageOf([{ id: "actor", fullName: "测试演员", workCount: 3 }]),
    )
    .set(
      "/api/franchises",
      pageOf([{ id: "series", name: "测试系列", workCount: 2 }]),
    );
  const page = await openPage(t, "/", {
    fixtures,
    viewport: { width: 1024, height: 800 },
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const trigger = page.getByRole("button", { name: "搜索片库", exact: true });
  await trigger.click();
  const search = page.getByRole("dialog", { name: "搜索片库" });
  const field = search.getByRole("searchbox");
  await field.fill("测试");
  await search.locator('img[src="/api/art/poster"]').waitFor();
  const surface = search.locator(".glass-dialog-container");
  await assertOverlayGlass(surface);
  assert.equal(Math.round((await surface.boundingBox()).y), 96);
  for (const [name, meta] of [
    [film.title, "2026 · 测试"],
    ["测试演员", "3 部作品"],
    ["测试系列", "2 部作品"],
  ]) {
    const hit = search.getByRole("button", { name: new RegExp(name) });
    await hit.waitFor();
    assert.equal(await hit.locator("small").innerText(), meta);
    const [art, title, info, arrow] = await Promise.all(
      [".glass-search-art", "strong", "small", ":scope > svg"].map((sel) =>
        hit.locator(sel).boundingBox(),
      ),
    );
    assert.equal(art.width, 26);
    assert.equal(art.height, 38);
    assert.ok(art.x < title.x && title.x < info.x && info.x < arrow.x);
    assert.ok(Math.abs(title.y - info.y) < 1);
  }
  await search.getByRole("button", { name: "清空搜索" }).click();
  assert.equal(await field.inputValue(), "");
  await field.and(page.locator(":focus")).waitFor();
  await page.keyboard.press("Meta+k");
  await search.waitFor({ state: "hidden" });
  await trigger.and(page.locator(":focus")).waitFor();
});

test("观看端搜索快捷键定位输入框，键盘可选择影片并从详情返回", async (t) => {
  const fixtures = new Map(responses).set("/api/franchises", pageOf([]));
  const viewer = await openPage(t, "/#/library", { fixtures });
  const trigger = viewer.getByRole("button", { name: "搜索片库", exact: true });
  await trigger.waitFor();
  const search = viewer.getByRole("dialog", { name: "搜索片库" });
  await viewer.keyboard.press("Control+k");
  const field = search.getByRole("searchbox");
  await field.and(viewer.locator(":focus")).waitFor();
  await viewer.keyboard.press("Escape");
  await search.waitFor({ state: "hidden" });
  await trigger.and(viewer.locator(":focus")).waitFor();
  await viewer.keyboard.press("/");
  await field.and(viewer.locator(":focus")).waitFor();
  await field.fill(film.title);
  const result = search.getByRole("button", { name: new RegExp(film.title) });
  await result.waitFor();
  await field.press("ArrowDown");
  await result.and(viewer.locator(":focus")).waitFor();
  await viewer.keyboard.press("Enter");
  await search.waitFor({ state: "hidden" });
  const detail = viewer.locator(".film-detail");
  await detail.waitFor();
  await detail.getByRole("button", { name: "片库", exact: true }).click();
  await detail.waitFor({ state: "hidden" });
  await viewer.getByRole("heading", { name: "片库", exact: true }).waitFor();
});

test("桌面我的下悬面板切换主题并链接到同环境管理端", async (t) => {
  const fixtures = new Map(responses).set("/api/franchises", pageOf([]));
  const desktop = await openPage(t, "/", {
    viewport: { width: 740, height: 800 },
    fixtures,
  });
  await desktop.getByRole("button", { name: "我的", exact: true }).click();
  await desktop.getByRole("button", { name: "翡翠", exact: true }).click();
  assert.equal(
    await desktop
      .getByRole("button", { name: "翡翠", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  const settings = desktop.getByRole("dialog", { name: "我的设置" });
  const background = settings.getByRole("radiogroup", { name: "背景模式" });
  const palette = settings.getByRole("group", { name: "主题色" });
  await background.getByRole("radio", { name: "浅色" }).check();
  assert.equal(
    await desktop.locator("html").getAttribute("data-vx-appearance"),
    "light",
  );
  assert.equal(
    await palette
      .getByRole("button", { name: "翡翠", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(
    await settings.evaluate((element) => getComputedStyle(element).colorScheme),
    "light",
  );
  await assertGlassMaterial(
    desktop.locator(".g2-top-bar"),
    "color(srgb 0.984314 0.984314 1 / 0.54)",
    "blur(24px) saturate(1.55)",
  );
  await assertGlassMaterial(settings, lightGlassTint);
  const contrast = await desktop.evaluate(() => {
    const luminance = (channels) =>
      channels.reduce((sum, value, index) => {
        const srgb = value / 255;
        const linear =
          srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
        return sum + linear * [0.2126, 0.7152, 0.0722][index];
      }, 0);
    const channels = (hex) =>
      [1, 3, 5].map((index) =>
        Number.parseInt(hex.slice(index, index + 2), 16),
      );
    const background = channels(
      getComputedStyle(document.documentElement).getPropertyValue("--bg"),
    );
    const buttons = document.querySelectorAll(
      ".g2-account-panel .glass-appearance-options button",
    );
    return Array.from(buttons, (button) => {
      const accent = channels(button.style.getPropertyValue("--swatch"));
      const ratio = (surface) =>
        (luminance(surface) + 0.05) / (luminance(accent) + 0.05);
      const selectedSurface = background.map(
        (value, index) => value * 0.88 + accent[index] * 0.12,
      );
      return Math.min(ratio(selectedSurface), ratio([255, 255, 255]));
    });
  });
  assert.equal(contrast.length, 6);
  assert.ok(
    contrast.every((ratio) => ratio >= 4.5),
    contrast.join(", "),
  );
  await palette.getByRole("button", { name: "天青", exact: true }).click();
  const shortcut = desktop.getByRole("link", { name: "管理端", exact: true });
  await shortcut.waitFor();
  assert.equal(await shortcut.getAttribute("href"), "/manage/");
  assert.ok(
    await desktop
      .locator(".g2-top-bar")
      .evaluate((node) => node.scrollWidth <= node.clientWidth),
  );

  await desktop.keyboard.press("Escape");
  await desktop.getByRole("button", { name: "搜索片库", exact: true }).click();
  const search = desktop.getByRole("dialog", { name: "搜索片库", exact: true });
  await assertOverlayGlass(search.locator(".glass-dialog-container"), "浅色");
  await desktop.keyboard.press("Escape");
  await search.waitFor({ state: "hidden" });

  await desktop.reload();
  await desktop.getByRole("button", { name: "我的", exact: true }).click();
  assert.ok(await background.getByRole("radio", { name: "浅色" }).isChecked());
  assert.equal(
    await palette
      .getByRole("button", { name: "天青", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  await background.getByRole("radio", { name: "深色" }).check();
  assert.equal(
    await desktop.locator("html").getAttribute("data-vx-appearance"),
    "dark",
  );
  assert.equal(
    await palette
      .getByRole("button", { name: "天青", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );

  const mobile = await openPage(t, "/", {
    viewport: { width: 390, height: 844 },
  });
  await mobile
    .getByRole("navigation", { name: "主导航" })
    .getByRole("button", { name: "我的", exact: true })
    .click();
  const mobileAppearance = mobile.getByRole("radiogroup", { name: "背景模式" });
  await mobileAppearance.getByRole("radio", { name: "浅色" }).check();
  assert.equal(
    await mobile.locator("html").getAttribute("data-vx-appearance"),
    "light",
  );
  assert.ok(
    await mobile
      .getByRole("group", { name: "主题色" })
      .evaluate((element) => element.scrollWidth <= element.clientWidth),
  );
  const link = mobile.getByRole("link", { name: "进入管理端", exact: true });
  await link.waitFor();
  assert.equal(await link.getAttribute("href"), "/manage/");
});

test("观看端只在加入弹窗读取全部选项，按影片提交差异并刷新所属收藏夹", async (t) => {
  const fixtures = new Map(responses);
  const options = Array.from({ length: 100 }, (_, i) => ({
    id: "folder-" + i,
    name: "片单 " + (i + 1),
    description: i === 99 ? "公路之旅" : null,
    included: i === 0,
    workCount: 4,
    revision: 2,
    coverIds: [],
  }));
  let reads = 0,
    pages = 0;
  const writes = [];
  fixtures.set("/api/manage/collections", (route) => {
    pages++;
    return route.fulfill({ json: pageOf([]) });
  });
  fixtures.set("/api/media/" + film.id, (route) =>
    route.fulfill({
      json: {
        ...film,
        collections: options
          .filter((f) => f.included)
          .map(({ id, name }) => ({ id, name })),
      },
    }),
  );
  fixtures.set("/api/media/" + film.id + "/collections", (route) => {
    if (route.request().method() === "GET") {
      reads++;
      return route.fulfill({ json: options });
    }
    const body = route.request().postDataJSON();
    writes.push(body);
    for (const change of body.changes)
      options.find((f) => f.id === change.collectionId).included =
        change.included;
    return route.fulfill({
      json: options
        .filter((f) => f.included)
        .map(({ id, name }) => ({ id, name })),
    });
  });
  const p = await openPage(t, "/#/library", { fixtures });
  await p
    .getByRole("button", { name: "查看" + film.title, exact: true })
    .click({ position: { x: 8, y: 8 } });
  const tags = p.locator(".detail-folder-tags");
  await tags.getByText("片单 1", { exact: true }).waitFor();
  assert.equal(reads, 0);
  assert.equal(pages, 0);
  await p.getByRole("button", { name: "收藏夹", exact: true }).click();
  const picker = p.getByRole("dialog", { name: "加入收藏夹" });
  const first = picker.getByRole("checkbox", { name: /^片单 1 / });
  assert.equal(await first.isChecked(), true);
  await first.uncheck();
  await picker.getByRole("searchbox", { name: "搜索收藏夹" }).fill("公路");
  await picker.getByRole("checkbox", { name: /片单 100/ }).check();
  assert.equal(reads, 1);
  await picker.getByRole("button", { name: "保存" }).click();
  await tags.getByText("片单 100", { exact: true }).waitFor();
  assert.deepEqual(writes, [
    {
      changes: [
        { collectionId: "folder-0", included: false, expectedRevision: 2 },
        { collectionId: "folder-99", included: true, expectedRevision: 2 },
      ],
    },
  ]);
  assert.equal(pages, 0);
  assert.equal(reads, 1);
});

test("桌面加入收藏夹的搜索和底栏固定，新建后可回到原选择", async (t) => {
  const fixtures = new Map(responses);
  const folders = Array.from({ length: 48 }, (_, index) => ({
    id: String(index),
    name: "周末片单 " + index,
    workCount: 0,
    included: false,
    revision: 1,
    coverIds: [],
  }));
  const writes = [];
  fixtures.set("/api/media/" + film.id + "/collections", (route) => {
    if (route.request().method() === "PATCH")
      writes.push(route.request().postDataJSON());
    return route.fulfill({ json: folders });
  });
  fixtures.set("/api/collections", (route) => {
    const { name } = route.request().postDataJSON();
    const folder = { ...folders[0], id: "new", name };
    folders.unshift(folder);
    return route.fulfill({ json: folder });
  });
  const p = await openPage(t, "/#/library", {
    fixtures,
    viewport: { width: 1440, height: 900 },
  });
  await p
    .getByRole("button", { name: "查看" + film.title, exact: true })
    .click({ position: { x: 8, y: 8 } });
  const trigger = p.getByRole("button", { name: "收藏夹", exact: true });
  await trigger.click();
  const picker = p.getByRole("dialog", { name: "加入收藏夹" });
  const search = picker.getByRole("searchbox", { name: "搜索收藏夹" });
  await search.and(p.locator(":focus")).waitFor();
  const option = picker.locator('.glass-choice[data-variant="card"]').first();
  await assertGlassMaterial(option, "rgba(255, 255, 255, 0.06)", "none");
  await option.getByRole("checkbox").press("Space");
  assert.match(
    await option.evaluate((el) => getComputedStyle(el).backgroundColor),
    /\/ 0\.14\)$/,
  );
  await option.getByRole("checkbox").press("Space");
  await search.focus();
  const metrics = await picker.evaluate((dialog) => {
    const list = dialog.querySelector(".vx-collector-list");
    const footer = dialog.querySelector(".vx-collector-foot");
    const input = dialog.querySelector("input");
    const offset = () => [
      input.getBoundingClientRect().y,
      footer.getBoundingClientRect().y,
    ];
    const before = offset();
    list.scrollTop = list.scrollHeight;
    return {
      width: dialog.offsetWidth,
      scrolled: list.scrollTop > 0,
      before,
      after: offset(),
    };
  });
  assert.equal(metrics.width, 760);
  await assertOverlayGlass(picker.locator(".glass-dialog-container"));
  await assertOverlayHeading(picker, false);
  assert.equal(metrics.scrolled, true);
  assert.deepEqual(metrics.before, metrics.after);
  await search.fill("周末片单 47");
  const selected = picker.getByRole("checkbox", { name: /周末片单 47/ });
  await selected.check();
  const add = picker.getByRole("button", { name: "新建收藏夹" });
  await add.click();
  const create = p.getByRole("dialog", { name: "新建收藏夹" });
  const name = create.getByRole("textbox", { name: "名称" });
  await name.and(p.locator(":focus")).waitFor();
  assert.equal(await create.evaluate((node) => node.offsetWidth), 480);
  await assertOverlayGlass(create.locator(".glass-dialog-container"));
  await name.fill("   ");
  assert.equal(
    await create.getByRole("button", { name: "创建" }).isDisabled(),
    true,
  );
  await p.keyboard.press("Escape");
  await picker.waitFor();
  assert.equal(await search.inputValue(), "周末片单 47");
  assert.equal(await selected.isChecked(), true);
  await add.click();
  await name.fill("  新片单  ");
  await name.press("Enter");
  await picker.waitFor();
  assert.equal(await selected.isChecked(), true);
  await search.fill("");
  const added = picker.getByRole("checkbox", { name: /新片单/ });
  assert.equal(await added.isChecked(), false);
  assert.equal(folders[0].name, "新片单");
  await picker.getByRole("button", { name: "取消" }).click();
  await trigger.and(p.locator(":focus")).waitFor();
  assert.deepEqual(writes, []);
  await trigger.click();
  assert.equal(await selected.isChecked(), false);
  await picker.getByRole("button", { name: "关闭" }).click();
  await trigger.and(p.locator(":focus")).waitFor();
});

test("观看端收藏夹读取和保存失败保留勾选，冲突后按新版本重试", async (t) => {
  const fixtures = new Map(responses);
  const folder = {
    id: "a",
    name: "短途旅行",
    included: false,
    revision: 1,
    workCount: 1,
    coverIds: [],
  };
  let reads = 0;
  const writes = [];
  let complete;
  fixtures.set("/api/media/" + film.id + "/collections", async (route) => {
    if (route.request().method() === "GET") {
      if (++reads === 1)
        return route.fulfill({
          status: 503,
          json: { message: "暂时无法读取收藏夹" },
        });
      return route.fulfill({ json: [folder] });
    }
    writes.push(route.request().postDataJSON().changes);
    if (writes.length === 1) {
      folder.revision++;
      return route.fulfill({
        status: 409,
        json: { code: "REVISION_CONFLICT", message: "请重新核对收藏夹" },
      });
    }
    await new Promise((resolve) => {
      complete = resolve;
    });
    return route.fulfill({ json: [folder] });
  });
  const p = await openPage(t, "/#/library", {
    fixtures,
    viewport: { width: 320, height: 480 },
    hasTouch: true,
  });
  await p
    .getByRole("button", { name: "查看" + film.title, exact: true })
    .click({ position: { x: 8, y: 8 } });
  const trigger = p.getByRole("button", { name: "收藏夹", exact: true });
  await trigger.click();
  const picker = p.getByRole("dialog", { name: "加入收藏夹" });
  const save = picker.getByRole("button", { name: "保存" });
  await picker.getByText("暂时无法读取收藏夹").waitFor();
  assert.equal(await save.isDisabled(), true);
  await picker.getByRole("button", { name: "重试" }).click();
  await assertOverlayGlass(picker);
  const check = picker.getByRole("checkbox", { name: /短途旅行/ });
  await check.check();
  await save.click();
  await picker.getByText("请重新核对收藏夹").waitFor();
  assert.equal(await check.isChecked(), true);
  assert.ok(
    await picker.evaluate(
      (node) =>
        node.clientWidth === node.scrollWidth &&
        node.getBoundingClientRect().bottom <= innerHeight,
    ),
  );
  await save.click();
  await save.and(p.locator('[aria-busy="true"]')).waitFor();
  await p.keyboard.press("Escape");
  assert.ok(await save.isDisabled());
  assert.ok(await check.isDisabled());
  complete();
  await trigger.and(p.locator(":focus")).waitFor();
  assert.equal(reads, 3);
  assert.deepEqual(
    writes,
    [1, 2].map((expectedRevision) => [
      { collectionId: "a", included: true, expectedRevision },
    ]),
  );
});

test("观看端收藏页窄屏两列，创建失败保留名称，缺图和资料失败可恢复", async (t) => {
  const fixtures = new Map(responses);
  const folders = [
    { id: "one", name: "旅行", workCount: 2, coverIds: ["broken", "road"] },
    {
      id: "two",
      name: "等有空看的长片单".repeat(8),
      workCount: 0,
      coverIds: [],
    },
  ];
  fixtures.set("/api/manage/collections", (route) =>
    route.fulfill({ json: { ...pageOf(folders), pageSize: 48 } }),
  );
  fixtures.set("/api/art/broken", (route) => route.fulfill({ status: 404 }));
  fixtures.set("/api/art/road", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="150" height="100" />',
    }),
  );
  let attempts = 0,
    reads = 0;
  fixtures.set("/api/collections", (route) => {
    if (++attempts === 1)
      return route.fulfill({
        status: 409,
        json: { message: "收藏夹名称重复" },
      });
    const folder = {
      id: "three",
      name: route.request().postDataJSON().name,
      workCount: 0,
      coverIds: [],
    };
    folders.unshift(folder);
    return route.fulfill({ json: folder });
  });
  fixtures.set("/api/manage/collections/three", (route) =>
    ++reads === 1
      ? route.fulfill({ status: 503, json: { message: "稍后再试" } })
      : route.fulfill({ json: { ...folders[0], description: "收藏夹说明" } }),
  );
  const p = await openPage(t, "/#/collections", {
    fixtures,
    viewport: { width: 320, height: 480 },
    hasTouch: true,
  });
  const main = p.getByRole("main");
  const art = main.locator(".vx-folder-art").first();
  await art.locator('img[src="/api/art/road"]').waitFor();
  await art
    .locator('img[src="/api/art/broken"]')
    .waitFor({ state: "detached" });
  assert.ok(
    await art.evaluate(
      (node) => node.firstElementChild.clientWidth === node.clientWidth,
    ),
  );
  assert.ok(
    await main.evaluate((node) => node.clientWidth === node.scrollWidth),
  );
  const boxes = await main
    .locator(".vx-collection")
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().y),
    );
  assert.equal(boxes[0], boxes[1]);
  const add = main.getByRole("button", { name: "新建收藏夹" });
  const centers = await main
    .locator(".vx-collection-bar > *")
    .evaluateAll((nodes) =>
      nodes.map((node) => node.offsetTop + node.offsetHeight / 2),
    );
  assert.equal(centers.length, 2);
  assert.ok(Math.abs(centers[0] - centers[1]) <= 1);
  await add.click();
  const dialog = p.getByRole("dialog", { name: "新建收藏夹" });
  const input = dialog.getByRole("textbox", { name: "名称" });
  await assertOverlayGlass(dialog);
  await input.fill("旅行");
  await input.press("Enter");
  await dialog.getByText("收藏夹名称重复").waitFor();
  assert.equal(await input.inputValue(), "旅行");
  await input.fill("  夏夜  ");
  await dialog.getByRole("button", { name: "创建" }).click();
  await add.and(p.locator(":focus")).waitFor();
  const card = main.getByRole("button", { name: /夏夜/ });
  await card.click();
  await main.getByText("收藏夹资料读取失败。").waitFor();
  await main.getByRole("button", { name: "重试" }).click();
  await main.getByText("收藏夹说明").waitFor();
  await p.goBack();
  await card.and(p.locator(":focus")).waitFor();
  assert.equal(attempts, 2);
});

test("系列列表标题单行省略并在 tooltip 保留完整标题", async (t) => {
  const fixtures = new Map(responses);
  const longName =
    "一个非常非常长的系列名称，用来验证标题只显示一行并且省略号正确出现";
  fixtures.set(
    "/api/franchises",
    pageOf([{ id: "long-series", name: longName, workCount: 3, coverIds: [] }]),
  );
  const p = await openPage(t, "/#/library", { fixtures });
  await p.getByRole("tab", { name: /系列/ }).click();
  const card = p.locator(".vx-series").first();
  await card.waitFor();
  assert.equal(await card.getAttribute("title"), longName);
  const title = card.locator("h3");
  const metrics = await title.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      whiteSpace: style.whiteSpace,
      overflow: style.overflow,
      textOverflow: style.textOverflow,
      height: element.getBoundingClientRect().height,
      lineHeight: Number.parseFloat(style.lineHeight),
      clipped: element.scrollWidth > element.clientWidth,
    };
  });
  assert.equal(metrics.whiteSpace, "nowrap");
  assert.equal(metrics.overflow, "hidden");
  assert.equal(metrics.textOverflow, "ellipsis");
  assert.ok(metrics.clipped);
  assert.ok(metrics.height <= metrics.lineHeight + 1);
});

test("片库筛选后翻页，详情返回恢复卡片、滚动和条件，逐项移除时保留分类", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/categories", [
    { id: "scifi", name: "科幻", isVisible: true },
  ]);
  const queries = [];
  const items = [
    ...catalog,
    ...catalog.map((item) => ({
      ...item,
      id: "extra-" + item.id,
      title: "另一部" + item.title,
    })),
  ];
  fixtures.set("/api/media", (route) => {
    const params = Object.fromEntries(
      new URL(route.request().url()).searchParams,
    );
    if (params.pageSize !== "1") queries.push(params);
    return route.fulfill({
      json: { items, page: Number(params.page ?? 1), pageSize: 48, total: 123 },
    });
  });
  const p = await openPage(t, "/#/library", { fixtures });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const category = p.getByRole("radio", { name: "科幻" });
  await category.waitFor();
  const categories = p.locator(".vx-category-bar .glass-segmented-item");
  const styles = await categories.evaluateAll((items) =>
    items.map((item) => {
      const style = getComputedStyle(item);
      return [style.borderWidth, style.backgroundColor];
    }),
  );
  assert.equal(styles[0][0], "0px");
  assert.notEqual(styles[0][1], styles[1][1]);
  assert.deepEqual(styles[1], ["0px", "rgba(0, 0, 0, 0)"]);
  await category.check();
  await button("筛选").click();
  const dialog = p.getByRole("dialog", { name: "筛选影片" });
  await dialog.getByRole("radio", { name: "未看" }).check();
  await dialog.getByRole("radio", { name: "4 星及以上" }).check();
  assert.equal(queries.at(-1).ratingMin, undefined);
  await dialog.getByRole("button", { name: "查看 123 部影片" }).click();
  await button("筛选 2").waitFor();
  await button("页 2").click();
  await p
    .locator('.glass-pagination [aria-current="page"]')
    .getByText("2", { exact: true })
    .waitFor();
  const main = p.locator("main");
  assert.equal(await main.evaluate((m) => m.scrollTop), 0);
  assert.deepEqual(queries.at(-1), {
    categoryId: "scifi",
    watched: "false",
    ratingMin: "4",
    sort: "createdAt",
    direction: "desc",
    page: "2",
    pageSize: "48",
  });
  const card = button("查看" + film.title);
  await card.focus();
  const top = await main.evaluate((m) => m.scrollTop);
  assert.ok(top > 0);
  await card.press("Enter");
  await p.getByRole("dialog", { name: film.title }).waitFor();
  await p.goBack();
  await card.and(p.locator(":focus")).waitFor();
  assert.equal(await main.evaluate((m) => m.scrollTop), top);
  assert.ok(await category.isChecked());
  assert.equal(await button("页 2").getAttribute("aria-current"), "page");
  await button("移除未看").click();
  await button("筛选 1").waitFor();
  await p
    .locator('.glass-pagination [aria-current="page"]')
    .getByText("1", { exact: true })
    .waitFor();
  assert.equal(queries.at(-1).watched, undefined);
  assert.equal(queries.at(-1).ratingMin, "4");
  await button("清除").click();
  await button("筛选").waitFor();
  assert.ok(await category.isChecked());
  assert.equal(await button("移除4 星及以上").count(), 0);
});

test("片库手机窄屏可以滚动筛选、重置和取消，确认排序后保留筛选", async (t) => {
  const fixtures = new Map(responses);
  const queries = [];
  fixtures.set(
    "/api/categories",
    Array.from({ length: 10 }, (_, i) => ({
      id: String(i),
      name: "分类" + i,
      isVisible: true,
    })),
  );
  fixtures.set("/api/media", (route) => {
    const params = Object.fromEntries(
      new URL(route.request().url()).searchParams,
    );
    if (params.pageSize !== "1") queries.push(params);
    return route.fulfill({ json: pageOf([film]) });
  });
  const p = await openPage(t, "/#/library", {
    fixtures,
    viewport: { width: 320, height: 480 },
    hasTouch: true,
  });
  const filter = p.getByRole("button", { name: "筛选", exact: true });
  await p.getByText("分类9", { exact: true }).tap();
  assert.ok(
    await p.locator("main").evaluate((m) => m.scrollWidth <= m.clientWidth),
  );
  assert.ok(
    await p.locator(".vx-toolbar").evaluate((n) => n.offsetHeight === 44),
  );
  await filter.tap();
  const dialog = p.getByRole("dialog", { name: "筛选影片" });
  await dialog.getByText("5 星及以上", { exact: true }).tap();
  assert.ok(
    await dialog.locator(".vx-filter-content").evaluate((n) => n.scrollTop > 0),
  );
  await dialog.getByRole("button", { name: "重置" }).tap();
  assert.ok(
    !(await dialog.getByRole("radio", { name: "5 星及以上" }).isChecked()),
  );
  await dialog.getByText("未评分", { exact: true }).tap();
  await p.setViewportSize({ width: 900, height: 600 });
  await dialog.waitFor({ state: "hidden" });
  await p.setViewportSize({ width: 320, height: 480 });
  await p.locator(".vx-mobile").waitFor();
  assert.ok(await dialog.isHidden());
  await filter.tap();
  await dialog.getByText("未评分", { exact: true }).tap();
  await dialog.getByRole("button", { name: "关闭" }).tap();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(queries.at(-1).unrated, undefined);
  await filter.tap();
  await dialog.getByText("已喜欢", { exact: true }).tap();
  await dialog.getByRole("button", { name: "查看 1 部影片" }).tap();
  await dialog.waitFor({ state: "hidden" });
  await p.getByRole("button", { name: /添加时间/ }).tap();
  const sort = p.getByRole("dialog", { name: "排序方式" });
  await sort.getByRole("button", { name: "我的评分" }).tap();
  await sort.getByRole("button", { name: "升序 ↑" }).tap();
  await sort.getByRole("button", { name: "确认" }).tap();
  await sort.waitFor({ state: "hidden" });
  assert.deepEqual(queries.at(-1), {
    page: "1",
    pageSize: "48",
    categoryId: "9",
    favorite: "true",
    sort: "rating",
    direction: "asc",
  });
});

test("片库演员筛选显示性别和收藏状态，移除性别后保留已收藏", async (t) => {
  const fixtures = new Map(responses);
  const params = [];
  fixtures.set("/api/people", (route) => {
    params.push(
      Object.fromEntries(new URL(route.request().url()).searchParams),
    );
    return route.fulfill({ json: pageOf([]) });
  });
  const p = await openPage(t, "/#/library", { fixtures });
  await p.getByRole("tab", { name: "演员" }).click();
  await p.getByRole("button", { name: "筛选 1" }).click();
  const panel = p.getByRole("dialog", { name: "筛选演员" });
  assert.ok(await panel.getByRole("radio", { name: "女演员" }).isChecked());
  await panel.getByRole("radio", { name: "男演员" }).check();
  await panel.getByRole("radio", { name: "已收藏" }).check();
  await panel.getByRole("button", { name: "应用条件" }).click();
  await p.getByText("没有符合条件的演员").waitFor();
  assert.equal(params.at(-1).gender, "male");
  await p.getByRole("button", { name: "移除男演员" }).click();
  await p.getByText("没有符合条件的演员").waitFor();
  assert.equal(params.at(-1).gender, undefined);
  assert.equal(params.at(-1).favorite, "true");
  await p.getByRole("button", { name: "清除搜索与筛选" }).click();
  await p.getByText("暂无演员").waitFor();
  assert.equal(params.at(-1).gender, undefined);
  assert.equal(params.at(-1).favorite, undefined);
});

test("片库特辑搜索在标题栏输入和清空，检索时保留分类", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/categories", [
    { id: "feature", name: "花絮", isVisible: true },
  ]);
  const queries = [];
  fixtures.set("/api/specials", (route) => {
    queries.push(
      Object.fromEntries(new URL(route.request().url()).searchParams),
    );
    return route.fulfill({ json: pageOf([]) });
  });
  const p = await openPage(t, "/#/library", { fixtures });
  await p.getByRole("tab", { name: "特辑" }).click();
  await p.getByRole("radio", { name: "花絮" }).check();
  const search = p.getByRole("searchbox", { name: "搜索特辑" });
  await search.fill("幕后");
  await p.getByText("没有符合条件的特辑").waitFor();
  assert.equal(queries.at(-1).q, "幕后");
  assert.equal(queries.at(-1).categoryId, "feature");
  await p.getByRole("button", { name: "清空搜索" }).click();
  assert.equal(await search.inputValue(), "");
  assert.ok(await search.evaluate((e) => e === document.activeElement));
  assert.ok(await p.getByRole("radio", { name: "花絮" }).isChecked());
});

test("观看端下悬排序需要确认，播放列表可加入和移除", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set("/api/franchises", pageOf([]));
  const p = await openPage(t, "/#/library", {
    viewport: { width: 1440, height: 900 },
    fixtures,
  });
  await p.getByRole("heading", { name: "片库", exact: true }).waitFor();
  assert.equal(
    await p
      .getByRole("tab", { name: "影片", exact: true })
      .getAttribute("aria-selected"),
    "true",
  );
  assert.equal(await p.getByRole("tablist").locator("small").count(), 0);

  const category = p.getByRole("radio", { name: "全部", exact: true });
  assert.ok(await category.isChecked());
  const categoryMetrics = await category.evaluate((radio) => {
    const chip = radio.closest(".glass-segmented-item");
    return [chip.offsetHeight, getComputedStyle(chip).backgroundColor];
  });
  assert.equal(categoryMetrics[0], 26);
  assert.match(categoryMetrics[1], /0\.12/);
  const cardMetrics = await p
    .locator(".g2-media[data-caption=below]")
    .first()
    .evaluate((card) => {
      const title = card.querySelector("button.g2-film-title");
      const titleStyle = getComputedStyle(title);
      return {
        titleFont: titleStyle.fontSize,
        titleLineHeight: titleStyle.lineHeight,
        titleMarginTop: titleStyle.marginTop,
      };
    });
  assert.equal(cardMetrics.titleFont, "12.5px");
  assert.equal(cardMetrics.titleLineHeight, "16.875px");
  assert.equal(cardMetrics.titleMarginTop, "9px");

  const filterButton = p.getByRole("button", { name: "筛选", exact: true });
  await filterButton.click();
  const filterPanel = p.getByRole("dialog", { name: "筛选影片" });
  await filterPanel.waitFor();
  await assertGlassMaterial(filterPanel);
  assert.equal(await filterPanel.getByRole("radio").count(), 13);
  const bounds = await filterPanel.boundingBox();
  const trigger = await filterButton.boundingBox();
  assert.ok(Math.abs(bounds.x + bounds.width - trigger.x - trigger.width) < 2);
  assert.ok(
    bounds.y >= trigger.y + trigger.height && bounds.y + bounds.height < 900,
  );
  assert.equal(await filterButton.getAttribute("aria-expanded"), "true");
  const year = filterPanel.getByRole("combobox", { name: "发行年份" });
  const years = p.getByRole("listbox");
  await year.click();
  await years.waitFor();
  assert.ok(
    await years.evaluate(
      (list) =>
        getComputedStyle(list.closest(".glass-select-dropdown"))
          .backdropFilter === "blur(16px) saturate(1.55)",
    ),
  );
  await p.keyboard.press("Escape");
  await years.waitFor({ state: "hidden" });
  assert.ok(
    await year.evaluate((element) => document.activeElement === element),
  );
  await year.click();
  await years.getByRole("option", { name: "2026", exact: true }).click();
  await years.waitFor({ state: "hidden" });
  await filterPanel.locator(".glass-select-label").getByText("2026").waitFor();
  await p.keyboard.press("Escape");
  await filterPanel.waitFor({ state: "hidden" });
  assert.ok(
    await filterButton.evaluate((node) => node === document.activeElement),
  );

  const sort = p.getByRole("button", { name: /添加时间/ });
  await sort.click();
  const panel = p.getByRole("dialog", { name: "排序方式" });
  await assertGlassMaterial(panel);
  assert.equal(
    await panel.getByRole("button", { name: "名称", exact: true }).count(),
    0,
  );
  await panel.getByRole("button", { name: "发行年份" }).click();
  await panel.getByRole("button", { name: /升序/ }).click();
  await p.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  await sort.and(p.locator(":focus")).waitFor();
  await sort.click();
  await panel
    .getByRole("button", { name: "添加时间", pressed: true })
    .waitFor();
  await panel.getByRole("button", { name: "发行年份" }).click();
  await panel.getByRole("button", { name: /升序/ }).click();
  await Promise.all([
    p.waitForRequest((request) => {
      const url = new URL(request.url());
      return (
        url.pathname === "/api/media" &&
        url.searchParams.get("sort") === "year" &&
        url.searchParams.get("direction") === "asc"
      );
    }),
    panel.getByRole("button", { name: "确认" }).click(),
  ]);
  await p
    .getByRole("button", { name: "查看" + film.title, exact: true })
    .click({ position: { x: 8, y: 8 } });
  await p.getByRole("button", { name: "加入队列" }).click();
  await p
    .locator(".film-detail")
    .getByRole("button", { name: "片库", exact: true })
    .click();
  const queueTrigger = p.getByRole("button", { name: "播放列表", exact: true });
  const badge = queueTrigger.locator(".glass-badge-mark");
  assert.equal(await badge.textContent(), "1");
  await queueTrigger.click();
  const queue = p.getByRole("dialog", { name: "播放列表" });
  const play = queue.getByRole("button", { name: "播放 " + film.title });
  await play.getByText("2026 · 测试").waitFor();
  const art = await play.locator(".glass-queue-art").boundingBox();
  assert.equal(art.width, 52);
  assert.equal(art.height, 36);
  await queue.getByRole("button", { name: "移除 " + film.title }).click();
  await queue.getByText(/播放列表为空/).waitFor();
  await queue
    .getByRole("button", { name: "关闭" })
    .and(p.locator(":focus"))
    .waitFor();
  await assertOverlayGlass(queue);
  const queueMetrics = await queue.evaluate((dialog) => ({
    width: Math.round(dialog.getBoundingClientRect().width),
    height: Math.round(dialog.getBoundingClientRect().height),
  }));
  assert.equal(queueMetrics.width, 400);
  assert.equal(queueMetrics.height, 900);
  await p.keyboard.press("Escape");
  await queue.waitFor({ state: "hidden" });
  await queueTrigger.and(p.locator(":focus")).waitFor();
  assert.equal(await badge.count(), 0);
  await p.getByRole("button", { name: "搜索片库", exact: true }).click();
  const search = p.getByRole("dialog", { name: "搜索片库" });
  await search.waitFor();
  const surface = search.locator(".glass-dialog-container");
  await assertOverlayGlass(surface);
  assert.equal((await search.boundingBox()).width, 680);
  assert.equal(
    await surface.evaluate((n) => getComputedStyle(n).borderRadius),
    "24px",
  );
  assert.equal(
    await search
      .locator(".glass-dialog-header")
      .evaluate((n) => n.offsetHeight),
    1,
  );
  assert.equal(
    (await search.locator(".glass-search").boundingBox()).height,
    52,
  );
  await search.getByRole("searchbox").and(p.locator(":focus")).waitFor();
  await search.getByText(/⌘K 关闭/).waitFor();
  const esc = search.getByRole("button", { name: "关闭搜索", exact: true });
  assert.equal(await esc.innerText(), "Esc");
  await esc.click();
  await search.waitFor({ state: "hidden" });
});

test("Glass UI 轻透卡片保留细外框，默认磨砂卡片用留白区分标题和正文", async (t) => {
  const p = await openPage(t, "/manage/glass-ui.html#component-card", {
    fixtures: new Map(),
  });
  const subtle = p.locator('.glass-card[data-variant="subtle"]');
  const standard = p.locator(".glass-card").filter({ hasText: "资料摘要" });
  const material = (card) =>
    card.evaluate((node) => {
      const style = getComputedStyle(node);
      return {
        tint: style.getPropertyValue("--g2-opacity").trim(),
        blur: style.backdropFilter,
        line: style.borderTopWidth,
        divider: getComputedStyle(node.querySelector("header"))
          .borderBottomWidth,
      };
    });
  for (const mode of ["深色", "浅色"]) {
    await setGlassPreviewMode(p, mode);
    assert.deepEqual(await material(subtle), {
      tint: "2%",
      blur: "none",
      line: "1px",
      divider: "0px",
    });
    assert.deepEqual(await material(standard), {
      tint: "68%",
      blur: "blur(18px) saturate(1.55)",
      line: "0px",
      divider: "0px",
    });
    assert.equal(
      await standard
        .locator(".glass-card-body")
        .evaluate((node) => getComputedStyle(node).paddingTop),
      "10px",
    );
    assert.ok(
      await subtle.evaluate((node) => {
        const style = getComputedStyle(node);
        return style.boxShadow === "none" && style.backgroundImage === "none";
      }),
    );
  }
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  assert.equal(
    await subtle.evaluate((node) => getComputedStyle(node).backgroundColor),
    "rgb(255, 255, 255)",
  );
});

test("发现页按需加载片库、详情和播放器，片库脚本失效后可刷新恢复", async (t) => {
  const p = await openPage(t, "/#/discover");
  await p
    .getByRole("region", { name: "最近添加" })
    .locator(".g2-film-cover")
    .first()
    .waitFor();
  const scripts = await p.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((entry) => entry.name.endsWith(".js"))
      .map((entry) => new URL(entry.name).pathname),
  );
  assert.ok(scripts.length > 0);
  assert.ok(
    !scripts.some((url) =>
      /\/(LibraryView|FilmDetail|EditionPlayback)-/.test(url),
    ),
  );
  await p.route("**/assets/LibraryView-*.js", (route) => route.abort(), {
    times: 1,
  });
  await p
    .getByRole("navigation", { name: "观看端导航" })
    .getByRole("button", { name: "片库" })
    .click();
  const error = p.getByRole("alert").filter({ hasText: "片库加载失败" });
  await error.getByRole("button", { name: "刷新页面" }).click();
  await p.getByRole("tab", { name: "影片", exact: true }).waitFor();
  assert.equal(new URL(p.url()).hash, "#/library");
});

test("发现页个人片库显示系列进度和五位收藏演员，打开资料后回到原入口", async (t) => {
  const fixtures = new Map(responses);
  const series = { id: "series", name: "示例系列", workCount: 4 };
  const actors = Array.from({ length: 6 }, (_, i) => ({
    id: "actor-" + i,
    fullName: "演员" + i,
    workCount: i + 1,
    isFavorite: true,
  }));
  fixtures.set("/api/discover/recent-franchise", {
    record: series,
    watched: 1,
  });
  fixtures.set("/api/franchises/series", { record: series, cast: [] });
  fixtures.set("/api/people", pageOf(actors));
  fixtures.set("/api/people/actor-0", { record: actors[0], cast: [] });
  const p = await openPage(t, "/#/discover", {
    fixtures,
    viewport: { width: 1280, height: 710 },
  });
  const aside = p.getByRole("complementary", { name: "个人片库" });
  await aside.getByText("4 部馆藏 · 已看 1 部").waitFor();
  assert.equal(
    await aside.locator('.glass-card[data-variant="subtle"]').count(),
    3,
  );
  assert.equal(
    await aside
      .getByRole("progressbar", { name: "系列已看进度" })
      .getAttribute("aria-valuenow"),
    "25",
  );
  assert.equal(
    await aside
      .getByRole("progressbar", { name: "系列已看进度" })
      .locator(".glass-progress-rail")
      .evaluate((el) => el.offsetHeight),
    2,
  );
  await aside.getByText("演员4").waitFor();
  assert.equal(await aside.locator(".glass-avatar").count(), 5);
  assert.equal(await aside.getByText("演员5").count(), 0);
  await p.locator("main").evaluate((m) => m.scrollTo(0, m.scrollHeight));
  assert.ok(
    (await aside.boundingBox()).y >=
      (await p.locator(".g2-top-bar").boundingBox()).height,
  );
  for (const title of ["示例系列", "演员0"]) {
    const trigger = aside.getByRole("button", { name: new RegExp(title) });
    await trigger.click();
    await p
      .locator(".work-profile")
      .getByRole("heading", { name: title })
      .waitFor();
    await p.getByRole("button", { name: "返回上一页" }).click();
    await trigger.and(p.locator(":focus")).waitFor();
  }
  await p.setViewportSize({ width: 320, height: 660 });
  assert.ok(
    await p.locator("main").evaluate((m) => m.scrollWidth <= m.clientWidth),
  );
});

test("发现页窄屏播放记录从底部打开，翻页和关闭后恢复原影片", async (t) => {
  const fixtures = new Map(responses);
  const playedAt = "2026-12-17T12:00:00Z";
  fixtures.set("/api/discover/history", {
    ...pageOf([{ ...film, completed: true, playedAt }]),
    total: 49,
  });
  fixtures.set("/api/discover/history/" + film.id, (route) => {
    const params = new URL(route.request().url()).searchParams;
    const page = Number(params.get("page"));
    return route.fulfill({
      json: {
        ...pageOf([
          {
            id: "visit-" + page,
            edition: "版本 " + page,
            positionMs: 0,
            playedAt,
            completed: true,
          },
        ]),
        page,
        pageSize: 10,
        total: 11,
      },
    });
  });
  const p = await openPage(t, "/#/discover/history", {
    fixtures,
    viewport: { width: 320, height: 660 },
  });
  const trigger = p.getByRole("button", { name: "播放记录" });
  await p
    .getByRole("navigation", { name: "分页" })
    .getByRole("button", { name: "下一页" })
    .click();
  await p.locator(".glass-pagination-item-active").getByText("2").waitFor();
  await trigger.click();
  const drawer = p.getByRole("dialog", { name: "播放记录" });
  await p.locator(".glass-drawer-bottom .history-visits").waitFor();
  await drawer.getByText("版本 1 · 已看完").waitFor();
  await drawer.getByRole("button", { name: "下一页" }).click();
  await drawer.getByText("版本 2 · 已看完").waitFor();
  await p.keyboard.press("Escape");
  await trigger.and(p.locator(":focus")).waitFor();
  await trigger.click();
  await drawer.getByText("版本 1 · 已看完").waitFor();
  await drawer.getByRole("button", { name: "关闭" }).click();
  await drawer.waitFor({ state: "hidden" });
  assert.ok(
    await p.locator("main").evaluate((m) => m.scrollWidth <= m.clientWidth),
  );
});

test("发现四个模块按顺序展示，推荐和最近观看支持二级页返回，最近添加直达片库", async (t) => {
  const fixtures = new Map(responses);
  fixtures.set(
    "/api/discover/history",
    pageOf([{ ...film, completed: true, playedAt: "2026-12-17T12:00:00Z" }]),
  );
  fixtures.set(
    "/api/discover/history/" + film.id,
    pageOf([
      {
        id: "visit",
        edition: "原版",
        positionMs: 6000,
        playedAt: "2026-12-16T10:00:00Z",
        completed: false,
      },
    ]),
  );
  const p = await openPage(t, "/#/discover", { fixtures });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.locator(".discover-feature").waitFor();
  const tags = p.locator(".discover-feature-tags");
  assert.equal(
    await tags.evaluate((el) => getComputedStyle(el).backdropFilter),
    "blur(12px) saturate(1.55)",
  );
  assert.ok(
    await tags
      .locator("span")
      .evaluateAll((nodes) =>
        nodes.every((el) => getComputedStyle(el).backdropFilter === "none"),
      ),
  );
  assert.deepEqual(
    await p
      .locator(".discover-main > section")
      .evaluateAll((nodes) => nodes.map((n) => n.ariaLabel)),
    ["每日推荐", "最近添加", "随便看看", "最近观看"],
  );
  await click("每日推荐");
  await p.waitForURL("**/#/discover/daily");
  await click("查看" + film.title);
  await p.getByRole("dialog", { name: film.title }).waitFor();
  await p.goBack();
  await p.locator(".discover-detail .vx-film-grid").waitFor();
  await click("返回");
  await p.waitForFunction(
    () => document.activeElement?.dataset.discoverLink === "每日推荐",
  );
  await click("最近观看");
  await p.locator(".history-grid").getByText("已看完").waitFor();
  assert.equal(await p.getByText("继续播放").count(), 0);
  await click("播放记录");
  await p
    .getByRole("dialog", { name: "播放记录" })
    .getByText("原版 · 看到 0:06")
    .waitFor();
  await p.locator(".glass-drawer-right .history-visits").waitFor();
  await click("关闭");
  await p
    .getByRole("button", { name: "播放记录" })
    .and(p.locator(":focus"))
    .waitFor();
  await p.goBack();
  await click("进入片库");
  await p.waitForURL("**/#/library");
  await p.locator(".vx-sort-trigger").getByText("添加时间").waitFor();
  assert.match(await p.locator(".vx-sort-trigger").innerText(), /↓/);
});

test("随便看看继承片库筛选并恢复页码，抽一部仅进入详情，换批失败可重试", async (t) => {
  const fixtures = new Map(responses);
  const requests = [];
  const result = { sessionId: "sample", batch: 1, total: 111, items: [film] };
  fixtures.set("/api/media", { ...pageOf([film]), total: 111 });
  fixtures.set("/api/categories", [
    { id: "fiction", name: "科幻", isVisible: true },
  ]);
  fixtures.set("/api/discover/draw", (route) => {
    requests.push(route.request().postDataJSON());
    if (requests.length === 2)
      return route.fulfill({ status: 503, json: { message: "请重试" } });
    return route.fulfill({ json: result });
  });
  fixtures.set("/api/discover/draw/sample", result);
  const p = await openPage(t, "/#/library", {
    fixtures,
    viewport: { width: 390, height: 844 },
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.getByRole("radio", { name: "科幻" }).check();
  await click("页 3");
  await click("随便看看");
  await p.locator(".draw-options").getByText("科幻").waitFor();
  assert.ok(await p.getByRole("radio", { name: "当前筛选结果" }).isChecked());
  assert.equal(requests.length, 0);
  await p.getByRole("radio", { name: "1 部", exact: true }).check();
  await p.getByRole("radio", { name: "未看", exact: true }).check();
  await click("随机选片");
  const dialog = p.getByRole("dialog", { name: film.title });
  await dialog.waitFor();
  assert.deepEqual(requests, [
    { amount: 1, filters: { categoryId: "fiction", watched: false } },
  ]);
  await p.goBack();
  await dialog.waitFor({ state: "hidden" });
  await click("再抽一部");
  await p.getByText("请重试").waitFor();
  await p.locator(".draw-page .g2-film-cover").waitFor();
  await click("再抽一部");
  await dialog.waitFor();
  assert.deepEqual(requests[1], requests[2]);
  assert.equal(requests[2].batch, 1);
  await p.goBack();
  await dialog.waitFor({ state: "hidden" });
  await click("调整条件");
  await p.getByRole("radio", { name: "全部影片", exact: true }).check();
  assert.equal(await p.locator(".draw-options").getByText("科幻").count(), 0);
  await click("取消");
  await click("返回");
  await p.locator('.vx-pagination [aria-current="page"]:text("3")').waitFor();
  assert.equal(
    await p
      .locator(".vx-pagination")
      .evaluate((el) => getComputedStyle(el).borderTopWidth),
    "0px",
  );
  assert.equal(
    await p
      .locator(".vx-entity-tabs .glass-tabs-nav")
      .evaluate((el) => getComputedStyle(el).borderBottomWidth),
    "0px",
  );
  await p.locator(".vx-entity-tabs .glass-tabs-ink-bar").waitFor();
  await p.waitForFunction(() =>
    document.activeElement?.classList.contains("vx-draw-trigger"),
  );
  assert.ok(await p.getByRole("radio", { name: "科幻" }).isChecked());
});

test("发现窄屏可独立重试，抽选不足一批时禁用换批", async (t) => {
  const fixtures = new Map(responses);
  let failed = false;
  fixtures.set("/api/discover/daily", (route) => {
    if (failed)
      return route.fulfill({ json: responses.get("/api/discover/daily") });
    failed = true;
    return route.fulfill({ status: 503, json: { message: "error" } });
  });
  const result = { sessionId: "small", batch: 1, total: 1, items: [film] };
  fixtures.set("/api/discover/draw", result);
  fixtures.set("/api/discover/draw/small", result);
  const p = await openPage(t, "/#/discover", {
    fixtures,
    viewport: { width: 320, height: 660 },
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.locator(".vx-film-grid").waitFor();
  await click("重试");
  await p.locator(".discover-feature").waitFor();
  await click("去选片");
  const amount = p.getByRole("radiogroup", { name: "选片数量" });
  assert.ok(await amount.getByRole("radio", { name: "10 部" }).isChecked());
  assert.ok(
    await p
      .getByRole("radiogroup", { name: "观看状态" })
      .getByRole("radio", { name: "全部" })
      .isChecked(),
  );
  assert.ok(
    await p.locator("main").evaluate((m) => m.scrollWidth <= m.clientWidth),
  );
  await amount.getByRole("radio", { name: "10 部" }).press("ArrowRight");
  assert.ok(await amount.getByRole("radio", { name: "20 部" }).isChecked());
  await click("随机选片");
  await p.getByText("已展示全部匹配影片").waitFor();
  assert.ok(await p.getByRole("button", { name: "换一批" }).isDisabled());
  assert.ok(
    await p.locator("main").evaluate((m) => m.scrollWidth <= m.clientWidth),
  );
  await click("返回");
  await click("继续查看");
  await p.getByText("已展示全部匹配影片").waitFor();
});

test("随便看看取消片库草稿保留上一批，过期后沿用原条件重新抽取", async (t) => {
  const fixtures = new Map(responses);
  const first = { sessionId: "first", total: 30, batch: 1, items: [film] };
  const requests = [];
  fixtures.set("/api/discover/draw", (route) => {
    requests.push(route.request().postDataJSON());
    if (requests.length === 2)
      return route.fulfill({
        status: 410,
        json: { code: "PICKS_EXPIRED", message: "选片已过期" },
      });
    return route.fulfill({
      json:
        requests.length === 1
          ? first
          : { ...first, sessionId: "next", total: 0, items: [] },
    });
  });
  fixtures.set("/api/discover/draw/first", first);
  const p = await openPage(t, "/#/discover/random", { fixtures });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.getByRole("radio", { name: "20 部", exact: true }).check();
  await p.getByRole("radio", { name: "未看", exact: true }).check();
  await click("随机选片");
  await p.locator(".draw-page .g2-film-cover").waitFor();
  await click("返回");
  await click("进入片库");
  await click("随便看看");
  await p.locator(".draw-options").waitFor();
  await click("返回");
  await p
    .getByRole("navigation", { name: "观看端导航" })
    .getByRole("button", { name: "发现" })
    .click();
  await click("继续查看");
  await click("换一批");
  await click("重新抽取");
  await p.getByText("没有匹配的影片，请调整条件").waitFor();
  assert.deepEqual(requests[2], { amount: 20, filters: { watched: false } });
});

test("特辑内手动创建上下部，文件名数字与点选顺序相反时不推断集序", async (t) => {
  const { draft, fixtures } = draftEditorFixture();
  const rows = ["现场 #1", "访谈 #2", "其他访谈"].map((title, i) => ({
    ...draft,
    id: "special-" + i,
    relativePath: title + ".mp4",
    fields: { ...draft.fields, title },
    special: { id: i === 2 ? "other" : "one", title: "幕后访谈" },
  }));
  fixtures.set("/api/imports", pageOf(rows));
  const writes = [];
  fixtures.set("/api/imports/groups", (route) => {
    writes.push(route.request().postDataJSON());
    return route.fulfill({ json: { id: "group" } });
  });
  const p = await openPage(t, batchPath, { fixtures });
  const select = (i) =>
    p.getByRole("checkbox", { name: "选择" + rows[i].fields.title });
  await select(1).check();
  await select(0).check();
  await select(2).check();
  await openMoreActions(p);
  const button = p.getByRole("button", { name: "创建分集容器", exact: true });
  assert.ok(await button.isDisabled());
  await p.keyboard.press("Escape");
  await select(2).uncheck();
  await openMoreActions(p);
  await button.click();
  const dialog = p.getByRole("dialog", { name: "创建分集容器" });
  const name = dialog.getByLabel("容器名称");
  assert.equal(await name.inputValue(), "");
  await name.fill("摄影访谈");
  await dialog.getByText("上下部", { exact: true }).click();
  const top = dialog.getByRole("listitem").first();
  await top.getByText("上部", { exact: true }).waitFor();
  await top.getByText("访谈 #2", { exact: true }).waitFor();
  await dialog.getByRole("button", { name: "创建容器并关联 2 集" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes, [
    {
      title: "摄影访谈",
      format: "halves",
      startNumber: 1,
      sourceId: rows[1].id,
      members: [1, 0].map((i) => ({
        id: rows[i].id,
        revision: rows[i].revision,
      })),
    },
  ]);
});

test("完整容器加入特辑按作品排列，禁止只移入一集", async (t) => {
  const { draft, fixtures } = draftEditorFixture();
  const rows = ["下段", "上段"].map((title, i) => ({
    ...draft,
    id: "group-" + i,
    fields: { ...draft.fields, title },
    group: {
      id: "entry",
      title: "摄影访谈",
      format: "halves",
      position: 2 - i,
      total: 2,
    },
  }));
  fixtures.set("/api/imports", pageOf(rows));
  const writes = [];
  fixtures.set("/api/imports/specials", (route) => {
    writes.push(route.request().postDataJSON());
    return route.fulfill({ json: { id: "group", title: "幕后" } });
  });
  const p = await openPage(t, batchPath, { fixtures });
  await p.getByRole("checkbox", { name: "选择下段" }).check();
  await openMoreActions(p);
  const join = p.getByRole("button", { name: "加入特辑" });
  assert.ok(await join.isDisabled());
  await p.keyboard.press("Escape");
  await p.getByRole("checkbox", { name: "选择上段" }).check();
  await openMoreActions(p);
  await join.click();
  const dialog = p.getByRole("dialog", { name: "加入特辑" });
  await dialog.getByText("1 部作品 · 2 条视频").waitFor();
  assert.equal(
    await dialog.getByRole("button", { name: "按文件名排序" }).count(),
    0,
  );
  await dialog.getByLabel("特辑标题").fill("幕后");
  await dialog.getByRole("button", { name: /创建并加入 1 部/ }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(
    writes[0].members.map((m) => m.title),
    ["上段", "下段"],
  );
});

test("特辑批量录入保留原编号，取消无写入，新建只提交选中的草稿", async (t) => {
  const fixtures = new Map(responses);
  const drafts = ["访谈 10", "访谈 2"].map((title, i) => ({
    id: "clip-" + i,
    revision: 3,
    fields: { title, identifier: i ? "AA-100" : null, categoryId: "doc" },
    categoryName: "纪录片",
    relativePath: title + ".mp4",
    actors: [],
    series: [],
    availability: "present",
    probeStatus: "succeeded",
  }));
  fixtures.set("/api/categories", [{ id: "doc", name: "纪录片" }]);
  fixtures.set("/api/imports", pageOf(drafts));
  const writes = [];
  fixtures.set("/api/imports/specials", (route) => {
    writes.push(route.request().postDataJSON());
    return route.fulfill({ json: { id: "special", title: "专访" } });
  });
  const p = await openPage(t, batchPath, { fixtures });
  await p.getByRole("checkbox", { name: "选择当前页可操作草稿" }).check();
  const action = p.getByRole("button", { name: "加入特辑" });
  await openMoreActions(p);
  await action.click();
  const dialog = p.getByRole("dialog", { name: "加入特辑" });
  await dialog.getByText(/为 1 条缺少编号/).waitFor();
  await dialog.getByRole("button", { name: "取消" }).click();
  assert.equal(writes.length, 0);
  await openMoreActions(p);
  await action.click();
  await dialog.getByLabel("特辑标题").fill("专访");
  await dialog.getByRole("button", { name: "按文件名排序" }).click();
  await dialog.getByLabel("短片标题 1").fill("导演专访");
  await dialog.getByRole("button", { name: "创建并加入 2 条" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes, [
    {
      title: "专访",
      description: "",
      categoryId: "doc",
      generateMissing: true,
      members: [
        { id: "clip-1", revision: 3, title: "导演专访" },
        { id: "clip-0", revision: 3, title: "访谈 10" },
      ],
    },
  ]);
});

test("管理特辑可从列表改名、取消、选封面、恢复自动并整组排序", async (t) => {
  const fixtures = new Map(responses);
  const id = "18000000-0000-4000-8000-000000000078";
  const categoryId = "20000000-0000-4000-8000-000000000002";
  const record = {
    id,
    title: "片场访谈",
    description: "初版简介",
    categoryId,
    categoryName: "电影",
    workCount: 1,
    draftCount: 1,
    coverId: null,
    customCoverId: null,
  };
  const works = [
    {
      id: "first",
      title: "山间",
      editorId: film.id,
      draft: false,
      covers: ["photo"],
      episodeCount: 2,
    },
    {
      id: "second",
      title: "灯塔",
      editorId: "draft",
      draft: true,
      covers: [],
      episodeCount: 0,
    },
  ];
  const detail = { record, revision: 1, works, automaticCoverId: null };
  const saves = [];
  fixtures.set("/api/categories", [{ id: categoryId, name: "电影" }]);
  fixtures.set("/api/manage/specials", (route) =>
    route.fulfill({ json: pageOf([record]) }),
  );
  fixtures.set("/api/art/photo", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"/>',
    }),
  );
  fixtures.set("/api/manage/specials/" + id, (route) => {
    if (route.request().method() === "PATCH") {
      const body = route.request().postDataJSON();
      saves.push(body);
      detail.revision++;
      Object.assign(record, {
        title: body.title,
        description: body.description,
        coverId: body.coverId,
        customCoverId: body.coverId,
      });
      if (body.workIds)
        detail.works = body.workIds.map((id) => works.find((w) => w.id === id));
    }
    return route.fulfill({ json: detail });
  });
  const p = await openPage(t, "/manage/#specials", { fixtures });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const search = p.getByRole("searchbox", { name: "搜索特辑" });
  await search.fill("片场");
  await p.locator(".special-grid a").click();
  await button("编辑特辑").click();
  await p.getByLabel("特辑名称").fill("未保存");
  await button("取消").click();
  assert.equal(saves.length, 0);
  await button("编辑特辑").click();
  const title = p.getByLabel("特辑名称");
  assert.equal(await title.inputValue(), "片场访谈");
  await title.fill("片场访谈录");
  await p.getByText("从已发布作品选择封面").click();
  await p.locator(".special-choices button").click();
  await button("保存修改").click();
  await p.getByRole("heading", { name: "片场访谈录" }).waitFor();
  assert.deepEqual(saves[0], {
    title: "片场访谈录",
    description: "初版简介",
    categoryId,
    expectedRevision: 1,
    coverId: "photo",
  });
  await button("编辑特辑").click();
  await button("恢复自动").click();
  await button("保存修改").click();
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(saves[1].coverId, null);
  await button("调整排序").click();
  await button("上移 · 灯塔").click();
  await button("保存排序").click();
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  assert.deepEqual(saves[2].workIds, ["second", "first"]);
  assert.equal(saves[2].expectedRevision, 3);
  assert.match(
    await p.locator(".special-works li").first().innerText(),
    /灯塔/,
  );
  await p.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await button("特辑管理").click();
  await p.locator(".special-grid a").waitFor();
  assert.equal(await search.inputValue(), "片场");
});

test("特辑目录按人物筛选，短片详情返回保留关键词和焦点", async (t) => {
  const fixtures = new Map(responses);
  const record = {
    id: "interviews",
    title: "幕后访谈",
    categoryName: "电影",
    workCount: 40,
    watchedCount: 0,
  };
  const clips = Array.from({ length: 40 }, (_, i) => ({
    media: {
      ...film,
      id: "clip-" + i,
      title: "专访 " + i,
      special: record,
      resumeMs: i === 23 ? 750000 : null,
    },
    people: ["人物 " + i],
    seen: false,
  }));
  fixtures.set("/api/specials", pageOf([record]));
  fixtures.set("/api/specials/interviews", {
    record,
    clips,
    startId: "clip-23",
  });
  fixtures.set("/api/media/clip-23", clips[23].media);
  const p = await openPage(t, "/#/library", {
    fixtures,
    viewport: { width: 390, height: 844 },
  });
  await p.getByRole("tab", { name: "特辑" }).click();
  await p.getByText(record.title, { exact: true }).click();
  await p.getByText("继续观看", { exact: true }).waitFor();
  const search = p.getByRole("searchbox", { name: "搜索本特辑" });
  await search.fill("人物 23");
  await p.getByRole("radio", { name: "观看中", exact: true }).check();
  const row = p.locator(".special-open");
  assert.equal(await row.count(), 1);
  await row.click();
  await p.locator(".film-detail h1").waitFor();
  await p.goBack();
  await p.locator(".film-detail").waitFor({ state: "hidden" });
  await p.waitForFunction(() =>
    document.activeElement?.classList.contains("special-open"),
  );
  assert.equal(await search.inputValue(), "人物 23");
  assert.equal(await row.count(), 1);
  await p.getByRole("button", { name: "返回上一页" }).click();
  await p.locator(".special-cards").waitFor();
});

test("单条删除草稿先确认，取消不写入，成功后保留未删除的勾选", async (t) => {
  const { draft, fixtures } = draftEditorFixture();
  let items = [
    draft,
    { ...draft, id: "other", fields: { ...draft.fields, title: "余下草稿" } },
  ];
  const writes = [];
  fixtures.set("/api/imports", (route) =>
    route.fulfill({ json: pageOf(items) }),
  );
  fixtures.set("/api/imports/delete", (route) => {
    writes.push(route.request().postDataJSON());
    items = items.slice(1);
    return route.fulfill({ json: { count: 1 } });
  });
  const p = await openPage(t, batchPath, { fixtures });
  const other = p.getByRole("checkbox", { name: "选择余下草稿" });
  await other.check();
  const trigger = p
    .getByRole("button", { name: "删除草稿", exact: true })
    .first();
  await p.getByRole("button", { name: "更多草稿操作" }).first().click();
  await trigger.click();
  const dialog = p.getByRole("dialog", { name: "删除 1 条草稿？" });
  await dialog.getByText(draft.relativePath, { exact: true }).waitFor();
  await dialog.getByText(/原视频、特辑和已发布作品都会保留/).waitFor();
  await dialog.getByRole("button", { name: "取消" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(writes.length, 0);
  await p.getByRole("button", { name: "更多草稿操作" }).first().click();
  await trigger.click();
  await dialog.getByRole("button", { name: "确认删除" }).click();
  await p.getByText("已删除 1 条草稿，原视频已保留。").waitFor();
  await p
    .getByRole("checkbox", { name: "选择云海之上" })
    .waitFor({ state: "detached" });
  assert.ok(await other.isChecked());
  assert.deepEqual(writes, [
    { members: [{ id: draft.id, revision: draft.revision }] },
  ]);
});

test("批量删除必须选择完整容器，版本冲突保留确认清单和选择", async (t) => {
  const { draft, fixtures } = draftEditorFixture();
  const items = ["上段", "下段"].map((title, i) => ({
    ...draft,
    id: "part" + i,
    fields: { ...draft.fields, title },
    special: { id: "special", title: "演员访谈" },
    group: {
      id: "group",
      title: "摄影指导",
      format: "halves",
      position: i + 1,
      total: 2,
    },
  }));
  const writes = [];
  fixtures.set("/api/imports", pageOf(items));
  fixtures.set("/api/imports/delete", (route) => {
    writes.push(route.request().postDataJSON());
    return route.fulfill({
      status: 409,
      json: {
        code: "REVISION_CONFLICT",
        message: "未删除任何草稿，请刷新后重新选择。",
      },
    });
  });
  const p = await openPage(t, batchPath, { fixtures });
  const remove = p.getByRole("button", { name: "删除所选" });
  await p.getByRole("checkbox", { name: "选择上段" }).check();
  assert.ok(await remove.isDisabled());
  await p.getByRole("button", { name: "更多草稿操作" }).first().click();
  assert.ok(
    await p
      .getByRole("button", { name: "删除草稿", exact: true })
      .first()
      .isDisabled(),
  );
  await p.keyboard.press("Escape");
  await p.getByRole("checkbox", { name: "选择下段" }).check();
  await remove.click();
  const dialog = p.getByRole("dialog", { name: "删除 2 条草稿？" });
  await dialog.getByText("演员访谈 · 摄影指导 · 下部").waitFor();
  await dialog.getByRole("button", { name: "确认删除" }).click();
  await dialog.getByText(/未删除任何草稿/).waitFor();
  assert.deepEqual(writes, [
    { members: items.map(({ id, revision }) => ({ id, revision })) },
  ]);
  await p.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await p.getByText("已选 2 项").waitFor();
});

test("更多里的批量中文支持按预览更新，保留相同值并可清空", async (t) => {
  const { p, writes } = await batchMetadataPage(
    t,
    [
      { supportsChinese: true },
      { supportsChinese: false },
      { supportsChinese: null },
    ],
    { width: 390, height: 844 },
  );
  const open = async () => {
    const popup = await openMoreActions(p);
    await popup.getByText("批量设置中文支持").click();
    return p.getByRole("dialog", { name: "批量设置中文支持" });
  };
  const dlg = await open();
  await dlg.getByText("不支持 → 支持").waitFor();
  await dlg.getByText("不支持", { exact: true }).click();
  await dlg.getByText("支持 → 不支持", { exact: true }).waitFor();
  await dlg.getByText("未标注 → 不支持").waitFor();
  assert.deepEqual(writes, []);
  await dlg.getByRole("button", { name: "确认设置（2）" }).click();
  await dlg.getByText(/已保存 2 项 · 失败 0 项 · 跳过 1 项/).waitFor();
  assert.deepEqual(
    writes,
    [0, 2].map((i) => [
      "meta-" + i,
      { expectedRevision: 3, supportsChinese: false },
    ]),
  );
  await dlg.getByRole("button", { name: "完成" }).click();
  await open();
  await dlg.getByText("未标注", { exact: true }).click();
  await dlg.getByRole("button", { name: "确认设置（3）" }).click();
  await dlg.getByText(/已保存 3 项/).waitFor();
  assert.ok(writes.slice(2).every(([, body]) => body.supportsChinese === null));
});

function uploadedCover(fixtures, route, id, body) {
  fixtures.set("/api/art/" + id, (request) =>
    request.fulfill({ contentType: "image/jpeg", body }),
  );
  return route.fulfill({ json: { id } });
}

test("批量封面复用首个合格画面，默认只补缺图，覆盖需明确选择", async (t) => {
  const { p, rows, fixtures, writes } = await batchMetadataPage(t, [
    { posterId: null, backdropId: null },
    { posterId: null },
    { backdropId: null },
    {},
  ]);
  const frames = [],
    uploads = [];
  await stillPreviewFrames(p, fixtures, frames);
  fixtures.set("/api/art", (route) => {
    const body = route.request().postDataBuffer();
    uploads.push(body.toString("base64"));
    return uploadedCover(fixtures, route, "pic-" + uploads.length, body);
  });
  const open = async () => {
    const popup = await openMoreActions(p);
    await popup.getByText("批量设置封面").click();
    return p.getByRole("dialog", { name: "批量设置封面" });
  };
  const dlg = await open();
  await dlg.getByText(/待生成 3 项 · 跳过 1 项/).waitFor();
  await dlg.getByText("仅补竖版海报").waitFor();
  await dlg.getByText("仅补横版封面").waitFor();
  assert.deepEqual(frames, []);
  await dlg.getByRole("button", { name: "开始生成（3）" }).click();
  await dlg.getByText(/已保存 3 项 · 失败 0 项 · 跳过 1 项/).waitFor();
  assert.deepEqual(
    writes.map(([, body]) => body.covers),
    [
      { overwrite: false, backdropId: "pic-1", posterId: "pic-2" },
      { overwrite: false, posterId: "pic-3" },
      { overwrite: false, backdropId: "pic-4" },
    ],
  );
  assert.equal(frames.length, 6);
  assert.ok(
    frames.filter((f) => f.mode === "frame").every((f) => f.timeUs === 1050000),
  );
  assert.deepEqual(
    await p.evaluate(
      async (images) =>
        Promise.all(
          images.map(async (data) => {
            const im = new Image();
            im.src = "data:image/jpeg;base64," + data;
            await im.decode();
            return [im.width, im.height];
          }),
        ),
      uploads,
    ),
    [
      [64, 36],
      [24, 36],
      [24, 36],
      [64, 36],
    ],
  );
  await dlg.getByRole("button", { name: "完成" }).click();
  await open();
  await dlg.getByText(/待生成 0 项 · 跳过 4 项/).waitFor();
  await dlg.getByRole("checkbox", { name: "覆盖已有封面" }).check();
  rows[2].revision++;
  await dlg.getByRole("button", { name: "开始生成（4）" }).click();
  await dlg.getByText(/已保存 3 项 · 失败 0 项 · 跳过 1 项/).waitFor();
  assert.deepEqual(
    writes.slice(3).map(([id]) => id),
    ["meta-0", "meta-1", "meta-3"],
  );
  assert.ok(
    writes
      .slice(3)
      .every(
        ([, b]) =>
          b.covers.overwrite && b.covers.backdropId && b.covers.posterId,
      ),
  );
});

test("批量封面竖图上传失败时不写入半套封面，支持重试", async (t) => {
  const { p, fixtures, writes } = await batchMetadataPage(t, [
    { posterId: null, backdropId: null },
  ]);
  await stillPreviewFrames(p, fixtures, []);
  let count = 0;
  fixtures.set("/api/art", (route) =>
    ++count === 2
      ? route.fulfill({ status: 413, body: "" })
      : uploadedCover(
          fixtures,
          route,
          "img-" + count,
          route.request().postDataBuffer(),
        ),
  );
  await (await openMoreActions(p)).getByText("批量设置封面").click();
  const dlg = p.getByRole("dialog", { name: "批量设置封面" });
  await dlg.getByRole("button", { name: "开始生成（1）" }).click();
  await dlg.getByText(/失败 1 项/).waitFor();
  assert.deepEqual(writes, []);
  await dlg.getByRole("button", { name: /重试失败项/ }).click();
  await dlg.getByText(/已保存 1 项/).waitFor();
  assert.equal(writes.length, 1);
});

test("快捷修改标题只提交当前标题，保留选择和原文件名，支持中文输入及取消", async (t) => {
  const { p, writes } = await batchMetadataPage(t, [{ identifier: null }, {}]);
  const trigger = p.getByRole("button", { name: "修改标题 · 访谈 0" });
  const dialog = p.getByRole("dialog", { name: "修改标题" });
  const input = dialog.getByRole("textbox");
  await trigger.waitFor();
  assert.equal(
    await trigger.evaluate((el) => getComputedStyle(el).opacity),
    "0",
  );
  await trigger.hover();
  await trigger.click();
  await dialog.locator("textarea:focus").waitFor();
  assert.deepEqual(
    await input.evaluate((el) => [
      el === document.activeElement,
      el.selectionStart,
      el.selectionEnd,
    ]),
    [true, 4, 4],
  );
  await input.fill("未保存");
  await input.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(
    await trigger.evaluate((el) => el === document.activeElement),
    true,
  );
  await trigger.press("Enter");
  await dialog.locator("textarea:focus").waitFor();
  await input.fill("   ");
  await dialog.getByRole("alert").waitFor();
  assert.ok(await dialog.getByRole("button", { name: "保存" }).isDisabled());
  await dialog.getByRole("button", { name: "使用文件名" }).click();
  assert.equal(await input.inputValue(), "访谈 0");
  await input.press("Enter");
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes, []);
  await trigger.click();
  await dialog.locator("textarea:focus").waitFor();
  await input.fill("  新片名  ");
  await input.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await input.dispatchEvent("keydown", { key: "Escape", isComposing: true });
  await p.waitForTimeout(200);
  assert.deepEqual(writes, []);
  await input.press("Enter");
  await dialog.waitFor({ state: "hidden" });
  await p.getByRole("button", { name: "新片名", exact: true }).waitFor();
  assert.ok(await p.getByRole("checkbox", { name: "选择新片名" }).isChecked());
  await p.getByText("访谈 0.mp4", { exact: true }).waitFor();
  assert.deepEqual(writes, [
    ["meta-0", { expectedRevision: 3, title: "新片名" }],
  ]);
  await p.getByRole("button", { name: "修改标题 · 新片名" }).click();
  await dialog.getByRole("button", { name: "使用文件名" }).click();
  assert.equal(await input.inputValue(), "访谈 0");
  await dialog.getByRole("button", { name: "取消" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(writes.length, 1);
});

test("快捷修改标题窄屏显示，版本冲突后保留输入并核对最新标题", async (t) => {
  const { p, rows, fixtures } = await batchMetadataPage(t, [{}], {
    width: 390,
    height: 844,
  });
  const trigger = p.getByRole("button", { name: "修改标题 · 访谈 0" });
  assert.equal(
    await trigger.evaluate((el) => getComputedStyle(el).opacity),
    "1",
  );
  await trigger.click();
  const dialog = p.getByRole("dialog", { name: "修改标题" });
  const input = dialog.getByRole("textbox");
  const title = "这是一段长片名".repeat(15);
  await dialog.locator("textarea:focus").waitFor();
  await input.fill(title);
  const box = await dialog.boundingBox();
  assert.ok(box.x >= 12 && box.x + box.width <= 378);
  const row = rows[0];
  row.fields.title = "其他人修改的标题";
  row.revision++;
  const writes = [];
  fixtures.set("/api/imports/meta-0/fill-metadata", (route) => {
    const body = route.request().postDataJSON();
    writes.push(body);
    if (body.expectedRevision !== row.revision)
      return route.fulfill({
        status: 409,
        json: { code: "REVISION_CONFLICT", message: "已修改" },
      });
    row.fields.title = body.title;
    row.revision++;
    return route.fulfill({ json: row });
  });
  await dialog.getByRole("button", { name: "保存" }).click();
  await dialog.getByRole("button", { name: "重新读取" }).click();
  await dialog.getByText(/最新标题为「其他人修改的标题」/).waitFor();
  assert.equal(await input.inputValue(), title);
  await dialog.getByRole("button", { name: "保存" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes, [
    { expectedRevision: 3, title },
    { expectedRevision: 4, title },
  ]);
  await p.getByRole("button", { name: title, exact: true }).waitFor();
});

test("快捷修改标题在极窄屏保留片名，未绑定草稿不提供文件名，已发布作品不提供改名", async (t) => {
  const { draft, fixtures } = draftEditorFixture();
  const empty = {
    ...draft,
    relativePath: "",
    availability: "unbound",
    lookup: null,
  };
  const published = {
    ...draft,
    id: "finished",
    publishedMediaId: "published",
    fields: { ...draft.fields, title: "发布作品" },
  };
  fixtures.set("/api/imports", pageOf([empty, published]));
  const p = await openPage(t, batchPath, {
    fixtures,
    viewport: { width: 320, height: 740 },
    hasTouch: true,
  });
  const name = p.getByRole("button", { name: draft.fields.title, exact: true });
  const edit = p.getByRole("button", { name: /^修改标题 · / });
  await name.waitFor();
  assert.equal(await edit.count(), 1);
  assert.ok((await name.boundingBox()).width >= 36);
  await edit.click();
  const dlg = p.getByRole("dialog", { name: "修改标题" });
  await dlg.locator("textarea:focus").waitFor();
  assert.equal(
    await dlg.getByRole("button", { name: "使用文件名" }).count(),
    0,
  );
  const box = await dlg.boundingBox();
  assert.ok(box.x >= 12 && box.x + box.width <= 308);
  await dlg.getByRole("button", { name: "取消" }).click();
  await dlg.waitFor({ state: "hidden" });
});
