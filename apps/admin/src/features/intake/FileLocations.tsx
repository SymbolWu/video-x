import type { ReactNode } from "react";
import { Descriptions, Icon } from "@video-x/glass-ui";
import "./file-locations.css";

export function FileLocations({
  source,
  target,
  sourceLabel = "视频文件",
}: {
  source: ReactNode;
  target?: ReactNode;
  sourceLabel?: string;
}) {
  return (
    <div className="intake-file-locations">
      <Descriptions
        items={[
          {
            key: "file",
            label: (
              <span>
                <Icon name="film" size={16} />
                {sourceLabel}
              </span>
            ),
            value: source,
          },
          ...(target == null
            ? []
            : [
                {
                  key: "target",
                  label: (
                    <span>
                      <Icon name="folder" size={16} />
                      整理目标
                    </span>
                  ),
                  value: target,
                },
              ]),
        ]}
      />
    </div>
  );
}
