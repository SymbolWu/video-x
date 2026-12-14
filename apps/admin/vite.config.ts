import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { frontendDevProxy } from "../../tooling/frontend-dev-proxy.ts";

export default defineConfig(({ command }) => ({
  base: command === "build" ? "/manage/" : "/",
  plugins: [react()],
  server: { proxy: { "/api": frontendDevProxy() } },
  build:
    command === "build"
      ? {
          rollupOptions: {
            input: [
              "index.html",
              "gallery.html",
              "glass-ui.html",
              "glass-ui-v2.html",
            ],
          },
        }
      : undefined,
}));
