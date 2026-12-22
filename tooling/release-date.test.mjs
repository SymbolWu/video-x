import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeReleaseDate,
  validReleaseDate,
} from "../packages/contracts/src/releaseDate.ts";

test("发行日期接受完整日期和闰日，边界包含 1800 与 2500 年", () => {
  for (const value of ["1800-01-01", "2000-02-29", "2500-12-31"]) {
    assert.ok(validReleaseDate(value), value);
  }
  assert.equal(normalizeReleaseDate(" 2024/2/9 "), "2024-02-09");
  assert.equal(normalizeReleaseDate("2024-2-29"), "2024-02-29");
});

test("超出范围、无效闰日和未完成输入保留原文，禁止作为有效日期提交", () => {
  for (const value of [
    "",
    "1799-12-31",
    "2501-01-01",
    "1900-02-29",
    "2023/2/29",
    "2024-04-31",
    "2024-2",
    "2024/2-9",
    " 2024/13/1 ",
  ]) {
    assert.equal(validReleaseDate(value), false);
    assert.equal(normalizeReleaseDate(value), value);
  }
});
