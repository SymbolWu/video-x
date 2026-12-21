import { useRef, useState } from "react";
import { Button, Segmented } from "@video-x/glass-ui";
import { uploadArtwork } from "../../shared/Artwork";
import { EditorError } from "./EditorParts";

export type ArtworkTarget = "posterId" | "backdropId" | "stillIds";
type Point = { x: number; y: number };
type Crop = Point & { width: number; height: number };
const center = { x: 0.5, y: 0.5 };
function limit(n: number) {
  return Math.max(0, Math.min(n, 1));
}

function cropBox(
  image: HTMLImageElement,
  ratio: number,
  zoom: number,
  position: Point,
): Crop {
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

// Preview and export share the same rectangle in source pixels.
function previewStyle(image: HTMLImageElement, box: Crop) {
  return {
    width: (image.naturalWidth / box.width) * 100 + "%",
    height: (image.naturalHeight / box.height) * 100 + "%",
    left: (-box.x / box.width) * 100 + "%",
    top: (-box.y / box.height) * 100 + "%",
  };
}
async function exportCrop(image: HTMLImageElement, box: Crop) {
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
  return uploadArtwork(new File([blob], "cover.jpg", { type: blob.type }));
}

export function ArtworkCrop({
  image,
  video,
  full,
  initial,
  saving,
  onSaving,
  apply,
}: {
  image: HTMLImageElement;
  video: boolean;
  full: boolean;
  initial: ArtworkTarget;
  saving: boolean;
  onSaving: (busy: boolean) => void;
  apply: (target: ArtworkTarget, id: string) => void;
}) {
  const [target, setTarget] = useState(initial);
  const [position, pan] = useState(center);
  const [zoom, magnify] = useState(1);
  const [error, fail] = useState("");
  const drag = useRef<{ id: number; start: Point; origin: Point } | null>(null);
  const portrait = target === "posterId",
    still = target === "stillIds";
  const ratio = portrait ? 2 / 3 : 16 / 9;
  const box = still
    ? { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight }
    : cropBox(image, ratio, zoom, position);
  const style = previewStyle(image, box);
  const cardWidth = box.height * 1.5;
  function reset() {
    pan(center);
    magnify(1);
  }
  async function save() {
    if (saving) return;
    onSaving(true);
    fail("");
    try {
      const id = await exportCrop(image, box);
      apply(target, id);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      onSaving(false);
    }
  }
  return (
    <div className="crop-studio">
      <Segmented<ArtworkTarget>
        wrap
        label="图片用途"
        value={target}
        onValueChange={(v) => {
          if (saving) return;
          reset();
          fail("");
          setTarget(v);
        }}
        options={[
          { value: "backdropId", label: "横版封面" },
          { value: "posterId", label: "竖版海报" },
          ...(video
            ? [{ value: "stillIds" as const, label: "剧照", disabled: full }]
            : []),
        ]}
      />
      <div className="crop-layout">
        <div className="crop-stage">
          {still ? (
            <img src={image.src} alt="原比例剧照" />
          ) : (
            <div
              className="crop-window"
              data-portrait={portrait || undefined}
              aria-label="裁剪取景，方向键移动画面"
              role="group"
              tabIndex={0}
              style={{
                aspectRatio: ratio,
                width: "min(100%, " + ratio * 42 + "dvh)",
              }}
              onKeyDown={(e) => {
                if (saving) return;
                const delta: Record<string, Point> = {
                  ArrowLeft: { x: 1, y: 0 },
                  ArrowRight: { x: -1, y: 0 },
                  ArrowUp: { x: 0, y: 1 },
                  ArrowDown: { x: 0, y: -1 },
                };
                const step = delta[e.key];
                if (!step) return;
                e.preventDefault();
                pan((old) => ({
                  x: limit(old.x + step.x * 0.03),
                  y: limit(old.y + step.y * 0.03),
                }));
              }}
              onPointerDown={(e) => {
                if (saving || !e.isPrimary) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = {
                  id: e.pointerId,
                  start: { x: e.clientX, y: e.clientY },
                  origin: position,
                };
              }}
              onLostPointerCapture={() => {
                drag.current = null;
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (!d || d.id !== e.pointerId) return;
                const bounds = e.currentTarget.getBoundingClientRect();
                const dx = bounds.width * (image.naturalWidth / box.width - 1);
                const dy =
                  bounds.height * (image.naturalHeight / box.height - 1);
                pan({
                  x:
                    dx > 0.1
                      ? limit(d.origin.x - (e.clientX - d.start.x) / dx)
                      : 0.5,
                  y:
                    dy > 0.1
                      ? limit(d.origin.y - (e.clientY - d.start.y) / dy)
                      : 0.5,
                });
              }}
            >
              <img
                src={image.src}
                alt="裁剪预览"
                draggable={false}
                style={style}
              />
            </div>
          )}
        </div>
        <div className="crop-controls">
          <strong>
            {still
              ? "原图比例"
              : portrait
                ? "竖版海报 · 2∶3"
                : "横版封面 · 16∶9"}
          </strong>
          {still ? (
            <span>保留完整画面，追加到剧照末尾。</span>
          ) : (
            <>
              <span>缩放去除黑边，拖动或用方向键调整画面。</span>
              <label>
                缩放 {Math.round(zoom * 100)}%
                <input
                  type="range"
                  min="1"
                  max="4"
                  step="0.01"
                  value={zoom}
                  disabled={saving}
                  onChange={(e) => magnify(Number(e.target.value))}
                />
              </label>
              <Button size="sm" disabled={saving} onClick={reset}>
                重置取景
              </Button>
              {!portrait && (
                <div className="crop-card-preview">
                  <small>片库卡片 · 3∶2</small>
                  <div>
                    <img
                      src={image.src}
                      alt="片库卡片预览"
                      style={previewStyle(image, {
                        ...box,
                        width: cardWidth,
                        x: box.x + (box.width - cardWidth) / 2,
                      })}
                    />
                  </div>
                </div>
              )}
              {full && video && <small>剧照已满 100 张，暂不可追加。</small>}
            </>
          )}
        </div>
      </div>
      <EditorError error={error} />
      <div className="frame-toolbar">
        <span>采用后还需保存当前资料。</span>
        <Button variant="primary" loading={saving} onClick={save}>
          {still ? "添加到剧照" : portrait ? "设为竖版海报" : "设为横版封面"}
        </Button>
      </div>
    </div>
  );
}
