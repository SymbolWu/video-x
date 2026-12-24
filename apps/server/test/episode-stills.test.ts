import assert from "node:assert/strict";
import { test } from "node:test";
import { selectEpisodeStills } from "../src/modules/catalog/episode-stills.js";

const series = (count: number) =>
  Array.from({ length: count }, (_, episode) =>
    Array.from({ length: 12 }, (_, image) => `${episode}/${image}`),
  );

test("balance stills across halves, thirds and numbered episodes in gallery order", () => {
  for (const n of [2, 3, 5, 12]) {
    const episodes = series(n);
    const result = selectEpisodeStills(episodes);
    assert.equal(result.length, 12);
    const flat = episodes.flat();
    assert.deepEqual(
      flat.filter((id) => result.includes(id)),
      result,
    );
    for (const episode of episodes) {
      const count = episode.filter((id) => result.includes(id)).length;
      assert.ok(count >= Math.floor(12 / n) && count <= Math.ceil(12 / n));
    }
  }
});

test("a long series includes both ends and evenly spaced episodes", () => {
  const result = selectEpisodeStills(series(40));
  assert.deepEqual(
    result.map((id) => Number(id.split("/")[0])),
    [0, 4, 7, 11, 14, 18, 21, 25, 28, 32, 35, 39],
  );
});

test("sparse and shared galleries redistribute slots without duplicating images", () => {
  assert.deepEqual(selectEpisodeStills([[], []]), []);
  const many = series(1)[0]!;
  const galleries = [[], many, ["0/0"], ["0/0", "other"], []];
  const result = selectEpisodeStills(galleries);
  assert.equal(result.length, 12);
  assert.equal(new Set(result).size, 12);
  assert.deepEqual(result.slice(-2), ["0/0", "other"]);
  assert.deepEqual(selectEpisodeStills([["a", "b"], ["a", "b"], ["c"]]), [
    "a",
    "b",
    "c",
  ]);
});
