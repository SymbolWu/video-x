import assert from "node:assert/strict";
import { test } from "node:test";
import {
  readSubtitle,
  parseSubtitles,
} from "../src/modules/playback/subtitle-text.js";

const sample =
  "1\r\n00:00:01,500 --> 00:00:04,000\r\n<i>你好</i>\r\nA &amp; B &lt;b&gt;\r\n\r\n2\r\n00:00:03,000 --> 00:00:05,000\r\n世界";
test("multiline overlapping SRT, BOM and literal text survive WebVTT conversion", () => {
  for (const codec of ["utf8", "utf16le"] as const) {
    const result = readSubtitle({
      format: "srt",
      base64: Buffer.from("\ufeff" + sample, codec).toString("base64"),
    });
    assert.equal(result.cues.length, 2);
    assert.deepEqual(result.cues[0], {
      startMs: 1500,
      endMs: 4000,
      text: "你好\nA & B <b>",
    });
    assert.deepEqual(parseSubtitles(result.vtt, "vtt"), result.cues);
  }
});
test("Chinese GB18030 and WebVTT cue identifiers, settings and comments", () => {
  const bytes = Buffer.concat([
    Buffer.from("WEBVTT\n\nNOTE note\n\nid\n00:01.111 --> 00:02.222 line:1\n"),
    Buffer.from("c4e3bac3", "hex"),
  ]);
  const result = readSubtitle({
    format: "vtt",
    base64: bytes.toString("base64"),
  });
  assert.equal(result.encoding, "gb18030");
  assert.deepEqual(result.cues, [{ startMs: 1111, endMs: 2222, text: "你好" }]);
});
test("malformed or oversized uploads never return partial subtitles", () => {
  for (const bad of [
    "",
    sample + "\n\nbad",
    sample.replace("04,000", "01,000"),
    sample.replace("01,500", "61,500"),
    sample.replace("\r\n\r\n", "\n"),
  ])
    assert.throws(() => parseSubtitles(bad, "srt"));
  assert.throws(() => parseSubtitles(sample, "vtt"));
  for (const base64 of ["%%", Buffer.alloc(2097153).toString("base64")])
    assert.throws(() => readSubtitle({ format: "srt", base64 }));
});
