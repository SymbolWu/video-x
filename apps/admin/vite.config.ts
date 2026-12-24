import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { uiPreview } from "@video-x/ui-preview/vite";
import { frontendDevProxy } from "../../tooling/frontend-dev-proxy.ts";

export default defineConfig(({ command }) => ({
  base: command === "build" ? "/manage/" : "/",
  plugins: [react(), uiPreview()],
  server: { proxy: { "/api": frontendDevProxy() } },
  build: { rollupOptions: { input: ["index.html"] } },
}));
