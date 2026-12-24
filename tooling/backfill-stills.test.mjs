import assert from "node:assert/strict";
import { test } from "node:test";
import { backfillOne, options, plan, runBatch } from "./backfill-stills.mjs";

const row = {
  id: "00000000-0000-4000-8000-000000000001",
  status: "可生成",
  revision: 3,
  edition: "default",
  editionRevision: 7,
};
const next = { ...row, id: "00000000-0000-4000-8000-000000000002" };
const edition = {
  id: "default",
  revision: 7,
  isDefault: true,
  availability: "present",
};
const detail = {
  id: row.id,
  revision: 3,
  identifier: "VX-ABCD1234",
  stillIds: [],
  editions: [{ ...edition, id: "other", isDefault: false }, edition],
};

test("补图必须指定环境，默认只读，先排除已有和异常条目再截取批次", () => {
  assert.throws(() => options([]));
  assert.throws(() => options(["--env", "prod"]));
  const env = ["--env", "production"];
  assert.equal(options(env).apply, false);
  assert.throws(() => options([...env, "--limit", "0"]));
  assert.throws(() => options([...env, "--after", "invalid"]));
  const rows = [
    { ...row, status: "缺主编号" },
    { ...row, status: "已有剧照" },
    row,
    next,
  ];
  const first = options([...env, "--apply", "--limit", "1"]);
  assert.equal(first.apply, true);
  assert.deepEqual(plan(rows, first), [row]);
  assert.deepEqual(plan(rows, options([...env, "--after", row.id])), [next]);
});

test("只取默认版本首段，保存原修订号和有序剧照，不提交其他资料", async () => {
  let reads = 0;
  const result = await backfillOne(row, {
    detail: async (id) => {
      assert.equal(id, row.id);
      reads++;
      return detail;
    },
    generate: async (source) => {
      assert.deepEqual(source, {
        kind: "edition",
        id: "default",
        revision: 7,
        part: 1,
      });
      return ["b", "a"];
    },
    save: async (id, patch) => {
      assert.equal(reads, 2);
      assert.equal(id, row.id);
      assert.deepEqual(patch, { expectedRevision: 3, stillIds: ["b", "a"] });
      return patch;
    },
  });
  assert.deepEqual(result, { count: 2 });
});

test("已有一张、状态未知、无编号、资料已更新、文件或版本有变化时不取帧", async () => {
  for (const patch of [
    { stillIds: ["manual"] },
    { stillIds: undefined },
    { identifier: " " },
    { revision: 4 },
    { pendingEdition: { id: "moving" } },
    { editions: [{ ...edition, revision: 8 }] },
    { editions: [{ ...edition, availability: "offline" }] },
    { editions: [] },
  ]) {
    const result = await backfillOne(row, {
      detail: async () => ({ ...detail, ...patch }),
    });
    assert.ok(result.skip);
  }
});

test("处理期间新增手工剧照时保留原图，提交冲突不自动重试", async () => {
  let reads = 0,
    saves = 0;
  const session = {
    detail: async () =>
      ++reads === 2 ? { ...detail, stillIds: ["manual"] } : detail,
    generate: async () => ["auto"],
    save: async () => {
      saves++;
      throw Error("REVISION_CONFLICT");
    },
  };
  assert.ok((await backfillOne(row, session)).skip);
  assert.equal(saves, 0);
  await assert.rejects(backfillOne(row, session), /REVISION_CONFLICT/);
  assert.equal(saves, 1);
});

test("单条失败继续下一条，收到停止信号后完成当前视频再退出", async (t) => {
  t.mock.method(console, "log", () => {});
  const errors = t.mock.method(console, "error", () => {});
  const controller = new AbortController();
  let reads = 0;
  const result = await runBatch(
    [row, next, row],
    {
      detail: async (id) => {
        reads++;
        return { ...detail, id };
      },
      generate: async () => {
        if (reads === 1) throw Error("FRAME_FAILED");
        controller.abort();
        return ["auto"];
      },
      save: async (id, patch) => patch,
    },
    controller.signal,
  );
  assert.equal(errors.mock.callCount(), 1);
  assert.equal(reads, 3);
  assert.deepEqual(result, { saved: 1, images: 1, skipped: 0, failed: 1 });
});
