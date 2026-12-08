import { Badge, Card, Chip, DescriptionList } from "@video-x/ui";
import { StudioIcon } from "../../shared/StudioIcon";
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
  published,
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
  published: boolean;
}) {
  return (
    <div className="v2-preview-inner">
      <Card
        className="v2-preview-card"
        ariaLabel="观看端预览"
        title={
          <>
            <StudioIcon name="film" />
            <span>观看端预览</span>
          </>
        }
      >
        <div className="v2-preview-art">
          {backdrop ? (
            <img src={"/api/art/" + backdrop} alt="" loading="lazy" />
          ) : poster ? (
            <img src={"/api/art/" + poster} alt="" loading="lazy" />
          ) : (
            <span className="v2-preview-art-empty">
              <StudioIcon name="landscape" />
              暂无封面
            </span>
          )}
          <span className="v2-preview-art-shade" aria-hidden="true" />
          <div className="v2-preview-art-copy">
            <strong>{title || "未命名影片"}</strong>
            <span>
              {[identifier || "未编号", year || null, category]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
        </div>
        <div className="v2-preview-meta">
          <Badge tone={published ? "success" : "neutral"} dot={published}>
            {published ? "已发布" : "草稿"}
          </Badge>
          {tagCount > 0 && <Chip tone="neutral">{tagCount} 个标签</Chip>}
        </div>
        <p className="v2-preview-summary">
          {summary?.trim() || "暂无简介。填写后会实时出现在观看端详情。"}
        </p>
      </Card>
      <Card
        className="v2-facts-card"
        ariaLabel="资料概况"
        title={
          <>
            <StudioIcon name="info" />
            <span>资料概况</span>
          </>
        }
      >
        <DescriptionList
          divided
          items={facts.map((fact) => ({
            term: fact.label,
            description: fact.value,
          }))}
        />
      </Card>
    </div>
  );
}
