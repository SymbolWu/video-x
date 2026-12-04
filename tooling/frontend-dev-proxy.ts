import type { ClientRequest, IncomingMessage } from "node:http";
import { env } from "node:process";

const testGateway = "http://127.0.0.1:8280";
const loopbackOrigin = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;

type RequestProxy = {
  on(
    event: "proxyReq",
    listener: (request: ClientRequest, incoming: IncomingMessage) => void,
  ): unknown;
};

export function frontendDevProxy() {
  const target = env.VIDEO_X_DEV_API_ORIGIN || testGateway;
  return {
    target,
    changeOrigin: true,
    configure(proxy: RequestProxy) {
      if (target !== testGateway) return;
      // The test gateway accepts its own origin for authenticated writes.
      proxy.on("proxyReq", (request, incoming) => {
        const { origin, host } = incoming.headers;
        if (
          origin &&
          loopbackOrigin.test(origin) &&
          origin === `http://${host}`
        )
          request.setHeader("origin", testGateway);
      });
    },
  };
}
