import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const base = process.env.VX_PREVIEW_URL ?? "http://127.0.0.1:4178";
const sample = JSON.parse(await readFile(new URL("../prototype/data/library.json", import.meta.url)));
const browser = await chromium.launch({ channel: "chrome" });

try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport, reducedMotion: "reduce" });
    const visit = (path) => page.goto(new URL(path, base).href);
    const cards = () => page.locator(".movie-card").evaluateAll((items) => items.map((item) => item.dataset.id));
    const people = () => page.locator(".person-library").evaluateAll((items) => items.map((item) => item.querySelector("h3").textContent));
    const assertFits = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const sort = async (label) => {
      await page.locator("#sort-trigger").click();
      await page.getByRole("menuitemradio", { name: label, exact: true }).click();
    };

    await visit("/collections.html");
    for (const [folder, kind] of [["screen-picks", "backdrop"], ["weekend", "backdrop"], ["scifi", "backdrop"], ["rewatch", "empty"]]) {
      const art = page.locator(`#folder-${folder} .collection-art`);
      await art.waitFor();
      const bounds = await art.boundingBox();
      assert(Math.abs(bounds.width / bounds.height - 16 / 9) < 0.03);
      if (kind === "empty") {
        assert.equal(await art.locator("img").count(), 0);
        assert(await art.locator("svg").isVisible());
      } else {
        assert.equal(await art.locator("img").count(), 1);
        const cover = await art.locator("img").evaluate(async (image) => {
          await image.decode();
          return [getComputedStyle(image).objectFit, image.naturalWidth / image.naturalHeight];
        });
        assert.equal(cover[0], "cover");
        assert(cover[1] > 1);
      }
    }
    await page.locator("#folder-weekend").click();
    assert.deepEqual((await cards()).sort(), ["arrival", "dune2"]);
    await page.locator("#card-dune2").click();
    await page.locator("#page-back").click();
    await page.waitForURL("**/index.html?collection=weekend");
    await page.locator("#page-back").click();
    await page.waitForURL("**/collections.html");
    await page.locator("#folder-rewatch").click();
    await page.getByRole("heading", { name: "收藏夹还是空的" }).waitFor();
    await page.locator("#page-back").click();
    await page.waitForURL("**/collections.html");
    await visit("/detail.html?id=blade-runner");
    await page.locator('[data-action="collections"]').click();
    await page.locator('input[name="collection"][value="rewatch"]').check();
    await page.locator('[data-action="apply-collections"]').click();
    await page.locator("#modal").waitFor({ state: "hidden" });
    await page.locator("#nav-collections").click();
    const portrait = page.locator("#folder-rewatch .poster-cover img");
    await portrait.waitFor();
    assert.equal(await portrait.evaluate((image) => getComputedStyle(image).objectFit), "contain");
    await assertFits();
    await page.locator("#profile-trigger").click();
    const accents = new Set();
    for (const [label, id] of [["玫瑰夜幕", "rose"], ["深海青", "fjord"], ["琥珀棕", "amber"], ["暮色紫", "iris"]]) {
      const button = page.getByRole("button", { name: label });
      await button.click();
      assert.equal(await button.getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator("html").getAttribute("data-theme"), id);
      accents.add(await page.locator("html").evaluate((el) => getComputedStyle(el).getPropertyValue("--accent").trim()));
    }
    assert.equal(accents.size, 4);
    await page.reload();
    await page.locator("#folder-weekend").waitFor();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "iris");
    await assertFits();

    await visit("/discover.html");
    const resume = page.getByRole("button", { name: /继续观看沙丘2.*38:00/ });
    await resume.click();
    const playback = page.getByRole("dialog", { name: "沙丘2" });
    await playback.waitFor();
    assert.equal(await playback.locator("#player-position").textContent(), "38:00");
    await page.keyboard.press("Space");
    await playback.getByRole("button", { name: "播放", exact: true }).waitFor();
    await page.keyboard.press("ArrowRight");
    assert.equal(await playback.locator("#player-position").textContent(), "38:10");
    const fullscreen = playback.getByRole("button", { name: "全屏", exact: true });
    const controlBounds = await fullscreen.boundingBox();
    assert(controlBounds.x + controlBounds.width <= viewport.width);
    if (viewport.width > 640) {
      await fullscreen.click();
      await playback.getByRole("button", { name: "退出全屏" }).waitFor();
      await page.keyboard.press("Escape");
      await fullscreen.waitFor();
      assert(await playback.isVisible());
    }
    await playback.getByRole("button", { name: "版本", exact: true }).click();
    await playback.getByRole("radio", { name: "1080p 兼容版" }).check();
    assert.equal(await playback.locator("#player-version-label").textContent(), "1080p 兼容版");
    assert.equal(await playback.locator("#player-position").textContent(), "38:10");
    await playback.getByRole("button", { name: "字幕", exact: true }).click();
    await page.keyboard.press("Escape");
    assert(await playback.isVisible());
    await playback.getByRole("button", { name: "字幕", exact: true }).click();
    await playback.getByRole("radio", { name: "简体中文" }).check();
    await playback.getByRole("button", { name: "简体中文", exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await playback.waitFor({ state: "hidden" });
    const updatedResume = page.getByRole("button", { name: /继续观看沙丘2.*38:10/ });
    assert(await updatedResume.evaluate((el) => el === document.activeElement));
    assert.deepEqual(await cards(), [...sample.movies].sort((a, b) => a.addedOrder - b.addedOrder).slice(0, 8).map((m) => m.id));
    await page.locator("#card-dune2").click();
    await page.locator("#detail-play").click();
    assert.equal(await playback.locator("#player-version-label").textContent(), "1080p 兼容版");
    await playback.getByRole("button", { name: "版本", exact: true }).click();
    await playback.getByRole("radio", { name: "4K 原版" }).check();
    await playback.getByRole("button", { name: "关闭播放器" }).click();
    await playback.waitFor({ state: "hidden" });
    await page.locator("#page-back").click();
    await page.waitForURL("**/discover.html");
    await page.locator("#card-dune2").waitFor();
    await assertFits();
    await page.getByRole("link", { name: "全部影片" }).click();
    await page.waitForURL("**/index.html?tab=films");

    await visit("/index.html?tab=films");
    await sort("添加时间 · 新到旧");
    assert.deepEqual(await cards(), [...sample.movies].sort((a, b) => a.addedOrder - b.addedOrder).map((m) => m.id));
    await sort("添加时间 · 旧到新");
    assert.deepEqual(await cards(), [...sample.movies].sort((a, b) => b.addedOrder - a.addedOrder).map((m) => m.id));
    for (const [label, direction] of [["发行时间 · 新到旧", -1], ["发行时间 · 旧到新", 1]]) {
      await sort(label);
      const years = (await cards()).map((id) => sample.movies.find((m) => m.id === id).year).filter(Boolean);
      assert.deepEqual(years, [...years].sort((a, b) => direction * (a - b)));
    }
    assert.equal(await page.locator('[data-id="dune2"] .subtitle-badge').textContent(), "中字");
    await page.locator("#filter-trigger").click();
    const panel = page.locator("#film-filters:popover-open");
    assert.match(await panel.evaluate((el) => getComputedStyle(el).backdropFilter), /blur/);
    assert(await panel.isVisible());
    const bounds = await panel.boundingBox();
    assert(bounds.x >= 0 && bounds.x + bounds.width <= viewport.width && bounds.y + bounds.height <= viewport.height, JSON.stringify(bounds));
    await panel.getByText("有中文字幕", { exact: true }).click();
    await panel.getByText("4K", { exact: true }).click();
    await panel.getByRole("button", { name: "应用筛选" }).click();
    assert.deepEqual(await cards(), ["dune2"]);
    await page.locator("#card-dune2").click();
    await page.locator("#page-back").click();
    await page.locator("#card-dune2").waitFor();
    assert.deepEqual(await cards(), ["dune2"]);
    await page.locator("#filter-trigger").click();
    await panel.getByRole("button", { name: "重置" }).click();
    await page.keyboard.press("Escape");
    assert.deepEqual(await cards(), ["dune2"]);
    await page.locator("#filter-trigger").click();
    await panel.getByText("无中文字幕", { exact: true }).click();
    await panel.getByText("1080p", { exact: true }).click();
    await panel.getByRole("button", { name: "应用筛选" }).click();
    assert.deepEqual(await cards(), ["arrival"]);
    await assertFits();

    await visit("/index.html?tab=people");
    for (const [label, gender] of [["男演员", "male"], ["女演员", "female"]]) {
      await page.getByRole("button", { name: label, exact: true }).click();
      assert.deepEqual((await people()).sort(), sample.people.filter((p) => p.gender === gender).map((p) => p.name).sort());
    }
    await page.getByRole("button", { name: "全部演员" }).click();
    for (const [label, key, direction] of [
      ["作品数 · 多到少", "count", -1], ["作品数 · 少到多", "count", 1],
      ["创建时间 · 新到旧", "createdAt", -1], ["创建时间 · 旧到新", "createdAt", 1],
    ]) {
      await sort(label);
      const values = (await people()).map((name) => {
        const actor = sample.people.find((p) => p.name === name);
        return key === "count" ? new Set([...actor.mediaIds, ...sample.movies.filter((m) => m.actors?.includes(name)).map((m) => m.id)]).size : Date.parse(actor.createdAt);
      });
      assert.deepEqual(values, [...values].sort((a, b) => direction * (a - b)));
    }
    await assertFits();

    await visit("/index.html?tab=series");
    await page.locator("#sort-trigger").click();
    const seriesMenu = page.locator("#sort-menu");
    assert.match(await seriesMenu.evaluate((el) => getComputedStyle(el).backdropFilter), /blur/);
    assert.equal(await seriesMenu.getByRole("menuitemradio").count(), 2);
    await page.keyboard.press("Escape");
    for (const [label, direction] of [["馆藏数量 · 多到少", -1], ["馆藏数量 · 少到多", 1]]) {
      await sort(label);
      const counts = await page.locator(".series-card").evaluateAll((items) =>
        items.map((item) => Number(item.querySelector(".series-caption > span").textContent.match(/\d+/)[0])));
      assert.deepEqual(counts, [...counts].sort((a, b) => direction * (a - b)));
    }
    const covers = page.locator("#series-bond .member-poster");
    await covers.first().waitFor();
    assert.equal(await covers.count(), 3);
    assert.equal(await page.locator(".series-library .series-art").count(), 0);
    const front = await covers.nth(0).boundingBox(), rear = await covers.nth(2).boundingBox();
    const stack = await page.locator("#series-bond .series-posters").boundingBox();
    assert(front.width >= stack.width * 0.75 && rear.x + rear.width <= stack.x + stack.width);
    assert(rear.x > front.x && rear.x < front.x + front.width && rear.x + rear.width > front.x + front.width);
    await assertFits();

    const duneCover = page.locator("#series-dune .member-0 img");
    const artwork = async (layer) => layer.evaluate(async (el) => {
      const img = el.querySelector("img");
      await img.decode();
      const bounds = el.getBoundingClientRect();
      return { frame: bounds.width / bounds.height, source: img.naturalWidth / img.naturalHeight,
        fit: getComputedStyle(img).objectFit, fill: getComputedStyle(el, "::before").filter };
    });
    for (const [label, ratio] of [["海报布局", 2 / 3], ["横图布局", 3 / 2]]) {
      const button = page.getByRole("button", { name: label, exact: true });
      await button.click();
      assert.equal(await button.getAttribute("aria-pressed"), "true");
      const [wide, tall] = await Promise.all([artwork(duneCover.locator("..")), artwork(covers.first())]);
      assert(wide.source > 1 && tall.source < 1);
      for (const item of [wide, tall]) {
        assert(Math.abs(item.frame - ratio) < 0.025);
        assert.equal(item.fit, "contain");
        assert.match(item.fill, /blur/);
      }
      assert.equal(await page.locator("#series-dune .member-1 img").count(), 1);
      await assertFits();
    }
    await page.locator("#series-dune").click();
    await page.locator("#page-back").click();
    await page.locator(".series-library.landscape").waitFor();
    await page.locator("#profile-trigger").click();
    const manage = page.getByRole("link", { name: /管理端/ });
    assert.equal(await manage.getAttribute("href"), "http://localhost:8280/manage/");
    assert.equal(await manage.getAttribute("target"), "_blank");
    const [admin] = await Promise.all([page.waitForEvent("popup"), manage.click()]);
    await admin.waitForURL("http://localhost:8280/manage/**");
    assert.match(admin.url(), /^http:\/\/localhost:8280\/manage\//);
    await admin.close();
    assert.match(page.url(), /tab=series/);

    await visit("/detail.html?id=dune2");
    await page.locator("#edition-trigger").click();
    const editions = page.locator("#edition-menu");
    assert.match(await editions.evaluate((el) => getComputedStyle(el).backdropFilter), /blur/);
    await editions.getByRole("menuitemradio", { name: /1080p 兼容版/ }).click();
    assert.match(await page.locator("#edition-trigger").textContent(), /1080p 兼容版/);
    const gallery = page.locator(".stills-grid button");
    assert.equal(await gallery.count(), 4);
    await gallery.last().click();
    assert(await page.getByRole("dialog", { name: "剧照 4 / 4" }).isVisible());
    assert.match(await page.locator("#modal").evaluate((el) => getComputedStyle(el).backdropFilter), /blur/);
    await page.keyboard.press("ArrowRight");
    assert(await page.getByRole("dialog", { name: "剧照 1 / 4" }).isVisible());
    await page.keyboard.press("ArrowLeft");
    assert(await page.getByRole("dialog", { name: "剧照 4 / 4" }).isVisible());
    await page.getByRole("button", { name: "下一张" }).click();
    assert(await page.getByRole("dialog", { name: "剧照 1 / 4" }).isVisible());
    await page.keyboard.press("Escape");
    await page.locator("#modal").waitFor({ state: "hidden" });
    assert(await gallery.last().evaluate((el) => el === document.activeElement));

    await visit("/detail.html?id=arrival");
    const play = page.locator(".play-row"), actions = page.locator(".personal-actions");
    await play.waitFor();
    const playBox = await play.boundingBox(), actionsBox = await actions.boundingBox();
    assert(actionsBox.y - playBox.y - playBox.height < 48);
    const still = page.getByRole("button", { name: "查看降临剧照 1" });
    await still.click();
    assert(await page.getByRole("dialog", { name: "剧照 1 / 1" }).isVisible());
    await page.keyboard.press("Escape");
    await page.locator("#modal").waitFor({ state: "hidden" });
    assert(await still.evaluate((element) => element === document.activeElement));
    await assertFits();

    await visit("/detail.html?id=blade-runner");
    const summary = page.locator(".single-series-summary");
    await summary.waitFor();
    assert((await summary.boundingBox()).width < 360);
    assert.equal(await page.locator(".stills-section").count(), 0);
    await summary.getByRole("link", { name: "查看系列" }).click();
    await page.waitForURL("**/series.html?id=*");
    await assertFits();
    await page.close();
    console.log(`Web prototype passed at ${viewport.width} × ${viewport.height}`);
  }
} finally {
  await browser.close();
}
