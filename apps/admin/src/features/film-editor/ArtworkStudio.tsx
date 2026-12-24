import { useState } from "react";
import { Button, Modal } from "@video-x/glass-ui";
import { ArtworkCrop, type ArtworkTarget } from "./ArtworkCrop";
import { FramePicker, type FrameOption } from "./FramePicker";
import { EditorError } from "./EditorParts";
import type { Fields } from "./FilmWorkspace";
import "./artwork-studio.css";

export function ArtworkStudio({
  sources,
  video,
  d,
  patch,
  close,
  onUploading,
  limit,
}: {
  sources: FrameOption[];
  video: boolean;
  d: Fields;
  patch: (p: Partial<Fields>) => void;
  close: () => void;
  onUploading: (busy: boolean) => void;
  limit: number;
}) {
  const [image, select] = useState<HTMLImageElement>();
  const [error, fail] = useState("");
  const [loading, load] = useState(false);
  const [saving, save] = useState(false);
  const stills = d.stillIds ?? [];
  async function choose(src: string) {
    if (loading) return;
    load(true);
    fail("");
    try {
      const img = new Image();
      img.src = src;
      await img.decode();
      select(img);
    } catch {
      fail("无法读取图片，请重试或选择其他画面。");
    } finally {
      load(false);
    }
  }
  function apply(target: ArtworkTarget, id: string) {
    if (target === "stillIds") {
      if (stills.includes(id)) throw Error("剧照中已有这张图片。");
      if (stills.length >= limit) throw Error("剧照已满，请先移除部分图片。");
      patch({ stillIds: [...stills, id] });
    } else patch({ [target]: id });
    close();
  }
  return (
    <Modal
      open
      className="artwork-studio"
      width={900}
      title={image ? "调整画面" : video ? "从视频制作封面" : "从剧照选择"}
      onClose={() => {
        if (!saving) close();
      }}
      footer={
        <div className="frame-toolbar">
          {image && (
            <Button disabled={saving} onClick={() => select(undefined)}>
              重新选图
            </Button>
          )}
          <Button variant="ghost" disabled={saving} onClick={close}>
            取消
          </Button>
        </div>
      }
    >
      <div hidden={!!image}>
        {video ? (
          <FramePicker sources={sources} choose={choose} />
        ) : (
          <div className="frame-grid">
            {stills.map((id, i) => (
              <button
                type="button"
                key={id}
                onClick={() => choose("/api/art/" + id)}
              >
                <img
                  loading="lazy"
                  src={"/api/art/" + id}
                  alt={"选择剧照 " + (i + 1)}
                />
              </button>
            ))}
          </div>
        )}
        {loading && <span role="status">正在读取原图…</span>}
        <EditorError error={error} />
      </div>
      {image && (
        <ArtworkCrop
          image={image}
          video={video}
          full={stills.length >= limit}
          initial={d.backdropId && !d.posterId ? "posterId" : "backdropId"}
          saving={saving}
          onSaving={(value) => {
            save(value);
            onUploading(value);
          }}
          apply={apply}
        />
      )}
    </Modal>
  );
}
