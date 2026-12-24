import { build } from "esbuild";
import { chromium } from "playwright";
import { repo } from "./deployment-layout.mjs";

// Reuse the editor's canvas scoring, JPEG export, deduplication and uploads.
// An empty same-origin page gives the SDK its normal authenticated fetch context.
export async function withFrameSession(origin, login, run) {
  const bundle = await build({
    absWorkingDir: repo,
    entryPoints: ["apps/admin/src/features/film-editor/artworkFrames.ts"],
    bundle: true,
    write: false,
    platform: "browser",
    format: "iife",
    globalName: "videoXFrames",
  });
  const browser = await chromium.launch({
    channel: "chrome",
    handleSIGINT: false,
  });
  try {
    const context = await browser.newContext({ baseURL: origin });
    async function api(path, method = "GET", data) {
      const response = await context.request.fetch("/api/" + path, {
        method,
        data,
        headers: { origin },
        maxRedirects: 0,
      });
      try {
        const body = await response.json().catch(() => null);
        if (!response.ok() || !body) {
          const status = response.status();
          throw Object.assign(Error(body?.code ?? "HTTP " + status), {
            fatal: status === 401 || status === 403,
          });
        }
        return body;
      } finally {
        await response.dispose();
      }
    }
    // Release the candidate data URLs and full-size canvases between videos.
    async function generate(source) {
      const page = await context.newPage();
      try {
        await page.route(
          origin + "/",
          (route) =>
            route.fulfill({
              contentType: "text/html",
              body: "<!doctype html>",
            }),
          { times: 1 },
        );
        await page.goto("/");
        await page.addScriptTag({ content: bundle.outputFiles[0].text });
        return await page.evaluate(async (source) => {
          const { sampleFrames, generateStillIds } = globalThis.videoXFrames;
          const signal = AbortSignal.timeout(10 * 60 * 1000);
          const frames = await sampleFrames(source, 0, signal);
          return generateStillIds(source, frames, signal, new Map(), () => {});
        }, source);
      } finally {
        await page.close();
      }
    }
    await api("auth/login", "POST", {
      username: login.username,
      password: login.password,
      clientKind: "web",
      installationId: "df28548c-70ae-45e5-ac4e-36be9db68afc",
      deviceName: "剧照批量补图",
    });
    try {
      return await run({
        detail: (id) => api("media/" + id),
        save: (id, patch) => api("media/" + id, "PATCH", patch),
        generate,
      });
    } finally {
      await api("auth/logout", "POST").catch(() =>
        console.warn("临时会话退出失败，请检查服务。"),
      );
    }
  } finally {
    await browser.close();
  }
}
