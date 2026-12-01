import assert from "node:assert/strict";
import { createServer } from "node:http";
import { chromium } from "playwright";

const base = process.env.ULTRA_PREVIEW_URL ?? "http://127.0.0.1:4192";
const browser = await chromium.launch(process.env.ULTRA_BROWSER_CHANNEL ? { channel: process.env.ULTRA_BROWSER_CHANNEL } : {});
let healthFixture;
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
  });
  const mobile = await context.newPage();
  const web = await context.newPage();
  await web.setViewportSize({ width: 1440, height: 900 });
  const errors = [];
  for (const page of [mobile, web]) {
    page.setDefaultTimeout(6500);
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("response", (response) => {
      if (response.status() >= 400 && response.url().startsWith(base)) errors.push(`${response.status()} ${response.url()}`);
    });
  }
  const open = async (page, surface, route) => {
    await page.goto(`${base}/${surface}/index.html#/${route}`);
    await page.locator(surface === "mobile" ? "#scroll > *" : "#view > *").first().waitFor();
  };
  const sheet = mobile.getByRole("dialog");
  const route = (suffix) => mobile.waitForURL(new RegExp("/" + suffix + "$"));
  const goMobile = async (suffix) => {
    await mobile.evaluate((path) => { location.hash = "#/" + path; }, suffix);
    await route(suffix);
  };
  const activate = async (navigation, name) => {
    const link = navigation.getByRole("link", { name });
    await link.click();
    await link.and(navigation.locator('[aria-current="page"]')).waitFor();
  };
  const confirm = () => sheet.getByRole("button", { name: "确认", exact: true }).click();
  const columns = (grid) => grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length);
  const check = (name, value) => sheet.locator(`input[name="${name}"][value="${value}"]`).check();
  const photo = async (name) => {
    if (process.argv.includes("--evidence")) {
      await mobile.locator(".toast").waitFor({ state: "detached" });
      const target = new URL("ultra-mobile-" + name + ".jpg", new URL("../evidence/", import.meta.url));
      await mobile.screenshot({ path: target.pathname, quality: 87, animations: "disabled" });
    }
  };

  await open(mobile, "mobile", "discover");
  const bottomNav = mobile.getByRole("navigation", { name: "底部导航" });
  assert.equal(await mobile.locator(".bottom-fade").count(), 0);
  assert.match(await bottomNav.evaluate((nav) => getComputedStyle(nav).backgroundColor), /0\.46/);
  const rail = mobile.locator(".hero-strip");
  const count = mobile.locator("#resume-count");
  assert.deepEqual(await rail.evaluate((strip) => [strip.scrollWidth > strip.clientWidth, strip.firstElementChild.getBoundingClientRect().left]), [true, 16]);
  assert.equal(await count.textContent(), "1 / 4");
  await rail.evaluate((strip) => strip.addEventListener("scrollend", () => { strip.dataset.swiped = "true"; }, { once: true }));
  const touch = await context.newCDPSession(mobile);
  const { x, y, width, height } = await rail.boundingBox();
  const touchPoint = (fraction) => [{ x: Math.round(x + width * fraction), y: Math.round(y + height / 2) }];
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: touchPoint(0.82) });
  for (const fraction of [0.65, 0.48, 0.32, 0.17]) {
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: touchPoint(fraction) });
  }
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await mobile.locator('.hero-strip[data-swiped="true"]').waitFor();
  assert.ok(await rail.evaluate((strip) => strip.scrollLeft > 150));
  await mobile.getByRole("button", { name: "上一部" }).click();
  await mobile.waitForFunction(() => !document.querySelector('[data-step="1"]').disabled);
  await mobile.getByRole("button", { name: "下一部" }).click();
  await mobile.waitForFunction(() => document.querySelector("#resume-count").textContent !== "1 / 4");
  await rail.locator(".hero-card").filter({ hasText: "沙丘：第二部" }).click();
  await route("player/[^/]+");
  await mobile.locator(".m-player").waitFor();

  await goMobile("discover");
  assert.equal(await mobile.locator(".m-discover-cast .cast-p").count(), 5);
  await photo("discover");
  await mobile.locator(".m-recent-series").scrollIntoViewIfNeeded();
  await photo("discover-recent");
  await activate(bottomNav, "片库");
  const filmCards = mobile.locator(".m-grid > .m-card");
  await filmCards.first().waitFor();
  const firstFilm = await filmCards.first().getAttribute("href");
  const portraitWidth = (await filmCards.first().locator(".art").boundingBox()).width;
  const category = mobile.getByRole("button", { name: "科幻", exact: true });
  await category.click();
  assert.equal(await category.getAttribute("aria-pressed"), "true");
  assert.ok(await filmCards.count() < 38);
  await mobile.getByRole("button", { name: "全部", exact: true }).click();
  const sort = mobile.locator('[data-sheet="sort"]');
  const filter = mobile.locator('[data-sheet="filter"]');
  await sort.click();
  assert.equal(await sheet.getByRole("heading").textContent(), "排序方式");
  assert.deepEqual(await sheet.evaluate((el) => {
    const nav = document.querySelector("#tabbar");
    return [Number(getComputedStyle(el).zIndex) > Number(getComputedStyle(nav).zIndex), nav.inert, getComputedStyle(el).backdropFilter.includes("blur")];
  }), [true, true, true]);
  await check("sort", "year");
  await check("direction", "asc");
  assert.equal(await filmCards.first().getAttribute("href"), firstFilm);
  await confirm();
  assert.notEqual(await filmCards.first().getAttribute("href"), firstFilm);
  assert.match(await sort.textContent(), /发行年份 ↑/);
  await sort.click();
  await sheet.getByRole("button", { name: "重置" }).click();
  await confirm();
  assert.equal(await filmCards.first().getAttribute("href"), firstFilm);
  await filter.click();
  assert.deepEqual(await sheet.locator("legend").allTextContents(), ["观看状态", "喜欢状态", "发行年份", "我的评分"]);
  await photo("filter");
  await check("seen", "未看");
  await mobile.keyboard.press("Escape");
  assert.equal(await sheet.count(), 0);
  assert.equal(await mobile.locator(":focus").getAttribute("data-sheet"), "filter");
  await filter.click();
  assert.ok(await sheet.locator('input[name="seen"][value="全部"]').isChecked());
  await check("seen", "未看");
  await sheet.getByRole("button", { name: /查看/ }).click();
  assert.ok((await filmCards.locator(".mt").allTextContents()).every((text) => !text.includes("已看")));
  await mobile.getByRole("button", { name: "切换为横图布局" }).click();
  assert.equal(await columns(mobile.locator(".m-grid")), 2);

  const catalog = mobile.getByRole("navigation", { name: "片库导航" });
  await activate(catalog, "演员");
  assert.equal(await mobile.getByRole("button", { name: /切换为/ }).count(), 0);
  assert.equal(await columns(mobile.locator(".m-grid")), 3);
  assert.equal((await filmCards.first().locator(".art").boundingBox()).width, portraitWidth);
  await filter.click();
  assert.deepEqual(await sheet.locator("legend").allTextContents(), ["收藏状态", "演员性别"]);
  assert.ok(await sheet.locator('input[name="gender"][value="女演员"]').isChecked());
  await check("favorite", "已收藏");
  await sheet.getByRole("button", { name: /查看/ }).click();
  assert.equal(await filmCards.count(), 2);
  await filter.click();
  await sheet.getByRole("button", { name: "重置" }).click();
  await sheet.getByRole("button", { name: /查看/ }).click();
  await filmCards.filter({ hasText: "安妮·海瑟薇" }).click();
  await mobile.getByRole("button", { name: "收藏演员" }).click();
  await activate(bottomNav, "发现");
  assert.equal(await mobile.locator(".m-discover-cast .cast-p").first().textContent(), "安妮·海瑟薇");

  await activate(bottomNav, "片库");
  await activate(catalog, "系列");
  assert.equal(await filter.count(), 0);
  assert.equal(await columns(mobile.locator(".m-grid")), 3);
  assert.equal(await filmCards.filter({ hasText: "黑暗骑士三部曲" }).locator(".m-cover-stack > div").count(), 3);
  await sort.click();
  assert.deepEqual(await sheet.locator('input[name="sort"]').evaluateAll((inputs) => inputs.map((input) => input.value)), ["count", "added"]);
  await sheet.getByRole("button", { name: "关闭" }).click();
  await mobile.getByRole("button", { name: "切换为横图布局" }).click();
  assert.equal(await columns(mobile.locator(".m-grid")), 2);
  await photo("series");
  await filmCards.filter({ hasText: "黑暗骑士三部曲" }).click();
  await mobile.getByRole("heading", { name: "黑暗骑士三部曲" }).waitFor();
  await activate(bottomNav, "发现");
  assert.equal(await mobile.locator(".m-recent-series strong").textContent(), "黑暗骑士三部曲");
  await open(web, "web", "discover");
  assert.equal(await web.locator(".disc-side .series-mini strong").textContent(), "黑暗骑士三部曲");
  assert.equal(await web.locator(".disc-side .people-list > a").count(), 5);
  assert.equal(await web.locator(".disc-side .people-list strong").first().textContent(), "安妮·海瑟薇");
  await open(web, "web", "series/dune");
  await mobile.locator(".m-recent-series strong").filter({ hasText: /^沙丘$/ }).waitFor();

  await activate(bottomNav, "收藏");
  const collectionNav = mobile.getByRole("navigation", { name: "收藏导航" });
  assert.equal(await collectionNav.getByRole("link").count(), 2);
  assert.match(await collectionNav.getByRole("link").first().textContent(), /收藏夹/);
  const folderCards = mobile.locator(".m-folder-card");
  assert.equal(await folderCards.first().locator(".m-folder-covers > span").count(), 1);
  assert.equal(await folderCards.nth(1).locator(".m-folder-covers > span").count(), 3);
  await photo("folders");
  await folderCards.first().click();
  await mobile.getByRole("heading", { name: "周末科幻马拉松" }).waitFor();
  await filmCards.filter({ hasText: "星际穿越" }).click();
  await mobile.getByRole("link", { name: "返回", exact: true }).click();
  await mobile.getByRole("heading", { name: "周末科幻马拉松" }).waitFor();
  await mobile.getByRole("link", { name: "返回收藏夹" }).click();
  await activate(collectionNav, /喜欢的影片/);
  assert.equal(await folderCards.count(), 0);
  assert.equal((await filmCards.first().locator(".art").boundingBox()).width, portraitWidth);
  const likedCard = filmCards.first();
  const likedHref = await likedCard.getAttribute("href");
  await likedCard.getByRole("button", { name: "喜欢" }).click();
  assert.notEqual(await filmCards.first().getAttribute("href"), likedHref);

  await activate(collectionNav, /收藏夹/);
  await mobile.getByRole("button", { name: "新建收藏夹" }).click();
  await sheet.getByLabel("收藏夹名称").fill("晚间片单");
  await sheet.getByRole("button", { name: "创建" }).click();
  await folderCards.first().filter({ hasText: "晚间片单" }).click();
  await mobile.getByText("这个收藏夹还没有影片").waitFor();
  await goMobile("film/dune2");
  await mobile.getByRole("button", { name: "加入收藏夹" }).click();
  await sheet.getByRole("searchbox").fill("晚间片单");
  await sheet.getByRole("checkbox", { name: "晚间片单" }).check();
  await sheet.getByRole("searchbox").fill("不会匹配");
  assert.ok(await sheet.getByText("没有匹配的收藏夹").isVisible());
  await sheet.getByRole("button", { name: "保存" }).click();
  await activate(bottomNav, "收藏");
  await folderCards.first().click();
  await filmCards.filter({ hasText: "沙丘：第二部" }).waitFor();
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth), 390);

  await activate(bottomNav, "片库");
  const librarySearch = (label) => mobile.getByRole("searchbox", { name: label });
  const searchTrigger = mobile.locator(".m-library-search-toggle");
  const closeSearch = mobile.getByRole("button", { name: "完成", exact: true });
  const clearSearch = mobile.getByRole("button", { name: "清除搜索关键词" });
  const titleSearch = librarySearch("搜索影片名称");
  const actorsSearch = librarySearch("搜索演员姓名");
  const seriesSearch = librarySearch("搜索系列名称");
  const countResults = mobile.locator("#m-library-count");
  const searchText = "沙丘";
  const toolbar = mobile.locator(".m-library-toolbar");
  const toolbarHeight = (await toolbar.boundingBox()).height;
  const categoryTop = (await mobile.locator(".m-cats").boundingBox()).y;
  const resultsTop = (await mobile.locator("#m-library-results").boundingBox()).y;
  assert.equal(await titleSearch.count(), 0);
  await searchTrigger.click();
  assert.equal((await toolbar.boundingBox()).height, toolbarHeight);
  assert.equal((await mobile.locator(".m-cats").boundingBox()).y, categoryTop);
  assert.equal((await mobile.locator("#m-library-results").boundingBox()).y, resultsTop);
  assert.equal(await mobile.locator(":focus").getAttribute("id"), "m-library-query");
  await titleSearch.fill("ＩＮＴＥＲＳＴＥＬＬＡＲ");
  assert.equal(await filmCards.count(), 1);
  assert.match(await filmCards.first().textContent(), /星际穿越/);
  assert.equal(await countResults.textContent(), "1 个结果");
  await titleSearch.press("Enter");
  assert.equal(await titleSearch.count(), 0);
  assert.match(await searchTrigger.getAttribute("aria-label"), /ＩＮＴＥＲＳＴＥＬＬＡＲ/);

  await searchTrigger.click();
  await titleSearch.fill(searchText);
  assert.equal(await filmCards.count(), 2);
  await photo("library-search-expanded");
  await closeSearch.click();
  assert.equal(await searchTrigger.textContent().then((text) => text.trim()), searchText);
  assert.ok(await catalog.isVisible());
  await photo("library-search");
  await mobile.getByRole("button", { name: "动画", exact: true }).click();
  assert.equal(await filmCards.count(), 0);
  assert.ok(await mobile.getByText("当前筛选下没有匹配的影片").isVisible());
  await mobile.getByRole("button", { name: "查看全部匹配" }).click();
  assert.equal(await filmCards.count(), 2);
  assert.match(await searchTrigger.getAttribute("aria-label"), /沙丘/);

  await activate(catalog, "演员");
  assert.equal(await searchTrigger.getAttribute("aria-label"), "搜索演员姓名");
  await searchTrigger.click();
  await actorsSearch.fill("Anne Hathaway");
  assert.equal(await filmCards.count(), 1);
  assert.match(await filmCards.first().textContent(), /安妮·海瑟薇/);
  await actorsSearch.fill("Matthew McConaughey");
  assert.equal(await filmCards.count(), 0);
  await mobile.getByRole("button", { name: "查看全部匹配" }).click();
  assert.match(await filmCards.first().textContent(), /马修·麦康纳/);
  await closeSearch.click();

  await activate(catalog, "系列");
  await searchTrigger.click();
  await seriesSearch.fill("阿凡达");
  assert.equal(await filmCards.count(), 1);
  assert.match(await filmCards.first().textContent(), /阿凡达/);
  await seriesSearch.press("Escape");
  assert.equal(await seriesSearch.count(), 0);
  assert.equal(await filmCards.count(), 1);
  await searchTrigger.click();
  await seriesSearch.fill("没有这个系列");
  assert.ok(await mobile.getByText("没有找到匹配的系列").isVisible());
  await clearSearch.click();
  assert.equal(await seriesSearch.inputValue(), "");
  assert.equal(await filmCards.count(), 6);
  await closeSearch.click();

  await activate(catalog, "影片");
  assert.match(await searchTrigger.getAttribute("aria-label"), /沙丘/);
  await filmCards.filter({ hasText: "沙丘：第二部" }).click();
  await mobile.getByRole("link", { name: "返回", exact: true }).click();
  await searchTrigger.waitFor();
  assert.match(await searchTrigger.getAttribute("aria-label"), /沙丘/);
  await searchTrigger.click();
  assert.equal(await titleSearch.inputValue(), searchText);
  await clearSearch.click();
  assert.equal(await titleSearch.inputValue(), "");
  assert.equal(await filmCards.count(), 38);
  await mobile.setViewportSize({ width: 320, height: 640 });
  assert.equal(await mobile.evaluate(() => document.querySelector("#scroll").scrollWidth), 320);
  await titleSearch.fill("这是一个足够长的搜索词，用于确认较窄的页签行不会换行");
  await closeSearch.click();
  assert.equal((await toolbar.boundingBox()).height, toolbarHeight);
  assert.equal(await mobile.evaluate(() => document.querySelector("#scroll").scrollWidth), 320);

  await mobile.setViewportSize({ width: 390, height: 844 });
  await activate(bottomNav, "我的");
  const profile = mobile.locator(".m-profile");
  await profile.getByRole("heading", { name: "Wuxinbo" }).waitFor();
  assert.deepEqual(await profile.locator(".stat-mini span").allTextContents(), ["影片", "已喜欢", "已看"]);
  assert.equal(await profile.getByText(/观看记录|默认清晰度|字幕语言|仅局域网播放|0\.9\.4|Mac · 在线/).count(), 0);
  assert.match(await profile.getByRole("link", { name: /收藏夹/ }).textContent(), /5 个/);
  await photo("profile");

  const likedShortcut = profile.getByRole("link", { name: /喜欢的影片/ });
  const likedCount = Number(await likedShortcut.locator("b").textContent());
  await likedShortcut.click();
  await collectionNav.getByRole("link", { name: /喜欢的影片/ }).and(mobile.locator('[aria-current="page"]')).waitFor();
  assert.equal(await filmCards.count(), likedCount);
  await activate(bottomNav, "我的");

  const watchedShortcut = profile.getByRole("link", { name: /看过的影片/ });
  const watchedCount = Number(await watchedShortcut.locator("b").textContent());
  await watchedShortcut.click();
  await mobile.waitForURL(/library\?watched=true$/);
  await filmCards.first().waitFor();
  assert.equal(await filmCards.count(), watchedCount);
  assert.ok((await filmCards.locator(".mt").allTextContents()).every((text) => text.includes("已看")));
  await filmCards.first().click();
  await mobile.getByRole("button", { name: "已看过" }).click();
  await activate(bottomNav, "我的");
  assert.equal(Number(await watchedShortcut.locator("b").textContent()), watchedCount - 1);

  const resumeShortcut = profile.getByRole("link", { name: /继续观看/ });
  const resumeCount = Number(await resumeShortcut.locator(".v").textContent().then((value) => value.split(" ")[0]));
  await resumeShortcut.click();
  await rail.waitFor();
  assert.equal(await rail.locator(".hero-card").count(), resumeCount);
  await activate(bottomNav, "我的");
  await profile.getByRole("link", { name: /收藏夹/ }).click();
  await collectionNav.getByRole("link", { name: /收藏夹/ }).and(mobile.locator('[aria-current="page"]')).waitFor();
  assert.equal(await folderCards.count(), 5);
  await activate(bottomNav, "我的");
  assert.equal(await profile.getByRole("link", { name: "进入管理端" }).count(), 0);
  const themes = profile.getByRole("group", { name: "主题色" });
  assert.equal(await themes.getByRole("button").count(), 6);
  const jade = themes.getByRole("button", { name: /翡翠/ });
  await jade.click();
  assert.equal(await jade.getAttribute("aria-pressed"), "true");
  assert.equal(await mobile.locator("html").getAttribute("data-theme"), "jade");

  const server = profile.getByRole("button", { name: /服务器地址/ });
  const address = sheet.getByRole("textbox", { name: "服务器根地址" });
  const saveAddress = sheet.getByRole("button", { name: "保存地址" });
  assert.match(await server.textContent(), /未配置/);
  await server.click();
  await sheet.getByRole("heading", { name: "服务器地址" }).waitFor();
  let health = "ok";
  let upstreamPath;
  healthFixture = createServer((request, response) => {
    upstreamPath = request.url;
    if (health === "unexpected") return response.end("Not a video-x instance");
    response.writeHead(health === "ok" ? 200 : 503, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ status: health }));
  });
  await new Promise((resolve) => healthFixture.listen(0, "127.0.0.1", resolve));
  const fixtureAddress = `http://127.0.0.1:${healthFixture.address().port}/`;
  const probe = sheet.getByRole("button", { name: "测试连接" });
  const result = sheet.locator("#m-server-result");
  await address.fill(fixtureAddress);
  await probe.click();
  await result.filter({ hasText: /连接成功/ }).waitFor();
  assert.equal(upstreamPath, "/api/health/ready");
  assert.equal(await mobile.evaluate(() => localStorage.getItem("vx-ultra-mobile-server")), null);
  const denied = await mobile.request.post(`${base}/__preview/connection`, {
    headers: { Origin: "https://cross-origin.example" },
    data: { address: fixtureAddress },
  });
  assert.equal(denied.status(), 403);
  health = "unavailable";
  await probe.click();
  await result.filter({ hasText: /尚未就绪/ }).waitFor();
  health = "unexpected";
  await probe.click();
  await result.filter({ hasText: /未识别到/ }).waitFor();
  const realAddress = process.env.ULTRA_TEST_SERVER_URL;
  if (realAddress) {
    await address.fill(realAddress);
    assert.equal(await result.textContent(), "");
    await probe.click();
    await result.filter({ hasText: /连接成功/ }).waitFor();
    await photo("server");
  } else {
    await address.fill("");
    await photo("server");
  }
  await address.fill("http://media.example.com");
  await saveAddress.click();
  assert.match(await sheet.getByRole("alert").textContent(), /HTTPS/);
  await address.fill("https://media.example.com/api?test=1");
  await saveAddress.click();
  assert.match(await sheet.getByRole("alert").textContent(), /根地址/);
  assert.equal(await address.getAttribute("aria-invalid"), "true");
  await address.fill("https://media.example.com:8443");
  await saveAddress.click();
  await sheet.waitFor({ state: "hidden" });
  assert.match(await server.textContent(), /https:\/\/media\.example\.com:8443\//);
  assert.equal(await mobile.locator(":focus").getAttribute("data-sheet"), "server");
  await server.click();
  await address.fill("https://another.example.com");
  await sheet.getByRole("button", { name: "取消" }).click();
  await mobile.reload();
  await server.waitFor();
  assert.match(await server.textContent(), /media\.example\.com:8443/);
  assert.equal(await jade.getAttribute("aria-pressed"), "true");
  assert.equal(await mobile.locator("html").getAttribute("data-theme"), "jade");
  await server.click();
  assert.equal(await address.inputValue(), "https://media.example.com:8443/");
  await address.fill("http://10.0.2.2:5120");
  await saveAddress.click();
  await sheet.waitFor({ state: "hidden" });
  assert.match(await server.textContent(), /10\.0\.2\.2:5120/);

  const frame = await browser.newPage({ viewport: { width: 1440, height: 950 }, reducedMotion: "reduce" });
  await open(frame, "mobile", "discover");
  const previewRail = frame.locator(".hero-strip");
  const bounds = await previewRail.boundingBox();
  await frame.mouse.move(bounds.x + bounds.width * 0.78, bounds.y + bounds.height / 2);
  await frame.mouse.down();
  await frame.mouse.move(bounds.x + bounds.width * 0.16, bounds.y + bounds.height / 2, { steps: 10 });
  await frame.mouse.up();
  await frame.waitForFunction(() => document.querySelector(".hero-strip").scrollLeft > 120);
  assert.ok(frame.url().endsWith("#/discover"));
  assert.deepEqual(errors, []);
  console.log("Ultra 移动端验证通过（390px 触屏、桌面手机预览、Web 共享记录）");
} finally {
  healthFixture?.close();
  await browser.close();
}
