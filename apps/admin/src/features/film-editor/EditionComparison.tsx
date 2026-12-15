import { Alert, Button, Card, Descriptions, Tag } from "@video-x/glass-ui";
import { useState } from "react";
import type { Schemas } from "@video-x/sdk-ts";

type FileFacts = {
  width?: number | null;
  height?: number | null;
  videoCodec?: string | null;
  durationMs?: number | null;
};

function duration(ms: number | null | undefined) {
  if (ms == null) return "未知";
  const seconds = Math.floor(ms / 1000);
  return [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

export function VideoFacts({ data, path }: { data: FileFacts; path?: string }) {
  return (
    <Descriptions
      items={[
        {
          key: "dimensions",
          label: "画面",
          value:
            data.width && data.height
              ? data.width + " × " + data.height
              : "未知",
        },
        { key: "duration", label: "时长", value: duration(data.durationMs) },
        { key: "codec", label: "编码", value: data.videoCodec || "未知" },
        ...(path ? [{ key: "path", label: "媒体相对路径", value: path }] : []),
      ]}
    />
  );
}
export function EditionComparison({
  previous,
  candidate,
  previewUrl,
}: {
  previous: Schemas["EditionInfo"];
  candidate: Schemas["ReplacementFileInfo"];
  previewUrl: string;
}) {
  const oldDuration = previous.durationMs ?? 0;
  const durationChanged =
    oldDuration > 0 &&
    candidate.durationMs != null &&
    Math.abs(oldDuration - candidate.durationMs) >=
      Math.max(3000, oldDuration * 0.03);
  const lowerResolution =
    !!previous.width &&
    !!previous.height &&
    !!candidate.width &&
    !!candidate.height &&
    candidate.width * candidate.height < previous.width * previous.height;
  return (
    <section className="edition-comparison" aria-label="新旧文件对照">
      <div className="edition-comparison-grid">
        <Card
          solid
          title="原文件"
          actions={previous.isDefault && <Tag>默认播放</Tag>}
        >
          <p>{previous.filename}</p>
          <VideoFacts data={previous} />
        </Card>
        <Card solid title="候选文件">
          <p>
            {candidate.volume} / {candidate.relativePath}
          </p>
          <VideoFacts data={candidate} />
        </Card>
      </div>
      {(durationChanged || lowerResolution) && (
        <Alert tone="warning">
          {durationChanged
            ? "时长差异较大，可能是不同剪辑，请先试播核对。 "
            : ""}
          {lowerResolution ? "候选文件的分辨率低于原文件。" : ""}
        </Alert>
      )}
      <CandidatePreview key={previewUrl} url={previewUrl} />
      <p className="edition-comparison-note">
        替换完成后，原文件和原版本进度会保留。新版本从头播放。
        {previous.isDefault ? "默认播放会切到新文件。" : ""}
      </p>
    </section>
  );
}

function CandidatePreview({ url }: { url: string }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  return open ? (
    <div className="edition-preview">
      <video
        aria-label="候选文件试播"
        src={url}
        controls
        preload="metadata"
        onError={() => setFailed(true)}
      />
      {failed && (
        <Alert tone="warning">浏览器无法试播此文件，请核对格式和编码。</Alert>
      )}
      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          setOpen(false);
          setFailed(false);
        }}
      >
        收起试播
      </Button>
    </div>
  ) : (
    <Button type="button" onClick={() => setOpen(true)}>
      试播候选文件
    </Button>
  );
}
