import { readFile } from "node:fs/promises";
import { posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizePath, type Plugin } from "vite";

const pages = ["gallery.html", "glass-ui.html"];
// Old bookmarks and dated acceptance records can target individual components.
const oldPage = "glass-ui-v2.html";
const redirect = `<!doctype html><meta charset="utf-8">
<script>location.replace("./glass-ui.html" + location.search + location.hash)</script>
<a href="./glass-ui.html">Glass UI</a>`;
const directory = fileURLToPath(new URL(".", import.meta.url));
const source = normalizePath(resolve(directory, "src"));

export function uiPreview(): Plugin {
  const entries = new Map<string, string>();
  return {
    name: "video-x:ui-preview",
    config(config, { command }) {
      // Vite derives HTML output paths from the entry IDs relative to its root.
      if (command !== "build") return;
      for (const page of pages) {
        const id = normalizePath(resolve(config.root ?? ".", page));
        entries.set(id, resolve(directory, page));
      }
      return {
        resolve: { alias: { "/ui-preview": source } },
        build: { rollupOptions: { input: [...entries.keys()] } },
      };
    },
    resolveId(id) {
      if (entries.has(id)) return id;
    },
    load(id) {
      const file = entries.get(id);
      if (file) {
        this.addWatchFile(file);
        return readFile(file, "utf8");
      }
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: oldPage, source: redirect });
    },
    transformIndexHtml: {
      order: "pre",
      async handler(html, { server, originalUrl }) {
        // In dev the SPA fallback keeps the requested URL for HTML transforms.
        if (!server) return;
        const path = originalUrl?.split("?")[0];
        if (path === "/" + oldPage || path + ".html" === "/" + oldPage)
          return redirect;
        const page = pages.find(
          (name) => path === "/" + name || path + ".html" === "/" + name,
        );
        if (!page) return html;
        const template = await readFile(resolve(directory, page), "utf8");
        // React Refresh imports the entry itself. Use Vite's canonical URL so
        // the browser evaluates createRoot only once.
        return template.replace(
          "/ui-preview/",
          posix.join("/@fs", source, "/"),
        );
      },
    },
  };
}
