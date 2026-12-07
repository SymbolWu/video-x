import { useState, type CSSProperties } from "react";
import type { Schemas } from "@video-x/sdk-ts";
import { Select } from "@video-x/ui";
import type { QueueActions } from "./QueueList";
import { Playback } from "./Playback";

export function EditionPlayback({
  media,
  profileId,
  resume = false,
  queue,
  actions,
}: {
  media: Schemas["MediaDetail"];
  resume?: boolean;
  queue: QueueActions;
  actions?: React.ReactNode;
  profileId: string;
}) {
  const versions = media.editions ?? [];
  const [picked, choose] = useState<string>();
  const edition =
    versions.find((v) => v.id === picked) ??
    versions.find((v) => v.id === media.resumeEditionId) ??
    versions.find((v) => v.isDefault) ??
    versions[0];
  const [startOnChange, setStartOnChange] = useState(resume);
  const options = versions.map((v) => {
    const resolution =
      v.height === 2160 ? "4K" : v.height ? v.height + "p" : "";
    return {
      value: v.id,
      label:
        resolution && !v.name.includes(resolution) && !v.name.includes("4K")
          ? v.name + " · " + resolution
          : v.name,
    };
  });
  const selector = (container?: HTMLElement) =>
    options.length > 1 && (
      <div className="version-picker">
        <span>播放版本</span>
        <Select
          label="播放版本"
          size="lg"
          value={edition?.id}
          options={options}
          portalContainer={container}
          onValueChange={(id) => {
            setStartOnChange(Boolean(container));
            choose(id);
          }}
        />
      </div>
    );
  const spec = (item: (typeof versions)[number]) =>
    [
      item.width && item.height ? `${item.width}×${item.height}` : null,
      item.videoCodec?.toUpperCase(),
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    <>
      <aside
        className="detail-editions"
        aria-label="播放版本"
        style={
          media.backdropId
            ? ({
                "--edition-cover": `url(/api/art/${media.backdropId})`,
              } as CSSProperties)
            : undefined
        }
      >
        <h3>播放版本</h3>
        <div className="detail-edition-rows">
          {versions.map((item) => (
            <button
              key={item.id}
              aria-pressed={edition?.id === item.id}
              onClick={() => {
                setStartOnChange(false);
                choose(item.id);
              }}
            >
              <i aria-hidden="true" />
              <span>
                <strong>{item.name}</strong>
                {spec(item) && <small>{spec(item)}</small>}
              </span>
            </button>
          ))}
        </div>
        <div className="detail-edition-compact">{selector()}</div>
        {edition?.filename && (
          <code title={edition.filename}>{edition.filename}</code>
        )}
        {edition?.availability === "present" && (
          <span className="detail-edition-state">
            <i aria-hidden="true" /> 已收录
          </span>
        )}
      </aside>
      <div className="detail-play-controls">
        <Playback
          key={edition?.id ?? media.id}
          mediaId={media.id}
          profileId={profileId}
          editionId={edition?.id}
          title={media.title}
          selector={selector}
          viewingQueue={queue}
          startOnChange={startOnChange}
        />
        {actions}
      </div>
      <div className="detail-play-tags">
        {edition?.height && (
          <span className="tag">
            {edition.height === 2160 ? "4K UHD" : `${edition.height}p`}
          </span>
        )}
        {edition?.width && edition.height && (
          <span>
            {edition.width}×{edition.height}
          </span>
        )}
        {edition?.videoCodec && <span>{edition.videoCodec.toUpperCase()}</span>}
        {media.supportsChinese === true && (
          <span className="ice">支持中文</span>
        )}
      </div>
    </>
  );
}
