import { useState } from "react";
import type { Schemas } from "@video-x/sdk-ts";
import { Card, Tag, ChoiceCard, Select } from "@video-x/glass-ui";
import type { QueueActions } from "./QueueList";
import { Playback } from "./Playback";

export function EditionPlayback({
  media,
  profileId,
  resume = false,
  queue,
  actions,
  launch,
}: {
  media: Schemas["MediaDetail"];
  resume?: boolean;
  queue: QueueActions;
  actions?: React.ReactNode;
  launch?: { onExit: () => void; onError: (message: string) => void };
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
  const selector = (inPlayer: boolean) =>
    options.length > 1 && (
      <div
        className="version-picker"
        data-glass-material={inPlayer ? "cinema" : undefined}
      >
        <Select
          label="播放版本"
          size={inPlayer ? "md" : "lg"}
          variant={inPlayer ? "simple" : "default"}
          borderless={inPlayer}
          value={edition?.id}
          options={options}
          onValueChange={(id) => {
            setStartOnChange(inPlayer);
            choose(id);
          }}
        />
      </div>
    );
  const player = (
    <Playback
      key={edition?.id ?? media.id}
      mediaId={media.id}
      profileId={profileId}
      editionId={edition?.id}
      title={media.title}
      selector={selector(true)}
      viewingQueue={queue}
      {...launch}
      startOnChange={startOnChange}
    />
  );
  if (launch) return player;
  const spec = (item: (typeof versions)[number]) =>
    [
      item.width && item.height ? `${item.width}×${item.height}` : null,
      item.videoCodec?.toUpperCase(),
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    <>
      <aside className="detail-editions" aria-label="播放版本">
        <Card title="播放版本" compactHeader>
          <div className="detail-edition-rows">
            {versions.map((item) => (
              <ChoiceCard
                key={item.id}
                name="playback-version"
                value={item.id}
                checked={edition?.id === item.id}
                onSelect={() => {
                  setStartOnChange(false);
                  choose(item.id);
                }}
                title={item.name}
                description={spec(item) || undefined}
              />
            ))}
          </div>
          <div className="detail-edition-compact">{selector(false)}</div>
          {edition?.filename && (
            <code title={edition.filename}>{edition.filename}</code>
          )}
          {edition?.availability === "present" && (
            <Tag tone="success" dot>
              已收录
            </Tag>
          )}
        </Card>
      </aside>
      <div className="detail-play-controls">
        {player}
        {actions}
      </div>
      <div className="detail-play-tags">
        {edition?.height && (
          <Tag tone="accent">
            {edition.height === 2160 ? "4K UHD" : `${edition.height}p`}
          </Tag>
        )}
        {edition?.width && edition.height && (
          <Tag>
            {edition.width}×{edition.height}
          </Tag>
        )}
        {edition?.videoCodec && <Tag>{edition.videoCodec.toUpperCase()}</Tag>}
        {media.supportsChinese === true && <Tag tone="accent">支持中文</Tag>}
      </div>
    </>
  );
}
