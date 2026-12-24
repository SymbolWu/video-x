import {
  pickPeriod,
  selectDaily,
  drawBatch,
} from "../src/modules/catalog/discovery.js";
import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import type { MediaDto } from "@video-x/contracts";
import { randomUUID, randomBytes } from "node:crypto";
import pg from "pg";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Database, sql } from "../src/platform/db.js";
import { artworkDirectory } from "../src/platform/artwork.js";
import { saveArtwork } from "../src/modules/catalog/art.js";
import { config, migrationsPath } from "../src/platform/config.js";
import { migrateQueue } from "../src/platform/queue.js";
import { createAccount } from "../src/modules/identity/service.js";
import { seedFixtures, ids } from "../src/platform/fixtures.js";
import { createApp } from "../src/app.js";
import {
  mkdtemp,
  writeFile,
  symlink,
  rm,
  unlink,
  appendFile,
} from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { runMove, recoverMoves } from "../src/modules/imports/moves.js";
import {
  filePlans,
  stageFile,
  cleanSource,
} from "../src/modules/imports/move-files.js";
import { stat, mkdir, readFile, rename } from "node:fs/promises";
import { spawn, execFileSync } from "node:child_process";
import { createHostPlaybackReader } from "../src/modules/playback/host-reader.js";
import { configureHostMediaJobs } from "../src/modules/imports/host-media-jobs.js";
import { MediaReader } from "../src/modules/imports/media-reader.js";
import { runScan, startScan } from "../src/modules/imports/scan.js";
import {
  publishedRelations,
  runLookup,
} from "../src/modules/sources/service.js";
import {
  javdb,
  parseSearch,
  parseDetail,
} from "../src/modules/sources/javdb.js";
import type { MetadataProvider } from "../src/modules/sources/providers.js";
let db: Database,
  app: Awaited<ReturnType<typeof createApp>>,
  admin: pg.Pool,
  token: string,
  profileId: string,
  testName: string;
const password = "test-only-" + randomBytes(20).toString("hex");
const headers = () => ({ authorization: "Bearer " + token });
const request = (
  method: "GET" | "POST" | "PATCH" | "PUT",
  url: string,
  payload?: object,
) => app.inject({ method, url, headers: headers(), payload });
const detail = async () => {
  const r = await request("GET", "/api/media/" + ids.media);
  assert.equal(r.statusCode, 200, r.body);
  return r.json();
};
before(async () => {
  const value = process.env.TEST_DATABASE_URL;
  if (!value)
    throw Error(
      "TEST_DATABASE_URL must point to a *_test database. No production connection is inferred.",
    );
  const url = new URL(value);
  assert.ok(
    url.pathname.endsWith("_test"),
    "Test base URL must end with _test",
  );
  testName = "video_x_test_" + randomBytes(6).toString("hex");
  url.pathname = "/postgres";
  admin = new pg.Pool({ connectionString: url.href });
  await admin.query("CREATE DATABASE " + testName);
  url.pathname = "/" + testName;
  db = new Database(url.href);
  await migrate(db.orm, { migrationsFolder: migrationsPath });
  await migrate(db.orm, { migrationsFolder: migrationsPath });
  await migrateQueue(url.href);
  await db.boss.start();
  await seedFixtures(db);
  profileId = await createAccount(db, "test-owner", password, "测试片库");
  app = await createApp(db);
  const r = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    payload: {
      username: "test-owner",
      password,
      installationId: randomUUID(),
      clientKind: "android",
      deviceName: "Integration test",
    },
  });
  assert.equal(r.statusCode, 200, r.body);
  token = r.json().token;
});
after(async () => {
  if (app) await app.close();
  if (db) await db.close();
  if (admin) {
    if (testName)
      await admin.query(
        "DROP DATABASE IF EXISTS " + testName + " WITH (FORCE)",
      );
    await admin.end();
  }
});
test("private catalog requires a live session and public readiness checks real dependencies", async () => {
  assert.equal((await app.inject("/api/media")).statusCode, 401);
  assert.equal((await app.inject("/api/health/ready")).statusCode, 200);
  const r = await request("GET", "/api/auth/me");
  assert.equal(r.json().id, profileId);
  assert.equal(r.json().password_hash, undefined);
});
test("viewer preferences merge per field, survive login and preserve other profile data", async () => {
  const url = "/api/auth/me/viewer-preferences";
  const patch = (body: object) => request("PATCH", url, body);
  assert.equal(
    (await app.inject({ method: "PATCH", url, payload: { theme: "rose" } }))
      .statusCode,
    401,
  );
  for (const body of [
    {},
    { theme: "unknown" },
    { detailCover: "wide" },
    { appearance: null },
    { profileId, theme: "coral" },
    { recentFranchiseId: ids.franchise },
  ])
    assert.equal((await patch(body)).statusCode, 400);
  assert.deepEqual(
    (await request("GET", "/api/auth/me")).json().viewerPreferences,
    {},
  );
  await db.query(
    sql`UPDATE video_x.profiles SET preferences='{"recentFranchiseId":"keep","webViewer":{"future":"keep"}}' WHERE id=${profileId}`,
  );
  const expected = {
    theme: "coral",
    appearance: "light",
    detailCover: "poster",
    libraryCover: "backdrop",
    seriesListCover: "poster",
  };
  const results = await Promise.all([
    patch({ theme: "coral", appearance: "light" }),
    patch({ detailCover: "poster" }),
    patch({ libraryCover: "backdrop", seriesListCover: "poster" }),
  ]);
  for (const result of results)
    assert.equal(result.statusCode, 200, result.body);
  assert.deepEqual(
    (await request("GET", "/api/auth/me")).json().viewerPreferences,
    expected,
  );
  const session = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    payload: {
      username: "test-owner",
      password,
      clientKind: "web",
      installationId: randomUUID(),
      deviceName: "Another browser",
    },
  });
  assert.deepEqual(session.json().profile.viewerPreferences, expected);
  const [row] = await db.query(
    sql`SELECT preferences FROM video_x.profiles WHERE id=${profileId}`,
  );
  assert.deepEqual(row!.preferences, {
    recentFranchiseId: "keep",
    webViewer: { ...expected, future: "keep" },
  });
  await db.query(
    sql`UPDATE video_x.profiles SET preferences='{}' WHERE id=${profileId}`,
  );
});
test("discovery rotates at 04:00 Shanghai and deals full cycles without repeats", () => {
  assert.equal(
    pickPeriod(new Date("2026-12-16T19:59:59Z")).period,
    "2026-12-16",
  );
  assert.deepEqual(pickPeriod(new Date("2026-12-16T20:00:00Z")), {
    period: "2026-12-17",
    nextUpdate: "2026-12-17T20:00:00.000Z",
  });
  const pool = Array.from({ length: 210 }, (_, i) => String(i));
  const ids = selectDaily(
    pool.map((id, i) => ({
      id,
      category: "movie",
      series: i === 1 || i === 2 ? ["x"] : [],
      recent: i === 0,
      watched: i === 3,
    })),
  );
  assert.equal(ids.length, 10);
  assert.ok(ids.includes("1"));
  assert.ok(!ids.some((id) => ["0", "2", "3"].includes(id)));
  let result = { items: [] as string[], seen: [] as string[] };
  for (let i = 0; i < 10; i++)
    result = drawBatch(pool, 20, result.seen, result.items);
  assert.equal(new Set(result.seen).size, 200);
  result = drawBatch(pool, 20, result.seen, result.items);
  assert.deepEqual(result.items.slice(0, 10), pool.slice(200));
  assert.equal(new Set(result.items).size, 20);
  assert.equal(drawBatch(pool.slice(0, 18), 20, [], []).items.length, 18);
});
test("discovery keeps daily order across requests, respects filters and isolates draws from history", async () => {
  const base = "/api/discover/";
  const daily = () => request("GET", base + "daily");
  assert.equal((await app.inject(base + "daily")).statusCode, 401);
  const [one, two] = await Promise.all([daily(), daily()]);
  assert.equal(one.statusCode, 200, one.body);
  assert.equal(one.json().items.length, 3);
  assert.deepEqual(one.json(), two.json());
  const draw = (params: object) => request("POST", base + "draw", params);
  const initial = await draw({ amount: 1, filters: {} });
  assert.equal(initial.statusCode, 200, initial.body);
  const { sessionId, batch, items } = initial.json();
  const next = { sessionId, batch, amount: 1, filters: {} };
  const second = (await draw(next)).json();
  assert.equal(second.batch, 2);
  assert.notEqual(second.items[0].id, items[0].id);
  assert.deepEqual((await draw(next)).json(), second);
  assert.deepEqual(
    (await request("GET", base + "draw/" + sessionId)).json(),
    second,
  );
  assert.equal(
    (await request("GET", base + "draw/" + randomUUID())).statusCode,
    410,
  );
  const year = await draw({
    amount: 20,
    filters: { year: 2024, watched: false },
  });
  assert.deepEqual(
    year.json().items.map((m: MediaDto) => m.id),
    [ids.media],
  );
  assert.equal(
    (await draw({ amount: 10, filters: { watched: true } })).json().total,
    0,
  );
  assert.equal((await draw({ amount: 3, filters: {} })).statusCode, 400);
  assert.equal((await request("GET", base + "history")).json().total, 0);
  assert.deepEqual((await daily()).json(), one.json());
});
test("discover stores the most recently opened series and sorts actor favorites by time", async () => {
  assert.equal(
    (await app.inject("/api/discover/recent-franchise")).statusCode,
    401,
  );
  const recentUrl = "/api/discover/recent-franchise";
  assert.deepEqual((await request("GET", recentUrl)).json(), {
    record: null,
    watched: 0,
  });
  const stored = await request("PUT", recentUrl, {
    franchiseId: ids.franchise,
  });
  assert.equal(stored.statusCode, 200, stored.body);
  assert.equal(stored.json().record.id, ids.franchise);
  assert.equal(stored.json().watched, 0);
  assert.deepEqual((await request("GET", recentUrl)).json(), stored.json());

  const favorite = (id: string, isFavorite: boolean) =>
    request("PUT", `/api/people/${id}/favorite`, { isFavorite });
  for (const id of [ids.actor, ids.actor2, ids.actor]) {
    const result = await favorite(id, true);
    assert.equal(result.statusCode, 200, result.body);
  }
  const page = await request(
    "GET",
    "/api/people?favorite=true&sort=favoritedAt&direction=desc&pageSize=1",
  );
  assert.equal(page.statusCode, 200, page.body);
  assert.equal(page.json().total, 2);
  assert.equal(page.json().items[0].id, ids.actor2);
  assert.equal(page.json().items[0].isFavorite, true);
  assert.equal((await favorite(ids.actor2, false)).statusCode, 200);
  assert.equal((await favorite(ids.actor, false)).statusCode, 200);
  assert.equal(
    (await request("GET", "/api/people?favorite=true")).json().total,
    0,
  );
});
test("password hashes and token digests are stored instead of credentials, and only one owner can be initialized", async () => {
  const [a] = await db.query(sql`SELECT password_hash FROM video_x.accounts`);
  assert.ok(a!.password_hash.startsWith("scrypt$"));
  assert.ok(!a!.password_hash.includes(password));
  const [s] = await db.query(sql`SELECT token_hash FROM video_x.auth_sessions`);
  assert.equal(s!.token_hash.length, 32);
  assert.notEqual(s!.token_hash.toString(), token);
  await assert.rejects(() =>
    createAccount(db, "second-owner", password, "second"),
  );
});
test("browser sessions are HttpOnly and same-site; cookie writes need an allowed origin", async () => {
  const r = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    headers: { origin: "http://127.0.0.1:5180" },
    payload: {
      username: "test-owner",
      password,
      installationId: randomUUID(),
      clientKind: "web",
      deviceName: "Web test",
    },
  });
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().token, null);
  const cookie = String(r.headers["set-cookie"]);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  const bad = await app.inject({
    method: "POST",
    url: "/api/categories",
    headers: { cookie: cookie.split(";")[0]! },
    payload: { name: "Unsafe" },
  });
  assert.equal(bad.statusCode, 403);
  const good = await app.inject({
    method: "POST",
    url: "/api/categories",
    headers: { cookie: cookie.split(";")[0]!, origin: "http://127.0.0.1:5180" },
    payload: { name: "测试分类" },
  });
  assert.equal(good.statusCode, 200, good.body);
});
test("category names and visibility share a revision and keep the original creation time", async () => {
  const path = "/api/categories";
  const create = await request("POST", path, { name: "  纪录  " });
  assert.equal(create.statusCode, 200, create.body);
  const item = create.json();
  assert.equal(item.name, "纪录");
  assert.ok(Number.isFinite(Date.parse(item.createdAt)));
  const url = path + "/" + item.id;
  const rename = (name: string, expectedRevision: number) =>
    request("PATCH", url, { name, expectedRevision });
  assert.equal((await rename("  ", item.revision)).statusCode, 400);
  assert.equal((await rename("字".repeat(121), item.revision)).statusCode, 400);
  const hide = await request("PATCH", url + "/visibility", {
    expectedRevision: item.revision,
    isVisible: false,
  });
  assert.equal(hide.statusCode, 200, hide.body);
  assert.equal((await rename("旧版", item.revision)).statusCode, 409);
  const edit = await rename("  自然纪录  ", hide.json().revision);
  assert.equal(edit.statusCode, 200, edit.body);
  assert.deepEqual(edit.json(), {
    ...item,
    name: "自然纪录",
    isVisible: false,
    revision: item.revision + 2,
  });
  const list = await request("GET", path);
  assert.deepEqual(
    list.json().find((row: { id: string }) => row.id === item.id),
    edit.json(),
  );
  assert.equal(
    (
      await request("PATCH", url + "/visibility", {
        expectedRevision: hide.json().revision,
        isVisible: true,
      })
    ).statusCode,
    409,
  );
  assert.equal(
    (
      await request("PATCH", path + "/" + randomUUID(), {
        name: "新名称",
        expectedRevision: 1,
      })
    ).statusCode,
    404,
  );
});
test("only enabled business tables are applied and each entity category is a single required foreign key", async () => {
  const [count] = await db.query(
    sql`SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='video_x' AND table_type='BASE TABLE'`,
  );
  assert.equal(count!.n, 45);
  const r = await request("POST", "/api/people", {
    fullName: "演员",
    categoryId: randomUUID(),
  });
  assert.equal(r.statusCode, 400, r.body);
  assert.equal(
    (
      await request("POST", "/api/people", {
        fullName: "演员",
        categoryId: [ids.cinema, ids.independent],
      })
    ).statusCode,
    400,
  );
});
test("category filtering includes descendants and page totals match filtered rows", async () => {
  const all = await request(
    "GET",
    "/api/media?categoryId=" + ids.cinema + "&pageSize=2&page=1",
  );
  assert.equal(all.statusCode, 200, all.body);
  assert.equal(all.json().total, 3);
  assert.equal(all.json().items.length, 2);
  const next = await request(
    "GET",
    "/api/media?categoryId=" + ids.cinema + "&pageSize=2&page=2",
  );
  assert.equal(next.json().items.length, 1);
  assert.ok(
    !all
      .json()
      .items.some((x: { id: string }) => x.id === next.json().items[0].id),
  );
});
test("both sort directions keep unknown years last, and detailed actor names participate in search", async () => {
  for (const direction of ["asc", "desc"]) {
    const r = await request(
      "GET",
      "/api/media?sort=year&direction=" + direction,
    );
    assert.equal(r.statusCode, 200, r.body);
    assert.equal(r.json().items.at(-1).id, ids.media3);
    assert.equal(
      r.json().items[0].id,
      direction === "asc" ? ids.media : ids.media2,
    );
  }
  const q = await request("GET", "/api/media?q=Shen");
  assert.equal(q.json().total, 3);
  const literal = await request("GET", "/api/media?q=%25");
  assert.equal(literal.json().total, 0);
  assert.equal((await request("GET", "/api/media?sort=count")).statusCode, 400);
  assert.equal((await request("GET", "/api/people?sort=year")).statusCode, 400);
});
test("actor and series have their own category, query and stable sort", async () => {
  const people = await request(
    "GET",
    "/api/people?categoryId=" + ids.independent + "&sort=count&direction=asc",
  );
  assert.equal(people.json().total, 1);
  assert.equal(people.json().items[0].id, ids.actor);
  const series = await request(
    "GET",
    "/api/franchises?categoryId=" +
      ids.independent +
      "&sort=name&direction=asc",
  );
  assert.equal(series.json().total, 1);
  assert.equal(series.json().items[0].workCount, 3);
  for (const [route, id] of [
    ["people", ids.actor],
    ["franchises", ids.franchise],
  ]) {
    const profile = await request("GET", "/api/" + route + "/" + id);
    assert.equal(profile.statusCode, 200, profile.body);
    const facts = profile.json();
    assert.equal(facts.record.id, id);
    assert.equal(facts.firstYear, 2024);
    assert.equal(facts.lastYear, 2025);
    assert.deepEqual(
      facts.cast,
      route === "people" ? [] : [people.json().items[0].fullName],
    );
    assert.equal(
      (await request("GET", "/api/" + route + "/" + randomUUID())).statusCode,
      404,
    );
  }
});
test("personal favorite, rating and watched state are independent and cancelable", async () => {
  let m = await detail();
  let r = await request("PATCH", "/api/media/" + ids.media + "/state", {
    expectedRevision: m.stateRevision,
    isFavorite: true,
    rating: 4,
  });
  assert.equal(r.statusCode, 200, r.body);
  m = r.json();
  assert.equal(m.rating, 4);
  assert.equal(m.watchedAt, null);
  r = await request("PATCH", "/api/media/" + ids.media + "/state", {
    expectedRevision: m.stateRevision,
    watched: true,
  });
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().rating, 4);
  assert.equal(r.json().isFavorite, true);
  assert.ok(r.json().watchedAt);
  r = await request("PATCH", "/api/media/" + ids.media + "/state", {
    expectedRevision: r.json().stateRevision,
    rating: null,
  });
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().rating, null);
  assert.equal(r.json().isFavorite, true);
  assert.ok(r.json().watchedAt);
});
test("metadata save supports explicit clearing and does not alter personal state or actor/series categories", async () => {
  const before = await detail();
  const multiple = await request("PATCH", "/api/media/" + ids.media, {
    expectedRevision: before.revision,
    releaseDate: "2024-02-29",
    franchiseIds: [ids.franchise, randomUUID()],
  });
  assert.equal(multiple.statusCode, 400);
  const incomplete = await request("PATCH", "/api/media/" + ids.media, {
    expectedRevision: before.revision,
    identifier: "   ",
  });
  assert.equal(incomplete.statusCode, 400);
  assert.equal(incomplete.json().code, "IDENTIFIER_REQUIRED");
  assert.equal((await detail()).revision, before.revision);
  const r = await request("PATCH", "/api/media/" + ids.media, {
    expectedRevision: before.revision,
    releaseDate: "2024-02-29",
    title: "资料编辑后的片名",
    identifier: "QA-001",
    summary: null,
    categoryId: ids.cinema,
  });
  assert.equal(r.statusCode, 200, r.body);
  const after = r.json();
  assert.equal(after.summary, null);
  assert.equal(after.isFavorite, before.isFavorite);
  assert.equal(after.stateRevision, before.stateRevision);
  assert.equal(after.actors[0].categoryId, ids.independent);
  assert.equal(after.franchises[0].categoryId, ids.independent);
  assert.equal(after.revision, before.revision + 1);
  const cleared = await request("PATCH", "/api/media/" + ids.media, {
    expectedRevision: after.revision,
    releaseDate: null,
  });
  assert.equal(cleared.statusCode, 200, cleared.body);
  assert.equal(cleared.json().releaseDate, null);
  assert.equal(cleared.json().releaseYear, null);
});
test("editing the still gallery preserves the cover and directors independently of cast", async () => {
  const [one, two] =
    await db.query(sql`INSERT INTO video_x.assets(storage_key,sha256,mime_type,size_bytes,width,height,state) VALUES
    ('fixture/one',decode(repeat('01',32),'hex'),'image/png',10,1,1,'ready'),
    ('fixture/two',decode(repeat('02',32),'hex'),'image/png',10,1,1,'ready') RETURNING id`);
  const save = async (changes: object) => {
    const prior = await detail();
    const response = await request("PATCH", "/api/media/" + ids.media, {
      expectedRevision: prior.revision,
      ...changes,
    });
    assert.equal(response.statusCode, 200, response.body);
    return response.json();
  };
  const updated = await save({
    posterId: one!.id,
    stillIds: [one!.id, two!.id],
    directorIds: [ids.actor],
  });
  assert.deepEqual(updated.stillIds, [one!.id, two!.id]);
  assert.equal(updated.directors[0].id, ids.actor);
  const replaced = await save({ stillIds: [two!.id], directorIds: [] });
  assert.deepEqual(replaced.stillIds, [two!.id]);
  assert.equal(replaced.posterId, one!.id);
  assert.equal(replaced.actors[0].id, ids.actor);
  assert.deepEqual(replaced.directors, []);
});
test("concurrent saves with the same revision accept one and reject one", async () => {
  const m = await detail();
  const results = await Promise.all(
    ["并发 A", "并发 B"].map((title) =>
      request("PATCH", "/api/media/" + ids.media, {
        expectedRevision: m.revision,
        title,
      }),
    ),
  );
  assert.deepEqual(results.map((x) => x.statusCode).sort(), [200, 409]);
});
test("invalid relations roll back both metadata and the queued event", async () => {
  const before = await detail(),
    [count] = await db.query(
      sql`SELECT count(*)::int n FROM pgboss.job WHERE name='catalog.changed'`,
    );
  const r = await request("PATCH", "/api/media/" + ids.media, {
    expectedRevision: before.revision,
    title: "不能保存",
    actorIds: [randomUUID()],
  });
  assert.equal(r.statusCode, 400, r.body);
  const after = await detail();
  assert.equal(after.title, before.title);
  assert.equal(after.revision, before.revision);
  const [end] = await db.query(
    sql`SELECT count(*)::int n FROM pgboss.job WHERE name='catalog.changed'`,
  );
  assert.equal(end!.n, count!.n);
});
test("empty relationship arrays really remove relations without losing media or personal state", async () => {
  const before = await detail(),
    r = await request("PATCH", "/api/media/" + ids.media, {
      expectedRevision: before.revision,
      actorIds: [],
      franchiseIds: [],
    });
  assert.equal(r.statusCode, 200, r.body);
  assert.deepEqual(r.json().actors, []);
  assert.deepEqual(r.json().franchises, []);
  assert.equal(r.json().isFavorite, before.isFavorite);
});
test("collection normalization, member replacement and revision conflicts are enforced", async () => {
  const r = await request("POST", "/api/collections", { name: "Weekend" });
  assert.equal(r.statusCode, 200, r.body);
  const folder = r.json();
  assert.equal(
    (await request("POST", "/api/collections", { name: " weekend " }))
      .statusCode,
    409,
  );
  const add = await request("PUT", `/api/collections/${folder.id}/items`, {
    expectedRevision: folder.revision,
    mediaIds: [ids.media2, ids.media],
  });
  assert.equal(add.statusCode, 200, add.body);
  assert.deepEqual(add.json().mediaIds, [ids.media2, ids.media]);
  assert.equal(
    (
      await request("PUT", `/api/collections/${folder.id}/items`, {
        expectedRevision: folder.revision,
        mediaIds: [],
      })
    ).statusCode,
    409,
  );
  const list = await request(
    "GET",
    `/api/media?collectionId=${folder.id}&sort=name&direction=asc`,
  );
  assert.equal(list.json().total, 2);
  const same = await request("GET", "/api/collections");
  assert.deepEqual(same.json()[0].mediaIds, [ids.media2, ids.media]);
});
test("management collections search names and descriptions, page and sort visible films", async () => {
  const first = (
    await request("POST", "/api/collections", { name: "Cinema%_" })
  ).json();
  const second = (
    await request("POST", "/api/collections", {
      name: "Sundays",
      description: "cinema%_ nights",
    })
  ).json();
  await request("POST", "/api/collections", { name: "Cinema123" });
  const added = await request("PUT", `/api/collections/${first.id}/items`, {
    expectedRevision: first.revision,
    mediaIds: [ids.media2, ids.media],
  });
  assert.equal(added.statusCode, 200, added.body);
  const root = "/api/manage/collections";
  const search = root + "?q=cinema%25_&pageSize=1";
  const list = async (extra: string) => {
    const response = await request("GET", search + extra);
    assert.equal(response.statusCode, 200, response.body);
    const page = response.json();
    assert.equal(page.total, 2);
    assert.equal(page.pageSize, 1);
    return page.items;
  };
  assert.equal((await list(""))[0].id, second.id);
  assert.equal((await list("&page=2"))[0].id, first.id);
  assert.deepEqual(await list("&page=3"), []);
  assert.equal((await list("&sort=count&direction=asc"))[0].workCount, 0);
  const [record] = await list("&sort=count&direction=desc");
  assert.equal(record.id, first.id);
  assert.equal(record.workCount, 2);
  assert.equal(record.revision, added.json().revision);
  assert.ok(!("mediaIds" in record));
  assert.deepEqual(
    (await request("GET", root + "/" + first.id)).json(),
    record,
  );
  assert.equal((await request("GET", root + "?sort=name")).statusCode, 400);
  assert.equal(
    (await request("GET", root + "/" + randomUUID())).statusCode,
    404,
  );
  assert.equal(
    (
      await request(
        "GET",
        "/api/manage/media?collectionId=" + second.id + "&sort=rating",
      )
    ).json().total,
    0,
  );
  await db.query(
    sql`UPDATE video_x.collections SET archived_at=now() WHERE id=${first.id}`,
  );
  assert.equal((await request("GET", root + "/" + first.id)).statusCode, 404);
  assert.equal((await request("GET", search)).json().total, 1);
});
test("picker loads all summaries without member IDs and saves one film atomically", async () => {
  const path = "/api/media/" + ids.media + "/collections";
  const pick = async () => {
    const response = await request("GET", path);
    assert.equal(response.statusCode, 200, response.body);
    return response.json() as {
      id: string;
      included: boolean;
      revision: number;
      workCount: number;
    }[];
  };
  const first = (
    await request("POST", "/api/collections", { name: "Road-trip" })
  ).json();
  const second = (
    await request("POST", "/api/collections", { name: "Ocean" })
  ).json();
  const initial = (
    await request("PUT", "/api/collections/" + first.id + "/items", {
      expectedRevision: first.revision,
      mediaIds: [ids.media2],
    })
  ).json();
  await db.query(sql`INSERT INTO video_x.collections(profile_id,name,normalized_name)
    SELECT ${profileId},'Trip '||i,'trip '||i FROM generate_series(1,100) i`);
  const options = await pick();
  assert.ok(options.length > 100);
  assert.ok(options.every((f) => !("mediaIds" in f)));
  assert.equal(options.find((f) => f.id === first.id)?.included, false);
  assert.equal(
    (await request("GET", "/api/browse/facts")).json().collections,
    options.length,
  );
  const page = (
    await request("GET", "/api/manage/collections?pageSize=24&page=2")
  ).json();
  assert.equal(page.items.length, 24);
  assert.equal(page.total, options.length);
  const add = {
    collectionId: first.id,
    expectedRevision: initial.revision,
    included: true,
  };
  const save = (...changes: object[]) => request("PATCH", path, { changes });
  const result = await save(add);
  assert.equal(result.statusCode, 200, result.body);
  assert.deepEqual(result.json(), (await detail()).collections);
  assert.ok(result.json().some((f: { id: string }) => f.id === first.id));
  const current = (await pick()).find((f) => f.id === first.id)!;
  assert.equal(current.included, true);
  assert.equal(current.workCount, 2);
  assert.equal((await save(add)).statusCode, 200);
  assert.equal(
    (await pick()).find((f) => f.id === first.id)?.revision,
    current.revision,
  );
  const remove = {
    ...add,
    included: false,
    expectedRevision: current.revision,
  };
  assert.equal((await save(remove, remove)).statusCode, 400);
  assert.equal(
    (await save(remove, { ...add, collectionId: randomUUID() })).statusCode,
    404,
  );
  const move = {
    ...add,
    collectionId: second.id,
    expectedRevision: second.revision,
  };
  assert.equal(
    (await save(remove, { ...move, expectedRevision: 999 })).statusCode,
    409,
  );
  const members = async (id: string) =>
    (await request("GET", "/api/collections"))
      .json()
      .find((f: { id: string }) => f.id === id).mediaIds;
  assert.deepEqual(await members(first.id), [ids.media2, ids.media]);
  assert.equal((await save(remove, move)).statusCode, 200);
  assert.deepEqual(await members(first.id), [ids.media2]);
  const edited = await request("PATCH", "/api/manage/collections/" + first.id, {
    name: "New road trip",
    expectedRevision: (await pick()).find((f) => f.id === first.id)!.revision,
  });
  assert.equal(edited.statusCode, 200, edited.body);
  assert.ok(!("mediaIds" in edited.json()));
  assert.equal(edited.json().workCount, 1);
  assert.deepEqual(await members(second.id), [ids.media]);
  assert.equal((await pick()).find((f) => f.id === first.id)?.included, false);
});
test("state revision and request schemas prevent stale or cross-profile overwrites", async () => {
  const m = await detail();
  assert.equal(
    (
      await request("PATCH", "/api/media/" + ids.media + "/state", {
        expectedRevision: 0,
        isFavorite: false,
      })
    ).statusCode,
    409,
  );
  assert.equal(
    (
      await request("PATCH", "/api/media/" + ids.media + "/state", {
        expectedRevision: m.stateRevision,
        rating: 8,
      })
    ).statusCode,
    400,
  );
  assert.equal(
    (
      await request("PATCH", "/api/media/" + ids.media + "/state", {
        expectedRevision: m.stateRevision,
        isFavorite: false,
        profileId: randomUUID(),
      })
    ).statusCode,
    400,
  );
});
test("business update and queue enqueue roll back together, and persisted jobs survive a queue restart", async () => {
  const [before] = await db.query(
    sql`SELECT count(*)::int n FROM pgboss.job WHERE name='catalog.changed'`,
  );
  await assert.rejects(() =>
    db.transaction(async (tx) => {
      await tx.emit({ mediaId: ids.media, revision: 999 });
      throw Error("rollback test");
    }),
  );
  const [after] = await db.query(
    sql`SELECT count(*)::int n FROM pgboss.job WHERE name='catalog.changed'`,
  );
  assert.equal(after!.n, before!.n);
  await db.boss.stop();
  await db.boss.start();
  const jobs = await db.boss.fetch<{ mediaId: string; revision: number }>(
    "catalog.changed",
    { batchSize: 100 },
  );
  assert.ok(jobs.length > 0);
  assert.ok(jobs.every((x) => x.data.revision !== 999));
  for (const job of jobs) await db.boss.complete("catalog.changed", job.id);
  assert.equal((await db.boss.fetch("catalog.changed")).length, 0);
});
test("malformed, unsupported and oversized request bodies remain client errors", async () => {
  for (const [contentType, payload, status] of [
    ["application/json", "{broken", 400],
    ["application/x-www-form-urlencoded", "unexpected=body", 415],
    ["application/json", JSON.stringify({ data: "x".repeat(1048576) }), 413],
  ] as const) {
    const result = await app.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: { ...headers(), "content-type": contentType },
      payload,
    });
    assert.equal(result.statusCode, status, result.body);
    assert.equal(result.json().code, "INVALID_REQUEST_BODY");
    assert.equal(result.json().stack, undefined);
  }
  assert.equal((await request("GET", "/api/auth/me")).statusCode, 200);
});
test("real MP4/MKV scans are repeatable, isolate bad inputs and require current review before publishing", async (t) => {
  const importRoot = await mkdtemp(join(tmpdir(), "video-x-import-"));
  const local = await createApp(db, false, importRoot);
  const call = (
    method: "POST" | "GET" | "PUT",
    url: string,
    payload?: object,
  ) => local.inject({ method, url, headers: headers(), payload });
  const run = async () => {
    const started = await call("POST", "/api/imports/scan");
    assert.equal(started.statusCode, 200, started.body);
    const again = await call("POST", "/api/imports/scan");
    assert.equal(again.json().id, started.json().id);
    const job = await db.boss.fetch<{ batchId: string }>("media.scan");
    assert.equal(job[0]?.data.batchId, started.json().id);
    await runScan(db, started.json().id, importRoot);
    await db.boss.complete("media.scan", job[0]!.id);
  };
  try {
    assert.equal((await call("POST", "/api/imports/scan")).statusCode, 409);
    const marker = randomUUID();
    await writeFile(join(importRoot, ".video-x-root"), marker);
    const mp4 = join(importRoot, "样片.mp4"),
      mkv = join(importRoot, "样片二.MKV");
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=c=blue:size=160x90:rate=10",
      "-t",
      "22",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      mp4,
    ]);
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-i",
      mp4,
      "-c",
      "copy",
      mkv,
    ]);
    await writeFile(join(importRoot, "损坏.mp4"), "not a movie");
    await symlink(mp4, join(importRoot, "链接.mp4"));
    await run();
    await run();
    const queue = async () => (await call("GET", "/api/imports")).json();
    let rows = await queue();
    assert.equal(rows.total, 3);
    assert.equal(rows.scanning, false);
    const [bad] = (await call("GET", "/api/imports?status=blocked")).json()
      .items;
    assert.equal(bad.probeStatus, "failed");
    const review = (id: string, expectedRevision: number) =>
      call("POST", "/api/imports/" + id + "/review", { expectedRevision });
    const publish = (id: string, expectedRevision: number) =>
      call("POST", "/api/imports/" + id + "/publish", { expectedRevision });
    assert.equal((await review(bad.id, bad.revision)).statusCode, 409);
    const item = rows.items.find((r: { format: string }) => r.format === "mp4");
    assert.equal(item.videoCodec, "h264");

    await t.test(
      "cover frames use the bound file and reject stale or untrusted input",
      async () => {
        const source = {
          kind: "draft",
          id: item.id,
          revision: item.revision,
          part: 1,
        };
        const data = { ...source, mode: "thumbnail", fraction: 0.5, timeUs: 0 };
        const path = "/api/art/frame";
        for (const row of rows.items.filter(
          (r: { format: string }) =>
            r.format === "mp4" || r.format === "matroska",
        )) {
          const frame = await call("POST", path, {
            ...data,
            id: row.id,
            revision: row.revision,
          });
          assert.equal(frame.statusCode, 200, frame.body);
          assert.equal(frame.json().timeUs, 11000000);
          assert.equal(frame.json().durationMs, row.durationMs);
          assert.equal(
            Buffer.from(frame.json().jpeg, "base64").readUInt16BE(0),
            0xffd8,
          );
        }
        const preview = await local.inject({
          url: "/api/art/video",
          query: { ...source, revision: String(item.revision), part: "1" },
          headers: { ...headers(), range: "bytes=0-15" },
        });
        assert.equal(preview.statusCode, 206);
        assert.deepEqual(
          preview.rawPayload,
          (await readFile(mp4)).subarray(0, 16),
        );
        assert.equal(
          (await local.inject({ url: path, method: "POST", payload: data }))
            .statusCode,
          401,
        );
        for (const invalid of [
          { fraction: -1 },
          { path: mp4 },
          { timeUs: -2 },
          { mode: "frame" },
        ]) {
          assert.equal(
            (await call("POST", path, { ...data, ...invalid })).statusCode,
            400,
          );
        }
        assert.equal(
          (await call("POST", path, { ...data, revision: item.revision + 1 }))
            .statusCode,
          409,
        );
        assert.equal(
          (await call("POST", path, { ...data, part: 2 })).statusCode,
          409,
        );
        assert.equal(
          (await call("GET", "/api/imports/" + item.id)).json().revision,
          item.revision,
        );
      },
    );
    assert.ok(item.durationMs >= 1000);
    assert.ok(
      rows.items.some((r: { format: string }) => r.format === "matroska"),
    );
    assert.equal((await publish(item.id, item.revision)).statusCode, 409);
    async function completeDate(row: typeof item) {
      const response = await call("PUT", "/api/imports/" + row.id, {
        expectedRevision: row.revision,
        fields: {
          ...row.fields,
          identifier: row.fields.identifier ?? row.id,
          releaseYear: 2024,
          releaseDate: "2024-02-29",
        },
      });
      assert.equal(response.statusCode, 200, response.body);
      return response.json();
    }
    const invalid = await call("PUT", "/api/imports/" + item.id, {
      expectedRevision: item.revision,
      fields: { ...item.fields, releaseYear: 2024 },
    });
    assert.equal(invalid.statusCode, 400);
    const dated = await completeDate(item);
    const reviewed = await review(item.id, dated.revision);
    assert.equal(reviewed.statusCode, 200, reviewed.body);
    const fields = {
      ...dated.fields,
      title: "M2 已核对样片",
      sourceNames: {
        actors: [],
        directors: [],
        series: ["应被覆盖的系列"],
        studios: [],
        tags: [],
      },
      summary: "人工填写",
      actorIds: [ids.actor],
      franchiseIds: [ids.franchise],
      categoryId: ids.cinema,
    };
    const edit = await call("PUT", "/api/imports/" + item.id, {
      fields,
      expectedRevision: reviewed.json().revision,
    });
    assert.equal(edit.statusCode, 200, edit.body);
    assert.equal(edit.json().reviewed, false);
    assert.deepEqual(edit.json().fields.sourceNames.series, []);
    assert.equal(
      (await publish(item.id, reviewed.json().revision)).statusCode,
      409,
    );
    const current = await review(item.id, edit.json().revision);
    const saved = await Promise.all([
      publish(item.id, current.json().revision),
      publish(item.id, current.json().revision),
    ]);
    assert.deepEqual(
      saved.map((r) => r.statusCode),
      [200, 200],
    );
    const media = saved[0]!.json().publishedMediaId;
    assert.equal(saved[1]!.json().publishedMediaId, media);
    const formal = (await call("GET", "/api/media/" + media)).json();
    assert.equal(formal.title, fields.title);

    const edition = formal.editions[0];
    const capture = {
      kind: "edition",
      id: edition.id,
      revision: edition.revision,
      part: 1,
      timeUs: 0,
      mode: "frame",
    };
    const still = await call("POST", "/api/art/frame", capture);
    assert.equal(still.statusCode, 200, still.body);
    assert.equal(still.json().timeUs, 0);
    assert.equal(
      (
        await call("POST", "/api/art/frame", {
          ...capture,
          kind: "draft",
          id: item.id,
          revision: saved[0]!.json().revision,
        })
      ).statusCode,
      409,
    );
    assert.equal(
      (await call("GET", "/api/media/" + media)).json().resumeMs,
      formal.resumeMs,
    );
    assert.deepEqual(
      formal.franchises.map((f: { id: string }) => f.id),
      [ids.franchise],
    );
    assert.equal(
      (
        await db.query(
          sql`SELECT id FROM video_x.franchises WHERE name='应被覆盖的系列'`,
        )
      ).length,
      0,
    );
    assert.equal(formal.linkedFileCount, 1);
    assert.equal(
      (
        await call("GET", "/api/imports?q=" + encodeURIComponent("M2 已核对"))
      ).json().total,
      1,
    );
    assert.ok(
      (await call("GET", "/api/imports?status=missing")).json().total > 0,
    );
    assert.equal(formal.actors[0].id, ids.actor);
    assert.equal(formal.franchises[0].id, ids.franchise);
    const [part] = await db.query(
      sql`SELECT p.bound_content_revision FROM video_x.edition_parts p JOIN video_x.editions e ON e.id=p.edition_id WHERE e.media_id=${media}`,
    );
    assert.equal(Number(part!.bound_content_revision), 1);
    await t.test(
      "binary transport, actual start, cross-device takeover and millisecond resume",
      async () => {
        const plan = async (intent = "play") =>
          (
            await call("POST", "/api/playback/plans", {
              mediaId: media,
              intent,
            })
          ).json();
        const newToken = (
          await local.inject({
            method: "POST",
            url: "/api/auth/login",
            payload: {
              username: "test-owner",
              password,
              installationId: randomUUID(),
              clientKind: "android",
              deviceName: "Other player",
            },
          })
        ).json().token;
        const send = (tokenFor: string, url: string, body: object) =>
          local.inject({
            method: "POST",
            url,
            headers: { authorization: "Bearer " + tokenFor },
            payload: body,
          });
        const create = (key: string, credential = token, intent = "play") =>
          send(credential, "/api/playback/sessions", {
            requestId: key,
            mediaId: media,
            intent,
          });
        const id = randomUUID(),
          one = (await create(id)).json();
        assert.equal(one.positionMs, 0);
        assert.equal((await create(id)).json().sessionId, id);
        const read = (method: "GET" | "HEAD", range?: string, auth = token) =>
          local.inject({
            method,
            url: one.streamUrl,
            headers: {
              authorization: "Bearer " + auth,
              ...(range ? { range } : {}),
            },
          });
        const head = await read("HEAD");
        assert.equal(head.statusCode, 200);
        assert.equal(head.body, "");
        const length = Number(head.headers["content-length"]);
        assert.ok(length > 100);
        const slice = await read("GET", "bytes=2-9");
        assert.equal(slice.statusCode, 206);
        assert.equal(slice.rawPayload.length, 8);
        assert.equal(slice.headers["content-range"], "bytes 2-9/" + length);
        assert.equal((await read("GET", "bytes=-7")).rawPayload.length, 7);
        assert.equal(
          (await read("HEAD", "bytes=8-")).headers["content-length"],
          String(length - 8),
        );
        assert.equal(
          (await read("GET", "bytes=" + length + "-")).statusCode,
          416,
        );
        assert.equal((await read("GET", "bytes=2-1")).statusCode, 416);
        assert.equal((await read("GET", "bytes=0-0,2-3")).statusCode, 416);
        assert.equal((await read("GET", undefined, newToken)).statusCode, 404);
        assert.equal((await local.inject(one.streamUrl)).statusCode, 401);
        const report = (
          session: string,
          credential: string,
          seq: number,
          kind: string,
          positionMs: number,
          eventId = randomUUID(),
        ) =>
          send(credential, "/api/playback/sessions/" + session + "/events", {
            seq,
            eventId,
            kind,
            partId: one.partId,
            positionMs,
          });
        assert.equal(
          (await report(id, token, 1, "progress", 0)).statusCode,
          409,
        );
        const eventId = randomUUID();
        assert.equal(
          (await report(id, token, 1, "start", 0, eventId)).json().status,
          "ack",
        );
        assert.equal(
          (await report(id, token, 1, "start", 0, eventId)).json().status,
          "ack",
        );
        assert.equal(
          (await report(id, token, 3, "seek", 20750)).json().status,
          "ack",
        );
        assert.equal(
          (await report(id, token, 2, "pause", 1000)).json().status,
          "stale",
        );
        assert.equal((await plan()).positionMs, 20750);
        assert.equal(
          (await report(id, token, 4, "seek", 7350)).json().status,
          "ack",
        );
        const other = randomUUID(),
          two = (await create(other, newToken, "resume")).json();
        assert.equal(two.positionMs, 7350);
        assert.equal(
          (await report(id, token, 5, "pause", 15000)).json().status,
          "taken_over",
        );
        assert.equal(
          (await report(other, newToken, 1, "start", 0)).statusCode,
          409,
        );
        assert.equal((await plan()).positionMs, 7350);
        assert.equal(
          (await report(other, newToken, 1, "start", 7440)).statusCode,
          200,
        );
        assert.equal(
          (await report(other, newToken, 2, "pause", 21200)).json().status,
          "ack",
        );
        assert.equal((await plan()).positionMs, 21200);
        assert.equal((await plan()).completed, false);
        const failed = randomUUID();
        assert.equal((await create(failed)).json().positionMs, 21200);
        assert.equal(
          (await send(token, "/api/playback/sessions/" + failed + "/close", {}))
            .statusCode,
          200,
        );
        assert.equal((await plan()).positionMs, 21200);
        const fin = randomUUID();
        await create(fin);
        await report(fin, token, 1, "start", 21200);
        assert.equal(
          (await report(fin, token, 2, "ended", 22000)).json().status,
          "ack",
        );
        assert.equal((await plan()).completed, true);
        assert.equal((await plan()).mode, "restart");
        const [count] = await db.query(
          sql`SELECT count(*)::int n FROM video_x.playback_sessions WHERE media_id=${media} AND has_started`,
        );
        assert.equal(count!.n, 3);
        await appendFile(mp4, "replaced");
        assert.equal(
          (
            await call("POST", "/api/playback/plans", {
              mediaId: media,
              intent: "play",
            })
          ).statusCode,
          409,
        );
      },
    );
    const second = rows.items.find(
      (r: { format: string }) => r.format === "matroska",
    );
    const secondReview = (
      await review(second.id, (await completeDate(second)).revision)
    ).json();
    await appendFile(mkv, "changed");
    assert.equal(
      (await publish(second.id, secondReview.revision)).statusCode,
      409,
    );
    await run();
    rows = await queue();
    assert.equal(rows.total, 3);
    assert.equal(
      rows.items.find((i: { id: string }) => i.id === second.id).reviewed,
      false,
    );
    await writeFile(join(importRoot, ".video-x-root"), randomUUID());
    assert.equal((await call("POST", "/api/imports/scan")).statusCode, 409);
    await writeFile(join(importRoot, ".video-x-root"), marker);
    await unlink(mkv);
    await run();
    assert.equal(
      (await queue()).items.find((i: { id: string }) => i.id === second.id)
        .availability,
      "missing",
    );
  } finally {
    await local.close();
    await rm(importRoot, { recursive: true, force: true });
  }
});

test("manual file intake and episode containers keep review, order and publication atomic", async () => {
  const root = await mkdtemp(join(tmpdir(), "video-x-episodes-"));
  const local = await createApp(db, false, root);
  const call = (
    method: "GET" | "POST" | "PUT",
    url: string,
    payload?: object,
  ) => local.inject({ method, url, headers: headers(), payload });
  const ok = async (
    method: "GET" | "POST" | "PUT",
    url: string,
    payload?: object,
  ) => {
    const reply = await call(method, url, payload);
    assert.equal(reply.statusCode, 200, reply.body);
    return reply.json();
  };
  try {
    await writeFile(join(root, ".video-x-root"), randomUUID());
    for (const name of ["上集.mp4", "下集.mp4"])
      execFileSync("ffmpeg", [
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=c=blue:size=160x90:rate=10",
        "-t",
        "1",
        "-c:v",
        "libx264",
        join(root, name),
      ]);
    assert.equal(
      (
        await call("POST", "/api/imports/manual", {
          relativePath: "../outside.mp4",
        })
      ).statusCode,
      400,
    );
    const drafts = [];
    let batchId: string | undefined;
    for (const relativePath of ["下集.mp4", "上集.mp4"]) {
      const selected = await ok("POST", "/api/imports/manual", {
        relativePath,
        batchId,
      });
      const { id } = selected;
      batchId ??= selected.batchId;
      assert.equal(selected.batchId, batchId);
      assert.equal(selected.existing, false);
      assert.deepEqual(
        await ok("POST", "/api/imports/manual", { relativePath }),
        { id, batchId, existing: true },
      );
      const draft = await ok("GET", "/api/imports/" + id);
      drafts.push(
        await ok("PUT", "/api/imports/" + id, {
          expectedRevision: draft.revision,
          fields: {
            ...draft.fields,
            identifier: draft.fields.identifier ?? draft.id,
            releaseYear: 2024,
            releaseDate: "2024-02-29",
          },
        }),
      );
    }
    const batchSummary = () =>
      ok("GET", "/api/imports/summary?batchId=" + batchId);
    const batches = (history: boolean, extra = "") =>
      ok("GET", "/api/imports/batches?q=VC-021&history=" + history + extra);
    const before = await batchSummary();
    assert.equal(before.pending, 2);
    assert.equal(before.canAppend, true);
    assert.equal(
      (await ok("GET", "/api/imports/summary")).latestBatchId,
      batchId,
    );
    assert.equal(
      (await ok("GET", "/api/imports?batchId=" + batchId + "&unfinished=true"))
        .total,
      2,
    );
    assert.equal(
      (await ok("GET", "/api/imports?batchId=" + randomUUID())).total,
      0,
    );
    const source = drafts[1];
    const fields = {
      ...source.fields,
      identifier: "VC-021",
      directorIds: [ids.actor],
      releaseYear: 2024,
      releaseDate: "2024-02-29",
    };
    assert.equal(
      (
        await call("PUT", "/api/imports/" + source.id, {
          expectedRevision: source.revision,
          fields: { ...fields, releaseYear: 2023 },
        })
      ).statusCode,
      400,
    );
    drafts[1] = await ok("PUT", "/api/imports/" + source.id, {
      expectedRevision: source.revision,
      fields,
    });
    assert.equal(
      (await ok("GET", "/api/imports?q=vc-021")).items[0].id,
      source.id,
    );
    const open = await batches(false);
    assert.equal(open.items[0].id, batchId);
    assert.equal(open.items[0].all, 2);
    assert.equal((await batches(true)).total, 0);
    assert.equal((await batches(false, "&page=2&pageSize=1")).items.length, 0);
    const group = await ok("POST", "/api/imports/groups", {
      title: "分集验收",
      startNumber: 3,
      sourceId: drafts[1].id,
      members: drafts.map(({ id, revision }) => ({ id, revision })),
    });
    const members = (
      await ok("GET", "/api/imports?groupId=" + group.id)
    ).items.map((r: { id: string; revision: number }) => ({
      id: r.id,
      revision: r.revision,
    }));
    assert.equal(members.length, 2);
    const ordered = drafts.map((r) =>
      members.find((m: { id: string }) => m.id === r.id),
    );
    await ok("PUT", "/api/imports/groups/" + group.id, {
      title: "分集验收",
      startNumber: 3,
      sourceId: drafts[1].id,
      members: ordered,
    });
    assert.equal(
      (
        await call("PUT", "/api/imports/groups/" + group.id, {
          title: "陈旧顺序",
          members: ordered,
        })
      ).statusCode,
      409,
    );
    const decide = async (id: string, op: string) => {
      const row = await ok("GET", "/api/imports/" + id);
      return call("POST", "/api/imports/" + id + "/" + op, {
        expectedRevision: row.revision,
      });
    };
    assert.equal((await decide(drafts[0].id, "review")).statusCode, 200);
    const childPath = "/api/imports/" + drafts[0].id;
    const child = await ok("GET", childPath);
    const rename = (title: string, expectedRevision = child.revision) =>
      call("POST", childPath + "/fill-metadata", { expectedRevision, title });
    assert.equal(child.reviewed, true);
    assert.deepEqual(
      (await rename("  " + child.fields.title + "  ")).json(),
      child,
    );
    for (const invalid of ["", "   ", "长".repeat(1001)])
      assert.equal((await rename(invalid)).statusCode, 400);
    const renamed = (await rename("  下集 · 幕后  ")).json();
    assert.deepEqual(renamed.fields, { ...child.fields, title: "下集 · 幕后" });
    assert.deepEqual(renamed.group, child.group);
    assert.equal(renamed.relativePath, child.relativePath);
    assert.equal(renamed.reviewed, false);
    assert.equal((await rename("过期修改")).statusCode, 409);
    assert.equal((await decide(drafts[0].id, "review")).statusCode, 200);
    assert.equal((await decide(drafts[0].id, "publish")).statusCode, 409);
    assert.equal((await call("GET", "/api/media/" + group.id)).statusCode, 404);
    assert.equal((await decide(drafts[1].id, "review")).statusCode, 200);
    const published = await decide(drafts[1].id, "publish");
    assert.equal(published.statusCode, 200, published.body);
    const finalChild = await ok("GET", childPath);
    assert.equal(
      (await rename("发布后修改", finalChild.revision)).statusCode,
      409,
    );
    assert.equal((await batchSummary()).remaining, 0);
    assert.equal((await batchSummary()).canAppend, false);
    const another = "新一批.mp4";
    await writeFile(
      join(root, another),
      await readFile(join(root, "上集.mp4")),
    );
    const refused = await call("POST", "/api/imports/manual", {
      relativePath: another,
      batchId,
    });
    assert.equal(refused.statusCode, 409);
    assert.equal(
      (await ok("GET", "/api/imports?q=" + encodeURIComponent(another))).total,
      0,
    );
    const nextBatch = await ok("POST", "/api/imports/manual", {
      relativePath: another,
    });
    assert.notEqual(nextBatch.batchId, batchId);
    assert.equal(
      (await ok("GET", "/api/imports/" + nextBatch.id)).batchId,
      nextBatch.batchId,
    );
    assert.equal((await batches(false)).total, 0);
    assert.equal((await batches(true)).items[0].published, 2);
    assert.equal((await batches(true, "&until=2000-01-01T00:00:00Z")).total, 0);
    assert.equal(
      (await ok("GET", "/api/imports?batchId=" + batchId + "&unfinished=true"))
        .total,
      0,
    );
    assert.equal((await ok("GET", "/api/imports?batchId=" + batchId)).total, 2);
    const item = await ok("GET", "/api/media/" + group.id);
    assert.deepEqual(
      item.episodes.map((e: { episodeNumber: number; title: string }) => [
        e.episodeNumber,
        e.title,
      ]),
      [
        [3, "下集 · 幕后"],
        [4, "上集"],
      ],
    );
    const order = item.episodes.map((ep: { id: string }) => ep.id).reverse();
    const reorder = (episodeOrder: string[]) =>
      local.inject({
        method: "PATCH",
        url: "/api/media/" + group.id,
        headers: headers(),
        payload: {
          expectedRevision: item.revision,
          releaseDate: "2024-02-29",
          identifier: "QA-GROUP",
          episodeOrder,
        },
      });
    assert.notEqual((await reorder([order[0], order[0]])).statusCode, 200);
    const reversed = await reorder(order);
    assert.equal(reversed.statusCode, 200, reversed.body);
    assert.deepEqual(
      reversed.json().episodes.map((ep: { id: string }) => ep.id),
      order,
    );
    const roots = await ok("GET", "/api/media?pageSize=100");
    assert.ok(roots.items.some((m: { id: string }) => m.id === group.id));
    assert.ok(
      !roots.items.some((m: { id: string }) =>
        item.episodes.some((e: { id: string }) => e.id === m.id),
      ),
    );
    const children = await ok("GET", "/api/media?episodesOnly=true");
    assert.ok(
      children.items.every((m: { kind: string }) => m.kind === "episode"),
    );
    const numbered = (
      await ok("GET", "/api/media?includeEpisodes=true&q=vc-021")
    ).items;
    assert.equal(numbered.length, 1);
    assert.equal(numbered[0].title, "上集");
    const [facts] = await db.query(
      sql`SELECT release_date::text AS day,release_precision AS precision,EXISTS(SELECT 1 FROM video_x.credits WHERE media_id=m.id AND job='director' AND person_id=${ids.actor}) AS director FROM video_x.media_items m WHERE id=${numbered[0].id}`,
    );
    assert.deepEqual(facts, {
      day: "2024-02-29",
      precision: "day",
      director: true,
    });
    const maintenance = await ok(
      "GET",
      "/api/manage/media?includeEpisodes=true&q=vc-021",
    );
    assert.equal(maintenance.total, 1);
    const [summary] = maintenance.items;
    assert.equal(summary.id, numbered[0].id);
    assert.equal(summary.identifier.toUpperCase(), "VC-021");
    assert.equal(summary.editionCount, 1);
    assert.equal(summary.fileCount, 1);
    const episodeDetail = await ok("GET", "/api/media/" + summary.id);
    assert.deepEqual(
      summary.actorNames,
      episodeDetail.actors.map((a: { fullName: string }) => a.fullName),
    );
    assert.equal(item.linkedFileCount, 0);
    for (const e of item.episodes)
      assert.equal((await ok("GET", "/api/media/" + e.id)).linkedFileCount, 1);
  } finally {
    await local.close();
    await rm(root, { recursive: true, force: true });
  }
});

test("dictionary edits preserve revision and manual work links", async () => {
  const tag = await request("POST", "/api/dictionary", {
    kind: "tag",
    name: "太空",
    categoryId: ids.cinema,
    detail: "题材",
  });
  const org = await request("POST", "/api/dictionary", {
    kind: "studio",
    name: "测试片商",
  });
  assert.equal(tag.statusCode, 200, tag.body);
  assert.equal(org.statusCode, 200, org.body);
  const tagQuery = new URLSearchParams({
    kind: "tag",
    q: "太空",
    categoryId: ids.cinema,
    pageSize: "1",
  });
  const matches = await request("GET", "/api/dictionary/choices?" + tagQuery);
  assert.equal(matches.statusCode, 200, matches.body);
  assert.equal(matches.json().items[0].id, tag.json().id);
  tagQuery.set("categoryId", ids.independent);
  assert.equal(
    (await request("GET", "/api/dictionary/choices?" + tagQuery)).json().total,
    0,
  );
  const byId = await request(
    "GET",
    "/api/dictionary/choices?kind=studio&ids=" + org.json().id,
  );
  assert.equal(byId.json().items[0].name, "测试片商");
  const { revision } = await detail();
  const opt = {
    expectedRevision: revision,
    tagIds: [tag.json().id],
    studioIds: [org.json().id],
  };
  const saved = await request("PATCH", "/api/media/" + ids.media, opt);
  assert.equal(saved.statusCode, 200, saved.body);
  assert.deepEqual(saved.json().tagIds, opt.tagIds);
  assert.deepEqual(saved.json().studioIds, opt.studioIds);
  const rows = (await request("GET", "/api/dictionary")).json(),
    entry = rows.find((d: { id: string }) => d.id === org.json().id);
  assert.equal(entry.workCount, 1);
  const patch = {
    kind: "studio",
    name: "片商新名称",
    expectedRevision: entry.revision,
  };
  assert.equal(
    (await request("PATCH", "/api/dictionary/" + entry.id, patch)).statusCode,
    200,
  );
  assert.equal(
    (await request("PATCH", "/api/dictionary/" + entry.id, patch)).statusCode,
    409,
  );
});
test("studio management searches descriptions, filters by distinct works and pages without tags", async () => {
  const create = async (name: string, detail: string) => {
    const r = await request("POST", "/api/dictionary", {
      kind: "studio",
      name,
      detail,
    });
    assert.equal(r.statusCode, 200, r.body);
    return r.json().id as string;
  };
  const a = await create("银幕%计划", "机构A");
  const b = await create("另一个名字", "银幕%计划B");
  await create("银幕计划", "无百分号");
  await db.query(sql`INSERT INTO video_x.media_organizations(media_id,organization_id,role) VALUES
    (${ids.media},${a},'studio'),(${ids.media},${a},'publisher')`);
  const base =
    "/api/manage/organizations?q=" +
    encodeURIComponent("银幕%") +
    "&pageSize=1";
  const list = async (params: string) => {
    const res = await request("GET", base + params);
    assert.equal(res.statusCode, 200, res.body);
    return res.json();
  };
  const page = await list("&sort=count");
  assert.equal(page.total, 2);
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0].id, a);
  assert.equal(page.items[0].workCount, 1);
  assert.ok(Number.isFinite(Date.parse(page.items[0].createdAt)));
  assert.equal((await list("&sort=count&page=2")).items[0].id, b);
  assert.equal((await list("&sort=count&direction=asc")).items[0].id, b);
  assert.equal((await list("&hasWorks=true")).total, 1);
  const none = await list("&hasWorks=false");
  assert.equal(none.total, 1);
  assert.equal(none.items[0].id, b);
  assert.equal(none.items[0].detail, "银幕%计划B");
  assert.equal((await request("GET", base + "&sort=invalid")).statusCode, 400);
});
test("tag topics are category-scoped, reversible and preserve existing film links", async () => {
  const path = "/api/tag-topics";
  const create = (categoryId: string, name: string) =>
    request("POST", path, { categoryId, name });
  const topic = (await create(ids.cinema, " 画质 ")).json();
  assert.equal(topic.name, "画质");
  assert.equal(topic.isEnabled, true);
  assert.equal((await create(ids.cinema, "画质")).statusCode, 409);
  assert.equal((await create(ids.cinema, "  ")).statusCode, 400);
  assert.equal((await create(ids.independent, "画质")).statusCode, 200);
  assert.equal(
    (await request("GET", path))
      .json()
      .filter((t: { name: string }) => t.name === "画质").length,
    2,
  );
  const add = (name: string, categoryId: string = ids.cinema) =>
    request("POST", "/api/dictionary", {
      kind: "tag",
      categoryId,
      topicId: topic.id,
      name,
    });
  assert.equal((await add("HD", ids.independent)).statusCode, 400);
  const tag = await add("HD");
  assert.equal(tag.statusCode, 200, tag.body);
  assert.equal((await add("hd")).statusCode, 409);
  const tagId = tag.json().id;
  const patch = (expectedRevision: number, isVisible: boolean) =>
    request("PATCH", "/api/dictionary/" + tagId, {
      kind: "tag",
      categoryId: ids.cinema,
      topicId: topic.id,
      name: "高清原版",
      isVisible,
      expectedRevision,
    });
  const edit = (expectedRevision: number, isEnabled: boolean) =>
    request("PATCH", path + "/" + topic.id, {
      expectedRevision,
      isEnabled,
      name: "清晰度",
    });
  const filmTags = async (tagIds: string[]) =>
    request("PATCH", "/api/media/" + ids.media, {
      expectedRevision: (await detail()).revision,
      tagIds,
    });
  const original = (await detail()).tagIds;
  assert.equal((await filmTags([...original, tagId])).statusCode, 200);
  assert.equal((await patch(1, true)).statusCode, 200);
  assert.equal((await patch(1, false)).statusCode, 409);
  const disabled = await edit(1, false);
  assert.equal(disabled.statusCode, 200, disabled.body);
  assert.equal((await edit(1, true)).statusCode, 409);
  assert.equal((await add("蓝光")).statusCode, 400);
  const choices =
    "/api/dictionary/choices?kind=tag&q=" + encodeURIComponent("高清原版");
  assert.equal((await request("GET", choices)).json().total, 0);
  assert.equal(
    (await request("GET", choices + "&ids=" + tagId)).json().items[0].detail,
    "清晰度",
  );
  assert.equal((await filmTags([tagId])).statusCode, 200);
  assert.deepEqual((await detail()).tagIds, [tagId]);
  assert.equal((await filmTags(original)).statusCode, 200);
  assert.equal((await filmTags([tagId])).statusCode, 400);
  assert.equal((await patch(2, false)).statusCode, 200);
  assert.equal((await edit(2, true)).statusCode, 200);
  assert.equal((await request("GET", choices)).json().total, 0);
  assert.equal((await filmTags([tagId])).statusCode, 400);
  assert.equal((await patch(3, true)).statusCode, 200);
  assert.equal((await request("GET", choices)).json().total, 1);
  const rows = (await request("GET", "/api/dictionary")).json();
  const entry = rows.find((item: { id: string }) => item.id === tagId);
  assert.equal(entry.topicId, topic.id);
  assert.equal(entry.detail, "清晰度");
  assert.equal(entry.topicEnabled, true);
  assert.equal((await create(ids.cinema, "画质")).statusCode, 200);
});
test("JavDB reads exact identifiers, same-site source references and clearly missing fields", () => {
  const page = new URL("https://javdb.com/v/Fixture");
  const results = parseSearch(
    '<div class="movie-list"><a href="/v/Fixture"><div class="video-title"><strong>TEST-210</strong> Example</div></a><a href="https://example.org/v/Bad"><span class="video-title"><strong>TEST-210</strong></span></a></div>',
    page,
  );
  assert.deepEqual(
    results.map((r) => r.url),
    [page.href],
  );
  const field = (k: string, v: string) =>
    '<div class="panel-block"><strong>' +
    k +
    ':</strong><span class="value">' +
    v +
    "</span></div>";
  const html =
    '<h2><span class="current-title">样片</span></h2><div class="movie-panel-info">' +
    field("番號", "TEST-210") +
    field("日期", "2024/02/29") +
    field("演員", '<a href="/actors/test">示例演员</a>') +
    '</div><div class="preview-images"><a class="tile-item" href="https://c0.jdbstatic.com/a.jpg"></a></div>';
  const { candidate } = parseDetail(html, page);
  assert.equal(candidate.releaseDate, "2024-02-29");
  assert.deepEqual(candidate.actors, ["示例演员"]);
  assert.equal(candidate.references[0]?.url, "https://javdb.com/actors/test");
  assert.equal(candidate.previews.length, 1);
  assert.equal(candidate.summary, null);
  assert.equal(candidate.supportsChinese, null);
  assert.throws(() => parseDetail("<html></html>", page));
});

test("JavDB appends validated stills in source order, preserving manual edits and deduplicating retries", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "video-x-stills-"));
  const original = config.artwork;
  config.artwork = artworkDirectory(root);
  t.after(async () => {
    config.artwork = original;
    await rm(root, { recursive: true, force: true });
  });
  const png = (color: string) =>
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=c=" + color + ":s=16x16",
      "-frames:v",
      "1",
      "-f",
      "image2pipe",
      "-vcodec",
      "png",
      "pipe:1",
    ]);
  const manual = png("red"),
    first = png("blue"),
    last = png("green");
  const { id: manualId } = await saveArtwork(db, manual, "image/png");
  const draft = (
    await request("POST", "/api/imports/drafts", {
      title: "手工片名",
      identifier: "QA-113",
    })
  ).json();
  const path = "/api/imports/" + draft.id;
  const get = async () => (await request("GET", path)).json();
  const start = async () =>
    (
      await request("POST", path + "/lookup", {
        provider: "javdb",
        query: javdb.origin + "/v/Fixture",
        expectedRevision: (await get()).revision,
      })
    ).json().id;
  const images = [
    "first",
    "invalid",
    "manual",
    "last",
    "first",
    "same",
    "redirect",
  ];
  const html =
    '<h2 class="current-title">来源标题</h2><div class="movie-panel-info"><div class="panel-block"><strong>番號:</strong><span class="value">QA-113</span></div></div><div class="preview-images">' +
    images
      .map(
        (name) =>
          '<a class="tile-item" href="https://c0.jdbstatic.com/' +
          name +
          '"></a>',
      )
      .join("") +
    "</div>";
  const calls: string[] = [];
  let signalReady!: () => void, resume!: () => void;
  const ready = new Promise<void>((resolve) => {
    signalReady = resolve;
  });
  const resumed = new Promise<void>((resolve) => {
    resume = resolve;
  });
  t.mock.method(globalThis, "fetch", async (url: URL, init?: RequestInit) => {
    if (url.origin === javdb.origin) return new Response(html);
    calls.push(url.href);
    assert.equal(new Headers(init?.headers).has("cookie"), false);
    if (url.pathname === "/first") {
      signalReady();
      await resumed;
    }
    if (url.pathname === "/redirect")
      return new Response(null, {
        status: 302,
        headers: { location: "https://example.org/bad" },
      });
    if (url.pathname === "/invalid") return new Response("not an image");
    return new Response(
      new Uint8Array(
        url.pathname === "/manual"
          ? manual
          : url.pathname === "/last"
            ? last
            : first,
      ),
    );
  });
  const job = await start();
  const running = runLookup(db, job);
  await Promise.race([
    ready,
    running.then(() => assert.fail("missing image request")),
  ]);
  const current = await get();
  const edit = await request("PUT", path, {
    expectedRevision: current.revision,
    fields: { ...current.fields, stillIds: [manualId], notes: "编辑期间保存" },
  });
  resume();
  await running;
  assert.equal(edit.statusCode, 200, edit.body);
  const row = await get();
  assert.equal(row.lookup.state, "succeeded");
  assert.match(row.lookup.message, /已追加 2 张剧照。2 张剧照下载失败/);
  assert.equal(row.lookup.candidate.previews.length, 6);
  assert.equal(calls.length, 6);
  assert.equal(row.fields.title, "手工片名");
  assert.equal(row.fields.notes, "编辑期间保存");
  assert.equal(row.fields.stillIds.length, 3);
  assert.equal(row.fields.stillIds[0], manualId);
  for (const [i, expected] of [manual, first, last].entries())
    assert.deepEqual(
      (await request("GET", "/api/art/" + row.fields.stillIds[i])).rawPayload,
      expected,
    );
  await runLookup(db, job);
  assert.equal(calls.length, 6);
  const again = await start();
  const version = (await get()).revision;
  await runLookup(db, again);
  const retried = await get();
  assert.equal(retried.revision, version);
  assert.deepEqual(retried.fields.stillIds, row.fields.stillIds);
  assert.match(retried.lookup.message, /无需重复添加/);
});

test("JavDB verifies cookies before persisting, uses them in the worker, and keeps secrets out of responses", async (t) => {
  const endpoint = "/api/sources/javdb/session";
  const valid = "_javdb_session=local-test-only";
  const legacy = "_javdb_session=configured-test-only";
  const originalKey = process.env.VIDEO_X_SOURCE_SECRET_KEY;
  const originalCookie = process.env.VIDEO_X_JAVDB_COOKIE;
  t.after(async () => {
    if (originalKey === undefined) delete process.env.VIDEO_X_SOURCE_SECRET_KEY;
    else process.env.VIDEO_X_SOURCE_SECRET_KEY = originalKey;
    if (originalCookie === undefined) delete process.env.VIDEO_X_JAVDB_COOKIE;
    else process.env.VIDEO_X_JAVDB_COOKIE = originalCookie;
    await db.query(
      sql`DELETE FROM video_x.javdb_sessions WHERE origin=${javdb.origin}`,
    );
  });
  delete process.env.VIDEO_X_SOURCE_SECRET_KEY;
  delete process.env.VIDEO_X_JAVDB_COOKIE;
  let expired = false;
  let challenge = false;
  let unknownPage = false;
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async (url: URL, init?: RequestInit) => {
      assert.equal(url.origin, javdb.origin);
      const cookie = new Headers(init?.headers).get("cookie");
      if (challenge)
        return new Response("<title>Just a moment</title>", { status: 403 });
      if (unknownPage) return new Response("<main>Unexpected markup</main>");
      if (url.pathname === "/v/Fixture" && cookie === valid && !expired)
        return new Response(
          '<h2 class="current-title">示例资料</h2><div class="movie-panel-info"><div class="panel-block"><strong>番號:</strong><span class="value">VX-101</span></div></div>',
        );
      if (url.pathname === "/v/Fixture")
        return new Response(null, {
          status: 302,
          headers: { location: "/login" },
        });
      if (cookie === legacy || (cookie === valid && !expired))
        return new Response('<a href="/logout">登出</a>');
      return new Response('<a href="/login">登入</a>');
    },
  );
  assert.equal((await app.inject(endpoint)).statusCode, 401);
  assert.equal((await request("GET", endpoint)).json().state, "unconfigured");
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(
    (await request("PUT", endpoint, { cookie: valid })).json().code,
    "SOURCE_SECRET_KEY_MISSING",
  );
  process.env.VIDEO_X_SOURCE_SECRET_KEY = randomBytes(32).toString("hex");
  process.env.VIDEO_X_JAVDB_COOKIE = legacy;
  assert.equal(
    (await request("GET", endpoint)).json().credential,
    "environment",
  );
  assert.equal(
    (await request("POST", endpoint + "/check")).json().state,
    "authenticated",
  );
  assert.equal(
    (await request("PUT", endpoint, { cookie: "sid=bad\r\nOther: value" }))
      .statusCode,
    400,
  );
  const saved = await request("PUT", endpoint, { cookie: "Cookie: " + valid });
  assert.equal(saved.statusCode, 200, saved.body);
  assert.equal(saved.json().state, "authenticated");
  assert.equal(saved.json().credential, "saved");
  assert.doesNotMatch(saved.body, /local-test-only|configured-test-only/);
  const [row] = await db.query(
    sql`SELECT sealed FROM video_x.javdb_sessions WHERE origin=${javdb.origin}`,
  );
  assert.ok(row?.sealed);
  assert.doesNotMatch(row.sealed, /local-test-only/);
  const rejected = await request("PUT", endpoint, { cookie: "sid=invalid" });
  assert.equal(rejected.statusCode, 409);
  assert.equal(rejected.json().code, "JAVDB_COOKIE_UNVERIFIED");
  assert.deepEqual((await request("GET", endpoint)).json(), saved.json());

  const draft = (
    await request("POST", "/api/imports/drafts", {
      title: "鉴权样片",
      identifier: "QA-101",
      releaseDate: "2024-02-29",
    })
  ).json();
  const draftPath = "/api/imports/" + draft.id;
  async function lookup() {
    const { revision } = (await request("GET", draftPath)).json();
    const job = await request("POST", draftPath + "/lookup", {
      provider: "javdb",
      query: javdb.origin + "/v/Fixture",
      expectedRevision: revision,
    });
    assert.equal(job.statusCode, 200, job.body);
    await runLookup(db, job.json().id);
    return (await request("GET", draftPath)).json().lookup;
  }
  assert.equal((await lookup()).candidate.identifier, "VX-101");
  expired = true;
  assert.match((await lookup()).message, /系统状态更新 Cookie/);
  assert.equal((await request("GET", endpoint)).json().state, "login_required");
  challenge = true;
  assert.equal(
    (await request("POST", endpoint + "/check")).json().state,
    "blocked",
  );
  challenge = false;
  unknownPage = true;
  assert.equal(
    (await request("POST", endpoint + "/check")).json().state,
    "unrecognized",
  );
  process.env.VIDEO_X_SOURCE_SECRET_KEY = randomBytes(32).toString("hex");
  assert.equal(
    (await request("GET", endpoint)).json().state,
    "credential_unavailable",
  );
});

test("a saved JavDB link survives editing without enqueueing a lookup or changing draft fields", async () => {
  const draft = (
    await request("POST", "/api/imports/drafts", {
      title: "详情页测试",
      identifier: "URL-101",
    })
  ).json();
  const path = "/api/imports/" + draft.id;
  const endpoint = path + "/javdb-url";
  const url = javdb.origin + "/v/Fixture";
  for (const invalid of [
    "https://example.org/v/Fixture",
    javdb.origin + "/login",
    "http://javdb.com/v/Fixture",
    "https://user@javdb.com/v/Fixture",
  ]) {
    const result = await request("PUT", endpoint, {
      url: invalid,
      expectedRevision: draft.revision,
    });
    assert.equal(result.json().code, "INVALID_JAVDB_URL");
  }
  const saved = await request("PUT", endpoint, {
    url: url + "?from=search#images",
    expectedRevision: draft.revision,
  });
  assert.equal(saved.statusCode, 200, saved.body);
  assert.equal(saved.json().javdbUrl, url);
  assert.equal(saved.json().lookup, null);
  assert.deepEqual(saved.json().fields, draft.fields);
  assert.equal(
    (
      await request("PUT", endpoint, {
        url: null,
        expectedRevision: draft.revision,
      })
    ).statusCode,
    409,
  );
  const edit = await request("PUT", path, {
    fields: { ...draft.fields, title: "手改标题" },
    expectedRevision: saved.json().revision,
  });
  assert.equal(edit.json().javdbUrl, url);
  const list = (await request("GET", "/api/imports?q=URL-101")).json();
  assert.equal(list.items[0].javdbUrl, url);
  const cleared = await request("PUT", endpoint, {
    url: null,
    expectedRevision: edit.json().revision,
  });
  assert.equal(cleared.json().javdbUrl, null);
  assert.equal(cleared.json().fields.title, "手改标题");
  assert.equal(cleared.json().lookup, null);
});

test("batch Chinese support honors false, clears to unknown, and leaves identical marks alone", async () => {
  const first = (
    await request("POST", "/api/imports/drafts", {
      title: "标记测试",
      identifier: "MARK-321",
    })
  ).json();
  const url = "/api/imports/" + first.id + "/fill-metadata";
  const mark = (expectedRevision: number, supportsChinese: boolean | null) =>
    request("POST", url, { expectedRevision, supportsChinese });
  const yes = (await mark(first.revision, true)).json();
  assert.deepEqual(yes.fields, { ...first.fields, supportsChinese: true });
  assert.equal((await mark(first.revision, false)).statusCode, 409);
  const no = (await mark(yes.revision, false)).json();
  assert.equal(no.fields.supportsChinese, false);
  assert.deepEqual((await mark(no.revision, false)).json(), no);
  const clear = (await mark(no.revision, null)).json();
  assert.equal(clear.fields.supportsChinese, null);
  assert.ok(clear.revision > no.revision);
  assert.equal(
    (
      await request("POST", url, {
        expectedRevision: clear.revision,
        supportsChinese: false,
        actorIds: [ids.actor],
      })
    ).statusCode,
    400,
  );
});

test("local identifiers preview without writes, recheck conflicts on save and only fill blanks in batch", async () => {
  const make = async (identifier: string) => {
    const res = await request("POST", "/api/imports/drafts", {
      title: "编号测试",
      identifier,
    });
    assert.equal(res.statusCode, 200, res.body);
    return "/api/imports/" + res.json().id;
  };
  const path = await make("SAMPLE-112");
  const original = (await request("GET", path)).json();
  const fill = (url: string, expectedRevision: number) =>
    request("POST", url + "/local-identifier", { expectedRevision });
  const preview = async (url: string, expectedRevision: number) => {
    const res = await request("POST", url + "/local-identifier/preview", {
      expectedRevision,
    });
    assert.equal(res.statusCode, 200, res.body);
    assert.match(res.json().identifier, /^VX-[A-HJ-NP-Z2-9]{8}$/);
    return res.json().identifier as string;
  };
  const candidate = await preview(path, original.revision);
  assert.deepEqual((await request("GET", path)).json(), original);
  assert.equal(
    (await fill(path, original.revision)).json().code,
    "HAS_IDENTIFIER",
  );
  await make(candidate.toLowerCase());
  const save = (code: string, revision: number) =>
    request("PUT", path, {
      fields: { ...original.fields, identifier: code },
      generatedIdentifier: code,
      expectedRevision: revision,
    });
  assert.equal(
    (await save(candidate, original.revision)).json().code,
    "NUMBER_TAKEN",
  );
  assert.deepEqual((await request("GET", path)).json(), original);
  const code = await preview(path, original.revision);
  assert.notEqual(code, candidate);
  const saved = await save(code, original.revision);
  assert.equal(saved.statusCode, 200, saved.body);
  const current = saved.json();
  assert.equal(current.localIdentifier, true);
  assert.equal(current.fields.identifier, code);
  assert.equal(current.special, null);
  assert.equal((await save(code, original.revision)).statusCode, 409);
  const second = await preview(path, current.revision);
  assert.notEqual(second, code);
  assert.equal((await request("GET", path)).json().fields.identifier, code);
  assert.equal(
    (await save(second, current.revision)).json().fields.identifier,
    second,
  );
  const missing = await make("SAMPLE-113");
  await db.query(
    sql`UPDATE video_x.import_items SET draft=draft-'identifier' WHERE id=${missing.split("/").at(-1)}`,
  );
  const blank = (await request("GET", missing)).json();
  const concurrent = await Promise.all([
    fill(missing, blank.revision),
    fill(missing, blank.revision),
  ]);
  assert.deepEqual(concurrent.map((x) => x.statusCode).sort(), [200, 409]);
  const numbered = (await request("GET", missing)).json();
  assert.match(numbered.fields.identifier, /^VX-[A-HJ-NP-Z2-9]{8}$/);
  assert.equal(numbered.localIdentifier, true);
  assert.equal(numbered.reviewed, false);
  assert.notEqual(numbered.fields.identifier, second);
  assert.equal(
    (await fill(missing, numbered.revision)).json().revision,
    numbered.revision,
  );
  assert.equal(
    (
      await request("POST", missing + "/lookup", {
        provider: "javdb",
        query: numbered.fields.identifier,
        expectedRevision: numbered.revision,
      })
    ).statusCode,
    400,
  );
});

test("batch actors append in order, skip a whole draft on any overlap and respect source names", async () => {
  const draft = (
    await request("POST", "/api/imports/drafts", {
      title: "演员补录",
      identifier: "CAST-001",
    })
  ).json();
  const path = "/api/imports/" + draft.id;
  const fill = (expectedRevision: number, fields: object) =>
    request("POST", path + "/fill-metadata", { expectedRevision, ...fields });
  for (const invalid of [
    {},
    { actorIds: [] },
    { actorIds: [ids.actor, ids.actor] },
    { title: "混合更新", supportsChinese: true },
    { actorIds: [randomUUID()] },
    { actorIds: [ids.actor], releaseDate: "2025-02-01" },
    { releaseDate: "2025-02-29" },
  ])
    assert.equal((await fill(draft.revision, invalid)).statusCode, 400);
  assert.equal(
    (await fill(draft.revision, { releaseDate: "2025-02-01" })).statusCode,
    409,
  );
  const [person] = await db.query<{ name: string; category: string }>(
    sql`SELECT full_name AS name,primary_category_id AS category FROM video_x.people WHERE id=${ids.actor}`,
  );
  assert.ok(person);
  const saved = await request("PUT", path, {
    expectedRevision: draft.revision,
    fields: {
      ...draft.fields,
      categoryId: person.category,
      sourceNames: {
        actors: [person.name],
        directors: [],
        series: [],
        studios: [],
        tags: [],
      },
    },
  });
  assert.equal(saved.statusCode, 200, saved.body);
  const before = saved.json();
  const both = { actorIds: [ids.actor2, ids.actor] };
  assert.deepEqual((await fill(before.revision, both)).json(), before);
  const first = await fill(before.revision, { actorIds: [ids.actor2] });
  assert.equal(first.statusCode, 200, first.body);
  const linked = first.json();
  assert.deepEqual(linked.fields, { ...before.fields, actorIds: [ids.actor2] });
  const cleared = await request("PUT", path, {
    expectedRevision: linked.revision,
    fields: {
      ...linked.fields,
      sourceNames: { ...linked.fields.sourceNames, actors: [] },
    },
  });
  assert.equal(cleared.statusCode, 200, cleared.body);
  const current = cleared.json();
  assert.deepEqual((await fill(current.revision, both)).json(), current);
  assert.equal((await fill(before.revision, both)).statusCode, 409);
  const add = () => fill(current.revision, { actorIds: [ids.actor] });
  const attempts = await Promise.all([add(), add()]);
  assert.deepEqual(attempts.map((r) => r.statusCode).sort(), [200, 409]);
  assert.deepEqual((await request("GET", path)).json().fields, {
    ...current.fields,
    ...both,
  });
});

test("fileless drafts, source proposals, late binding and manual publication share one draft", async () => {
  const root = await mkdtemp(join(tmpdir(), "video-x-draft-"));
  const local = await createApp(db, false, root);
  const call = (
    method: "GET" | "POST" | "PUT",
    url: string,
    payload?: object,
  ) => local.inject({ method, url, headers: headers(), payload });
  const ok = async (
    method: "GET" | "POST" | "PUT",
    url: string,
    payload?: object,
  ) => {
    const r = await call(method, url, payload);
    assert.equal(r.statusCode, 200, r.body);
    return r.json();
  };
  const candidate = {
    title: "来源片名",
    identifier: "QA-112",
    url: "https://javdb.com/v/Fixture",
    releaseDate: "2024-02-29",
    summary: null,
    supportsChinese: null,
    actors: ["来源演员"],
    directors: ["来源导演"],
    series: ["来源系列", "另一个来源系列"],
    studios: ["来源片商", "第二家片商"],
    tags: ["来源标签"],
  };
  const registry = (lookup: MetadataProvider["lookup"]) =>
    new Map([["javdb", { code: "javdb", name: "JavDB", lookup }]]);
  try {
    assert.equal((await ok("GET", "/api/sources"))[0].code, "javdb");
    assert.equal(
      (await call("POST", "/api/imports/drafts", { title: "缺编号" }))
        .statusCode,
      400,
    );
    const draft = await ok("POST", "/api/imports/drafts", {
      title: "手工片名",
      identifier: "QA-112",
    });
    const url = "/api/imports/" + draft.id;
    const get = () => ok("GET", url);
    const blank = await call("PUT", url, {
      expectedRevision: draft.revision,
      fields: { ...draft.fields, identifier: "  " },
    });
    assert.equal(blank.json().code, "IDENTIFIER_REQUIRED");
    assert.equal(draft.availability, "unbound");
    assert.equal(
      (await ok("GET", "/api/imports?status=unbound&q=QA-112")).items[0].id,
      draft.id,
    );
    for (const op of ["review", "publish"])
      assert.equal(
        (
          await call("POST", url + "/" + op, {
            expectedRevision: draft.revision,
          })
        ).statusCode,
        409,
      );
    const start = async (query: string) =>
      ok("POST", url + "/lookup", {
        provider: "javdb",
        query,
        expectedRevision: (await get()).revision,
      });
    const first = await start("样片");
    assert.equal((await start("样片")).id, first.id);
    assert.equal(
      (await ok("GET", "/api/imports?status=retrieved")).lookingUp,
      true,
    );
    await runLookup(
      db,
      first.id,
      registry(async () => ({
        choices: [
          {
            identifier: candidate.identifier,
            title: candidate.title,
            url: candidate.url,
          },
        ],
      })),
    );
    assert.equal((await get()).lookup.state, "choices");
    const choice = await start(candidate.url);
    await runLookup(
      db,
      choice.id,
      registry(async () => ({ candidate })),
    );
    const row = (await ok("GET", "/api/imports?status=retrieved&q=QA-112"))
      .items[0];
    assert.equal(row.lookup.candidate.summary, null);
    assert.equal(row.lookup.candidate.actors.length, 1);
    assert.equal(row.fields.title, "手工片名");
    assert.equal(row.fields.releaseDate, null);
    assert.equal(row.fields.releaseYear, null);
    assert.equal(row.publishedMediaId, null);
    const use = {
      lookupId: choice.id,
      expectedRevision: row.revision,
      fields: [
        "actors",
        "directors",
        "series",
        "studios",
        "tags",
        "releaseDate",
      ],
    };
    const accepted = await ok("POST", url + "/lookup/apply", use);
    assert.deepEqual(accepted.fields.sourceNames.actors, ["来源演员"]);
    assert.deepEqual(
      accepted.lookup.appliedFields.sort(),
      [...use.fields].sort(),
    );
    assert.equal(
      (await call("POST", url + "/lookup/apply", use)).statusCode,
      409,
    );
    assert.equal(
      (
        await db.query(
          sql`SELECT id FROM video_x.people WHERE full_name='来源演员'`,
        )
      ).length,
      0,
    );
    const studio = await ok("POST", "/api/dictionary", {
      kind: "studio",
      name: "手选片商",
    });
    const otherStudio = await ok("POST", "/api/dictionary", {
      kind: "studio",
      name: "备选片商",
    });
    const studioIds = [studio.id, otherStudio.id];
    const invalidStudios = await call("PUT", url, {
      expectedRevision: accepted.revision,
      fields: { ...accepted.fields, studioIds },
    });
    assert.equal(invalidStudios.statusCode, 400);
    assert.equal(invalidStudios.json().code, "MULTIPLE_STUDIOS");
    const film = await detail();
    const invalidPatch = await request("PATCH", "/api/media/" + ids.media, {
      expectedRevision: film.revision,
      releaseDate: "2024-02-29",
      studioIds,
    });
    assert.equal(invalidPatch.statusCode, 400);
    assert.equal((await detail()).revision, film.revision);

    // Simulate a saved draft from before the single-studio rule.
    await db.query(
      sql`UPDATE video_x.import_items SET draft=jsonb_set(draft,'{studioIds}',${JSON.stringify(studioIds)}::jsonb) WHERE id=${draft.id}`,
    );
    const legacy = await get();
    const kept = await ok("PUT", url, {
      expectedRevision: legacy.revision,
      fields: { ...legacy.fields, summary: "只修改简介" },
    });
    assert.deepEqual(kept.fields.studioIds, studioIds);
    assert.deepEqual(kept.fields.sourceNames.studios, candidate.studios);
    const manual = await ok("PUT", url, {
      expectedRevision: kept.revision,
      fields: {
        ...kept.fields,
        franchiseIds: [ids.franchise],
        studioIds: [studio.id],
      },
    });
    assert.deepEqual(manual.fields.sourceNames.series, []);
    assert.deepEqual(manual.fields.sourceNames.studios, []);
    assert.deepEqual(manual.fields.sourceNames.actors, ["来源演员"]);
    for (const [key, code] of [
      ["series", "SERIES_SELECTED"],
      ["studios", "STUDIO_SELECTED"],
    ]) {
      const refused = await call("POST", url + "/lookup/apply", {
        lookupId: choice.id,
        fields: [key],
        expectedRevision: manual.revision,
      });
      assert.equal(refused.statusCode, 409);
      assert.equal(refused.json().code, code);
    }
    const cleared = await ok("PUT", url, {
      expectedRevision: manual.revision,
      fields: { ...manual.fields, franchiseIds: [], studioIds: [] },
    });
    const restored = await ok("POST", url + "/lookup/apply", {
      lookupId: choice.id,
      fields: ["series", "studios"],
      expectedRevision: cleared.revision,
    });
    assert.deepEqual(restored.fields.sourceNames.series, candidate.series);
    assert.deepEqual(restored.fields.sourceNames.studios, candidate.studios);
    const fail = await start("不存在");
    await runLookup(
      db,
      fail.id,
      registry(async () => {
        throw Error("没有找到匹配的影片。");
      }),
    );
    const failed = (
      await ok("GET", "/api/imports?status=lookupFailed&q=QA-112")
    ).items[0];
    assert.equal(failed.fields.title, "手工片名");
    assert.deepEqual(failed.fields.sourceNames.actors, ["来源演员"]);
    assert.equal(
      (
        await call("POST", url + "/lookup/apply", {
          ...use,
          expectedRevision: failed.revision,
        })
      ).statusCode,
      409,
    );
    await writeFile(join(root, ".video-x-root"), randomUUID());
    const relativePath = "草稿绑定验收.mp4";
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=black:s=96x64:r=10",
      "-t",
      "1",
      "-c:v",
      "libx264",
      join(root, relativePath),
    ]);
    const scan = await ok("POST", "/api/imports/scan");
    await runScan(db, scan.id, root);
    const duplicate = (
      await ok("GET", "/api/imports?q=" + encodeURIComponent(relativePath))
    ).items[0];
    assert.notEqual(duplicate.id, draft.id);
    const bound = await ok("POST", url + "/file", {
      relativePath,
      expectedRevision: failed.revision,
    });
    assert.equal(bound.id, draft.id);
    assert.equal(bound.videoCodec, "h264");
    assert.equal(
      (await call("GET", "/api/imports/" + duplicate.id)).statusCode,
      404,
    );
    assert.equal(
      (await ok("GET", "/api/imports?q=" + encodeURIComponent(relativePath)))
        .total,
      1,
    );
    const other = await ok("POST", "/api/imports/drafts", {
      title: "冲突草稿",
      identifier: "QA-113",
      releaseDate: "2020-02-29",
    });
    assert.equal(
      (
        await call("POST", "/api/imports/" + other.id + "/file", {
          relativePath,
          expectedRevision: other.revision,
        })
      ).statusCode,
      409,
    );
    assert.equal(
      (
        await call("POST", url + "/publish", {
          expectedRevision: bound.revision,
        })
      ).statusCode,
      409,
    );
    const ambiguous = await call("POST", url + "/review", {
      expectedRevision: bound.revision,
    });
    assert.equal(ambiguous.statusCode, 400);
    assert.equal(ambiguous.json().code, "MULTIPLE_SERIES");
    const invalidSeries = await call("PUT", url, {
      expectedRevision: bound.revision,
      fields: { ...bound.fields, franchiseIds: [ids.franchise, randomUUID()] },
    });
    assert.equal(invalidSeries.statusCode, 400);
    const seriesResolved = await ok("PUT", url, {
      expectedRevision: bound.revision,
      fields: {
        ...bound.fields,
        sourceNames: {
          ...bound.fields.sourceNames,
          series: ["另一个来源系列"],
        },
      },
    });
    const manyStudios = await call("POST", url + "/review", {
      expectedRevision: seriesResolved.revision,
    });
    assert.equal(manyStudios.statusCode, 400);
    assert.equal(manyStudios.json().code, "MULTIPLE_STUDIOS");
    const resolved = await ok("PUT", url, {
      expectedRevision: seriesResolved.revision,
      fields: { ...seriesResolved.fields, studioIds: [otherStudio.id] },
    });
    assert.deepEqual(resolved.fields.sourceNames.studios, []);
    assert.deepEqual(resolved.fields.sourceNames.series, ["另一个来源系列"]);
    const reviewed = await ok("POST", url + "/review", {
      expectedRevision: resolved.revision,
    });
    const retry = await start("QA-112");
    assert.equal((await get()).reviewed, false);
    assert.equal(
      (
        await call("POST", url + "/review", {
          expectedRevision: (await get()).revision,
        })
      ).statusCode,
      409,
    );
    await runLookup(
      db,
      retry.id,
      registry(async () => ({ candidate })),
    );
    assert.equal(reviewed.publishedMediaId, null);
    const finalReview = await ok("POST", url + "/review", {
      expectedRevision: (await get()).revision,
    });
    const published = await ok("POST", url + "/publish", {
      expectedRevision: finalReview.revision,
    });
    const movie = await ok("GET", "/api/media/" + published.publishedMediaId);
    assert.equal(movie.title, "手工片名");
    assert.deepEqual(movie.studioIds, [otherStudio.id]);
    assert.equal(movie.releaseDate, "2024-02-29");
    assert.equal(movie.identifier, "QA-112");
    assert.deepEqual(
      movie.franchises.map((f: { name: string }) => f.name),
      ["另一个来源系列"],
    );
    assert.equal(movie.linkedFileCount, 1);
    assert.equal(
      (
        await db.query(
          sql`SELECT id FROM video_x.people WHERE full_name='来源演员'`,
        )
      ).length,
      1,
    );
    assert.equal(
      (
        await db.query(
          sql`SELECT id FROM video_x.media_tags WHERE media_id=${published.publishedMediaId}`,
        )
      ).length,
      1,
    );
  } finally {
    await local.close();
    await rm(root, { recursive: true, force: true });
  }
});

test("storage and worker observations require a session and report an unmounted ingest root", async () => {
  const root = await mkdtemp(join(tmpdir(), "video-x-status-"));
  const local = await createApp(db, false, root);
  try {
    assert.equal(
      (await local.inject({ method: "GET", url: "/api/system/status" }))
        .statusCode,
      401,
    );
    const result = await local.inject({
      method: "GET",
      url: "/api/system/status",
      headers: headers(),
    });
    assert.equal(result.statusCode, 200, result.body);
    const status = result.json();
    assert.equal(status.media.path, root);
    assert.equal(status.media.state, "offline");
    assert.equal(status.media.space, null);
    assert.equal(status.worker.count, 0);
    assert.ok(status.postgres && status.ffprobe && status.ffmpeg);
    assert.ok(status.sources.includes("JavDB"));
  } finally {
    await local.close();
    await rm(root, { recursive: true, force: true });
  }
});
test("Docker storage status uses only a fresh, identity-matched host capacity", async () => {
  const home = await mkdtemp(join(tmpdir(), "vx-capacity-"));
  const working = join(home, "workspace");
  const observed = join(home, "media");
  const unmounted = join(home, "offline");
  const snapshot = join(home, "storage.json");
  const matched = randomUUID();
  const keys = [
    "VIDEO_X_STORAGE_LAYOUT",
    "VIDEO_X_DEPLOYMENT",
    "VIDEO_X_HOST_STORAGE_SNAPSHOT",
  ] as const;
  const previous = keys.map((key) => process.env[key]);
  const roots = [working, observed, unmounted];
  try {
    await mkdir(observed);
    await writeFile(join(observed, ".video-x-root"), matched);
    for (const [index, path] of roots.entries()) {
      await db.query(sql`INSERT INTO video_x.storage_roots(library_id,name,mount_path,expected_marker)
        VALUES(${ids.library},${"样本 " + index},${path},${index === 1 ? matched : randomUUID()})`);
    }
    process.env.VIDEO_X_DEPLOYMENT = "compose";
    process.env.VIDEO_X_HOST_STORAGE_SNAPSHOT = snapshot;
    process.env.VIDEO_X_STORAGE_LAYOUT = JSON.stringify({
      targets: [{ key: "library", label: "资料库", dir: "Library" }],
      readRoots: [observed, unmounted],
    });
    const space = {
      total: 8000000000000,
      used: 7000000000000,
      available: 1000000000000,
    };
    async function inspect(age: number) {
      await writeFile(
        snapshot,
        JSON.stringify({
          checkedAt: new Date(Date.now() - age).toISOString(),
          volumes: [{ marker: matched, space }],
        }),
      );
      const local = await createApp(db, false, working);
      try {
        const result = await local.inject({
          method: "GET",
          url: "/api/system/status",
          headers: headers(),
        });
        assert.equal(result.statusCode, 200, result.body);
        return result.json();
      } finally {
        await local.close();
      }
    }
    const current = await inspect(100);
    assert.equal(current.media.space, null);
    assert.deepEqual(
      current.mediaRoots.map(
        (item: { state: string; space: object | null }) => [
          item.state,
          item.space,
        ],
      ),
      [
        ["online", space],
        ["offline", null],
      ],
    );
    assert.deepEqual(
      (await inspect(180001)).mediaRoots.map(
        (item: { space: object | null }) => item.space,
      ),
      [null, null],
    );
  } finally {
    for (const [index, key] of keys.entries()) {
      const value = previous[index];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    for (const path of roots)
      await db.query(
        sql`DELETE FROM video_x.storage_roots WHERE mount_path=${path}`,
      );
    await rm(home, { recursive: true, force: true });
  }
});
test("an API without a media bind browses and verifies files through the host reader", async (t) => {
  const fixture = await mkdtemp(join(tmpdir(), "vx-host-storage-"));
  const volume = join(fixture, "volume");
  const alias = join(fixture, "api-only-alias");
  const playbackVolume = join(fixture, "playback-volume");
  const playbackAlias = join(fixture, "playback-alias");
  const playbackMarker = randomUUID();
  const secret = randomBytes(32).toString("hex");
  const marker = randomUUID();
  await mkdir(join(volume, "Library", "review"), { recursive: true });
  await writeFile(join(volume, ".video-x-root"), marker);
  await mkdir(join(playbackVolume, "Download"), { recursive: true });
  await writeFile(join(playbackVolume, ".video-x-root"), playbackMarker);
  const [playbackRoot] = await db.query<{ id: string }>(sql`
    INSERT INTO video_x.storage_roots(library_id,name,mount_path,expected_marker)
    VALUES(${ids.library},'只读样本盘',${playbackAlias},${playbackMarker}) RETURNING id`);
  t.after(() =>
    db.query(
      sql`DELETE FROM video_x.storage_roots WHERE id=${playbackRoot!.id}`,
    ),
  );
  await symlink("Library", join(volume, "linked"));
  const video = join(volume, "Library", "review", "sample.mp4");
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=160x90:rate=10",
    "-t",
    "1",
    "-c:v",
    "libx264",
    video,
  ]);
  const host = createHostPlaybackReader(
    { [alias]: volume, [playbackAlias]: playbackVolume },
    secret,
  );
  const address = await host.listen({ host: "127.0.0.1", port: 0 });
  t.after(async () => {
    await host.close();
    await rm(fixture, { recursive: true, force: true });
  });
  const env = {
    VIDEO_X_PLAYBACK_READER_URL: address,
    VIDEO_X_PLAYBACK_READER_TOKEN: secret,
    VIDEO_X_PLAYBACK_READER_ROOTS: JSON.stringify([alias, playbackAlias]),
    VIDEO_X_STORAGE_LAYOUT: JSON.stringify({
      targets: [{ key: "remote", label: "示例卷", dir: "Library" }],
    }),
  };
  const previous = Object.keys(env).map(
    (key) => [key, process.env[key]] as const,
  );
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of previous)
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
  });
  const remote = await createApp(db, false, alias);
  t.after(() => remote.close());
  const call = (
    method: "GET" | "POST" | "PUT",
    url: string,
    payload?: object,
  ) => remote.inject({ method, url, payload, headers: headers() });
  const ok = async (
    method: "GET" | "POST" | "PUT",
    url: string,
    payload?: object,
  ) => {
    const result = await call(method, url, payload);
    assert.equal(result.statusCode, 200, result.body);
    return result.json();
  };
  const browse = "/api/storage/browse?area=target&target=remote";
  assert.deepEqual((await ok("GET", browse)).entries, [
    { name: "review", folder: true, videoCount: 1 },
  ]);
  assert.ok(BigInt((await ok("GET", browse)).availableBytes) > 0n);
  const status = await ok("GET", "/api/system/status");
  const playback = status.mediaRoots.find(
    (item: { path: string }) => item.path === playbackAlias,
  );
  assert.equal(playback?.state, "online");
  assert.equal(playback?.playbackOnly, true);
  assert.ok(playback.space.total > 0);
  assert.ok(
    !(await ok("GET", "/api/storage/browse")).inboxVolumes.some(
      (item: { id: string }) => item.id === playbackRoot!.id,
    ),
  );
  assert.equal(
    (
      await call("PUT", "/api/storage/inbox", {
        dir: "Download",
        expected: null,
        volumeId: playbackRoot!.id,
      })
    ).statusCode,
    409,
  );
  const read = (
    root: string,
    relative: string,
    authorization = "Bearer " + secret,
  ) =>
    host.inject({
      method: "POST",
      url: "/storage/read",
      headers: { authorization },
      payload: { operation: "entries", root, relative, marker },
    });
  assert.equal((await read(alias, "", "Bearer wrong")).statusCode, 401);
  assert.equal((await read(volume, "")).statusCode, 403);
  assert.equal((await read(alias, "../")).statusCode, 400);
  assert.equal((await read(alias, "linked")).statusCode, 409);

  const { id } = await ok("POST", "/api/imports/manual", {
    relativePath: "Library/review/sample.mp4",
  });
  const draftPath = "/api/imports/" + id;
  const unnumbered = await ok("GET", draftPath);
  assert.ok(!unnumbered.fields.identifier);
  const draft = await ok("POST", draftPath + "/fill-metadata", {
    expectedRevision: unnumbered.revision,
    title: "待补编号的样片",
  });
  assert.deepEqual(draft.fields, {
    ...unnumbered.fields,
    title: "待补编号的样片",
  });
  assert.equal(draft.probeStatus, "succeeded");

  await t.test(
    "file date prefers the host folder and falls back to first scan when offline",
    async () => {
      const firstSeen = "2019-12-31T17:30:00.000Z";
      await db.query(sql`UPDATE video_x.media_files SET first_seen_at=${firstSeen}
      WHERE id=(SELECT file_id FROM video_x.import_item_files WHERE item_id=${id})`);
      const datePath = draftPath + "/file-date?expectedRevision=";
      const date = await ok("GET", datePath + draft.revision);
      if (process.platform === "darwin") {
        assert.equal(date.source, "folder");
        assert.ok(Math.abs(Date.parse(date.addedAt) - Date.now()) < 60000);
      } else assert.deepEqual(date, { source: "scan", addedAt: firstSeen });
      assert.equal(
        (await call("GET", datePath + (draft.revision + 1))).statusCode,
        409,
      );
      await rename(volume, volume + "-offline");
      try {
        assert.deepEqual(await ok("GET", datePath + draft.revision), {
          source: "scan",
          addedAt: firstSeen,
        });
      } finally {
        await rename(volume + "-offline", volume);
      }
      assert.deepEqual(await ok("GET", draftPath), draft);
    },
  );

  const frameSource = {
    kind: "draft",
    id,
    revision: draft.revision,
    part: 1,
    timeUs: 350000,
    mode: "frame",
  };
  const originalBytes = await readFile(video);
  const frame = await ok("POST", "/api/art/frame", frameSource);
  assert.equal(frame.timeUs, 400000);
  const after = await ok("POST", "/api/art/frame", {
    ...frameSource,
    mode: "next",
    timeUs: frame.timeUs,
  });
  assert.equal(after.timeUs, 500000);
  assert.notEqual(frame.jpeg, after.jpeg);
  const previousFrame = await ok("POST", "/api/art/frame", {
    ...frameSource,
    mode: "previous",
    timeUs: after.timeUs,
  });
  assert.deepEqual(previousFrame, frame);
  assert.deepEqual(await readFile(video), originalBytes);
  const fillDate = (expectedRevision: number, releaseDate: string) =>
    call("POST", draftPath + "/fill-metadata", {
      expectedRevision,
      releaseDate,
    });
  const filled = await fillDate(draft.revision, "2024-02-29");
  assert.equal(filled.statusCode, 200, filled.body);
  assert.deepEqual(filled.json().fields, {
    ...draft.fields,
    releaseDate: "2024-02-29",
    releaseYear: 2024,
  });
  assert.equal((await fillDate(draft.revision, "2025-01-01")).statusCode, 409);
  const edited = await ok("PUT", draftPath, {
    expectedRevision: filled.json().revision,
    fields: {
      ...filled.json().fields,
      identifier: draft.fields.identifier ?? draft.id,
    },
  });
  const reviewed = await ok("POST", draftPath + "/review", {
    expectedRevision: edited.revision,
  });
  assert.deepEqual(
    (await fillDate(reviewed.revision, "2025-01-01")).json(),
    reviewed,
  );
  const preview = await remote.inject({
    url: draftPath + "/edition-preview",
    headers: { ...headers(), range: "bytes=0-31" },
  });
  assert.equal(preview.statusCode, 206);
  assert.deepEqual(preview.rawPayload, (await readFile(video)).subarray(0, 32));
  const originalArt = config.artwork;
  config.artwork = artworkDirectory(join(fixture, "art"));
  t.after(() => {
    config.artwork = originalArt;
  });
  const stillIds = await Promise.all(
    [frame, after].map(
      async ({ jpeg }) =>
        (await saveArtwork(db, Buffer.from(jpeg, "base64"), "image/jpeg")).id,
    ),
  );
  const saveStills = (expectedRevision: number, ids: string[]) =>
    call("PUT", draftPath + "/generated-stills", {
      expectedRevision,
      stillIds: ids,
    });
  assert.equal((await saveStills(reviewed.revision, [])).statusCode, 400);
  assert.equal(
    (await saveStills(reviewed.revision, [randomUUID()])).statusCode,
    409,
  );
  assert.equal((await saveStills(edited.revision, stillIds)).statusCode, 409);
  const attempts = await Promise.all([
    saveStills(reviewed.revision, stillIds),
    saveStills(reviewed.revision, stillIds),
  ]);
  assert.deepEqual(attempts.map((r) => r.statusCode).sort(), [200, 409]);
  const withStills = await ok("GET", draftPath);
  assert.deepEqual(withStills.fields, { ...reviewed.fields, stillIds });
  assert.equal(withStills.reviewed, false);
  assert.equal(
    (await saveStills(withStills.revision, [stillIds[1]!])).statusCode,
    409,
  );
  assert.deepEqual(await ok("GET", draftPath), withStills);
  const confirmed = await ok("POST", draftPath + "/review", {
    expectedRevision: withStills.revision,
  });
  const saveCovers = (expectedRevision: number, covers: object) =>
    call("POST", draftPath + "/fill-metadata", { expectedRevision, covers });
  const covers = {
    overwrite: false,
    backdropId: stillIds[0],
    posterId: stillIds[1],
  };
  assert.equal(
    (
      await saveCovers(confirmed.revision, {
        ...covers,
        posterId: randomUUID(),
      })
    ).statusCode,
    409,
  );
  assert.deepEqual(await ok("GET", draftPath), confirmed);
  const added = (await saveCovers(confirmed.revision, covers)).json();
  assert.deepEqual(added.fields, {
    ...confirmed.fields,
    posterId: covers.posterId,
    backdropId: covers.backdropId,
  });
  assert.equal(added.reviewed, false);
  const reversed = {
    overwrite: true,
    backdropId: stillIds[1],
    posterId: stillIds[0],
  };
  assert.deepEqual(
    (
      await saveCovers(added.revision, { ...reversed, overwrite: false })
    ).json(),
    added,
  );
  assert.equal(
    (await saveCovers(confirmed.revision, reversed)).statusCode,
    409,
  );
  assert.equal(
    (
      await saveCovers(added.revision, {
        overwrite: true,
        posterId: stillIds[0],
      })
    ).statusCode,
    400,
  );
  const replaced = (await saveCovers(added.revision, reversed)).json();
  assert.equal(replaced.fields.posterId, reversed.posterId);
  assert.equal(replaced.fields.backdropId, reversed.backdropId);
  const single = await ok("PUT", draftPath, {
    expectedRevision: replaced.revision,
    fields: { ...replaced.fields, posterId: null },
  });
  const filledCover = (await saveCovers(single.revision, covers)).json();
  assert.equal(filledCover.fields.backdropId, reversed.backdropId);
  assert.equal(filledCover.fields.posterId, covers.posterId);
  const ready = await ok("POST", draftPath + "/review", {
    expectedRevision: filledCover.revision,
  });
  assert.deepEqual((await saveCovers(ready.revision, covers)).json(), ready);
  const published = await ok("POST", draftPath + "/publish", {
    expectedRevision: ready.revision,
  });
  assert.equal(
    (await saveCovers(published.revision, reversed)).statusCode,
    409,
  );
  const mediaPath = "/api/media/" + published.publishedMediaId;
  const [edition] = (await ok("GET", mediaPath)).editions;
  const check = () =>
    ok("POST", mediaPath + "/editions/" + edition.id + "/check", {
      expectedRevision: edition.revision,
    });
  assert.equal((await check()).status, "present");
  await rename(volume, volume + "-offline");

  const offline = await call("POST", "/api/art/frame", {
    ...frameSource,
    kind: "edition",
    id: edition.id,
    revision: edition.revision,
  });
  assert.equal(offline.statusCode, 409);
  assert.equal(offline.json().code, "ROOT_OFFLINE");
  assert.equal((await ok("GET", "/api/health/ready")).status, "ok");
  assert.equal((await check()).status, "offline");
  assert.equal((await call("GET", browse)).statusCode, 409);
  await rename(volume + "-offline", volume);
  assert.equal((await check()).status, "present");
  assert.equal((await ok("GET", browse)).entries.length, 1);
});

test("host media jobs publish a verified copy between mapped volumes and preserve the external download", async (t) => {
  const fixture = await mkdtemp(join(tmpdir(), "vx-host-media-jobs-"));
  const primary = join(fixture, "workspace-alias");
  const workspace = join(fixture, "workspace");
  const source = join(fixture, "source-alias");
  const sourceMount = join(fixture, "source");
  const target = join(fixture, "target-alias");
  const targetFixture = process.env.VIDEO_X_TEST_CROSS_ROOT
    ? await mkdtemp(
        join(process.env.VIDEO_X_TEST_CROSS_ROOT, "vx-host-target-"),
      )
    : fixture;
  const targetMount = join(targetFixture, "target");
  t.after(async () => {
    await rm(fixture, { recursive: true, force: true });
    if (targetFixture !== fixture)
      await rm(targetFixture, { recursive: true, force: true });
  });
  const roots = { [source]: sourceMount, [target]: targetMount };
  const token = randomBytes(32).toString("hex");
  const sourceId = randomUUID();
  const sourceMarker = randomUUID();
  await mkdir(workspace);
  await mkdir(join(sourceMount, "Download"), { recursive: true });
  await mkdir(join(targetMount, "Library"), { recursive: true });
  await writeFile(join(workspace, ".video-x-root"), randomUUID());
  await writeFile(join(sourceMount, ".video-x-root"), sourceMarker);
  await writeFile(join(targetMount, ".video-x-root"), randomUUID());
  const input = join(sourceMount, "Download", "sample.mp4");
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=160x90:rate=10",
    "-t",
    "1",
    "-c:v",
    "libx264",
    input,
  ]);
  await writeFile(join(workspace, "scan.mp4"), await readFile(input));
  await db.query(sql`INSERT INTO video_x.storage_roots(id,library_id,name,mount_path,expected_marker)
    VALUES(${sourceId},${ids.library},'外置样本下载盘',${source},${sourceMarker})`);

  const options = {
    databaseUrl: process.env.TEST_DATABASE_URL!,
    primaryRoot: primary,
    workspace,
    writableRoots: [target],
    storageLayout: {
      readRoots: [source, target],
      targets: [
        { key: "archive", label: "样片归档", root: target, dir: "Library" },
      ],
    },
  };
  assert.throws(() =>
    configureHostMediaJobs({ ...options, environment: "test" }, roots),
  );
  const isolated = configureHostMediaJobs(
    {
      ...options,
      environment: "test",
      storageLayout: {
        readRoots: [target],
        fixedInbox: { root: target, dir: "DevDownload" },
        pickerOnly: true,
        targets: [
          { key: "dev", label: "样片整理", root: target, dir: "DevTarget" },
        ],
      },
    },
    roots,
  );
  assert.equal(
    isolated.filesystem.root(target, "write", "DevTarget/sample.mp4"),
    targetMount,
  );
  for (const relative of [
    "DevDownload/sample.mp4",
    "DevTarget-other/sample.mp4",
    "DevTarget/../sample.mp4",
  ])
    assert.throws(() => isolated.filesystem.root(target, "write", relative));
  const jobs = configureHostMediaJobs(
    {
      ...options,
      environment: "production",
      writableRoots: [target, primary],
      storageLayout: {
        ...options.storageLayout,
        targets: [
          ...options.storageLayout.targets,
          { key: "internal", label: "内置工作区", dir: "Library" },
        ],
      },
    },
    roots,
  );
  assert.throws(() => jobs.filesystem.root(source, "write"));
  assert.throws(() =>
    jobs.filesystem.root(source, "remove-download", "Download/sample.mp4"),
  );
  for (const file of [
    "DevTarget/sample.mp4",
    "DevDownload-other/sample.mp4",
    "DevDownload/../sample.mp4",
  ])
    assert.throws(() =>
      isolated.filesystem.root(target, "remove-download", file),
    );
  const host = createHostPlaybackReader(roots, token, undefined, jobs);
  const createRoute = "/storage/target-directories";
  const write = {
    root: target,
    target: "archive",
    parent: "Library",
    name: "测试子目录",
    marker: randomUUID(),
  };
  assert.equal(
    (await host.inject({ method: "POST", url: createRoute, payload: write }))
      .statusCode,
    401,
  );
  for (const denied of [
    write,
    { ...write, parent: "Library-other" },
    { ...write, root: source },
    { ...write, parent: "Library/../Download" },
  ]) {
    const res = await host.inject({
      method: "POST",
      url: createRoute,
      headers: { authorization: "Bearer " + token },
      payload: denied,
    });
    assert.ok([403, 409].includes(res.statusCode));
  }

  const env = {
    VIDEO_X_STORAGE_LAYOUT: jobs.layoutJson,
    VIDEO_X_PLAYBACK_READER_URL: await host.listen({
      host: "127.0.0.1",
      port: 0,
    }),
    VIDEO_X_PLAYBACK_READER_ROOTS: JSON.stringify(Object.keys(roots)),
    VIDEO_X_PLAYBACK_READER_TOKEN: token,
  };
  const previous = Object.keys(env).map(
    (key) => [key, process.env[key]] as const,
  );
  Object.assign(process.env, env);
  t.after(async () => {
    for (const [key, value] of previous)
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    await host.close();
  });
  const scan = await startScan(
    db,
    primary,
    profileId,
    new MediaReader(undefined, jobs.filesystem),
  );
  await runScan(db, scan.id, primary, jobs.filesystem);
  const [scanned] = await db.query(
    sql`SELECT f.relative_path, f.probe_status FROM video_x.media_files f JOIN video_x.storage_roots r ON r.id=f.root_id WHERE r.mount_path=${primary}`,
  );
  assert.deepEqual(scanned, {
    relative_path: "scan.mp4",
    probe_status: "succeeded",
  });
  const api = await createApp(db, false, primary);
  t.after(() => api.close());
  async function ok(
    method: "GET" | "POST" | "PUT",
    url: string,
    payload?: object,
  ) {
    const result = await api.inject({
      method,
      url,
      payload,
      headers: headers(),
    });
    assert.equal(result.statusCode, 200, result.body);
    return result.json();
  }
  // The API only sees a local read mount. Writes must use the host's workspace.
  await mkdir(join(primary, "Library"), { recursive: true });
  await mkdir(join(workspace, "Library"));
  await writeFile(
    join(primary, ".video-x-root"),
    await readFile(join(workspace, ".video-x-root")),
  );
  assert.deepEqual(
    await ok("POST", "/api/storage/target-directories", {
      target: "internal",
      dir: "",
      name: "内部目录",
    }),
    { created: true, dir: "内部目录" },
  );
  assert.ok((await stat(join(workspace, "Library", "内部目录"))).isDirectory());
  await assert.rejects(stat(join(primary, "Library", "内部目录")), {
    code: "ENOENT",
  });
  const createFolder = { target: "archive", dir: "", name: "测试子目录" };
  const route = "/api/storage/target-directories";
  assert.equal(
    (await api.inject({ method: "POST", url: route, payload: createFolder }))
      .statusCode,
    401,
  );
  assert.deepEqual(await ok("POST", route, createFolder), {
    created: true,
    dir: "测试子目录",
  });
  assert.deepEqual(await ok("POST", route, createFolder), {
    created: false,
    dir: "测试子目录",
  });
  assert.ok(
    (await stat(join(targetMount, "Library", "测试子目录"))).isDirectory(),
  );
  assert.deepEqual(
    await ok("POST", route, {
      ...createFolder,
      dir: "测试子目录",
      name: "第二层",
    }),
    { created: true, dir: "测试子目录/第二层" },
  );
  await ok("PUT", "/api/storage/inbox", {
    volumeId: sourceId,
    expectedVolumeId: null,
    expected: null,
    dir: "Download",
  });
  const { id } = await ok("POST", "/api/imports/manual", {
    relativePath: "Download/sample.mp4",
    expectedInbox: "Download",
    inboxVolumeId: sourceId,
  });
  const draftPath = "/api/imports/" + id;
  const draft = await ok("GET", draftPath);
  assert.equal(draft.probeStatus, "succeeded");
  const saved = await ok("PUT", draftPath, {
    expectedRevision: draft.revision,
    fields: {
      ...draft.fields,
      identifier: draft.fields.identifier ?? draft.id,
      releaseYear: 2024,
      releaseDate: "2024-02-29",
    },
  });
  await ok("POST", "/api/imports/targets", {
    target: "archive",
    dir: "",
    members: [{ id, revision: saved.revision }],
  });
  const planned = await ok("GET", draftPath);
  const reviewed = await ok("POST", draftPath + "/review", {
    expectedRevision: planned.revision,
  });
  await ok("POST", draftPath + "/publish", {
    expectedRevision: reviewed.revision,
  });
  const [run] = await db.query<{ id: string }>(
    sql`SELECT run_id AS id FROM video_x.import_move_plans WHERE item_id=${id}`,
  );
  await runMove(db, primary, run!.id, undefined, jobs.filesystem);
  const published = await ok("GET", draftPath);
  assert.equal(published.move.state, "done", published.move.error);
  assert.ok(published.publishedMediaId);
  assert.deepEqual(
    await readFile(join(targetMount, "Library", "sample.mp4")),
    await readFile(input),
  );
  const [file] = await db.query(
    sql`SELECT r.mount_path, f.relative_path FROM video_x.media_files f JOIN video_x.storage_roots r ON r.id=f.root_id JOIN video_x.import_item_files b ON b.file_id=f.id WHERE b.item_id=${id}`,
  );
  assert.deepEqual(file, {
    mount_path: target,
    relative_path: "Library/sample.mp4",
  });

  process.env.VIDEO_X_STORAGE_LAYOUT = isolated.layoutJson;
  await mkdir(join(targetMount, "DevDownload"));
  await mkdir(join(targetMount, "DevTarget"));
  const { inboxVolumeId } = await ok("GET", "/api/storage/browse");
  const fs = isolated.filesystem;
  async function queueSample(name: string) {
    const relativePath = "DevDownload/" + name + ".mp4";
    const src = join(targetMount, relativePath);
    const dest = join(targetMount, "DevTarget", name + ".mp4");
    await writeFile(src, await readFile(input), { flag: "wx" });
    const { id } = await ok("POST", "/api/imports/manual", {
      relativePath,
      expectedInbox: "DevDownload",
      inboxVolumeId,
    });
    const path = "/api/imports/" + id;
    const draft = await ok("GET", path);
    const saved = await ok("PUT", path, {
      expectedRevision: draft.revision,
      fields: { ...draft.fields, identifier: name },
    });
    await ok("POST", "/api/imports/targets", {
      target: "dev",
      dir: "",
      members: [{ id, revision: saved.revision }],
    });
    const reviewed = await ok("POST", path + "/review", {
      expectedRevision: (await ok("GET", path)).revision,
    });
    await ok("POST", path + "/publish", {
      expectedRevision: reviewed.revision,
    });
    const [run] = await db.query<{ id: string }>(
      sql`SELECT run_id AS id FROM video_x.import_move_plans WHERE item_id=${id}`,
    );
    const job = run!.id;
    const plan = async () => (await filePlans(db, job))[0]!;
    assert.equal((await plan()).scratch?.moveFrom, "DevDownload");
    return { job, src, dest, plan, path };
  }
  await t.test(
    "same-volume host move resumes a staged link, removing the download only after publication",
    async () => {
      const { job, src, dest, plan, path } = await queueSample("FAST-001");
      const queued = await ok("GET", path);
      const blocked = await api.inject({
        method: "POST",
        url: path + "/fill-metadata",
        headers: headers(),
        payload: { expectedRevision: queued.revision, actorIds: [ids.actor] },
      });
      assert.equal(blocked.statusCode, 409);
      assert.deepEqual(await ok("GET", path), queued);
      const original = await stat(src, { bigint: true });
      const noCopy = async () => assert.fail("unexpected file copy");
      await stageFile(db, primary, await plan(), fs, noCopy);
      const staged = await plan();
      assert.equal(staged.verified?.linked, true);
      assert.equal(staged.verified?.digest, undefined);
      assert.equal(staged.scratch?.partial, undefined);
      assert.equal((await stat(dest, { bigint: true })).ino, original.ino);
      await assert.rejects(cleanSource(db, primary, staged, fs), /尚未发布/);
      assert.equal((await stat(src, { bigint: true })).ino, original.ino);
      // Simulate an interruption immediately after link() but before verification.
      await db.query(
        sql`UPDATE video_x.import_move_plans SET verified=null WHERE run_id=${job}`,
      );
      await runMove(db, primary, job, noCopy, fs);
      const published = await ok("GET", path);
      assert.equal(published.move.state, "done", published.move.error);
      assert.ok(published.publishedMediaId);
      const history = () =>
        ok("GET", "/api/imports/batches?history=true&q=FAST-001");
      assert.equal((await history()).total, 1);
      await db.query(
        sql`UPDATE video_x.import_move_runs SET state='cleanup',error='test cleanup' WHERE id=${job}`,
      );
      const pending = await ok("GET", "/api/imports/batches?q=FAST-001");
      assert.equal(pending.items[0].failedMoves, 1);
      assert.equal(pending.items[0].remaining, 1);
      assert.equal((await history()).total, 0);
      assert.equal(
        (await ok("GET", "/api/imports?unfinished=true&q=FAST-001")).total,
        1,
      );
      await db.query(
        sql`UPDATE video_x.import_move_runs SET state='done',error=null WHERE id=${job}`,
      );
      await assert.rejects(stat(src), { code: "ENOENT" });
      assert.equal((await stat(dest, { bigint: true })).ino, original.ino);
      assert.deepEqual(await readFile(dest), await readFile(input));
      await cleanSource(db, primary, { ...(await plan()), cleaned: false }, fs);
    },
  );
  await t.test(
    "cleanup preserves a replacement at the original path",
    async () => {
      const { job, src, dest, plan } = await queueSample("FAST-002");
      await stageFile(db, primary, await plan(), fs);
      await rename(src, src + ".old");
      await writeFile(src, "replacement", { flag: "wx" });
      await assert.rejects(
        cleanSource(db, primary, { ...(await plan()), published: true }, fs),
        /替换|改变/,
      );
      assert.equal(await readFile(src, "utf8"), "replacement");
      assert.deepEqual(await readFile(dest), await readFile(input));
      await runMove(db, primary, job, undefined, fs);
      assert.equal((await plan()).published, false);
    },
  );
  await t.test(
    "older external jobs without a move decision still copy and keep the download",
    async () => {
      const { job, src, dest, plan } = await queueSample("FAST-003");
      await db.query(
        sql`UPDATE video_x.import_move_plans SET scratch=null WHERE run_id=${job}`,
      );
      await runMove(db, primary, job, undefined, fs);
      const result = await plan();
      assert.equal(result.published, true);
      assert.ok(result.verified?.digest);
      assert.notEqual((await stat(src)).ino, (await stat(dest)).ino);
      assert.deepEqual(await readFile(dest), await readFile(src));
    },
  );
});

test("Download selection, target planning, manual publication and recoverable moves", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "vx-move-"));
  const archive =
    process.env.VIDEO_X_TEST_CROSS_ROOT ||
    (process.platform === "linux" ? "/dev/shm" : "");
  const separate =
    archive &&
    (await stat(archive).catch(() => null))?.dev !== (await stat(root)).dev &&
    (await stat(archive).catch(() => null))?.isDirectory();
  const other = separate ? await mkdtemp(join(archive, "vx-move-")) : "";
  const oldLayout = process.env.VIDEO_X_STORAGE_LAYOUT;
  const local = await createApp(db, false, root);
  const call = (method: "GET" | "POST", url: string, payload?: object) =>
    local.inject({ method, url, headers: headers(), payload });
  const ok = async (method: "GET" | "POST", url: string, payload?: object) => {
    const res = await call(method, url, payload);
    assert.equal(res.statusCode, 200, res.body);
    return res.json();
  };
  const row = (id: string) => ok("GET", "/api/imports/" + id);
  const act = async (id: string, action: string) =>
    ok("POST", "/api/imports/" + id + "/" + action, {
      expectedRevision: (await row(id)).revision,
    });
  const plan = async (ids: string[], target: string) => ({
    members: await Promise.all(
      ids.map(async (id) => ({ id, revision: (await row(id)).revision })),
    ),
    target,
    dir: "",
  });
  const selectFile = async (name: string) => {
    const { id } = await ok("POST", "/api/imports/manual", {
      relativePath: "Download/" + name,
    });
    const draft = await row(id);
    const res = await local.inject({
      method: "PUT",
      url: "/api/imports/" + id,
      headers: headers(),
      payload: {
        expectedRevision: draft.revision,
        fields: {
          ...draft.fields,
          identifier: draft.fields.identifier ?? draft.id,
          releaseYear: 2024,
          releaseDate: "2024-02-29",
        },
      },
    });
    assert.equal(res.statusCode, 200, res.body);
    return id as string;
  };
  const runId = async (id: string) =>
    (
      await db.query(
        sql`SELECT run_id FROM video_x.import_move_plans WHERE item_id=${id}`,
      )
    )[0]!.run_id as string;
  const play = async (id: string, expected: Buffer) => {
    const r = await row(id);
    assert.ok(r.publishedMediaId);
    assert.equal(r.move.state, "done");
    const session = await ok("POST", "/api/playback/sessions", {
      requestId: randomUUID(),
      mediaId: r.publishedMediaId,
      intent: "play",
    });
    const streamed = await call("GET", session.streamUrl);
    assert.equal(streamed.statusCode, 200);
    assert.deepEqual(streamed.rawPayload, expected);
    const range = await local.inject({
      url: session.streamUrl,
      headers: { ...headers(), range: "bytes=0-127" },
    });
    assert.equal(range.statusCode, 206);
    assert.deepEqual(range.rawPayload, expected.subarray(0, 128));
    execFileSync(
      "ffmpeg",
      ["-loglevel", "error", "-i", "pipe:0", "-f", "null", "-"],
      { input: streamed.rawPayload },
    );
  };
  try {
    await mkdir(join(root, "Download"));
    await mkdir(join(root, "Library"));
    await writeFile(join(root, ".video-x-root"), randomUUID());
    if (other) await writeFile(join(other, ".video-x-root"), randomUUID());
    process.env.VIDEO_X_STORAGE_LAYOUT = JSON.stringify({
      inbox: "Download",
      targets: [
        { key: "local", label: "同盘", dir: "Library" },
        ...(other
          ? [{ key: "other", label: "异盘", root: other, dir: "" }]
          : []),
      ],
    });
    await mkdir(join(root, "Library", "archive"));
    await writeFile(
      join(root, "Library", "archive", "existing.mkv"),
      "fixture",
    );
    await writeFile(join(root, "Library", "archive", "notes.txt"), "fixture");
    const listing = await ok(
      "GET",
      "/api/storage/browse?area=target&target=local",
    );
    assert.equal(
      listing.entries.find((e: { name: string }) => e.name === "archive")
        ?.videoCount,
      1,
    );
    assert.equal(listing.used, 0);
    assert.equal(
      (
        await ok(
          "GET",
          "/api/storage/browse?area=target&target=local&summaryOnly=true",
        )
      ).totalVideoCount,
      1,
    );
    const source = join(root, "Download", "A.mp4");
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=160x90:rate=10",
      "-t",
      "2",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      source,
    ]);
    const original = await readFile(source);
    await writeFile(join(root, "Download", "B.mp4"), original);
    assert.deepEqual(
      (await ok("GET", "/api/storage/browse?area=inbox")).entries.map(
        (e: { name: string }) => e.name,
      ),
      ["A.mp4", "B.mp4"],
    );
    assert.equal(
      (await call("GET", "/api/storage/browse?area=inbox&dir=..")).statusCode,
      409,
    );
    const a = await selectFile("A.mp4"),
      b = await selectFile("B.mp4");
    assert.equal((await row(a)).needsTarget, true);
    const members = await plan([a, b], "local");
    await writeFile(join(root, "Library", "B.mp4"), "already exists");
    assert.equal(
      (await call("POST", "/api/imports/targets", members)).statusCode,
      409,
    );
    assert.equal((await row(a)).move, null);
    await unlink(join(root, "Library", "B.mp4"));
    const route = "/api/storage/target-directories";
    const folder = { target: "local", dir: "archive", name: "待建子目录" };
    await symlink(
      join(root, "Download"),
      join(root, "Library", "archive", "link"),
    );
    for (const invalid of [
      { name: " " },
      { name: "../outside" },
      { name: "a/b" },
      { name: "existing.mkv" },
      { name: "link" },
      { dir: "archive/link" },
      { dir: "absent" },
      { target: "unknown" },
    ]) {
      assert.equal(
        (await call("POST", route, { ...folder, ...invalid })).statusCode,
        409,
      );
    }
    await unlink(join(root, "Library", "archive", "link"));
    const nested = { target: "local", dir: "archive/待建子目录" };
    const pending = { ...(await plan([a], "local")), ...nested };
    assert.equal(
      (await call("POST", "/api/imports/targets", pending)).statusCode,
      409,
    );
    assert.equal(
      (
        await call("POST", "/api/imports/targets", {
          ...pending,
          dir: "archive",
          newFolder: "待建子目录",
        })
      ).statusCode,
      400,
    );
    assert.deepEqual(await ok("POST", route, folder), {
      created: true,
      dir: nested.dir,
    });
    assert.equal((await row(a)).move, null);
    assert.deepEqual(await ok("POST", route, folder), {
      created: false,
      dir: nested.dir,
    });
    await ok("POST", "/api/imports/targets", pending);
    const planned = await row(a);
    await writeFile(join(root, "Download", "discard.mp4"), original);
    const discard = await selectFile("discard.mp4");
    await ok("POST", "/api/imports/targets", await plan([discard], "local"));
    assert.deepEqual(
      await ok("POST", "/api/imports/delete", {
        members: [{ id: discard, revision: (await row(discard)).revision }],
      }),
      { count: 1 },
    );
    assert.deepEqual(
      await readFile(join(root, "Download", "discard.mp4")),
      original,
    );
    assert.equal(
      (
        await db.query(
          sql`SELECT FROM video_x.import_move_plans WHERE item_id=${discard}`,
        )
      ).length,
      0,
    );
    assert.equal(planned.needsTarget, false);
    assert.equal(planned.move.target, "同盘");
    assert.equal(planned.move.directory, "Library/archive/待建子目录/A.mp4");
    assert.deepEqual(planned.move.selection, nested);
    assert.equal(planned.revision, members.members[0]!.revision + 1);
    assert.equal(
      (await call("POST", "/api/imports/targets", members)).statusCode,
      409,
    );
    assert.ok(
      (
        await stat(join(root, "Library", "archive", "待建子目录"))
      ).isDirectory(),
    );
    await ok("POST", "/api/imports/targets", {
      ...(await plan([a], "local")),
      dir: "archive",
    });
    const queue = await ok("GET", "/api/imports?q=A.mp4");
    assert.deepEqual(
      queue.items.find((item: { id: string }) => item.id === a).move.selection,
      { target: "local", dir: "archive" },
    );
    await ok("POST", "/api/imports/targets", await plan([a, b], "local"));
    assert.deepEqual((await row(a)).move.selection, {
      target: "local",
      dir: "",
    });
    assert.deepEqual(await readFile(source), original);
    assert.equal(
      (
        await call("POST", "/api/imports/" + a + "/publish", {
          expectedRevision: (await row(a)).revision,
        })
      ).statusCode,
      409,
    );
    const sourceTagName = "来源测试标签";
    const category = (await row(a)).fields.categoryId;
    const [sourceTag] =
      await db.query(sql`INSERT INTO video_x.tags (name,normalized_name,attribute_group,primary_category_id,is_visible)
        VALUES(${sourceTagName},${sourceTagName},'测试主题',${category},false) RETURNING id`);
    const sourceTagState = () =>
      db.query(sql`
      SELECT id,name,is_visible FROM video_x.tags WHERE primary_category_id=${category}
      AND name IN (${sourceTagName},'新来源标签')`);
    const unchanged = [
      { id: sourceTag!.id, name: sourceTagName, is_visible: false },
    ];
    await t.test(
      "source tag synchronization rolls back with publication",
      async () => {
        const current = await row(a);
        await assert.rejects(
          db.transaction(async (tx) => {
            const linked = await publishedRelations(tx, {
              ...current.fields,
              sourceNames: {
                actors: [],
                directors: [],
                series: [],
                studios: [],
                tags: [sourceTagName, "新来源标签", sourceTagName],
              },
            });
            assert.ok(linked.tagIds);
            assert.equal(linked.tagIds.length, 2);
            assert.ok(linked.tagIds.includes(sourceTag!.id));
            const visible = await tx.query(sql`SELECT id FROM video_x.tags
          WHERE primary_category_id=${category} AND is_visible
          AND name IN (${sourceTagName},'新来源标签')`);
            assert.equal(visible.length, 2);
            throw new Error("abort after tag synchronization");
          }),
          /abort after tag synchronization/,
        );
        assert.deepEqual(await sourceTagState(), unchanged);
      },
    );
    await t.test(
      "only accepted source names may restore hidden tags, and review and enqueue never write tags",
      async () => {
        const current = await row(a);
        const manual = await local.inject({
          method: "PUT",
          url: "/api/imports/" + a,
          headers: headers(),
          payload: {
            fields: { ...current.fields, tagIds: [sourceTag!.id] },
            expectedRevision: current.revision,
          },
        });
        assert.equal(manual.json().code, "INVALID_TAG", manual.body);
        const sources = {
          actors: [],
          directors: [],
          series: [],
          studios: [],
          tags: [sourceTagName, "新来源标签"],
        };
        const saved = await local.inject({
          method: "PUT",
          url: "/api/imports/" + a,
          headers: headers(),
          payload: {
            fields: { ...current.fields, sourceNames: sources },
            expectedRevision: current.revision,
          },
        });
        assert.equal(saved.statusCode, 200, saved.body);
        const approved = await act(a, "review");
        assert.deepEqual(await sourceTagState(), unchanged);
        await db.query(
          sql`UPDATE video_x.tag_topics SET is_enabled=false WHERE category_id=${current.fields.categoryId} AND group_key='测试主题'`,
        );
        const blocked = await call("POST", "/api/imports/" + a + "/publish", {
          expectedRevision: approved.revision,
        });
        assert.equal(blocked.json().code, "INVALID_TAG", blocked.body);
        assert.match(blocked.json().message, /测试主题/);
        assert.equal(await runId(a), null);
        assert.deepEqual(await sourceTagState(), unchanged);
        await db.query(
          sql`UPDATE video_x.tag_topics SET is_enabled=true WHERE category_id=${current.fields.categoryId} AND group_key='测试主题'`,
        );
      },
    );
    await act(a, "review");
    const reviewed = await ok(
      "GET",
      "/api/imports?stage=reviewed&status=missing",
    );
    assert.ok(reviewed.items.some((item: { id: string }) => item.id === a));
    assert.ok(!reviewed.items.some((item: { id: string }) => item.id === b));
    const staleReviewed = await act(b, "review");
    await ok("POST", "/api/imports/targets", await plan([b], "local"));
    assert.equal((await row(b)).reviewed, false);
    assert.equal(
      (
        await call("POST", "/api/imports/" + b + "/publish", {
          expectedRevision: staleReviewed.revision,
        })
      ).statusCode,
      409,
    );
    await act(b, "review");
    await t.test(
      "same-volume move preserves inode and publishes only after manual confirmation",
      async () => {
        const before = await stat(source);
        const logs = t.mock.method(console, "log", () => {});
        const assertProtected = async () => {
          const res = await call("POST", "/api/imports/delete", {
            members: [{ id: a, revision: (await row(a)).revision }],
          });
          assert.equal(res.statusCode, 409, res.body);
        };
        await act(a, "publish");
        await assertProtected();
        assert.equal((await row(a)).publishedMediaId, null);
        const id = await runId(a);
        assert.deepEqual(await sourceTagState(), unchanged);
        // The topic can be disabled after enqueue. Retry the same failed task.
        await db.query(sql`UPDATE video_x.tag_topics SET is_enabled=false
          WHERE category_id=${category} AND group_key='测试主题'`);
        await runMove(db, root, id);
        const failed = await row(a);
        assert.equal(failed.move.state, "failed");
        assert.match(failed.move.error, /测试主题/);
        await assertProtected();
        assert.equal(failed.publishedMediaId, null);
        assert.deepEqual(await sourceTagState(), unchanged);
        await db.query(sql`UPDATE video_x.tag_topics SET is_enabled=true
          WHERE category_id=${category} AND group_key='测试主题'`);
        await act(a, "publish");
        assert.equal(await runId(a), id);
        await runMove(db, root, id);
        const item = await row(a);
        assert.equal(item.move.state, "done", JSON.stringify(item.move));
        await assertProtected();
        logs.mock.restore();
        const events = logs.mock.calls.map((call) =>
          JSON.parse(call.arguments[0]),
        );
        assert.deepEqual(
          events.map((e) => e.outcome),
          ["queued", "failed", "queued", "done"],
        );
        assert.ok(events.every((e) => e.runId === id && e.itemId === a));
        assert.equal(events[1].failedPhase, "publish");
        assert.equal(events[1].errorCode, "INVALID_TAG");
        assert.ok(!JSON.stringify(events).includes(sourceTagName));
        assert.equal(events[3].fastMoves, 1);
        assert.equal(events[3].reusedTargets, 1);
        assert.equal(events[3].copiedBytes, 0);
        assert.equal(events[3].counts["prepare.digest"], undefined);
        const tags = await sourceTagState();
        assert.equal(tags.length, 2);
        assert.ok(tags.every((tag) => tag.is_visible));
        assert.equal(
          tags.find((tag) => tag.name === sourceTagName)?.id,
          sourceTag!.id,
        );
        const links = await db.query(
          sql`SELECT tag_id FROM video_x.media_tags WHERE media_id=${item.publishedMediaId}`,
        );
        assert.deepEqual(
          links.map((t) => t.tag_id).sort(),
          tags.map((t) => t.id).sort(),
        );
        assert.equal(
          (await stat(join(root, "Library", "A.mp4"))).ino,
          before.ino,
        );
        await assert.rejects(stat(source), { code: "ENOENT" });
        await runMove(db, root, id);
        assert.equal((await row(a)).publishedMediaId, item.publishedMediaId);
      },
    );
    await t.test(
      "same-name collision before submission and after enqueue preserves both files",
      async () => {
        const taken = join(root, "Library", "B.mp4");
        await writeFile(taken, "existing", { flag: "wx" });
        assert.equal(
          (
            await call("POST", "/api/imports/" + b + "/publish", {
              expectedRevision: (await row(b)).revision,
            })
          ).statusCode,
          409,
        );
        await unlink(taken);
        await act(b, "publish");
        await writeFile(taken, "existing", { flag: "wx" });
        const id = await runId(b);
        await runMove(db, root, id);
        const item = await row(b);
        assert.equal(item.publishedMediaId, null);
        assert.equal(item.move.state, "failed");
        assert.match(item.move.error, /同名/);
        assert.equal(await readFile(taken, "utf8"), "existing");
        assert.deepEqual(
          await readFile(join(root, "Download", "B.mp4")),
          original,
        );
      },
    );
    await t.test(
      "playback session serves and decodes the published MP4 from its new path",
      () => play(a, original),
    );
    await t.test(
      "append a reviewed file as a separate playable edition, preserving the original work",
      async () => {
        const mediaId = (await row(a)).publishedMediaId;
        const before = await ok("GET", "/api/media/" + mediaId);
        const extra = Buffer.from([0, 0, 0, 8, 102, 114, 101, 101]);
        const bytes = Buffer.concat([original, extra]);
        await writeFile(join(root, "Download", "alternate.mp4"), bytes);
        const alt = await selectFile("alternate.mp4");
        await ok("POST", "/api/imports/targets", await plan([alt], "local"));
        const draft = await act(alt, "review");
        const append = () =>
          ok("POST", "/api/imports/" + alt + "/publish-edition", {
            expectedRevision: draft.revision,
            mediaId,
            name: "修复版",
          });
        await append();
        await runMove(db, root, await runId(alt));
        assert.equal((await append()).publishedMediaId, mediaId);
        const after = await ok("GET", "/api/media/" + mediaId);
        assert.equal(after.title, before.title);
        assert.equal(after.editions.length, 2);
        const version = after.editions.find(
          (v: { name: string }) => v.name === "修复版",
        );
        assert.ok(version);
        assert.equal(version.isDefault, false);
        const input = { mediaId, editionId: version.id, intent: "play" };
        const session = await ok("POST", "/api/playback/sessions", {
          ...input,
          requestId: randomUUID(),
        });
        assert.equal(session.editionId, version.id);
        assert.deepEqual(
          (await call("GET", session.streamUrl)).rawPayload,
          bytes,
        );
        assert.equal(
          (await ok("POST", "/api/playback/plans", { mediaId, intent: "play" }))
            .editionId,
          before.editions[0].id,
        );
        assert.notEqual(
          (
            await call("POST", "/api/playback/plans", {
              ...input,
              mediaId: ids.media,
            })
          ).statusCode,
          200,
        );
      },
    );
    await t.test(
      "external subtitles are scoped to a version and retain independent viewer timing",
      async () => {
        const mediaId = (await row(a)).publishedMediaId;
        const film = await ok("GET", "/api/media/" + mediaId);
        const editionId = film.editions.find(
          (e: { isDefault: boolean }) => e.isDefault,
        ).id;
        const alternate = film.editions.find(
          (e: { isDefault: boolean }) => !e.isDefault,
        ).id;
        const path = "/api/editions/" + editionId + "/subtitles";
        const file = {
          format: "srt",
          base64: Buffer.from(
            "1\n00:00:00,010 --> 00:00:00,800\n测试",
          ).toString("base64"),
        };
        const draft = {
          file,
          language: "中文",
          isDefault: true,
          label: "简体",
          expectedRevision: 0,
        };
        assert.deepEqual(await ok("GET", path), { tracks: [], revision: 0 });
        const preview = await ok("POST", "/api/subtitles/preview", file);
        assert.equal(preview.cues[0].text, "测试");
        assert.equal(
          (
            await call("POST", path, {
              ...draft,
              file: { ...file, base64: "AAAA" },
            })
          ).statusCode,
          400,
        );
        const [first] = (await ok("POST", path, draft)).tracks;
        assert.deepEqual(await ok("GET", path + "/" + first.id), preview);
        assert.equal((await call("POST", path, draft)).statusCode, 409);
        const list = await ok("POST", path, {
          ...draft,
          label: "英文",
          language: "英语",
          expectedRevision: 1,
        });
        assert.deepEqual(
          list.tracks.map((t: { isDefault: boolean }) => t.isDefault),
          [false, true],
        );
        const second = list.tracks[1].id;
        const open = async (id = editionId) =>
          ok("POST", "/api/playback/sessions", {
            requestId: randomUUID(),
            mediaId,
            editionId: id,
            intent: "play",
          });
        const endpoint = (s: { sessionId: string }) =>
          "/api/playback/sessions/" + s.sessionId + "/subtitles";
        const other = await open(alternate);
        assert.equal(other.subtitles, undefined);
        assert.equal(
          (await call("GET", endpoint(other) + "/" + first.id)).statusCode,
          404,
        );
        assert.equal(
          (await call("POST", endpoint(other), { subtitleId: first.id }))
            .statusCode,
          404,
        );
        const initial = await open();
        assert.equal(initial.subtitles.selectedId, second);
        assert.deepEqual(
          await ok("GET", endpoint(initial) + "/" + first.id),
          preview,
        );
        assert.equal(
          (
            await call("POST", endpoint(initial), {
              subtitleId: first.id,
              offsetMs: 501,
            })
          ).statusCode,
          400,
        );
        await ok("POST", endpoint(initial), {
          subtitleId: first.id,
          offsetMs: 500,
        });
        const username = "test-owner";
        const login = await local.inject({
          method: "POST",
          url: "/api/auth/login",
          payload: {
            username,
            password,
            installationId: randomUUID(),
            clientKind: "android",
            deviceName: "Subtitle check",
          },
        });
        assert.equal(login.statusCode, 200);
        const viewerHeaders = { authorization: "Bearer " + login.json().token };
        const privateCues = await local.inject({
          method: "GET",
          url: endpoint(initial) + "/" + first.id,
          headers: viewerHeaders,
        });
        assert.equal(privateCues.statusCode, 404);
        const secondDevice = await local.inject({
          method: "POST",
          url: "/api/playback/sessions",
          headers: viewerHeaders,
          payload: {
            requestId: randomUUID(),
            mediaId,
            editionId,
            intent: "play",
          },
        });
        assert.equal(secondDevice.statusCode, 200);
        assert.equal(secondDevice.json().subtitles.selectedId, first.id);
        assert.equal(secondDevice.json().subtitles.tracks[0].offsetMs, 500);
        const next = await open();
        assert.equal(next.subtitles.selectedId, first.id);
        assert.deepEqual(
          next.subtitles.tracks.map((t: { offsetMs: number }) => t.offsetMs),
          [500, 0],
        );
        assert.equal(
          (await call("POST", endpoint(initial), { subtitleId: null }))
            .statusCode,
          409,
        );
        await ok("POST", endpoint(next), { subtitleId: null, offsetMs: null });
        const off = await open();
        assert.equal(off.subtitles.selectedId, null);
        await ok("POST", endpoint(off), { subtitleId: first.id });
        const edited = await ok("POST", path, {
          subtitleId: first.id,
          label: "改名",
          isDefault: false,
          language: "中文",
          expectedRevision: 2,
        });
        assert.equal(edited.tracks[0].id, first.id);
        const replaced = await ok("POST", path, {
          ...draft,
          isDefault: false,
          subtitleId: first.id,
          expectedRevision: 3,
        });
        assert.notEqual(replaced.tracks[1].id, first.id);
        assert.equal(
          (await call("GET", path + "/" + first.id)).statusCode,
          404,
        );
        assert.equal((await open()).subtitles.selectedId, second);
        await ok("POST", path + "/remove", {
          subtitleId: replaced.tracks[1].id,
          expectedRevision: 4,
        });
        const archived = await db.query(
          sql`SELECT original, webvtt FROM video_x.edition_subtitles WHERE edition_id=${editionId} AND archived_at IS NOT NULL`,
        );
        assert.equal(archived.length, 2);
        for (const row of archived) {
          assert.equal(row.original.toString("base64"), file.base64);
          assert.match(row.webvtt, /^WEBVTT/);
        }
        assert.equal(
          (await ok("GET", "/api/media/" + mediaId)).supportsChinese,
          film.supportsChinese,
        );
      },
    );
    await t.test(
      "replace after a failed move, keep the old source and restore it",
      async () => {
        const mediaId = (await row(a)).publishedMediaId;
        const mediaPath = "/api/media/" + mediaId;
        const before = await ok("GET", mediaPath);
        const old = before.editions.find(
          (edition: { isDefault: boolean }) => edition.isDefault,
        );
        const oldFile = join(root, old.filename);
        const check = mediaPath + "/editions/" + old.id + "/check";
        assert.equal(
          (await ok("POST", check, { expectedRevision: old.revision })).status,
          "present",
        );
        await rename(oldFile, oldFile + ".hold");
        try {
          assert.equal(
            (await ok("POST", check, { expectedRevision: old.revision }))
              .status,
            "missing",
          );
        } finally {
          await rename(oldFile + ".hold", oldFile);
        }
        assert.equal(
          (await ok("POST", check, { expectedRevision: old.revision })).status,
          "present",
        );

        const name = "replacement.mp4";
        const targetFile = join(root, "Library", name);
        const replacementBytes = Buffer.concat([
          original,
          Buffer.from([
            0, 0, 0, 8, 102, 114, 101, 101, 0, 0, 0, 8, 102, 114, 101, 101,
          ]),
        ]);
        await writeFile(join(root, "Download", name), replacementBytes);
        const candidate = await selectFile(name);
        await ok(
          "POST",
          "/api/imports/targets",
          await plan([candidate], "local"),
        );
        const draft = await act(candidate, "review");
        const url = "/api/imports/" + candidate + "/edition-preview";
        assert.deepEqual((await call("GET", url)).rawPayload, replacementBytes);
        const play = (intent: "play" | "resume", editionId?: string) =>
          ok("POST", "/api/playback/plans", { mediaId, intent, editionId });
        const selected = await ok("POST", "/api/playback/sessions", {
          mediaId,
          editionId: old.id,
          intent: "play",
          requestId: randomUUID(),
        });
        await ok(
          "POST",
          "/api/playback/sessions/" + selected.sessionId + "/events",
          {
            seq: 1,
            eventId: randomUUID(),
            kind: "start",
            positionMs: 800,
            partId: selected.partId,
          },
        );
        const history = await ok("GET", "/api/discover/history?pageSize=1");
        assert.equal(history.items[0].id, mediaId);
        assert.equal(history.items[0].resumeMs, 800);
        assert.equal(history.items[0].completed, false);
        assert.ok(Number.isFinite(Date.parse(history.items[0].playedAt)));
        const visits = await ok(
          "GET",
          "/api/discover/history/" + mediaId + "?pageSize=1",
        );
        assert.equal(visits.items[0].positionMs, 800);
        assert.equal(visits.items[0].completed, false);
        const request = {
          mediaId,
          name: "替换版",
          expectedRevision: draft.revision,
          replacement: { editionId: old.id, expectedRevision: old.revision },
        };
        const publishPath = "/api/imports/" + candidate + "/publish-edition";
        assert.equal(
          (
            await call("POST", publishPath, {
              ...request,
              replacement: {
                ...request.replacement,
                expectedRevision: old.revision + 1,
              },
            })
          ).statusCode,
          409,
        );
        await ok("POST", publishPath, request);
        const candidateFile = join(root, "Download", name);
        const job = await runId(candidate);
        await rename(candidateFile, candidateFile + ".hold");
        try {
          await runMove(db, root, job);
          const failed = await row(candidate);
          assert.equal(failed.move.state, "failed");
          assert.match(failed.move.error, /找不到待整理的源文件/);
          assert.equal((await play("play")).editionId, old.id);
        } finally {
          await rename(candidateFile + ".hold", candidateFile);
        }
        await ok("POST", publishPath, {
          ...request,
          expectedRevision: (await row(candidate)).revision,
        });
        await runMove(db, root, job);

        const after = await ok("GET", mediaPath);
        assert.equal(after.title, before.title);
        assert.equal(after.editions.length, before.editions.length);
        const edition = after.editions.find(
          (edition: { isDefault: boolean }) => edition.isDefault,
        );
        assert.ok(
          edition &&
            edition.id !== old.id &&
            edition.replacedEdition.filename === old.filename,
        );
        assert.equal(
          (await ok("GET", "/api/editions/" + edition.id + "/subtitles")).tracks
            .length,
          0,
        );
        assert.equal(
          (await call("GET", "/api/editions/" + old.id + "/subtitles"))
            .statusCode,
          404,
        );
        const fresh = await play("play");
        assert.equal(fresh.mode, "fresh");
        assert.equal(after.resumeEditionId, null);
        assert.equal(fresh.editionId, edition.id);
        assert.equal(fresh.positionMs, 0);
        assert.deepEqual(
          (await call("GET", selected.streamUrl)).rawPayload,
          original,
        );
        assert.deepEqual(await readFile(targetFile), replacementBytes);
        assert.deepEqual(await readFile(oldFile), original);
        assert.equal((await call("GET", url)).statusCode, 404);
        const restore = mediaPath + "/editions/" + edition.id + "/restore";
        await rename(oldFile, oldFile + ".hold");
        try {
          assert.equal(
            (
              await call("POST", restore, {
                expectedRevision: edition.revision,
              })
            ).statusCode,
            409,
          );
          assert.equal((await play("play")).editionId, edition.id);
        } finally {
          await rename(oldFile + ".hold", oldFile);
        }
        assert.equal(
          (await ok("POST", restore, { expectedRevision: edition.revision }))
            .id,
          old.id,
        );
        assert.equal(
          (await ok("GET", "/api/editions/" + old.id + "/subtitles")).tracks[0]
            .label,
          "英文",
        );
        assert.equal((await play("resume", old.id)).positionMs, 800);
        assert.deepEqual(await readFile(targetFile), replacementBytes);
      },
    );
    await t.test(
      "select a media disk and replace directly from its Download directory",
      async (t) => {
        const sourceDisk = await mkdtemp(
          join(other || tmpdir(), "vx-replacement-source-"),
        );
        const cfg = process.env.VIDEO_X_STORAGE_LAYOUT;
        try {
          await mkdir(join(sourceDisk, "Download"));
          const marker = randomUUID();
          await writeFile(join(sourceDisk, ".video-x-root"), marker);
          const [disk] = await db.query(sql`
          INSERT INTO video_x.storage_roots(library_id,name,mount_path,expected_marker,status)
          VALUES('10000000-0000-4000-8000-000000000001','第二块测试媒体盘',${sourceDisk},${marker},'online') RETURNING id`);
          process.env.VIDEO_X_STORAGE_LAYOUT = JSON.stringify({
            ...JSON.parse(cfg!),
            readRoots: [root, sourceDisk],
          });
          const storage = await ok("GET", "/api/storage/browse");
          assert.equal(storage.inbox, null);
          assert.equal(storage.inboxVolumes.length, 2);
          const firstDisk = storage.inboxVolumes.find(
            (v: { id: string }) => v.id !== disk!.id,
          );
          const choose = (
            volumeId: string,
            expected: string | null,
            expectedVolumeId?: string,
          ) =>
            local.inject({
              method: "PUT",
              url: "/api/storage/inbox",
              headers: headers(),
              payload: {
                volumeId,
                dir: "Download",
                expected,
                expectedVolumeId,
              },
            });
          assert.equal((await choose(randomUUID(), null)).statusCode, 409);
          assert.equal((await choose(firstDisk.id, null)).statusCode, 200);
          assert.equal(
            (await choose(disk!.id, "Download", firstDisk.id)).statusCode,
            200,
          );
          assert.equal(
            (await choose(firstDisk.id, "Download", firstDisk.id)).statusCode,
            409,
          );
          const listing = await ok(
            "GET",
            "/api/storage/browse?area=volume&volumeId=" + disk!.id,
          );
          assert.deepEqual(
            listing.entries.map((e: { name: string }) => e.name),
            ["Download"],
          );

          const candidateName = "new_download(2).mp4";
          const candidatePath = join(sourceDisk, "Download", candidateName);
          const bytes = Buffer.concat([
            original,
            Buffer.from([0, 0, 0, 8, 102, 114, 101, 101]),
          ]);
          await writeFile(candidatePath, bytes);
          const mediaId = (await row(a)).publishedMediaId;
          const mediaURL = "/api/media/" + mediaId;
          const before = await ok("GET", mediaURL);
          const old = before.editions.find(
            (e: { isDefault: boolean }) => e.isDefault,
          );
          const endpoint = mediaURL + "/editions/" + old.id + "/replacement";
          const input = {
            volumeId: disk!.id,
            expectedRevision: old.revision,
            relativePath: "Download/" + candidateName,
          };
          assert.equal(
            (
              await call("POST", endpoint + "/inspect", {
                ...input,
                volumeId: firstDisk.id,
              })
            ).statusCode,
            409,
          );
          assert.equal(
            (
              await call("POST", endpoint + "/inspect", {
                ...input,
                relativePath: "Library/A.mp4",
              })
            ).statusCode,
            409,
          );
          const inspection = await ok("POST", endpoint + "/inspect", input);
          assert.equal(inspection.extension, ".mp4");
          assert.equal(inspection.height, 90);
          assert.match(inspection.targetDirectory, /Library$/);
          const preview = await call(
            "GET",
            "/api/storage/replacement-preview?" +
              new URLSearchParams({
                volumeId: input.volumeId,
                relativePath: input.relativePath,
                format: inspection.format,
                fileVersion: inspection.fileVersion,
              }),
          );
          assert.equal(preview.statusCode, 200);
          assert.deepEqual(preview.rawPayload, bytes);
          const request = {
            ...input,
            fileVersion: inspection.fileVersion,
            requestId: randomUUID(),
          };
          const validation = { ...input, fileVersion: request.fileVersion };
          assert.match(
            (
              await ok("POST", endpoint + "/name", {
                ...validation,
                stem: "../bad",
              })
            ).error,
            /保留字符/,
          );
          assert.match(
            (await ok("POST", endpoint + "/name", { ...validation, stem: "A" }))
              .error,
            /已存在/,
          );
          assert.match(
            (
              await ok("POST", endpoint + "/name", {
                ...validation,
                stem: "测".repeat(100),
              })
            ).error,
            /过长/,
          );
          assert.equal(
            (await call("POST", endpoint, { ...request, stem: "A" }))
              .statusCode,
            409,
          );

          const stem = "直接替换－新版本";
          assert.equal(
            (await ok("POST", endpoint + "/name", { ...validation, stem }))
              .path,
            "Library/" + stem + ".mp4",
          );
          const queued = await ok("POST", endpoint, { ...request, stem });
          assert.equal(
            (await ok("POST", endpoint, { ...request, stem })).id,
            queued.id,
          );
          assert.equal((await ok("GET", mediaURL)).editions[0].id, old.id);
          const replacementFile = join(root, "Library", stem + ".mp4");
          assert.ok(!(await stat(replacementFile).catch(() => null)));
          await runMove(db, root, await runId(queued.id));
          const finished = await row(queued.id);
          assert.equal(finished.move.state, "done", finished.move.error);
          const after = await ok("GET", mediaURL);
          assert.equal(after.title, before.title);
          assert.equal(after.editions[0].filename, "Library/" + stem + ".mp4");
          assert.equal(
            (await ok("POST", endpoint, { ...request, stem })).id,
            queued.id,
          );
          assert.deepEqual(await readFile(replacementFile), bytes);
          assert.deepEqual(await readFile(join(root, old.filename)), original);
          assert.deepEqual(await readFile(candidatePath), bytes);

          // A direct append from the primary workspace must copy, even on the same disk.
          assert.equal(
            (await choose(firstDisk.id, "Download", disk!.id)).statusCode,
            200,
          );
          const append = mediaURL + "/editions";
          const filename = "append-hd.mp4";
          const sourceFile = join(root, "Download", filename);
          const targetFile = join(root, "Library", filename);
          await writeFile(sourceFile, bytes);
          const appendSource = {
            volumeId: firstDisk.id,
            relativePath: "Download/" + filename,
            expectedRevision: after.revision,
          };
          await writeFile(targetFile, original);
          assert.equal(
            (await call("POST", append + "/inspect", appendSource)).statusCode,
            409,
          );
          await rm(targetFile);
          const inspected = await ok("POST", append + "/inspect", appendSource);
          assert.match(inspected.targetPath, /Library\/append-hd\.mp4$/);
          const appendInput = {
            ...appendSource,
            requestId: inspected.requestId,
            fileVersion: inspected.fileVersion,
            name: "追加高清版",
            makeDefault: true,
          };
          assert.equal(
            (
              await call("POST", append, {
                ...appendInput,
                expectedRevision: 1,
              })
            ).statusCode,
            409,
          );
          const added = await ok("POST", append, appendInput);
          assert.equal((await ok("POST", append, appendInput)).id, added.id);
          const awaitingMove = await ok("GET", mediaURL);
          assert.deepEqual(awaitingMove.pendingEdition, {
            id: added.id,
            replacement: false,
          });
          assert.equal(awaitingMove.editions[0].id, after.editions[0].id);
          const appendRun = await runId(added.id);
          await writeFile(targetFile, original);
          await runMove(db, root, appendRun);
          const failed = await row(added.id);
          assert.equal(failed.move.state, "failed");
          assert.equal(
            (await ok("GET", mediaURL)).editions[0].id,
            after.editions[0].id,
          );
          assert.deepEqual(await readFile(targetFile), original);
          assert.deepEqual(await readFile(sourceFile), bytes);
          await rm(targetFile);
          await ok("POST", "/api/imports/" + added.id + "/publish-edition", {
            ...failed.editionTarget,
            expectedRevision: failed.revision,
          });
          await runMove(db, root, appendRun);
          const completed = await row(added.id);
          assert.equal(completed.move.state, "done", completed.move.error);
          const updated = await ok("GET", mediaURL);
          assert.equal(updated.pendingEdition, null);
          assert.equal(updated.editions.length, after.editions.length + 1);
          assert.deepEqual(
            updated.editions
              .filter((edition: { isDefault: boolean }) => edition.isDefault)
              .map((edition: { id: string }) => edition.id),
            [
              updated.editions.find(
                (edition: { name: string }) =>
                  edition.name === appendInput.name,
              ).id,
            ],
          );
          assert.deepEqual(await readFile(sourceFile), bytes);
          assert.deepEqual(await readFile(targetFile), bytes);
          assert.notEqual(
            (await stat(sourceFile)).ino,
            (await stat(targetFile)).ino,
          );
          const resetDefault = append + "/" + after.editions[0].id + "/default";
          assert.equal(
            (
              await call("POST", resetDefault, {
                expectedRevision: after.revision,
              })
            ).statusCode,
            409,
          );
          const switched = await ok("POST", resetDefault, {
            expectedRevision: updated.revision,
          });
          assert.equal(switched.editions[0].id, after.editions[0].id);
          assert.equal(
            switched.editions.filter(
              (edition: { isDefault: boolean }) => edition.isDefault,
            ).length,
            1,
          );
          assert.equal(switched.title, before.title);

          // A catalog entry with no editions can receive its first file directly.
          const [empty] = await db.query(sql`
            INSERT INTO video_x.media_items(library_id,kind,title,primary_category_id,published_at)
            SELECT library_id,'movie','首版测试',primary_category_id,now()
            FROM video_x.media_items WHERE id=${mediaId} RETURNING id,revision::int`);
          const firstURL = "/api/media/" + empty!.id;
          const firstEndpoint = firstURL + "/editions";
          const firstSource = join(root, "Download", "first.mp4");
          const firstTarget = join(root, "Library", "archive", "first.mp4");
          await writeFile(firstSource, bytes);
          const firstFile = {
            volumeId: firstDisk.id,
            relativePath: "Download/first.mp4",
            expectedRevision: empty!.revision,
          };
          const destination = { target: "local", dir: "archive" };
          for (const invalid of [
            undefined,
            { target: "missing", dir: "" },
            { target: "local", dir: "../Download" },
            { target: "local", dir: "missing" },
          ]) {
            assert.equal(
              (
                await call("POST", firstEndpoint + "/inspect", {
                  ...firstFile,
                  destination: invalid,
                })
              ).statusCode,
              409,
            );
          }
          assert.equal(
            (
              await call("POST", append + "/inspect", {
                ...firstFile,
                expectedRevision: switched.revision,
                destination,
              })
            ).statusCode,
            409,
          );
          const firstPreview = await ok("POST", firstEndpoint + "/inspect", {
            ...firstFile,
            destination,
          });
          assert.match(firstPreview.targetPath, /Library\/archive\/first.mp4$/);
          const firstInput = {
            ...firstFile,
            destination,
            requestId: firstPreview.requestId,
            fileVersion: firstPreview.fileVersion,
            name: "原版",
            makeDefault: false,
          };
          await writeFile(firstTarget, original);
          assert.equal(
            (await call("POST", firstEndpoint, firstInput)).statusCode,
            409,
          );
          assert.deepEqual(await readFile(firstTarget), original);
          await rm(firstTarget);
          const firstJob = await ok("POST", firstEndpoint, firstInput);
          assert.equal(
            (
              await call("POST", firstEndpoint, {
                ...firstInput,
                destination: { target: "local", dir: "" },
              })
            ).statusCode,
            409,
          );
          assert.equal((await ok("GET", firstURL)).editions.length, 0);
          await runMove(db, root, await runId(firstJob.id));
          const firstRow = await row(firstJob.id);
          assert.equal(firstRow.move.state, "done", firstRow.move.error);
          const published = await ok("GET", firstURL);
          assert.equal(published.title, "首版测试");
          assert.equal(published.editions.length, 1);
          assert.equal(published.editions[0].isDefault, true);
          assert.equal(
            published.editions[0].filename,
            "Library/archive/first.mp4",
          );
          assert.equal(
            (await ok("POST", firstEndpoint, firstInput)).id,
            firstJob.id,
          );
          assert.deepEqual(await readFile(firstTarget), bytes);
          assert.deepEqual(await readFile(firstSource), bytes);
          assert.notEqual(
            (await stat(firstSource)).ino,
            (await stat(firstTarget)).ino,
          );
          await writeFile(join(root, "Download", "second.mp4"), original);
          const nextFile = {
            ...firstFile,
            relativePath: "Download/second.mp4",
            expectedRevision: published.revision,
          };
          const nextPreview = await ok(
            "POST",
            firstEndpoint + "/inspect",
            nextFile,
          );
          assert.match(nextPreview.targetPath, /Library\/archive\/second.mp4$/);
          await t.test(
            "full default directory: reselect, cancel or resume a direct append without touching the download",
            async () => {
              const folder = join(root, "Library", "archive");
              const destination = { target: "local", dir: "alternate" };
              await mkdir(join(root, "Library", "alternate"));
              // Two videos are already here. Nested directories and .txt do not count.
              for (let n = 0; n < 48; n++)
                await writeFile(join(folder, n + ".mp4"), original);
              const preview = firstEndpoint + "/inspect";
              const submit = {
                ...nextFile,
                requestId: nextPreview.requestId,
                fileVersion: nextPreview.fileVersion,
                name: "新版本",
                makeDefault: false,
              };
              for (const [url, body] of [
                [preview, nextFile],
                [firstEndpoint, submit],
              ] as const) {
                const result = await call("POST", url, body);
                assert.equal(result.statusCode, 409);
                assert.equal(result.json().code, "TARGET_FULL");
                assert.match(result.json().message, /50 个/);
              }
              const alternate = await ok("POST", preview, {
                ...nextFile,
                destination,
              });
              assert.match(alternate.targetPath, /alternate\/second.mp4$/);
              const failAtCapacity = async () => {
                await rm(join(folder, "47.mp4"));
                const { requestId } = await ok("POST", preview, nextFile);
                const queued = await ok("POST", firstEndpoint, {
                  ...submit,
                  requestId,
                });
                const members = [{ id: queued.id, revision: queued.revision }];
                assert.equal(
                  (await call("POST", "/api/imports/delete", { members }))
                    .statusCode,
                  409,
                );
                // The last slot is reserved, then an outside write fills it before the worker starts.
                await writeFile(join(root, "Download", "third.mp4"), original);
                assert.equal(
                  (
                    await call("POST", preview, {
                      ...nextFile,
                      relativePath: "Download/third.mp4",
                    })
                  ).json().code,
                  "TARGET_FULL",
                );
                await writeFile(join(folder, "47.mp4"), original);
                const run = await runId(queued.id);
                await runMove(db, root, run);
                const failed = await row(queued.id);
                assert.equal(failed.move.canCancelAppend, true);
                assert.match(failed.move.error, /50 个/);
                return { failed, run, members };
              };
              const remove = "/api/imports/delete";
              for (const changeFirst of [false, true]) {
                const { failed, run, members } = await failAtCapacity();
                if (changeFirst) {
                  await ok("POST", "/api/imports/targets", {
                    members,
                    ...destination,
                  });
                  assert.equal(
                    (await call("POST", remove, { members })).statusCode,
                    409,
                  );
                  members[0]!.revision = (await row(failed.id)).revision;
                } else {
                  await db.query(
                    sql`UPDATE video_x.import_move_plans SET scratch='{"partial":{}}' WHERE item_id=${failed.id}`,
                  );
                  assert.equal(
                    (await row(failed.id)).move.canCancelAppend,
                    false,
                  );
                  assert.equal(
                    (await call("POST", remove, { members })).statusCode,
                    409,
                  );
                  await db.query(
                    sql`UPDATE video_x.import_move_plans SET scratch=NULL WHERE item_id=${failed.id}`,
                  );
                }
                assert.equal((await ok("POST", remove, { members })).count, 1);
                await runMove(db, root, run);
                assert.equal(
                  (await call("GET", "/api/imports/" + failed.id)).statusCode,
                  404,
                );
                const detail = await ok("GET", firstURL);
                assert.equal(detail.pendingEdition, null);
                assert.deepEqual(detail.editions, published.editions);
                assert.deepEqual(
                  await readFile(join(root, nextFile.relativePath)),
                  original,
                );
              }
              const { failed, run } = await failAtCapacity();
              const endpoint = "/api/imports/" + failed.id + "/publish-edition";
              const unchanged = await call("POST", endpoint, {
                ...failed.editionTarget,
                expectedRevision: failed.revision,
              });
              assert.equal(unchanged.statusCode, 409);
              assert.match(unchanged.json().message, /重新选择目录/);
              assert.equal((await row(failed.id)).move.state, "failed");
              const payload = {
                ...failed.editionTarget,
                expectedRevision: failed.revision,
                destination,
              };
              assert.equal(
                (
                  await call("POST", endpoint, {
                    ...payload,
                    destination: { target: "local", dir: "archive" },
                  })
                ).statusCode,
                409,
              );
              assert.equal(await runId(failed.id), run);
              const resumed = await ok("POST", endpoint, payload);
              assert.equal(resumed.move.state, "queued");
              const replay = await ok("POST", firstEndpoint, {
                ...submit,
                requestId: failed.id,
              });
              assert.equal(
                replay.move.directory,
                "Library/alternate/second.mp4",
              );
              assert.equal(
                (await call("POST", endpoint, payload)).statusCode,
                409,
              );
              await runMove(db, root, run);
              assert.equal((await row(failed.id)).move.state, "queued");
              await runMove(db, root, await runId(failed.id));
              assert.equal((await row(failed.id)).move.state, "done");
              assert.deepEqual(
                await readFile(join(root, nextFile.relativePath)),
                original,
              );
              assert.deepEqual(
                await readFile(
                  join(root, "Library", "alternate", "second.mp4"),
                ),
                original,
              );
              assert.equal((await ok("GET", firstURL)).editions.length, 2);
            },
          );
        } finally {
          process.env.VIDEO_X_STORAGE_LAYOUT = cfg;
          await rm(sourceDisk, { recursive: true, force: true });
        }
      },
    );
    await t.test(
      "cross-volume worker killed during copy resumes the partial and publishes once",
      {
        skip: other
          ? false
          : "Set VIDEO_X_TEST_CROSS_ROOT to an independent test filesystem",
      },
      async () => {
        const name = "C.mp4",
          src = join(root, "Download", name);
        const padding = Buffer.alloc(4 * 1024 * 1024);
        padding.writeUInt32BE(padding.length);
        padding.write("free", 4);
        const content = Buffer.concat([original, padding]);
        await writeFile(src, content);
        const c = await selectFile(name);
        await ok("POST", "/api/imports/targets", await plan([c], "other"));
        await act(c, "review");
        await act(c, "publish");
        const id = await runId(c);
        const testURL = new URL(process.env.TEST_DATABASE_URL!);
        testURL.pathname = "/" + testName;
        // The crashed worker owns an active queue job. Recovery must create a fresh delivery.
        const deliveries = await db.boss.fetch<{ id: string }>("media.move", {
          batchSize: 100,
        });
        const originalJob = deliveries.find((job) => job.data.id === id);
        assert.ok(originalJob);
        const child = spawn(
          process.execPath,
          [
            "--import",
            "tsx",
            fileURLToPath(
              new URL("./fixtures/interrupt-move.ts", import.meta.url),
            ),
            root,
            id,
          ],
          {
            env: { ...process.env, DATABASE_URL: testURL.href },
            stdio: ["ignore", "ignore", "inherit"],
          },
        );
        const [code, signal] = await once(child, "exit");
        assert.equal(signal, "SIGKILL", "child exit " + code);
        const part = join(other, ".video-x-" + id + "-" + c + ".part");
        const partial = await stat(part);
        assert.equal(partial.size, 1048576);
        assert.deepEqual(await readFile(src), content);
        await assert.rejects(stat(join(other, name)), { code: "ENOENT" });
        assert.equal((await row(c)).publishedMediaId, null);
        await recoverMoves(db);
        const [delivery] = await db.boss.fetch<{ id: string }>("media.move", {
          includeMetadata: true,
        });
        assert.equal(delivery?.data.id, id);
        assert.notEqual(delivery.id, originalJob.id);
        const offsets: number[] = [];
        const logs = t.mock.method(console, "log", () => {});
        try {
          await runMove(
            db,
            root,
            delivery.data.id,
            async (bytes) => {
              offsets.push(bytes);
            },
            undefined,
            delivery,
          );
        } finally {
          logs.mock.restore();
        }
        const log = JSON.parse(logs.mock.calls.at(-1)!.arguments[0]);
        assert.equal(log.event, "import.publish");
        assert.equal(log.runId, id);
        assert.equal(log.jobId, delivery.id);
        assert.equal(log.outcome, "done");
        assert.equal(log.copiedBytes, content.length - partial.size);
        assert.equal(
          log.queueMs,
          delivery.startedOn.getTime() - delivery.createdOn.getTime(),
        );
        assert.ok(log.totalMs >= log.durationMs);
        assert.ok(log.operationsMs["prepare.copy"] >= 0);
        assert.ok(log.counts["prepare.digest"] >= 2);
        assert.ok(log.counts["cleanup.digest"] >= 1);
        assert.ok(!JSON.stringify(log).includes(name));
        await db.boss.complete("media.move", delivery.id);
        assert.equal(offsets[0], 2 * 1048576);
        assert.equal(
          (await row(c)).move.state,
          "done",
          JSON.stringify((await row(c)).move),
        );
        await assert.rejects(stat(src), { code: "ENOENT" });
        await assert.rejects(stat(part), { code: "ENOENT" });
        const published = (await row(c)).publishedMediaId;
        await runMove(db, root, id);
        assert.equal((await row(c)).publishedMediaId, published);
        await play(c, content);
      },
    );
  } finally {
    if (oldLayout === undefined) delete process.env.VIDEO_X_STORAGE_LAYOUT;
    else process.env.VIDEO_X_STORAGE_LAYOUT = oldLayout;
    await local.close();
    await rm(root, { recursive: true, force: true });
    if (other) await rm(other, { recursive: true, force: true });
  }
});

test("download directory is persisted on the marked volume and protects selected drafts across a change", async () => {
  const root = await mkdtemp(join(tmpdir(), "vx-inbox-settings-")),
    prior = process.env.VIDEO_X_STORAGE_LAYOUT;
  process.env.VIDEO_X_STORAGE_LAYOUT = JSON.stringify({
    pickerOnly: true,
    targets: [{ key: "library", label: "资料库", dir: "Library" }],
  });
  const local = await createApp(db, false, root),
    call = (method: "GET" | "POST" | "PUT", url: string, payload?: object) =>
      local.inject({ method, url, headers: headers(), payload });
  const save = (dir: string, expected: string | null) =>
    call("PUT", "/api/storage/inbox", { dir, expected });
  try {
    for (const dir of ["Download", "Next", "Library"])
      await mkdir(join(root, dir));
    await writeFile(join(root, ".video-x-root"), randomUUID());
    await symlink(join(root, "Download"), join(root, "别名"));
    assert.equal((await call("GET", "/api/storage/browse")).json().inbox, null);
    assert.deepEqual(
      (await call("GET", "/api/storage/browse?area=volume"))
        .json()
        .entries.map((e: { name: string }) => e.name),
      ["Download", "Library", "Next"],
    );
    assert.equal((await save("Library", null)).statusCode, 409);
    assert.equal((await save("别名", null)).statusCode, 409);
    assert.equal((await save("Download", null)).json().inbox, "Download");
    assert.equal(
      (await call("GET", "/api/storage/browse")).json().inbox,
      "Download",
    );
    assert.equal((await call("POST", "/api/imports/scan")).statusCode, 409);
    const rel = "Download/test.mp4";
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=s=32x32:r=5",
      "-t",
      "1",
      "-c:v",
      "libx264",
      join(root, rel),
    ]);
    const selected = await call("POST", "/api/imports/manual", {
      relativePath: rel,
      expectedInbox: "Download",
    });
    assert.equal(selected.statusCode, 200, selected.body);
    assert.equal((await save("Next", null)).statusCode, 409);
    assert.equal((await save("Next", "Download")).statusCode, 200);
    assert.equal(
      (
        await call("POST", "/api/imports/manual", {
          relativePath: rel,
          expectedInbox: "Download",
        })
      ).statusCode,
      409,
    );
    const id = selected.json().id,
      row = (await call("GET", "/api/imports/" + id)).json();
    assert.equal(row.needsTarget, true);
    assert.equal(
      (
        await call("POST", "/api/imports/" + id + "/publish", {
          expectedRevision: row.revision,
        })
      ).statusCode,
      409,
    );
    await writeFile(join(root, ".video-x-root"), randomUUID());
    assert.equal(
      (await call("GET", "/api/storage/browse?area=volume")).statusCode,
      409,
    );
    assert.equal((await save("Download", "Next")).statusCode, 409);
  } finally {
    await local.close();
    if (prior === undefined) delete process.env.VIDEO_X_STORAGE_LAYOUT;
    else process.env.VIDEO_X_STORAGE_LAYOUT = prior;
    await rm(root, { recursive: true, force: true });
  }
});

test("management filters use the default edition and apply before pagination", async () => {
  const [root] = await db.query<{ id: string }>(
    sql`INSERT INTO video_x.storage_roots(library_id,name,mount_path,expected_marker)
        VALUES(${ids.library},'筛选测试盘','/filter-fixtures',gen_random_uuid()) RETURNING id`,
  );
  async function addFilm(name: string, year: number, supports: boolean | null) {
    const [row] = await db.query<{ id: string }>(
      sql`INSERT INTO video_x.media_items(library_id,kind,title,release_year,release_precision,primary_category_id,published_at,supports_chinese)
          VALUES(${ids.library},'movie',${"筛选验收 " + name},${year},'year',${ids.independent},now(),${supports}) RETURNING id`,
    );
    return row!.id;
  }
  async function addEdition(
    mediaId: string,
    isDefault: boolean,
    heights: (number | null)[],
  ) {
    const [edition] = await db.query<{ id: string }>(
      sql`INSERT INTO video_x.editions(media_id,media_kind,name,is_default)
          VALUES(${mediaId},'movie',${isDefault ? "默认版" : "备用版"},${isDefault}) RETURNING id`,
    );
    for (const [index, height] of heights.entries()) {
      const [file] = await db.query<{ id: string }>(
        sql`INSERT INTO video_x.media_files(root_id,relative_path,file_kind,size_bytes,mtime_ns,probe_status,probed_content_revision)
            VALUES(${root!.id},${randomUUID() + ".mp4"},'video',100,1,'succeeded',1) RETURNING id`,
      );
      await db.query(
        sql`INSERT INTO video_x.edition_parts(edition_id,part_no,file_id,bound_content_revision)
            VALUES(${edition!.id},${index + 1},${file!.id},1)`,
      );
      if (height !== null)
        await db.query(
          sql`INSERT INTO video_x.media_streams(file_id,stream_index,kind,height)
              VALUES(${file!.id},0,'video',${height})`,
        );
    }
  }
  const mixed = await addFilm("多段", 2021, true);
  const second = await addFilm("单段", 2022, true);
  const noChinese = await addFilm("明确不支持", 2023, false);
  const incomplete = await addFilm("未知", 2024, null);
  await addEdition(mixed, true, [2160, 1080]);
  await addEdition(mixed, false, [2160]);
  await addEdition(second, true, [1080]);
  await addEdition(noChinese, true, [2160]);
  await addEdition(incomplete, true, [1080, null]);

  async function find(filters: string) {
    const response = await request(
      "GET",
      "/api/manage/media?q=" +
        encodeURIComponent("筛选验收") +
        "&categoryId=" +
        ids.cinema +
        filters,
    );
    assert.equal(response.statusCode, 200, response.body);
    const result = response.json();
    return [result.total, result.items.map((film: { id: string }) => film.id)];
  }
  const paging =
    "&resolution=1080p&chineseSubtitles=supported&sort=year&direction=asc&pageSize=1";
  assert.deepEqual(await find(paging + "&page=1"), [2, [mixed]]);
  assert.deepEqual(await find(paging + "&page=2"), [2, [second]]);
  assert.deepEqual(await find("&resolution=2160p"), [1, [noChinese]]);
  assert.deepEqual(await find("&chineseSubtitles=unsupported"), [
    1,
    [noChinese],
  ]);
  assert.deepEqual(await find("&resolution=unknown&chineseSubtitles=unknown"), [
    1,
    [incomplete],
  ]);
  assert.deepEqual(
    await find("&resolution=1080p&chineseSubtitles=unsupported"),
    [0, []],
  );
  assert.equal(
    (await request("GET", "/api/manage/media?resolution=999p")).statusCode,
    400,
  );

  const noDefault = await addFilm("未设默认版", 2025, true);
  await addEdition(noDefault, false, [720]);
  const viewer = await request(
    "GET",
    "/api/media?q=" +
      encodeURIComponent("筛选验收") +
      "&sort=year&direction=asc",
  );
  assert.equal(viewer.statusCode, 200, viewer.body);
  assert.deepEqual(
    viewer.json<{ items: MediaDto[] }>().items.map((film) => ({
      id: film.id,
      supportsChinese: film.supportsChinese,
      defaultEditionHeight: film.defaultEditionHeight,
    })),
    [
      { id: mixed, supportsChinese: true, defaultEditionHeight: 1080 },
      { id: second, supportsChinese: true, defaultEditionHeight: 1080 },
      { id: noChinese, supportsChinese: false, defaultEditionHeight: 2160 },
      { id: incomplete, supportsChinese: null, defaultEditionHeight: null },
      { id: noDefault, supportsChinese: true, defaultEditionHeight: null },
    ],
  );
});

test("specials allocate stable numbers, keep publication independent and isolate film queries", async () => {
  const root = await mkdtemp(join(tmpdir(), "vx-special-"));
  const local = await createApp(db, false, root);
  const send = (
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    url: string,
    payload?: object,
  ) =>
    local.inject({ method, url: "/api/" + url, headers: headers(), payload });
  const ok = async (...args: Parameters<typeof send>) => {
    const result = await send(...args);
    assert.equal(result.statusCode, 200, result.body);
    return result.json();
  };
  try {
    const before = await ok("GET", "browse/facts");
    const actorBefore = (await ok("GET", "people/" + ids.actor)).record
      .workCount;
    await writeFile(join(root, ".video-x-root"), randomUUID());
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=c=green:size=160x90:rate=10",
      "-t",
      "2",
      "-c:v",
      "libx264",
      join(root, "one.mp4"),
    ]);
    const get = (id: string) => ok("GET", "imports/" + id);
    const create = async (relativePath: string) => {
      const { id } = await ok("POST", "imports/manual", { relativePath });
      return get(id);
    };
    const video = await readFile(join(root, "one.mp4"));
    await writeFile(join(root, "two.mp4"), video);
    await writeFile(join(root, "three.mp4"), video);
    const first = await create("one.mp4");
    let second = await create("two.mp4");
    second = await ok("PUT", "imports/" + second.id, {
      expectedRevision: second.revision,
      fields: {
        ...second.fields,
        identifier: "OTHER-203",
        actorIds: [ids.actor],
        categoryId: ids.cinema,
      },
    });
    const members = [first, second].map(({ id, revision }, index) => ({
      id,
      revision,
      title: "SpecialQA " + index,
    }));
    const input = {
      title: "SpecialQA",
      categoryId: ids.independent,
      generateMissing: true,
      members,
    };
    const special = await ok("POST", "imports/specials", input);
    const directory = "specials/" + special.id;
    assert.equal(
      (await send("POST", "imports/specials", input)).statusCode,
      409,
    );
    assert.equal((await ok("GET", "manage/specials?q=SpecialQA")).total, 1);
    assert.equal((await ok("GET", "specials?q=SpecialQA")).total, 0);
    assert.equal((await send("GET", directory)).statusCode, 404);
    const a = await get(first.id),
      b = await get(second.id);
    assert.equal(a.fields.categoryId, ids.independent);
    assert.equal(b.fields.categoryId, ids.cinema);
    assert.equal(b.fields.identifier, "OTHER-203");
    assert.equal(b.localIdentifier, false);
    assert.match(a.fields.identifier, /^VX-[A-HJ-NP-Z2-9]{8}$/);
    assert.equal(a.localIdentifier, true);
    assert.equal(
      (
        await ok("POST", "imports/" + a.id + "/local-identifier", {
          expectedRevision: a.revision,
        })
      ).fields.identifier,
      a.fields.identifier,
    );
    assert.equal(
      (
        await send("POST", "imports/" + a.id + "/lookup", {
          provider: "javdb",
          query: a.fields.identifier,
          expectedRevision: a.revision,
        })
      ).json().code,
      "LOCAL_NUMBER",
    );
    assert.equal(
      (
        await send("POST", "imports/groups", {
          title: "invalid",
          format: "thirds",
          members: [a, b].map(({ id, revision }) => ({ id, revision })),
        })
      ).statusCode,
      400,
    );
    const publish = async (id: string) => {
      const item = await get(id);
      const reviewed = await ok("POST", "imports/" + id + "/review", {
        expectedRevision: item.revision,
      });
      return (
        await ok("POST", "imports/" + id + "/publish", {
          expectedRevision: reviewed.revision,
        })
      ).publishedMediaId;
    };
    const secondId = await publish(b.id);
    assert.equal((await ok("GET", directory)).clips.length, 1);
    assert.equal(
      (await ok("GET", "people/" + ids.actor)).record.workCount,
      actorBefore,
    );
    assert.equal(
      (await ok("GET", "media?actorId=" + ids.actor + "&q=SpecialQA")).total,
      0,
    );
    assert.equal(
      (await ok("GET", "specials?categoryId=" + ids.cinema)).total,
      1,
    );
    const third = await create("three.mp4");
    await ok("POST", "imports/specials", {
      specialId: special.id,
      generateMissing: false,
      members: [
        { id: third.id, revision: third.revision, title: "SpecialQA 3" },
      ],
    });
    const late = await get(third.id);
    assert.ok(!late.fields.identifier);
    const numbered = await ok(
      "POST",
      "imports/" + third.id + "/local-identifier",
      { expectedRevision: late.revision },
    );
    assert.notEqual(numbered.fields.identifier, a.fields.identifier);
    assert.equal(numbered.reviewed, false);
    const retract = {
      members: [{ id: third.id, revision: numbered.revision }],
    };
    assert.equal(
      (
        await send("POST", "imports/specials/remove", {
          members: [
            ...retract.members,
            { id: b.id, revision: (await get(b.id)).revision },
          ],
        })
      ).statusCode,
      409,
    );
    assert.equal(
      (await ok("POST", "imports/specials/remove", retract)).count,
      1,
    );
    const detached = await get(third.id);
    assert.equal(detached.special, null);
    assert.equal(detached.fields.identifier, numbered.fields.identifier);
    assert.equal(detached.reviewed, false);
    await ok("POST", "imports/specials", {
      specialId: special.id,
      generateMissing: true,
      members: [
        {
          id: third.id,
          revision: detached.revision,
          title: detached.fields.title,
        },
      ],
    });
    const thirdId = await publish(third.id),
      firstId = await publish(a.id);
    const detail = await ok("GET", directory);
    assert.deepEqual(
      detail.clips.map((c: { media: MediaDto }) => c.media.id),
      [firstId, secondId, thirdId],
    );
    assert.equal(detail.startId, firstId);
    assert.equal(detail.record.workCount, 3);
    assert.equal((await ok("GET", "media/" + firstId)).special.id, special.id);
    await ok("PATCH", "media/" + firstId + "/state", {
      expectedRevision: 0,
      watched: true,
      isFavorite: true,
    });
    const updated = await ok("GET", directory);
    assert.equal(updated.record.watchedCount, 1);
    assert.equal(updated.startId, secondId);
    assert.equal((await ok("GET", "media?q=SpecialQA&favorite=true")).total, 0);
    assert.equal(
      (await ok("GET", "media?q=SpecialQA&favorite=true&personal=true")).total,
      1,
    );
    assert.equal(
      (await ok("GET", "media?q=SpecialQA&includeEpisodes=true")).total,
      0,
    );
    assert.equal(
      (await ok("GET", "manage/media?q=" + a.fields.identifier)).total,
      1,
    );
    assert.equal((await ok("GET", "browse/facts")).films, before.films);
    const add = async (name: string) => {
      await writeFile(join(root, name), video);
      return (await create(name)).id as string;
    };
    const pick = async (ids: string[]) =>
      Promise.all(
        ids.map(async (id) => ({ id, revision: (await get(id)).revision })),
      );
    const assign = async (ids: string[]) => ({
      specialId: special.id,
      generateMissing: true,
      members: await Promise.all(
        ids.map(async (id) => {
          const row = await get(id);
          return { id, revision: row.revision, title: row.fields.title };
        }),
      ),
    });
    const group = async (ids: string[], format = "halves") => ({
      title: "SpecialQA 多集访谈",
      format,
      members: await pick(ids),
    });
    const upper = await add("qa-interview-2.mp4"),
      lower = await add("qa-interview-1.mp4");
    await ok("POST", "imports/specials", await assign([lower, upper]));
    const extra = await add("second-feature.mp4");
    assert.equal(
      (await send("POST", "imports/groups", await group([upper, extra])))
        .statusCode,
      409,
    );
    const container = await ok(
      "POST",
      "imports/groups",
      await group([upper, lower]),
    );
    const original = await ok("GET", "manage/" + directory);
    assert.equal(original.record.draftCount, 1);
    assert.equal(original.works.at(-1).id, container.id);
    assert.equal(original.works.at(-1).editorId, upper);
    assert.equal(original.works.at(-1).episodeCount, 2);
    const workIds = original.works.map((w: { id: string }) => w.id);
    const sort = {
      title: original.record.title,
      categoryId: original.record.categoryId,
      description: null,
      coverId: null,
    };
    const moved = await ok("PATCH", "manage/" + directory, {
      ...sort,
      expectedRevision: original.revision,
      workIds: [...workIds].reverse(),
    });
    assert.equal(moved.works[0].id, container.id);
    assert.equal((await get(lower)).group.position, 2);
    await ok("PATCH", "manage/" + directory, {
      ...sort,
      expectedRevision: moved.revision,
      workIds,
    });
    assert.equal((await get(upper)).group.position, 1);
    assert.equal(
      (
        await send("POST", "imports/specials/remove", {
          members: await pick([lower]),
        })
      ).statusCode,
      409,
    );
    assert.equal((await get(lower)).special.id, special.id);
    await ok("DELETE", "imports/groups/" + container.id);
    assert.equal((await get(upper)).special.id, special.id);
    assert.ok(!(await get(lower)).group);
    const work = await ok(
      "POST",
      "imports/groups",
      await group([lower, upper]),
    );
    await ok("PUT", "imports/groups/" + work.id, await group([upper, lower]));
    const review = async (id: string) =>
      ok("POST", "imports/" + id + "/review", {
        expectedRevision: (await get(id)).revision,
      });
    const reviewed = await review(upper);
    assert.equal(
      (
        await send("POST", "imports/" + upper + "/publish", {
          expectedRevision: reviewed.revision,
        })
      ).statusCode,
      409,
    );
    assert.equal(
      (await ok("GET", directory + "?grouped=true")).record.workCount,
      3,
    );
    await review(lower);
    const episode = (
      await ok("POST", "imports/" + upper + "/publish", {
        expectedRevision: reviewed.revision,
      })
    ).publishedMediaId;
    const lastEpisode = (await get(lower)).publishedMediaId;
    const film = await ok("GET", "media/" + work.id);
    assert.equal(film.special.id, special.id);
    assert.deepEqual(
      film.episodes.map((e: MediaDto) => [e.id, e.episodeLabel]),
      [
        [episode, "上部"],
        [lastEpisode, "下部"],
      ],
    );
    const legacy = await ok("GET", directory);
    assert.equal(legacy.record.workCount, 5);
    assert.deepEqual(
      legacy.clips.slice(3).map((c: { media: MediaDto }) => c.media.id),
      [episode, lastEpisode],
    );
    const grouped = () => ok("GET", directory + "?grouped=true");
    const result = await grouped();
    assert.equal(result.record.workCount, 4);
    assert.equal(result.record.durationMs, legacy.record.durationMs);
    assert.equal(result.clips[3].media.id, work.id);
    assert.equal(result.clips[3].episodes.length, 2);
    assert.equal(result.clips[3].playId, episode);
    assert.equal(
      (await ok("GET", "specials?grouped=true&q=SpecialQA")).items[0].workCount,
      4,
    );
    const watched = (id: string) =>
      ok("PATCH", "media/" + id + "/state", {
        expectedRevision: 0,
        watched: true,
      });
    await watched(episode);
    const partial = await grouped();
    assert.equal(partial.record.watchedCount, 1);
    assert.equal(partial.clips[3].playId, lastEpisode);
    assert.equal(
      (await ok("GET", "media/" + work.id)).episodes[0].specialSeen,
      true,
    );
    await watched(lastEpisode);
    assert.equal((await grouped()).record.watchedCount, 2);
    const three = [extra, await add("open.mp4"), await add("end.mp4")];
    const thirds = await ok(
      "POST",
      "imports/groups",
      await group(three, "thirds"),
    );
    assert.equal(
      (await send("POST", "imports/specials", await assign([extra])))
        .statusCode,
      409,
    );
    await ok("POST", "imports/specials", await assign([...three].reverse()));
    for (const id of three) await review(id);
    await ok("POST", "imports/" + extra + "/publish", {
      expectedRevision: (await get(extra)).revision,
    });
    const last = (await grouped()).clips.at(-1);
    assert.equal(last.media.id, thirds.id);
    assert.deepEqual(
      last.episodes.map((e: { media: MediaDto }) => e.media.episodeLabel),
      ["上部", "中部", "下部"],
    );
    assert.equal(
      (await ok("GET", "media?episodesOnly=true&q=qa-interview")).total,
      0,
    );
    assert.equal((await ok("GET", "browse/facts")).films, before.films);
    const management = "manage/" + directory;
    const pending = await add("next-interview.mp4");
    await ok("POST", "imports/specials", await assign([pending]));
    const prior = await ok("GET", management);
    assert.equal(prior.record.draftCount, 1);
    assert.equal(prior.works.length, 6);
    assert.equal(prior.works.at(-2).episodeCount, 3);
    const [picture] =
      await db.query(sql`INSERT INTO video_x.assets(storage_key,sha256,mime_type,size_bytes,width,height,state) VALUES
    ('fixture/special',decode(repeat('03',32),'hex'),'image/png',10,1,1,'ready') RETURNING id`);
    const order = prior.works.map((w: { id: string }) => w.id).reverse();
    const edit = {
      title: "  制作访谈  ",
      description: "  幕后  ",
      categoryId: ids.cinema,
      coverId: picture!.id,
      expectedRevision: prior.revision,
      workIds: order,
    };
    assert.equal(
      (await send("PATCH", management, { ...edit, workIds: order.slice(1) }))
        .statusCode,
      409,
    );
    assert.equal(
      (await send("PATCH", management, { ...edit, coverId: randomUUID() }))
        .statusCode,
      400,
    );
    assert.equal(
      (await send("PATCH", management, { ...edit, title: " " })).statusCode,
      400,
    );
    const editedSpecial = await ok("PATCH", management, edit);
    assert.equal(editedSpecial.record.title, "制作访谈");
    assert.equal(editedSpecial.record.description, "幕后");
    assert.equal(editedSpecial.record.categoryId, ids.cinema);
    assert.deepEqual(
      editedSpecial.works.map((w: { id: string }) => w.id),
      order,
    );
    assert.equal((await send("PATCH", management, edit)).statusCode, 409);
    const view = await grouped();
    assert.equal(view.record.coverId, picture!.id);
    assert.equal(view.record.workCount, 5);
    assert.equal(view.clips[0].media.id, thirds.id);
    assert.deepEqual(
      view.clips[0].episodes.map(
        (e: { media: MediaDto }) => e.media.episodeLabel,
      ),
      ["上部", "中部", "下部"],
    );
    assert.equal((await get(pending)).fields.categoryId, ids.independent);
    assert.equal((await get(pending)).special.title, "制作访谈");
    assert.equal(
      (await ok("GET", "media/" + firstId)).special.title,
      "制作访谈",
    );
    await review(pending);
    await ok("POST", "imports/" + pending + "/publish", {
      expectedRevision: (await get(pending)).revision,
    });
    assert.equal(
      (await grouped()).clips[0].media.id,
      (await get(pending)).publishedMediaId,
    );
    const auto = await ok("PATCH", management, {
      ...edit,
      coverId: null,
      description: null,
      expectedRevision: editedSpecial.revision,
      workIds: undefined,
    });
    assert.equal(auto.record.customCoverId, null);
    assert.equal((await grouped()).record.coverId, auto.automaticCoverId);
    assert.deepEqual(await readFile(join(root, "one.mp4")), video);
  } finally {
    await local.close();
    await rm(root, { recursive: true, force: true });
  }
});

test("delete drafts atomically, preserve the special and source bytes, and allow fresh selection or scan", async () => {
  const root = await mkdtemp(join(tmpdir(), "vx-delete-"));
  const local = await createApp(db, false, root);
  const call = (method: "GET" | "POST", url: string, payload?: object) =>
    local.inject({ method, url: "/api/" + url, headers: headers(), payload });
  const ok = async (...args: Parameters<typeof call>) => {
    const res = await call(...args);
    assert.equal(res.statusCode, 200, res.body);
    return res.json();
  };
  const row = (id: string) => ok("GET", "imports/" + id);
  const member = ({ id, revision }: { id: string; revision: number }) => ({
    id,
    revision,
  });
  const remove = (...members: ReturnType<typeof member>[]) =>
    call("POST", "imports/delete", { members: members.map(member) });
  const select = async (relativePath: string) =>
    row((await ok("POST", "imports/manual", { relativePath })).id);
  try {
    await writeFile(join(root, ".video-x-root"), randomUUID());
    const input = join(root, "first.mp4");
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=c=blue:size=160x90:rate=10",
      "-t",
      "1",
      "-c:v",
      "libx264",
      input,
    ]);
    const original = await readFile(input);
    await writeFile(join(root, "second.mp4"), original);
    const a = await select("first.mp4"),
      b = await select("second.mp4");
    const special = await ok("POST", "imports/specials", {
      title: "DeleteQA",
      categoryId: ids.cinema,
      generateMissing: true,
      members: [a, b].map((r) => ({ ...member(r), title: r.fields.title })),
    });
    const pair = async () => Promise.all([a.id, b.id].map(row));
    await ok("POST", "imports/groups", {
      title: "手动分集",
      members: (await pair()).map(member),
    });
    const [first, second] = await pair();
    assert.equal((await remove(first)).statusCode, 409);
    assert.equal((await remove(a, second)).statusCode, 409);
    assert.equal((await remove(first, first)).statusCode, 409);
    await db.query(
      sql`INSERT INTO video_x.import_lookups(item_id,provider,query,state) VALUES(${first.id},'local','sample','running')`,
    );
    assert.equal((await remove(first, second)).statusCode, 409);
    assert.deepEqual((await pair()).map(member), [first, second].map(member));
    await db.query(
      sql`UPDATE video_x.import_lookups SET state='failed' WHERE item_id=${first.id}`,
    );
    assert.deepEqual((await remove(first, second)).json(), { count: 2 });
    assert.equal((await remove(first, second)).statusCode, 409);
    assert.equal((await call("GET", "imports/" + first.id)).statusCode, 404);
    assert.equal(
      (await ok("GET", "imports/summary?batchId=" + first.batchId)).remaining,
      0,
    );
    assert.equal(
      (await ok("GET", "manage/specials?q=DeleteQA")).items[0].id,
      special.id,
    );
    assert.deepEqual(await readFile(input), original);
    const fresh = await select("first.mp4");
    assert.notEqual(fresh.id, a.id);
    assert.equal(fresh.special, null);
    assert.ok(!fresh.fields.identifier && !fresh.group && !fresh.reviewed);
    assert.equal((await select("first.mp4")).id, fresh.id);
    const scan = await startScan(db, root, profileId);
    await runScan(db, scan.id, root);
    const scanned = await ok("GET", "imports?batchId=" + scan.id);
    assert.equal(scanned.total, 1);
    assert.equal(scanned.items[0].relativePath, "second.mp4");
    const manual = await ok("POST", "imports/drafts", {
      title: "重新绑定",
      identifier: "DELETE-QA-1",
    });
    const bound = await ok("POST", "imports/" + manual.id + "/file", {
      relativePath: "second.mp4",
      expectedRevision: manual.revision,
    });
    assert.deepEqual((await remove(bound)).json(), { count: 1 });
    assert.deepEqual(await readFile(join(root, "second.mp4")), original);
    assert.notEqual((await select("second.mp4")).id, bound.id);
  } finally {
    await local.close();
    await rm(root, { recursive: true, force: true });
  }
});

test("group detail derives stills only for viewing and respects an explicit gallery", async () => {
  const group = randomUUID();
  await db.query(sql`INSERT INTO video_x.media_items(id,library_id,kind,title,primary_category_id,published_at)
    VALUES (${group},${ids.library},'group','幕后',${ids.cinema},now())`);
  const episodes = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const images = episodes.map(() => randomUUID());
  for (const [index, id] of episodes.entries()) {
    const asset = images[index]!;
    await db.query(sql`INSERT INTO video_x.media_items(id,library_id,kind,title,parent_id,parent_kind,episode_number,primary_category_id,published_at,archived_at)
      VALUES (${id},${ids.library},'episode','访谈',${group},'group',${index + 1},${ids.cinema},
        CASE WHEN ${index === 2} THEN NULL ELSE now() END, CASE WHEN ${index === 3} THEN now() END)`);
    await db.query(sql`INSERT INTO video_x.assets(id,storage_key,sha256,mime_type,size_bytes,width,height,state)
      VALUES (${asset},${asset},${randomBytes(32)},'image/png',10,1,1,'ready')`);
    await db.query(
      sql`INSERT INTO video_x.media_images(media_id,asset_id,purpose,position) VALUES (${id},${asset},'still',1)`,
    );
  }
  const path = "/api/media/" + group;
  const read = async () => (await request("GET", path)).json();
  const save = async (fields: object) => {
    const response = await request("PATCH", path, {
      expectedRevision: (await read()).revision,
      identifier: "QA-GALLERY",
      ...fields,
    });
    assert.equal(response.statusCode, 200, response.body);
    return response.json();
  };
  const initial = await read();
  assert.deepEqual(initial.stillIds, []);
  assert.deepEqual(initial.episodeStillIds, images.slice(0, 2));
  const reordered = await save({ episodeOrder: [episodes[1], episodes[0]] });
  assert.deepEqual(reordered.stillIds, []);
  assert.deepEqual(reordered.episodeStillIds, [images[1], images[0]]);
  const manual = await save({ stillIds: [images[0]] });
  assert.deepEqual(manual.stillIds, [images[0]]);
  assert.equal(manual.episodeStillIds, undefined);
  assert.deepEqual((await save({ stillIds: [] })).episodeStillIds, [
    images[1],
    images[0],
  ]);
  const single = (await request("GET", "/api/media/" + episodes[1])).json();
  assert.deepEqual(single.stillIds, [images[1]]);
  assert.equal(single.episodeStillIds, undefined);
  const edit = await request("PATCH", "/api/media/" + episodes[1], {
    expectedRevision: single.revision,
    identifier: "QA-GALLERY-2",
    stillIds: [],
  });
  assert.equal(edit.statusCode, 200, edit.body);
  assert.deepEqual((await read()).episodeStillIds, [images[0]]);
});

test("logout revokes the server session immediately", async () => {
  assert.equal((await request("POST", "/api/auth/logout")).statusCode, 200);
  assert.equal((await request("GET", "/api/media")).statusCode, 401);
});
