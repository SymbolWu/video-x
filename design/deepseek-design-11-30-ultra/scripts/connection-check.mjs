import { parseServerAddress } from "../assets/js/server-address.js";

async function readHealthStatus(response) {
  const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") {
    await response.body?.cancel();
    return null;
  }
  const reader = response.body?.getReader();
  if (!reader) return null;
  let size = 0;
  let text = "";
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1024) return null;
      text += decoder.decode(value, { stream: true });
    }
    try {
      return JSON.parse(text + decoder.decode())?.status;
    } catch {
      return null;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export async function checkConnection(request, response) {
  const send = (code, status) => response.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  }).end(JSON.stringify({ status }));
  const port = request.socket.localPort;
  const { host, origin, "content-type": contentType, "content-length": length } = request.headers;
  if (request.method !== "POST") return send(405, "invalid-request");
  // Only the loopback preview can call this endpoint. Never reflect a caller's Origin.
  if ((host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) || origin !== `http://${host}`) {
    request.resume();
    return send(403, "invalid-origin");
  }
  if (contentType !== "application/json" || !Number.isInteger(Number(length)) || Number(length) < 1 || Number(length) > 2048) {
    request.resume();
    return send(400, "invalid-request");
  }
  let address;
  try {
    let body = "";
    for await (const chunk of request) body += chunk;
    address = parseServerAddress(JSON.parse(body).address);
  } catch {
    return send(400, "invalid-request");
  }
  const aborted = new AbortController();
  response.once("close", () => aborted.abort());
  const timeout = AbortSignal.timeout(4500);
  let status;
  try {
    const upstream = await fetch(new URL("api/health/ready", address), {
      headers: { Accept: "application/json" },
      redirect: "manual",
      signal: AbortSignal.any([aborted.signal, timeout]),
    });
    const reported = await readHealthStatus(upstream);
    if (upstream.status === 200 && reported === "ok") status = "ready";
    else if (upstream.status === 503 && reported === "unavailable") status = "unavailable";
    else status = "unexpected";
  } catch {
    status = timeout.aborted ? "timeout" : "unreachable";
  }
  if (!response.destroyed) send(200, status);
}
