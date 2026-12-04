import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import { frontendDevProxy } from "./frontend-dev-proxy.ts";

function configureProxy(t, target) {
  const previous = process.env.VIDEO_X_DEV_API_ORIGIN;
  t.after(() => {
    if (previous === undefined) delete process.env.VIDEO_X_DEV_API_ORIGIN;
    else process.env.VIDEO_X_DEV_API_ORIGIN = previous;
  });
  if (target === undefined) delete process.env.VIDEO_X_DEV_API_ORIGIN;
  else process.env.VIDEO_X_DEV_API_ORIGIN = target;
  const upstream = frontendDevProxy();
  const proxy = new EventEmitter();
  upstream.configure(proxy);
  return {
    target: upstream.target,
    origin(host, origin) {
      const headers = new Map();
      proxy.emit(
        "proxyReq",
        { setHeader: (name, value) => headers.set(name, value) },
        { headers: { host, origin } },
      );
      return headers.get("origin");
    },
  };
}

test("the test gateway receives a rewritten origin only for same-origin loopback requests", (t) => {
  const proxy = configureProxy(t);
  assert.equal(proxy.target, "http://127.0.0.1:8280");
  for (const host of ["localhost:5180", "localhost:5181", "127.0.0.1:5181"]) {
    assert.equal(proxy.origin(host, "http://" + host), proxy.target);
    assert.equal(proxy.origin(host, "http://127.0.0.1:8380"), undefined);
    assert.equal(proxy.origin(host, undefined), undefined);
  }
  assert.equal(
    proxy.origin("example.test:5180", "http://example.test:5180"),
    undefined,
  );
});

test("opting into the local source API preserves its original origin", (t) => {
  const proxy = configureProxy(t, "http://127.0.0.1:5120");
  assert.equal(proxy.target, "http://127.0.0.1:5120");
  assert.equal(
    proxy.origin("localhost:5181", "http://localhost:5181"),
    undefined,
  );
});
