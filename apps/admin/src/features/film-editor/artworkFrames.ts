import { uploadArtwork } from "../../shared/Artwork";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";

type Request = Schemas["ArtworkFrameRequest"];
export type VideoSource = Pick<Request, "kind" | "id" | "revision" | "part">;
export type Frame = { src: string; timeUs: number; durationMs: number };

export function frameTime(us: number, precise = false) {
  const ms = Math.max(0, Math.floor(us / 1000));
  const two = (n: number) => String(Math.floor(n)).padStart(2, "0");
  return (
    [two(ms / 3600000), two((ms / 60000) % 60), two((ms / 1000) % 60)].join(
      ":",
    ) + (precise ? "." + String(ms % 1000).padStart(3, "0") : "")
  );
}

export async function requestFrame(
  body: Request,
  signal: AbortSignal,
): Promise<Frame> {
  const result = await unwrap(api.POST("/api/art/frame", { body, signal }));
  return {
    src: "data:image/jpeg;base64," + result.jpeg,
    timeUs: result.timeUs,
    durationMs: result.durationMs,
  };
}

export function cropBox(
  image: HTMLImageElement,
  ratio: number,
  zoom = 1,
  position = { x: 0.5, y: 0.5 },
) {
  const w = image.naturalWidth,
    h = image.naturalHeight;
  const width = Math.min(w, h * ratio) / zoom;
  const height = width / ratio;
  return {
    width,
    height,
    x: (w - width) * position.x,
    y: (h - height) * position.y,
  };
}

export function fullImage(image: HTMLImageElement) {
  return { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight };
}

export async function uploadFrameImage(
  image: HTMLImageElement,
  box = fullImage(image),
  signal?: AbortSignal,
) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 2560 / Math.max(box.width, box.height));
  canvas.width = Math.max(1, Math.round(box.width * scale));
  canvas.height = Math.max(1, Math.round(box.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("浏览器无法创建图片，请重试。");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    image,
    box.x,
    box.y,
    box.width,
    box.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.94),
  );
  if (!blob) throw Error("导出图片失败，请重试。");
  signal?.throwIfAborted();
  return uploadArtwork(
    new File([blob], "cover.jpg", { type: blob.type }),
    signal,
  );
}

// Compare low-resolution luminance and edge contrast without retaining a
// full-resolution canvas per candidate.
async function inspect(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 36;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, 0, 0, 64, 36);
  const pixels = ctx.getImageData(0, 0, 64, 36).data;
  const luma = new Float32Array(64 * 36);
  let brightness = 0,
    edges = 0;
  for (let i = 0; i < luma.length; i++) {
    const p = i * 4;
    const y =
      0.299 * pixels[p]! + 0.587 * pixels[p + 1]! + 0.114 * pixels[p + 2]!;
    luma[i] = y;
    brightness += y;
    if (i >= 64 && i % 64)
      edges += Math.abs(y - luma[i - 1]!) + Math.abs(y - luma[i - 64]!);
  }
  const mean = brightness / luma.length;
  return { luma, usable: mean > 18 && mean < 237 && edges / luma.length > 5 };
}
function similar(a: Float32Array, b: Float32Array) {
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff += Math.abs(a[i]! - b[i]!);
  return diff / a.length < 8;
}

export const frameSampleCount = 12;

export async function generateStillIds(
  source: VideoSource,
  frames: Frame[],
  signal: AbortSignal,
  uploaded: Map<number, string>,
  progress: (index: number, timeUs: number) => void,
) {
  const ids = new Set<string>();
  for (const [i, { timeUs }] of frames.entries()) {
    signal.throwIfAborted();
    progress(i + 1, timeUs);
    let id = uploaded.get(timeUs);
    if (!id) {
      const frame = await requestFrame(
        { ...source, mode: "frame", timeUs },
        signal,
      );
      signal.throwIfAborted();
      const image = new Image();
      image.src = frame.src;
      await image.decode();
      signal.throwIfAborted();
      id = await uploadFrameImage(image, undefined, signal);
      signal.throwIfAborted();
      uploaded.set(timeUs, id);
    }
    ids.add(id);
  }
  return [...ids];
}

export async function sampleFrames(
  source: VideoSource,
  batch: number,
  signal: AbortSignal,
  show?: (list: Frame[]) => void,
  limit = frameSampleCount,
) {
  const accepted: Frame[] = [],
    fingerprints: Float32Array[] = [];
  let fallback: Frame | undefined;
  // Keep chronological order. Move within each interval on subsequent batches.
  const offset = (0.5 + batch * 0.61803399) % 1;
  for (let n = 0; n < frameSampleCount; n++) {
    const fraction = 0.05 + (0.9 * (n + offset)) / frameSampleCount;
    let frame: Frame;
    try {
      frame = await requestFrame(
        { ...source, mode: "thumbnail", timeUs: 0, fraction },
        signal,
      );
    } catch (error) {
      if (
        !signal.aborted &&
        error instanceof Error &&
        "code" in error &&
        (error.code === "FRAME_END" || error.code === "FRAME_FAILED")
      )
        continue;
      throw error;
    }
    signal.throwIfAborted();
    const quality = await inspect(frame.src);
    signal.throwIfAborted();
    fallback ??= frame;
    if (
      !quality.usable ||
      fingerprints.some((old) => similar(old, quality.luma))
    )
      continue;
    fingerprints.push(quality.luma);
    accepted.push(frame);
    show?.([...accepted]);
    if (accepted.length >= limit) break;
  }
  if (!accepted.length) {
    // A very short video can have just one frame at time zero.
    fallback ??= await requestFrame(
      { ...source, mode: "thumbnail", timeUs: 0, fraction: 0 },
      signal,
    );
    signal.throwIfAborted();
    accepted.push(fallback);
    show?.([...accepted]);
  }
  return accepted;
}

export async function firstCoverImage(
  source: VideoSource,
  signal: AbortSignal,
) {
  // Match the first visible candidate of the initial automatic batch, including its fallback.
  const [candidate] = await sampleFrames(source, 0, signal, undefined, 1);
  const frame = await requestFrame(
    { ...source, mode: "frame", timeUs: candidate!.timeUs },
    signal,
  );
  const image = new Image();
  image.src = frame.src;
  await image.decode();
  signal.throwIfAborted();
  return image;
}
