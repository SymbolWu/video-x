import { useState, type ReactNode } from "react";
import {
  Button,
  DatePicker,
  Field,
  Input,
  Segmented,
  Select,
  Textarea,
} from "@video-x/glass-ui";
import {
  normalizeReleaseDate,
  validReleaseDate,
} from "@video-x/contracts/release-date";
import type { Schemas } from "@video-x/sdk-ts";
import type { FieldIssue, Fields } from "./FilmWorkspace";
import type { FrameOption } from "./FramePicker";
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

export function useCommonSections({
  d,
  patch,
  categories,
  initialItems,
  legacyYear,
  draft = false,
  generateNumber,
  fileDateHint,
  issue,
  onUploading,
  sources,
}: {
  d: Fields;
  patch: (p: Partial<Fields>) => void;
  categories: Schemas["Category"][];
  initialItems: Record<string, RelationItem>;
  draft?: boolean;
  generateNumber?: () => void;
  fileDateHint?: (apply: (date: string) => void) => ReactNode;
  legacyYear?: number | null;
  issue?: FieldIssue | null;
  onUploading: (uploading: boolean) => void;
  sources: FrameOption[];
}) {
  const [added, remember] = useState<Record<string, RelationItem>>({});
  const items = { ...initialItems, ...added };
  function relation(kind: keyof typeof relationLabels) {
    const key = relationFields[kind];
    const source = d.sourceNames;
    return (
      <RelationList
        kind={kind}
        draft={draft}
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
        change={(ids, names) =>
          patch({
            [key]: ids,
            ...(source &&
              names !== undefined && {
                sourceNames: { ...source, [kind]: names },
              }),
          })
        }
        candidates={
          source?.[kind].length
            ? {
                names: source[kind],
                remove: (name) =>
                  patch({
                    sourceNames: {
                      ...source,
                      [kind]: source[kind].filter((item) => item !== name),
                    },
                  }),
              }
            : undefined
        }
      />
    );
  }
  const titleError = issue?.field === "title" ? issue.message : undefined;
  const identifierError =
    issue?.field === "identifier" ? issue.message : undefined;
  const dateError = issue?.field === "releaseDate" ? issue.message : undefined;
  function changeDate(date: string) {
    patch({
      releaseDate: date || null,
      releaseYear: validReleaseDate(date)
        ? Number(date.slice(0, 4))
        : (legacyYear ?? null),
    });
  }
  const dateHint = fileDateHint?.(changeDate);
  const sections = {
    basic: (
      <div className="editor-form-grid">
        <Field
          label="作品标题"
          htmlFor="film-title"
          required
          error={titleError}
        >
          <Input
            id="film-title"
            required
            maxLength={1000}
            aria-describedby={titleError ? "film-title-description" : undefined}
            aria-invalid={titleError ? true : undefined}
            placeholder="输入作品标题"
            value={d.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </Field>
        <Field
          label="主编号 / 番号"
          htmlFor="film-identifier"
          required
          error={identifierError}
          hint={
            generateNumber && !d.identifier?.trim() ? (
              <Button size="sm" variant="link" onClick={generateNumber}>
                生成本地编号
              </Button>
            ) : undefined
          }
        >
          <Input
            id="film-identifier"
            required
            aria-describedby={
              identifierError ? "film-identifier-description" : undefined
            }
            aria-invalid={identifierError ? true : undefined}
            maxLength={160}
            placeholder="如 NSPS-194"
            value={d.identifier ?? ""}
            onChange={(e) => patch({ identifier: e.target.value || null })}
          />
        </Field>
        <Field
          label="发行日期"
          htmlFor="film-release-date"
          error={dateError}
          hint={
            legacyYear && !d.releaseDate ? (
              <>
                原记录仅有 {legacyYear} 年，留空将保留年份。{dateHint}
              </>
            ) : (
              dateHint
            )
          }
        >
          <DatePicker
            id="film-release-date"
            label="发行日期"
            value={d.releaseDate ?? ""}
            invalid={!!dateError}
            defaultPickerValue={legacyYear ? legacyYear + "-01-01" : undefined}
            onValueChange={changeDate}
            onTextChange={changeDate}
            onTextBlur={(text) => {
              const date = normalizeReleaseDate(text);
              if (date !== text) changeDate(date);
            }}
          />
        </Field>
        <Field label="中文资料标记" htmlFor="film-chinese" hint="人工标记">
          <Select
            id="film-chinese"
            label="中文资料标记"
            value={
              d.supportsChinese == null ? "unknown" : String(d.supportsChinese)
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
        <Field label="简介" htmlFor="film-summary">
          <Textarea
            id="film-summary"
            rows={4}
            maxLength={50000}
            placeholder="填写故事简介；观看端详情页会显示这段内容。"
            value={d.summary ?? ""}
            onChange={(e) => patch({ summary: e.target.value || null })}
          />
        </Field>
        <Field label="我的资料备注" htmlFor="film-notes">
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
    ),
    cover: (
      <FilmArtwork
        sources={sources}
        mode="cover"
        d={d}
        patch={patch}
        onUploading={onUploading}
      />
    ),
    stills: (
      <FilmArtwork
        mode="stills"
        sources={sources}
        d={d}
        patch={patch}
        onUploading={onUploading}
      />
    ),
    credits: (
      <div className="editor-relations">
        {relation("actors")}
        {relation("directors")}
      </div>
    ),
    taxonomy: (
      <div className="meta-properties">
        <div className="meta-property">
          <span className="meta-label">主分类</span>
          <Segmented
            label="主分类"
            wrap
            value={d.categoryId}
            options={categories.map((category) => ({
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
    ),
  };
  return { sections, items };
}
