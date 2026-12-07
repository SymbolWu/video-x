import { useId, useState, type ReactNode } from "react";
import { StudioIcon } from "../../shared/StudioIcon";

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
  const id = useId();
  const cover = backdrop || poster;
  return (
    <div className="editor-aside-inner">
      <section className="aside-card" aria-labelledby={id + "-cover"}>
        <header className="aside-head" id={id + "-cover"}>
          <StudioIcon name="landscape" />
          封面与剧照
        </header>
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
      </section>

      <section className="aside-card" aria-labelledby={id + "-facts"}>
        <header className="aside-head" id={id + "-facts"}>
          <StudioIcon name="film" />
          资料概况
        </header>
        <dl className="aside-facts">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
