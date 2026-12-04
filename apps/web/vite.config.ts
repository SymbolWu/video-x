import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { frontendDevProxy } from "../../tooling/frontend-dev-proxy.ts";

export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": frontendDevProxy() } },
});
