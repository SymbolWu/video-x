import { useState } from "react";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Button, Modal } from "@video-x/glass-ui";
import { batchBlocker, type Row } from "../intake/queueModel";
import { draftFileDate, type DraftFileDate } from "./draftFileDate";
import { checkFields, type FieldIssue, type Fields } from "./FilmWorkspace";
import { useCommonSections } from "./CommonFields";

export function useDraftForm({
  baseline,
  categories,
  busy,
  fail,
  onChange,
  onUploading,
}: {
  baseline: Row;
  categories: Schemas["Category"][];
  busy: boolean;
  fail: (message: string) => void;
  onChange?: () => void;
  onUploading?: (uploading: boolean) => void;
}) {
  const [issue, setIssue] = useState<FieldIssue | null>(null),
    [generating, setGenerating] = useState(false),
    [generated, setGenerated] = useState<string>(),
    [readingDate, setReadingDate] = useState(false),
    [fileDate, setFileDate] = useState<DraftFileDate>(),
    [d, set] = useState<Fields>(baseline.fields);

  const dirty = JSON.stringify(d) !== JSON.stringify(baseline.fields);
  const locked = busy || readingDate || generating;
  function reset(fields: Fields) {
    setGenerated(undefined);
    setFileDate(undefined);
    setIssue(null);
    set(fields);
  }
  function saveChanges() {
    const params = { path: { id: baseline.id } };
    return unwrap(
      api.PUT("/api/imports/{id}", {
        params,
        body: {
          fields: d,
          expectedRevision: baseline.revision,
          generatedIdentifier:
            generated === d.identifier?.trim() ? generated : undefined,
        },
      }),
    );
  }
  async function generateIdentifier() {
    if (locked || batchBlocker(baseline)) return;
    setGenerating(true);
    fail("");
    try {
      const { identifier } = await unwrap(
        api.POST("/api/imports/{id}/local-identifier/preview", {
          params: { path: { id: baseline.id } },
          body: { expectedRevision: baseline.revision },
        }),
      );
      setGenerated(identifier);
      set((old) => ({ ...old, identifier }));
      setIssue((prev) => (prev?.field === "identifier" ? null : prev));
      onChange?.();
    } catch (err) {
      fail((err as Error).message);
    } finally {
      setGenerating(false);
    }
  }
  function requestNumber() {
    const current = d.identifier?.trim();
    if (!current) return void generateIdentifier();
    Modal.confirm({
      title: "替换当前编号？",
      content: "将用新的 VX 本地编号替换「" + current + "」。保存草稿后生效。",
      cancelText: "保留原编号",
      okText: "生成新编号",
      onOk: () => void generateIdentifier(),
    });
  }
  async function applyFileDate(apply: (date: string) => void) {
    if (locked || d.releaseDate) return;
    setReadingDate(true);
    fail("");
    try {
      const { date, source } = await draftFileDate(baseline);
      apply(date);
      setFileDate({ date, source });
    } catch (err) {
      fail((err as Error).message);
    } finally {
      setReadingDate(false);
    }
  }
  function validate(reviewing = false) {
    const invalid = checkFields(d, reviewing ? undefined : baseline.fields);
    if (invalid) {
      setIssue(invalid);
      return false;
    }
    setIssue(null);
    return true;
  }
  const items = Object.fromEntries(
    [
      [baseline.fields.actorIds, baseline.actors],
      [baseline.fields.directorIds ?? [], baseline.directors ?? []],
      [baseline.fields.franchiseIds, baseline.series],
    ].flatMap(([ids, labels]) =>
      (ids ?? []).map((id, i) => [id, { id, name: labels?.[i] ?? "" }]),
    ),
  );
  const { sections: common, items: relations } = useCommonSections({
    d,
    categories,
    draft: true,
    fileDateHint: (apply) => {
      if (baseline.publishedMediaId || baseline.availability === "unbound")
        return null;
      if (d.releaseDate)
        return d.releaseDate === fileDate?.date
          ? fileDate.source === "folder"
            ? "已填入文件加入当前文件夹的日期。"
            : "未读到文件夹添加日期，已填入平台首次扫描日期。"
          : null;
      return (
        <Button
          size="sm"
          variant="link"
          loading={readingDate}
          onClick={() => void applyFileDate(apply)}
        >
          使用文件添加日期
        </Button>
      );
    },
    identifierHint:
      !baseline.publishedMediaId && !baseline.editionTarget ? (
        <Button
          size="sm"
          variant="link"
          onClick={requestNumber}
          loading={generating}
          disabled={locked || !!batchBlocker(baseline)}
        >
          生成编号
        </Button>
      ) : undefined,
    sources:
      baseline.availability === "unbound" || baseline.publishedMediaId
        ? []
        : [
            {
              label: baseline.relativePath,
              source: {
                kind: "draft",
                id: baseline.id,
                revision: baseline.revision,
                part: 1,
              },
            },
          ],
    initialItems: items,
    issue,
    onUploading: onUploading ?? (() => {}),
    legacyYear: !baseline.fields.releaseDate
      ? baseline.fields.releaseYear
      : null,
    patch: (p) => {
      if ("releaseDate" in p) setFileDate(undefined);
      if ("identifier" in p) setGenerated(undefined);
      fail("");
      onChange?.();
      setIssue((previous) =>
        previous &&
        (previous.field in p ||
          (previous.field === "franchiseIds" &&
            p.sourceNames &&
            p.sourceNames.series.length <= 1) ||
          (previous.field === "studioIds" &&
            p.sourceNames &&
            p.sourceNames.studios.length <= 1))
          ? null
          : previous,
      );
      set((old) => ({ ...old, ...p }));
    },
  });

  return {
    d,
    set,
    reset,
    dirty,
    locked,
    generating,
    readingDate,
    issue,
    validate,
    saveChanges,
    common,
    relations,
  };
}
