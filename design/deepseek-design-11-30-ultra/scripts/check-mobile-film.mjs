import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const base = process.env.ULTRA_PREVIEW_URL ?? "http://127.0.0.1:4192";
const browser = await chromium.launch(process.env.ULTRA_BROWSER_CHANNEL ? { channel: process.env.ULTRA_BROWSER_CHANNEL } : {});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
  });
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400 && response.url().startsWith(base)) errors.push(`${response.status()} ${response.url()}`);
  });
  const open = async (route) => {
    await page.goto(`${base}/mobile/index.html#/${route}`);
    await page.locator("#scroll > *").first().waitFor();
  };
  const photo = async (name) => {
    if (!process.argv.includes("--evidence")) return;
    await page.locator(".toast").waitFor({ state: "detached" });
    const output = new URL(`../evidence/ultra-mobile-film-${name}.jpg`, import.meta.url);
    await page.screenshot({ path: fileURLToPath(output), quality: 87, animations: "disabled" });
  };
  const detail = page.locator(".m-film-detail");
  const dialog = page.getByRole("dialog");
  const scrollCenter = (locator) => locator.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const touch = await page.context().newCDPSession(page);

  await open("film/dune2?collection=sci-fi-weekend");
  await detail.getByRole("heading", { name: "沙丘：第二部", exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  const like = detail.getByRole("button", { name: "喜欢", exact: true });
  const collection = detail.getByRole("button", { name: "加入收藏夹", exact: true });
  const versions = detail.getByRole("region", { name: /播放版本/ });
  const fourK = versions.getByRole("button", { name: /4K UHD/ });
  const fullHD = versions.getByRole("button", { name: /1080p/ });
  assert.equal(await fourK.getAttribute("aria-pressed"), "true");
  assert.match(await versions.locator("code").textContent(), /2160p/);
  assert.ok((await like.boundingBox()).height >= 48);
  assert.ok((await collection.boundingBox()).height >= 48);
  await photo("detail");
  await like.click();
  assert.equal(await like.getAttribute("aria-pressed"), "false");
  assert.equal(await like.textContent().then((text) => text.trim()), "喜欢");
  const favoritesNav = page.getByRole("navigation", { name: "底部导航" }).getByRole("link", { name: "收藏" });
  await favoritesNav.click();
  await page.getByRole("link", { name: /喜欢的影片/ }).click();
  await page.locator(".m-seg").getByRole("link", { name: /喜欢的影片/ }).and(page.locator('[aria-current="page"]')).waitFor();
  assert.equal(await page.locator('.m-card[data-film="dune2"]').count(), 0);
  await open("film/dune2?collection=sci-fi-weekend");
  await like.click();
  assert.equal(await like.getAttribute("aria-pressed"), "true");
  assert.match(await like.textContent(), /已喜欢/);

  await scrollCenter(versions);
  await fullHD.click();
  assert.equal(await fullHD.getAttribute("aria-pressed"), "true");
  assert.equal(await fourK.getAttribute("aria-pressed"), "false");
  assert.match(await versions.locator("code").textContent(), /1080p\.BluRay\.mp4/);
  assert.match(await detail.locator(".d-tags").textContent(), /1920×1080/);
  assert.match(await versions.evaluate((section) => getComputedStyle(section).backdropFilter), /blur/);
  await photo("versions");
  const play = detail.getByRole("link", { name: /继续播放/ });
  await scrollCenter(play);
  await play.click();
  await page.locator(".m-player").waitFor();
  assert.match(await page.locator("[data-player-edition]").textContent(), /1080p/);
  await page.getByRole("button", { name: "暂停", exact: true }).click();
  const time = await page.locator("#m-now").textContent();
  await page.getByRole("button", { name: "版本", exact: true }).click();
  await dialog.getByRole("button", { name: /4K UHD/ }).click();
  assert.match(await page.locator("[data-player-edition]").textContent(), /4K UHD/);
  assert.equal(await page.locator("#m-now").textContent(), time);
  assert.equal(await page.getByRole("button", { name: "播放", exact: true }).count(), 1);
  await page.getByRole("link", { name: "返回" }).click();
  await detail.waitFor();
  assert.equal(await fourK.getAttribute("aria-pressed"), "true");
  assert.equal(await detail.getByRole("link", { name: "返回" }).getAttribute("href"), "#/collections/sci-fi-weekend");

  const middle = detail.getByRole("button", { name: "查看剧照 2", exact: true });
  await scrollCenter(detail.getByRole("heading", { name: /剧照/ }));
  const strip = detail.locator(".d-still-strip");
  assert.ok(await strip.evaluate((element) => element.scrollWidth > element.clientWidth));
  await middle.click();
  const galleryTitle = dialog.getByRole("heading");
  assert.equal(await galleryTitle.textContent(), "剧照 2 / 3");
  const still = dialog.locator(".m-still-image");
  assert.match(await still.locator("img").getAttribute("alt"), /剧照 2$/);
  assert.match(await dialog.evaluate((element) => getComputedStyle(element).backdropFilter), /blur/);
  await dialog.getByRole("button", { name: "下一张" }).click();
  assert.equal(await galleryTitle.textContent(), "剧照 3 / 3");
  await page.keyboard.press("ArrowRight");
  assert.equal(await galleryTitle.textContent(), "剧照 1 / 3");
  const region = await still.boundingBox();
  const point = (fraction) => [{ x: Math.round(region.x + region.width * fraction), y: Math.round(region.y + region.height / 2) }];
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(0.8) });
  await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: point(0.52) });
  await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: point(0.22) });
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  assert.equal(await galleryTitle.textContent(), "剧照 2 / 3");
  await dialog.getByRole("button", { name: "上一张" }).click();
  assert.equal(await galleryTitle.textContent(), "剧照 1 / 3");
  await photo("stills");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await page.locator(":focus").getAttribute("aria-label"), "查看剧照 2");

  await page.evaluate(async () => {
    const { collections } = await import("/assets/js/data.js");
    for (let index = 1; index <= 20; index++) {
      collections.push({ id: `preview-${index}`, name: `测试片单 ${index}`, films: ["dune2", "interstellar"] });
    }
  });
  await scrollCenter(collection);
  await collection.click();
  assert.match(await dialog.locator("header p").textContent(), /沙丘：第二部 · 2024/);
  const results = dialog.locator(".m-collector-results");
  assert.ok(await results.evaluate((element) => element.scrollHeight > element.clientHeight));
  await photo("collector");
  const search = dialog.getByRole("searchbox");
  const sciFi = dialog.getByRole("checkbox", { name: "周末科幻马拉松" });
  assert.ok(await sciFi.isChecked());
  await search.fill("４Ｋ");
  await dialog.getByRole("checkbox", { name: "4K 修复待看" }).check();
  await search.fill("两晚连看");
  await sciFi.uncheck();
  await dialog.getByRole("button", { name: "取消" }).click();
  assert.equal(await page.locator(":focus").textContent().then((text) => text.trim()), "加入收藏夹");
  assert.equal(await detail.locator(".d-membership").getByRole("link", { name: "4K 修复待看" }).count(), 0);
  assert.equal(await detail.locator(".d-membership").getByRole("link", { name: "周末科幻马拉松" }).count(), 1);

  const add = detail.getByRole("button", { name: "添加到收藏夹" });
  await scrollCenter(add);
  await add.click();
  await sciFi.uncheck();
  await dialog.getByRole("button", { name: "新建" }).click();
  await dialog.getByLabel("收藏夹名称").fill("周五电影夜");
  await dialog.getByRole("button", { name: "创建" }).click();
  assert.ok(await dialog.getByRole("checkbox", { name: "周五电影夜" }).isChecked());
  await dialog.getByRole("button", { name: "保存" }).click();
  assert.equal(await page.locator(":focus").getAttribute("aria-label"), "添加到收藏夹");
  assert.equal(await detail.locator(".d-membership").getByRole("link", { name: "周末科幻马拉松" }).count(), 0);
  await detail.locator(".d-membership").getByRole("link", { name: "周五电影夜" }).click();
  await page.getByRole("heading", { name: "周五电影夜" }).waitFor();
  assert.equal(await page.locator('.m-card[data-film="dune2"]').count(), 1);

  await open("film/inside-out-2");
  await detail.getByRole("heading", { name: "头脑特工队2", exact: true }).waitFor();
  assert.equal(await detail.locator(".d-stills").count(), 0);
  assert.equal(await versions.getByRole("button").count(), 1);
  assert.equal(await versions.getByRole("button").getAttribute("aria-pressed"), "true");
  await page.setViewportSize({ width: 320, height: 640 });
  assert.equal(await page.evaluate(() => document.querySelector("#scroll").scrollWidth), 320);
  assert.deepEqual(errors, []);
  console.log("Ultra 移动端影片详情通过（390px 触屏、320px 布局、版本、剧照、喜欢和收藏夹）");
} finally {
  await browser.close();
}
