import type { ReactNode } from "react";
import { Card, Descriptions, Empty } from "@video-x/glass-ui";
import { MediaArtwork } from "@video-x/glass-ui/v2";
import type { Fields } from "./FilmWorkspace";

export function EditorAside({
  title,
  badge,
  fields,
  category,
  facts,
  children,
}: {
  title: string;
  badge: ReactNode;
  fields: Fields;
  category: string;
  facts: { label: string; value: ReactNode }[];
  children: ReactNode;
}) {
  const details = [
    { label: "编号", value: fields.identifier || "—" },
    {
      label: "发行日期",
      value: fields.releaseDate || fields.releaseYear || "未填写",
    },
    { label: "主分类", value: category },
    {
      label: "中文资料",
      value:
        fields.supportsChinese == null
          ? "未标注"
          : fields.supportsChinese
            ? "支持"
            : "不支持",
    },
    ...facts,
  ];
  return (
    <Card ariaLabel={title} title={title} actions={badge}>
      <div className="editor-stack">
        {children}
        <Descriptions items={details.map((f) => ({ ...f, key: f.label }))} />
      </div>
    </Card>
  );
}

export function DraftPreview({ fields }: { fields: Fields }) {
  const { posterId: poster, backdropId: backdrop, title } = fields;
  return (
    <>
      {poster || backdrop ? (
        <div className="draft-artwork">
          <div>
            <MediaArtwork
              src={poster ? "/api/art/" + poster : undefined}
              alt="竖版海报"
            />
          </div>
          <div>
            <MediaArtwork
              src={backdrop ? "/api/art/" + backdrop : undefined}
              fallbackSrc={poster ? "/api/art/" + poster : undefined}
              alt={backdrop ? "横版封面" : "暂用的竖版海报"}
              fit="contain"
            />
          </div>
        </div>
      ) : (
        <Empty title="尚未设置封面" />
      )}
      <strong className="draft-preview-title">{title || "未命名草稿"}</strong>
    </>
  );
}
