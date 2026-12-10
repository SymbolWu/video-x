import { useState } from "react";
import {
  Badge,
  ChoiceChipGroup,
  DatePicker,
  Field,
  Input,
  Select,
  Textarea,
  validReleaseDate,
} from "@video-x/ui";
import type { Schemas } from "@video-x/sdk-ts";
import { Section, type FieldIssue, type Fields } from "./FilmWorkspace";
import { FilmArtwork } from "./FilmArtwork";
import {
  RelationList,
  relationLabels,
  type RelationItem,
} from "./RelationList";

const relationFields = {
  actors: "actorIds",
  directors: "directorIds",
  series: "franchiseIds",
  tags: "tagIds",
  studios: "studioIds",
} as const;

export function CommonFields({
  d,
  patch,
  categories,
  initialItems,
  legacyYear,
  variant,
  issue,
  onUploading,
}: {
  d: Fields;
  patch: (p: Partial<Fields>) => void;
  categories: Schemas["Category"][];
  initialItems: Record<string, RelationItem>;
  legacyYear?: number | null;
  variant?: "v2";
  issue?: FieldIssue | null;
  onUploading: (uploading: boolean) => void;
}) {
  const [added, remember] = useState<Record<string, RelationItem>>({});
  const items = { ...initialItems, ...added };
  function relation(kind: keyof typeof relationLabels) {
    const key = relationFields[kind];
    const ns = d.sourceNames;
    return (
      <RelationList
        kind={kind}
        categoryId={d.categoryId}
        ids={d[key] ?? []}
        items={items}
        categories={categories}
        remember={(picked) =>
          remember((old) => ({
            ...old,
            ...Object.fromEntries(picked.map((item) => [item.id, item])),
          }))
        }
        change={(ids) => patch({ [key]: ids })}
      >
        {!!ns?.[kind].length && (
          <div className="source-pending">
            <small>来源候选</small>
            {ns[kind].map((n) => (
              <button
                type="button"
                key={n}
                aria-label={"移除候选 " + n}
                onClick={() =>
                  patch({
                    sourceNames: {
                      ...ns,
                      [kind]: ns[kind].filter((x) => x !== n),
                    },
                  })
                }
              >
                {n} ×
              </button>
            ))}
          </div>
        )}
      </RelationList>
    );
  }
  const titleError = issue?.field === "title" ? issue.message : undefined;
  return (
    <>
      <Section
        variant={variant}
        tab="basic"
        badge={variant === "v2" ? <Badge>必填 2</Badge> : undefined}
      >
        <div className="editor-form editor-form-grid">
          <Field
            className="editor-span-3"
            label="作品标题"
            htmlFor="film-title"
            required
            error={titleError}
          >
            <Input
              id="film-title"
              required
              maxLength={1000}
              data-editor-field="title"
              aria-invalid={titleError ? true : undefined}
              placeholder="输入作品标题"
              value={d.title}
              onChange={(e) => patch({ title: e.target.value })}
            />
          </Field>
          <Field label="主编号 / 番号" htmlFor="film-identifier">
            <Input
              id="film-identifier"
              maxLength={160}
              placeholder="如 NSPS-194"
              value={d.identifier ?? ""}
              onChange={(e) => patch({ identifier: e.target.value || null })}
            />
          </Field>
          <DatePicker
            label="发行日期"
            required
            value={d.releaseDate ?? ""}
            legacyYear={legacyYear}
            dataField="releaseDate"
            error={issue?.field === "releaseDate" ? issue.message : undefined}
            onChange={(date) =>
              patch({
                releaseDate: date || null,
                releaseYear: validReleaseDate(date)
                  ? Number(date.slice(0, 4))
                  : (legacyYear ?? null),
              })
            }
          />
          <Field label="中文资料标记" hint="人工标记">
            <Select
              label="中文资料标记"
              value={
                d.supportsChinese == null
                  ? "unknown"
                  : String(d.supportsChinese)
              }
              options={[
                { value: "unknown", label: "未标注" },
                { value: "true", label: "支持" },
                { value: "false", label: "不支持" },
              ]}
              onValueChange={(v) =>
                patch({
                  supportsChinese: v === "unknown" ? null : v === "true",
                })
              }
            />
          </Field>
          <Field className="editor-span-3" label="简介" htmlFor="film-summary">
            <Textarea
              id="film-summary"
              rows={4}
              maxLength={50000}
              placeholder="填写故事简介；观看端详情页会显示这段内容。"
              value={d.summary ?? ""}
              onChange={(e) => patch({ summary: e.target.value || null })}
            />
          </Field>
          <Field
            className="editor-span-3"
            label="我的资料备注"
            htmlFor="film-notes"
          >
            <Textarea
              id="film-notes"
              rows={2}
              maxLength={10000}
              placeholder="记录来源、判断或待办，仅管理端可见。"
              value={d.notes ?? ""}
              onChange={(e) => patch({ notes: e.target.value || null })}
            />
          </Field>
        </div>
      </Section>

      <Section variant={variant} tab="cover">
        <FilmArtwork
          mode="cover"
          d={d}
          patch={patch}
          onUploading={onUploading}
        />
      </Section>

      <Section
        variant={variant}
        tab="stills"
        badge={<Badge>{d.stillIds?.length ?? 0} 张</Badge>}
      >
        <FilmArtwork
          mode="stills"
          d={d}
          patch={patch}
          onUploading={onUploading}
        />
      </Section>

      <Section variant={variant} tab="credits">
        <div className="editor-relations">
          {relation("actors")}
          {relation("directors")}
        </div>
      </Section>

      <Section variant={variant} tab="taxonomy">
        <div className="meta-properties">
          <div className="meta-property">
            <span className="meta-label">主分类</span>
            <ChoiceChipGroup
              className="meta-value meta-category"
              label="主分类"
              value={d.categoryId}
              items={categories.map((category) => ({
                value: category.id,
                label: category.name,
              }))}
              onValueChange={(categoryId) => patch({ categoryId })}
            />
          </div>
          {relation("series")}
          {relation("tags")}
          {relation("studios")}
        </div>
      </Section>
    </>
  );
}
