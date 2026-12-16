import { useLayoutEffect, useRef, useState } from "react";
import type { Schemas } from "@video-x/sdk-ts";
import { Button, Icon, Skeleton } from "@video-x/glass-ui";

type Series = Schemas["Franchise"];

function seriesImages(item: Series) {
  return item.coverIds?.length
    ? item.coverIds.slice(0, 3)
    : item.coverId
      ? [item.coverId]
      : [];
}

export function SeriesGrid({
  records,
  remember,
}: {
  records?: Series[];
  remember: (id: string) => void;
}) {
  if (!records)
    return (
      <div className="record-grid series-grid">
        <Skeleton rows={12} label="正在加载系列" />
      </div>
    );
  return (
    <div className="record-grid series-grid">
      {records.map((item) => {
        const name = item.name;
        return (
          <a
            key={item.id}
            id={"catalog-" + item.id}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey)
                remember(item.id);
            }}
            className="series-tile"
            href={"#series/" + item.id}
            title={name}
          >
            <SeriesCover item={item} decorative />
            <div className="record-caption">
              <h3>{name}</h3>
              <p>
                <span>{item.categoryName}</span>
                <span>{item.workCount} 部作品</span>
              </p>
            </div>
          </a>
        );
      })}
    </div>
  );
}

export function SeriesCover({
  item,
  decorative = false,
}: {
  item: Series;
  decorative?: boolean;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const images = seriesImages(item).filter((id) => !failed.includes(id));
  return (
    <div
      className="record-art montage series-cover"
      role={decorative ? undefined : "img"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : "系列封面"}
    >
      {images.length ? (
        images.map((id, index) => (
          <img
            key={id + ":" + index}
            src={"/api/art/" + id}
            alt=""
            loading={decorative ? "lazy" : "eager"}
            onError={() => setFailed((prev) => [...prev, id])}
          />
        ))
      ) : (
        <Icon name="layers" size={32} />
      )}
    </div>
  );
}

export function RecordDescription({
  text,
  noun,
}: {
  text: string | null;
  noun: "系列" | "收藏夹";
}) {
  const content = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);
  useLayoutEffect(() => {
    const node = content.current;
    if (!node || expanded) return;
    const measure = () =>
      setOverflow(node.scrollHeight > node.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [text, expanded]);
  return (
    <div className="series-description">
      <p
        id="series-description"
        aria-label={noun + "说明"}
        ref={content}
        data-expanded={expanded}
      >
        {text || noun + "说明未填写"}
      </p>
      {overflow && (
        <Button
          variant="ghost"
          aria-expanded={expanded}
          aria-controls="series-description"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "收起" : "展开"}
        </Button>
      )}
    </div>
  );
}
