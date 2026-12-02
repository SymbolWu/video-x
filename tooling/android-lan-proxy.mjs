import { readFileSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:https";
import { BlockList, isIPv4 } from "node:net";
import { join } from "node:path";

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

const routes = {
  GET: /^\/api\/(?:health\/(?:ready|live)|auth\/me|browse\/facts|categories|collections|discover\/recent-franchise|(?:media|people|franchises)(?:\/[a-f0-9-]{36})?|art\/[a-f0-9-]{36}|playback\/sessions\/[a-f0-9-]{36}\/stream)$/i,
  POST: /^\/api\/(?:auth\/(?:login|logout)|collections|playback\/(?:plans|sessions(?:\/[a-f0-9-]{36}\/(?:events|close))?))$/i,
  PUT: /^\/api\/(?:collections\/[a-f0-9-]{36}\/items|people\/[a-f0-9-]{36}\/favorite|discover\/recent-franchise)$/i,
  PATCH: /^\/api\/media\/[a-f0-9-]{36}\/state$/i,
};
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
      outgoing.writeHead(403).end();
      return;
    }
    const [pathname] = incoming.url.split("?", 1);
    const method = incoming.method === "HEAD" ? "GET" : incoming.method;
    if (!Object.hasOwn(routes, method) || !routes[method].test(pathname)) {
      outgoing.writeHead(404).end();
      return;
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
