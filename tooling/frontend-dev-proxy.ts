// Both Vite origins are allowed by the local API. Preserve the browser's Origin.
export function frontendDevProxy() {
  return { target: "http://127.0.0.1:5120", changeOrigin: true };
}
