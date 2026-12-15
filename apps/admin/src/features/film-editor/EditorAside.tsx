import type { ReactNode } from "react";
import { Card, Descriptions } from "@video-x/glass-ui";
import { MediaArtwork } from "@video-x/glass-ui/v2";

export type AsideFact = { label: string; value: ReactNode };

export function EditorAside({
  poster,
  backdrop,
  facts,
}: {
  poster?: string | null;
  backdrop?: string | null;
  facts: AsideFact[];
}) {
  const portrait = poster ? "/api/art/" + poster : undefined;
  return (
    <>
      <Card ariaLabel="封面与剧照" title="封面与剧照">
        <div className="editor-stack">
          <div className="aside-cover-art">
            <MediaArtwork
              src={backdrop ? "/api/art/" + backdrop : undefined}
              fallbackSrc={portrait}
              alt="横版封面"
            />
          </div>
          <div className="editor-options">
            {poster && (
              <div className="editor-head-art">
                <MediaArtwork src={portrait} alt="竖版海报" />
              </div>
            )}
            {poster ? "竖版海报 · 2∶3 海报卡片" : "无海报"}
          </div>
        </div>
      </Card>
      <Card ariaLabel="资料概况" title="资料概况">
        <Descriptions items={facts.map((f) => ({ ...f, key: f.label }))} />
      </Card>
    </>
  );
}
