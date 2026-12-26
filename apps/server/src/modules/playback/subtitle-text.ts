import { AppError } from "../../platform/db.js";

const invalid = (message: string) =>
  new AppError(400, "INVALID_SUBTITLE", message);
export type Cue = { startMs: number; endMs: number; text: string };

function decode(bytes: Buffer) {
  const mark = bytes.subarray(0, 2).toString("hex");
  const encodings =
    mark === "fffe"
      ? ["utf-16le"]
      : mark === "feff"
        ? ["utf-16be"]
        : ["utf-8", "gb18030"];
  for (const encoding of encodings) {
    try {
      const text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
      if (!text.includes("\0")) return { text, encoding };
    } catch {
      // Try the next supported encoding only when strict decoding failed.
    }
  }
  throw invalid("无法读取字幕编码，请另存为 UTF-8 再试。");
}

function timestamp(raw: string) {
  const parts = /^(?:(\d{2,3}):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/.exec(raw);
  if (!parts) return NaN;
  return (
    ((Number(parts[1] ?? 0) * 60 + Number(parts[2])) * 60 + Number(parts[3])) *
      1000 +
    Number(parts[4])
  );
}

function clock(ms: number) {
  return (
    [
      Math.floor(ms / 3600000),
      Math.floor(ms / 60000) % 60,
      Math.floor(ms / 1000) % 60,
    ]
      .map((v) => String(v).padStart(2, "0"))
      .join(":") +
    "." +
    String(ms % 1000).padStart(3, "0")
  );
}

const entities: Record<string, string> = {
  lt: "<",
  gt: ">",
  amp: "&",
  nbsp: " ",
  quot: '"',
  apos: "'",
};
export function parseSubtitles(text: string, format: string) {
  const blocks = text
    .replace(/\r\n?/g, "\n")
    .trim()
    .split(/\n(?:[ \t]*\n)+/);
  if (format === "vtt") {
    const header = blocks.shift() ?? "";
    if (!/^WEBVTT(?:[ \t]|\n|$)/.test(header) || header.includes("-->"))
      throw invalid("WebVTT 需以 WEBVTT 和空行开头。");
  }
  const cues: Cue[] = [];
  for (const block of blocks) {
    if (format === "vtt" && /^(NOTE|STYLE|REGION)(?:\s|$)/.test(block))
      continue;
    const lines = block.split("\n");
    if (!lines[0]?.includes("-->")) lines.shift();
    const time = /^(\S+)\s+-->\s+(\S+)(?:[ \t].*)?$/.exec(
      lines.shift()?.trim() ?? "",
    );
    const startMs = timestamp(time?.[1] ?? ""),
      endMs = timestamp(time?.[2] ?? "");
    const body = lines
      .map((line) =>
        line
          .replace(/<[^<>\n]{1,256}>/g, "")
          .replace(/\{\\[^{}\n]{1,256}\}/g, "")
          .replace(
            /&(lt|gt|amp|nbsp|quot|apos);/g,
            (_, key: string) => entities[key]!,
          )
          .trim(),
      )
      .filter(Boolean)
      .join("\n");
    if (
      !(startMs < endMs && endMs <= 2147483647) ||
      !body ||
      body.length > 8192 ||
      body.includes("-->")
    )
      throw invalid(
        "第 " + (cues.length + 1) + " 段的时间或内容无效，请检查字幕。",
      );
    cues.push({ startMs, endMs, text: body });
    if (cues.length > 30000) throw invalid("单份字幕最多支持 30000 段。");
  }
  if (!cues.length) throw invalid("没有可播放的字幕。");
  return cues.sort((a, b) => a.startMs - b.startMs);
}

export function readSubtitle(file: { base64: string; format: string }) {
  const bytes = Buffer.from(file.base64, "base64");
  if (
    !bytes.length ||
    bytes.length > 2097152 ||
    bytes.toString("base64") !== file.base64
  )
    throw invalid("请上传 2 MB 以内的 SRT 或 VTT 字幕。");
  const { text, encoding } = decode(bytes);
  const cues = parseSubtitles(text, file.format);
  const vtt =
    "WEBVTT\n\n" +
    cues
      .map(
        (c) =>
          clock(c.startMs) +
          " --> " +
          clock(c.endMs) +
          "\n" +
          c.text
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;"),
      )
      .join("\n\n") +
    "\n";
  return { encoding, cues, vtt };
}
