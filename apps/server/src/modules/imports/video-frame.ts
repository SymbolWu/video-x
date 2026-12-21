import { spawn } from "node:child_process";
import path from "node:path";
import type { Static } from "@sinclair/typebox";
import type { ArtworkFrameRequest } from "@video-x/contracts";
import { AppError } from "../../platform/db.js";
import { openVideo } from "./files.js";
import type { ReadRequest } from "./media-operations.js";

export type FrameOptions = Pick<
  Static<typeof ArtworkFrameRequest>,
  "mode" | "timeUs"
> & { format: "mov" | "matroska" };
let decoding = 0;
const failed = () =>
  new AppError(
    409,
    "FRAME_FAILED",
    "无法解码该画面，请更换时间点或检查视频文件。",
  );
const changed = () =>
  new AppError(409, "FILE_CHANGED", "视频文件已改变，请重新核对。");

async function decode(
  root: string,
  input: ReadRequest,
  binary: string,
  frame: FrameOptions,
  startUs: number,
  before = false,
) {
  const { file, size, mtime } = await openVideo(root, input.relative).catch(
    () => {
      throw changed();
    },
  );
  try {
    if (input.version?.size !== size || input.version.mtime !== mtime)
      throw changed();
    const small = frame.mode === "thumbnail";
    const edge = small ? 400 : 3840;
    // Use presentation timestamps, including on variable-rate tracks. The backward
    // pass only measures timestamps, so no decoded frames need to be buffered.
    const filters = [
      "settb=AVTB",
      before ? "trim=end_pts=" + startUs : "trim=start_pts=" + startUs,
      "showinfo=checksum=0",
    ];
    if (!before) {
      // Convert non-square input pixels to a square-pixel JPEG without
      // stretching the display aspect ratio, including for vertical videos.
      const scale = "min(1," + edge + "/max(iw*sar,ih))";
      filters.push(
        "scale=w='max(1,round(iw*sar*" +
          scale +
          "))':h='max(1,round(ih*" +
          scale +
          "))'",
        "setsar=1",
      );
    }
    const args = [
      "-nostdin",
      "-hide_banner",
      "-nostats",
      "-loglevel",
      "info",
      "-copyts",
      "-start_at_zero",
      // Keep the preceding keyframe when looking backwards. Sparse streams
      // may have gaps longer than the seek margin.
      ...(before ? ["-noaccurate_seek"] : []),
      "-ss",
      (Math.max(0, startUs - 50000) / 1e6).toFixed(6),
      "-protocol_whitelist",
      "file",
      "-threads",
      "2",
      "-f",
      frame.format,
      "-i",
      "/dev/fd/3",
      "-map",
      "0:V:0",
      "-an",
      "-sn",
      "-dn",
      "-filter_threads",
      "1",
      "-vf",
      filters.join(","),
      "-fps_mode",
      "passthrough",
      ...(before
        ? ["-f", "null"]
        : [
            "-frames:v",
            "1",
            "-threads",
            "1",
            "-pix_fmt",
            "yuvj420p",
            "-color_range",
            "pc",
            "-q:v",
            small ? "4" : "2",
            "-f",
            "mjpeg",
          ]),
      "pipe:1",
    ];
    const output = await new Promise<{
      timeUs: number | undefined;
      bytes: Buffer;
    }>((resolve, reject) => {
      const child = spawn(binary, args, {
        stdio: ["ignore", "pipe", "pipe", file.fd],
      });
      const timeout = setTimeout(() => child.kill("SIGKILL"), 12000);
      const bytes: Buffer[] = [];
      let length = 0,
        log = "";
      child.stdout!.on("data", (chunk: Buffer) => {
        length += chunk.length;
        if (length > 12 * 1024 * 1024) child.kill("SIGKILL");
        else bytes.push(chunk);
      });
      child.stderr!.setEncoding("utf8").on("data", (line: string) => {
        log += line;
        if (log.length > 512 * 1024) child.kill("SIGKILL");
      });
      child.once("error", () => {
        clearTimeout(timeout);
        reject(new AppError(503, "NO_FFMPEG", "媒体读取服务无法启动 FFmpeg。"));
      });
      child.once("close", (code) => {
        clearTimeout(timeout);
        if (code !== 0) return reject(failed());
        const stamps = [
          ...log.matchAll(
            /Parsed_showinfo_\d+[^\n]*?\bn:\s*\d+\s+pts:\s*(-?\d+)/g,
          ),
        ];
        const stamp = stamps.at(before ? -1 : 0)?.[1];
        resolve({
          timeUs: stamp === undefined ? undefined : Number(stamp),
          bytes: Buffer.concat(bytes),
        });
      });
    });
    const after = await file.stat({ bigint: true });
    if (String(after.size) !== size || String(after.mtimeNs) !== mtime)
      throw changed();
    return output;
  } finally {
    await file.close();
  }
}

export async function readVideoFrame(
  root: string,
  input: ReadRequest,
  ffprobe?: string,
) {
  const frame = input.frame;
  if (
    !input.marker ||
    !input.version ||
    !frame ||
    !["mov", "matroska"].includes(frame.format) ||
    !["thumbnail", "frame", "previous", "next"].includes(frame.mode) ||
    !Number.isSafeInteger(frame.timeUs) ||
    frame.timeUs < 0
  )
    throw failed();
  if (decoding >= 2)
    throw new AppError(409, "FRAME_BUSY", "正在提取其他画面，请稍后重试。");
  const binary = ffprobe
    ? path.join(path.dirname(ffprobe), "ffmpeg")
    : "ffmpeg";
  decoding++;
  try {
    const { mode, timeUs } = frame;
    let target = timeUs;
    if (mode === "previous") {
      const last = await decode(root, input, binary, frame, timeUs, true);
      if (last.timeUs === undefined)
        throw new AppError(409, "FRAME_START", "已到最早可用画面。");
      target = last.timeUs;
    } else if (mode === "next") target++;
    const image = await decode(root, input, binary, frame, target);
    if (image.timeUs === undefined || !image.bytes.length)
      throw new AppError(409, "FRAME_END", "此后没有画面，请向前调整时间。");
    return { timeUs: image.timeUs, jpeg: image.bytes.toString("base64") };
  } finally {
    decoding--;
  }
}
