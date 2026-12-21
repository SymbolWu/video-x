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

export async function sampleFrames(
  source: VideoSource,
  batch: number,
  signal: AbortSignal,
  show: (list: Frame[]) => void,
) {
  const accepted: Frame[] = [],
    fingerprints: Float32Array[] = [];
  let fallback: Frame | undefined;
  // Keep chronological order. Move within each interval on subsequent batches.
  const offset = (0.5 + batch * 0.61803399) % 1;
  for (let n = 0; n < 12; n++) {
    const fraction = 0.05 + (0.9 * (n + offset)) / 12;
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
    show([...accepted]);
  }
  if (!accepted.length) {
    // A very short video can have just one frame at time zero.
    fallback ??= await requestFrame(
      { ...source, mode: "thumbnail", timeUs: 0, fraction: 0 },
      signal,
    );
    signal.throwIfAborted();
    show([fallback]);
  }
}
