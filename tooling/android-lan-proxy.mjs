import { readFileSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:https";
import { BlockList, isIPv4 } from "node:net";
import { join } from "node:path";

const mediaCollections =
  /^\/api\/media\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\/collections$/i;
const routes = {
  GET: [
    /^\/api\/playback\/sessions\/[a-f0-9-]{36}\/subtitles\/[a-f0-9-]{36}$/i,
    /^\/api\/(?:health\/(?:ready|live)|auth\/me|browse\/facts|categories|collections|(?:media|people|franchises|specials)(?:\/[a-f0-9-]{36})?|art\/[a-f0-9-]{36}|playback\/sessions\/[a-f0-9-]{36}\/stream)$/i,
    /^\/api\/discover\/(?:recent-franchise|daily|history|(?:history|draw)\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/i,
    // All clients page through the signed-in viewer's own folders here.
    /^\/api\/manage\/collections$/,
    mediaCollections,
  ],
  POST: [
    /^\/api\/(?:auth\/(?:login|logout)|collections|playback\/(?:plans|sessions(?:\/[a-f0-9-]{36}\/(?:events|close|subtitles))?))$/i,
    /^\/api\/discover\/draw$/i,
  ],
  PUT: [
    /^\/api\/(?:collections\/[a-f0-9-]{36}\/items|people\/[a-f0-9-]{36}\/favorite|discover\/recent-franchise)$/i,
  ],
  PATCH: [/^\/api\/media\/[a-f0-9-]{36}\/state$/i, mediaCollections],
};
export function allowsAndroidRequest(method, url) {
  const [pathname] = url.split("?", 1);
  const verb = method === "HEAD" ? "GET" : method;
  return (
    Object.hasOwn(routes, verb) &&
    routes[verb].some((pattern) => pattern.test(pathname))
  );
}

// Only known path segments may reach the log. Unknown segments can be private.
const logSegments = new Set(
  "api manage auth me login logout health ready live browse facts categories collections items media state people favorite franchises specials art discover recent-franchise daily history draw playback sessions stream subtitles events close plans".split(
    " ",
  ),
);
export function deniedRequestLog(method, url, status) {
  const [pathname] = url.split("?", 1);
  const route = pathname
    .split("/")
    .slice(1, 8)
    .map((part) => {
      if (part === "" || logSegments.has(part)) return part;
      return /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(part)
        ? ":id"
        : ":other";
    });
  return {
    time: new Date().toISOString(),
    event: "android.lan.denied",
    status,
    reason: status === 403 ? "subnet" : "route",
    method,
    route: "/" + route.join("/"),
  };
}

let logMinute = 0;
let logged = 0;
function deny(incoming, outgoing, status) {
  const minute = Math.floor(Date.now() / 60000);
  if (minute !== logMinute) {
    logMinute = minute;
    logged = 0;
  }
  if (logged++ < 60) {
    console.error(
      JSON.stringify(deniedRequestLog(incoming.method, incoming.url, status)),
    );
  }
  outgoing.writeHead(status).end();
}

const requestHeaders = [
  "authorization",
  "content-length",
  "content-type",
  "if-modified-since",
  "if-none-match",
  "if-range",
  "origin",
  "range",
  "user-agent",
];
const responseHeaders = [
  "accept-ranges",
  "cache-control",
  "content-disposition",
  "content-length",
  "content-range",
  "content-type",
  "etag",
  "last-modified",
  "retry-after",
  "vary",
];
const pick = (headers, names) =>
  Object.fromEntries(
    names
      .filter((name) => headers[name] !== undefined)
      .map((name) => [name, headers[name]]),
  );

if (import.meta.main) {
  const [host, subnet, port, certificateDirectory] = process.argv.slice(2);
  if (!host || !isIPv4(host) || !subnet || !port || !certificateDirectory) {
    throw new Error(
      "Usage: android-lan-proxy.mjs HOST SUBNET PORT CERTIFICATE_DIRECTORY",
    );
  }
  const [network, prefix] = subnet.split("/");
  const lan = new BlockList();
  lan.addSubnet(network, Number(prefix));
  if (!lan.check(host))
    throw new Error("The listener must be on the configured subnet");

  const server = createServer(
    {
      key: readFileSync(join(certificateDirectory, "server.key")),
      cert: readFileSync(join(certificateDirectory, "server.pem")),
      minVersion: "TLSv1.2",
    },
    (incoming, outgoing) => {
      if (
        !isIPv4(incoming.socket.remoteAddress) ||
        !lan.check(incoming.socket.remoteAddress)
      ) {
        return deny(incoming, outgoing, 403);
      }
      if (!allowsAndroidRequest(incoming.method, incoming.url)) {
        return deny(incoming, outgoing, 404);
      }
      const upstream = request(
        {
          hostname: "127.0.0.1",
          port: 8380,
          path: incoming.url,
          method: incoming.method,
          headers: pick(incoming.headers, requestHeaders),
        },
        (response) => {
          outgoing.writeHead(
            response.statusCode,
            pick(response.headers, responseHeaders),
          );
          response.on("error", () => outgoing.destroy());
          response.pipe(outgoing);
        },
      );
      upstream.setTimeout(30_000, () => upstream.destroy());
      upstream.on("error", () => {
        if (outgoing.headersSent) outgoing.destroy();
        else outgoing.writeHead(502).end();
      });
      outgoing.on("close", () => {
        if (!outgoing.writableFinished) upstream.destroy();
      });
      incoming.pipe(upstream);
    },
  );

  server.listen(Number(port), host);
}
