import assert from "node:assert/strict";
import { test } from "node:test";
import { frontendDevProxy } from "./frontend-dev-proxy.ts";

test("web and admin use the source API without rewriting the browser origin", (t) => {
  const previous = process.env.VIDEO_X_DEV_API_ORIGIN;
  t.after(() => {
    if (previous === undefined) delete process.env.VIDEO_X_DEV_API_ORIGIN;
    else process.env.VIDEO_X_DEV_API_ORIGIN = previous;
  });
  for (const origin of ["", "http://127.0.0.1:8280"]) {
    process.env.VIDEO_X_DEV_API_ORIGIN = origin;
    const proxy = frontendDevProxy();
    assert.equal(proxy.target, "http://127.0.0.1:5120");
    assert.equal(proxy.configure, undefined);
  }
});
