import { Typography } from "@video-x/glass-ui";
import { MediaCard } from "@video-x/glass-ui/v2";
import type { Fields } from "./FilmWorkspace";

export function FilmPreview({
  title,
  fields,
  category,
}: {
  title: string;
  fields: Fields;
  category: string;
}) {
  const { backdropId, posterId, identifier, releaseYear, summary } = fields;
  const tagCount = fields.tagIds?.length ?? 0;
  return (
    <>
      <MediaCard
        title={title}
        cover={backdropId ? "/api/art/" + backdropId : undefined}
        poster={posterId ? "/api/art/" + posterId : undefined}
        meta={[
          identifier || "未编号",
          releaseYear,
          category,
          tagCount ? tagCount + " 个标签" : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      />
      <div className="editor-preview-summary">
        <Typography muted>{summary?.trim() || "暂无简介"}</Typography>
      </div>
    </>
  );
}
