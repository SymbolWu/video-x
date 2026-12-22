import { readFile } from "node:fs/promises";
import { posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizePath, type Plugin } from "vite";

const pages = ["gallery.html", "glass-ui.html", "glass-ui-v2.html"];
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
    transformIndexHtml: {
      order: "pre",
      async handler(html, { server, originalUrl }) {
        // In dev the SPA fallback keeps the requested URL for HTML transforms.
        if (!server) return;
        const path = originalUrl?.split("?")[0];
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
