import { useState } from "react";
import type { Schemas } from "@video-x/sdk-ts";
import { Select } from "@video-x/ui";
import { Playback } from "./Playback";

export function EditionPlayback({
  media,
  profileId,
  resume = false,
}: {
  media: Schemas["MediaDetail"];
  resume?: boolean;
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
        resolution && v.name !== resolution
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
  return (
    <div className="edition-playback">
      {selector()}
      <Playback
        key={edition?.id ?? media.id}
        mediaId={media.id}
        profileId={profileId}
        editionId={edition?.id}
        title={media.title}
        selector={selector}
        startOnChange={startOnChange}
      />
    </div>
  );
}
