import assert from "node:assert/strict";
import { test } from "node:test";
import {
  allowsAndroidRequest,
  deniedRequestLog,
} from "./android-lan-proxy.mjs";

const id = "50000000-0000-4000-8000-000000000001";

test("Android discovery forwards reads, pagination and explicit draw submissions", () => {
  for (const path of [
    "daily",
    "history?page=2&pageSize=24",
    `history/${id}?page=2&pageSize=10`,
    `draw/${id}`,
    "recent-franchise",
  ]) {
    assert.ok(allowsAndroidRequest("GET", "/api/discover/" + path), path);
  }
  assert.ok(allowsAndroidRequest("POST", "/api/discover/draw"));
  assert.ok(allowsAndroidRequest("PUT", "/api/discover/recent-franchise"));
  assert.ok(
    allowsAndroidRequest("HEAD", `/api/playback/sessions/${id}/stream`),
  );
});

test("Android proxy rejects unlisted discovery methods, paths and management routes", () => {
  for (const [method, path] of [
    ["GET", "/api/discover/draw"],
    ["POST", `/api/discover/draw/${id}`],
    ["POST", "/api/discover/daily"],
    ["DELETE", `/api/discover/history/${id}`],
    ["GET", "/api/discover/history/invalid"],
    ["GET", `/api/discover/history/${id}/extra`],
    ["GET", "/api/discover/private"],
    ["GET", "/manage/"],
    ["GET", "/api/manage/media"],
    ["POST", "/api/imports/scan"],
  ]) {
    assert.equal(
      allowsAndroidRequest(method, path),
      false,
      method + " " + path,
    );
  }
});

test("Android can list folders, read membership and submit changes for a film", () => {
  assert.ok(
    allowsAndroidRequest("GET", "/api/manage/collections?page=1&pageSize=24"),
  );
  assert.ok(allowsAndroidRequest("POST", "/api/collections"));
  assert.ok(allowsAndroidRequest("GET", `/api/media/${id}/collections`));
  assert.ok(allowsAndroidRequest("PATCH", `/api/media/${id}/collections`));
  assert.ok(allowsAndroidRequest("GET", `/api/media?collectionId=${id}`));
});

test("the personal list exception does not grant access to folder administration or other methods", () => {
  for (const [method, path] of [
    ["GET", `/api/manage/collections/${id}`],
    ["PATCH", `/api/manage/collections/${id}`],
    ["POST", "/api/manage/collections"],
    ["GET", "/api/manage/collections/extra"],
    ["GET", "/api/manage/collections-archive"],
    ["POST", `/api/media/${id}/collections`],
    ["DELETE", `/api/media/${id}/collections`],
    ["PATCH", "/api/media/invalid/collections"],
    ["PATCH", `/api/media/${id}/collections/extra`],
  ]) {
    assert.equal(
      allowsAndroidRequest(method, path),
      false,
      method + " " + path,
    );
  }
});

test("denial logs retain the route shape without identifiers, raw segments or query text", () => {
  const entry = deniedRequestLog(
    "POST",
    `/api/media/${id}/collections/private-title?q=private-query`,
    404,
  );
  assert.equal(entry.event, "android.lan.denied");
  assert.equal(entry.status, 404);
  assert.equal(entry.reason, "route");
  assert.equal(entry.method, "POST");
  assert.equal(entry.route, "/api/media/:id/collections/:other");
  assert.ok(!JSON.stringify(entry).includes("private"));
  assert.ok(!JSON.stringify(entry).includes(id));
  assert.equal(deniedRequestLog("GET", "/manage/", 403).reason, "subnet");
});

test("Android can browse specials but cannot assign drafts", () => {
  assert.ok(allowsAndroidRequest("GET", "/api/specials?page=2"));
  assert.ok(allowsAndroidRequest("GET", "/api/specials/" + id));
  assert.equal(allowsAndroidRequest("POST", "/api/imports/specials"), false);
  assert.equal(allowsAndroidRequest("GET", "/api/manage/specials"), false);
});

test("Only playback sessions expose subtitle text to Android", () => {
  assert.ok(
    allowsAndroidRequest(
      "GET",
      "/api/playback/sessions/" + id + "/subtitles/" + id,
    ),
  );
  assert.ok(
    allowsAndroidRequest("POST", "/api/playback/sessions/" + id + "/subtitles"),
  );
  for (const method of ["GET", "POST"]) {
    assert.ok(
      !allowsAndroidRequest(method, "/api/editions/" + id + "/subtitles"),
    );
    assert.ok(!allowsAndroidRequest(method, "/api/subtitles/preview"));
  }
});
