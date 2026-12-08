import { useState, type ReactNode } from "react";
import { DescriptionList } from "@video-x/ui";
import { StudioIcon } from "../../shared/StudioIcon";
import { EditorSideCard } from "./EditorParts";

export type AsideFact = { label: string; value: ReactNode };

function Art({
  id,
  alt,
  fallback,
}: {
  id?: string | null;
  alt: string;
  fallback: ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  if (!id || failed) return <>{fallback}</>;
  return (
    <img
      src={"/api/art/" + id}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export function EditorAside({
  poster,
  backdrop,
  facts,
}: {
  poster?: string | null;
  backdrop?: string | null;
  facts: AsideFact[];
}) {
  const cover = backdrop || poster;
  return (
    <div className="editor-aside-inner">
      <EditorSideCard
        className="aside-card"
        ariaLabel="封面与剧照"
        title="封面与剧照"
        icon="landscape"
      >
        <div className="aside-cover-art">
          <Art
            key={cover ?? "empty"}
            id={cover}
            alt="横版封面"
            fallback={
              <span className="aside-art-empty">
                <StudioIcon name="landscape" />
                未设置封面
              </span>
            }
          />
        </div>
        <div className="aside-cover-row">
          <div className="aside-poster">
            <Art
              key={poster ?? "empty"}
              id={poster}
              alt="竖版海报"
              fallback={<span>无海报</span>}
            />
          </div>
          <div className="aside-cover-meta">
            <span>竖版海报</span>
            <small>2∶3 海报卡片</small>
          </div>
        </div>
      </EditorSideCard>

      <EditorSideCard
        className="aside-card"
        ariaLabel="资料概况"
        title="资料概况"
        icon="film"
      >
        <DescriptionList
          divided
          items={facts.map((fact) => ({
            term: fact.label,
            description: fact.value,
          }))}
        />
      </EditorSideCard>
    </div>
  );
}
