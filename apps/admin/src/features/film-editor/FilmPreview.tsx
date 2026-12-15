import { Card, Descriptions, Tag, Typography } from "@video-x/glass-ui";
import { MediaCard } from "@video-x/glass-ui/v2";
import type { AsideFact } from "./EditorAside";

export function FilmPreview({
  title,
  identifier,
  summary,
  poster,
  backdrop,
  year,
  category,
  tagCount,
  facts,
}: {
  title: string;
  identifier?: string | null;
  summary?: string | null;
  poster?: string | null;
  backdrop?: string | null;
  year?: number | null;
  category: string;
  tagCount: number;
  facts: AsideFact[];
}) {
  return (
    <>
      <Card
        ariaLabel="观看端预览"
        title="观看端预览"
        actions={
          <Tag tone="success" dot variant="status">
            已发布
          </Tag>
        }
      >
        <div className="editor-stack">
          <MediaCard
            title={title}
            cover={backdrop ? "/api/art/" + backdrop : undefined}
            poster={poster ? "/api/art/" + poster : undefined}
            meta={[
              identifier || "未编号",
              year,
              category,
              tagCount ? tagCount + " 个标签" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          />
          <div className="editor-preview-summary">
            <Typography muted>{summary?.trim() || "暂无简介"}</Typography>
          </div>
        </div>
      </Card>
      <Card ariaLabel="资料概况" title="资料概况">
        <Descriptions items={facts.map((f) => ({ ...f, key: f.label }))} />
      </Card>
    </>
  );
}
