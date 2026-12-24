import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Field,
  FilePicker,
  Input,
  MediaArtwork,
  Select,
  Textarea,
} from "@video-x/glass-ui";
import { FormDialog } from "../../shared/FormDialog";
import { uploadArtwork } from "../../shared/Artwork";

type Management = Schemas["SpecialManagement"];
type Work = Schemas["SpecialWork"];

function SortWorks({
  works,
  change,
  disabled,
}: {
  works: Work[];
  change: (works: Work[]) => void;
  disabled: boolean;
}) {
  const drag = useRef<string | null>(null);
  const [over, setOver] = useState("");
  function move(from: number, to: number) {
    if (disabled || from === to || from < 0 || to < 0 || to >= works.length)
      return;
    const next = [...works];
    next.splice(to, 0, ...next.splice(from, 1));
    change(next);
  }
  return (
    <ol className="special-sort">
      {works.map((w, index) => (
        <li
          key={w.id}
          draggable={!disabled}
          data-over={over === w.id}
          onDragStart={(e) => {
            drag.current = w.id;
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", w.title);
          }}
          onDragOver={(e) => {
            if (drag.current) {
              e.preventDefault();
              setOver(w.id);
            }
          }}
          onDragEnd={() => {
            drag.current = null;
            setOver("");
          }}
          onDrop={(e) => {
            e.preventDefault();
            move(
              works.findIndex((v) => v.id === drag.current),
              index,
            );
            drag.current = null;
            setOver("");
          }}
        >
          <span>{index + 1}</span>
          <div>
            {w.title || "未命名作品"}
            <small>
              {[
                w.draft ? "待发布" : "已发布",
                w.episodeCount ? w.episodeCount + " 集" : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </div>
          <Button
            size="sm"
            variant="ghost"
            aria-label={"上移 · " + w.title}
            disabled={disabled || !index}
            onClick={() => move(index, index - 1)}
          >
            上移
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={"下移 · " + w.title}
            disabled={disabled || index === works.length - 1}
            onClick={() => move(index, index + 1)}
          >
            下移
          </Button>
        </li>
      ))}
    </ol>
  );
}

export function SpecialEditor({
  data,
  categories,
  sort,
  close,
}: {
  data: Management;
  categories: Schemas["Category"][];
  sort: boolean;
  close: () => void;
}) {
  const { record } = data;
  const client = useQueryClient();
  const [title, setTitle] = useState(record.title);
  const [description, setDescription] = useState(record.description ?? "");
  const [categoryId, setCategory] = useState(record.categoryId);
  const [coverId, setCover] = useState(record.customCoverId ?? null);
  const [works, setWorks] = useState(data.works);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<Error>();
  const locked = busy || uploading;
  const preview = coverId ?? data.automaticCoverId;
  const pictures = new Map<string, string>();
  for (const w of works)
    for (const id of w.covers) if (!pictures.has(id)) pictures.set(id, w.title);
  const changed = sort
    ? works.some((w, i) => w.id !== data.works[i]?.id)
    : title.trim() !== record.title ||
      description.trim() !== (record.description ?? "") ||
      categoryId !== record.categoryId ||
      coverId !== (record.customCoverId ?? null);
  async function upload([file]: File[]) {
    if (!file || locked) return;
    setUploading(true);
    setError(undefined);
    try {
      setCover(await uploadArtwork(file));
    } catch (e) {
      setError(e as Error);
    } finally {
      setUploading(false);
    }
  }
  async function save() {
    if (locked || !changed || !title.trim()) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await unwrap(
        api.PATCH("/api/manage/specials/{id}", {
          params: { path: { id: record.id } },
          body: {
            expectedRevision: data.revision,
            title: title.trim(),
            categoryId,
            description: description.trim() || null,
            coverId,
            ...(sort ? { workIds: works.map((w) => w.id) } : {}),
          },
        }),
      );
      client.setQueryData(["special-management", record.id], result);
      void client.invalidateQueries();
      close();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  }
  const conflict =
    error instanceof ApiError && error.code === "REVISION_CONFLICT";
  return (
    <FormDialog
      title={sort ? "调整作品排序" : "编辑特辑"}
      width={620}
      close={() => {
        if (!locked) close();
      }}
      description={
        sort
          ? "拖动作品或点击上移、下移。分集随作品一起移动，集序保持不变。"
          : undefined
      }
      footer={
        <>
          <Button disabled={locked} onClick={close}>
            取消
          </Button>
          <Button
            variant="primary"
            loading={busy}
            disabled={!changed || locked || !title.trim() || conflict}
            onClick={save}
          >
            {sort ? "保存排序" : "保存修改"}
          </Button>
        </>
      }
    >
      <div className="special-editor">
        {sort ? (
          <SortWorks works={works} change={setWorks} disabled={locked} />
        ) : (
          <>
            <Field
              label="特辑名称"
              htmlFor="special-name"
              required
              error={!title.trim() ? "请填写特辑名称" : undefined}
            >
              <Input
                id="special-name"
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={300}
                disabled={locked}
              />
            </Field>
            <Field
              label="主分类"
              htmlFor="special-category"
              hint="只修改特辑分类，保留每部作品和草稿的原分类。"
            >
              <Select
                id="special-category"
                label="主分类"
                value={categoryId}
                onValueChange={setCategory}
                disabled={locked}
                options={categories.map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
              />
            </Field>
            <Field label="简介" htmlFor="special-description">
              <Textarea
                id="special-description"
                rows={3}
                value={description}
                maxLength={2000}
                onChange={(e) => setDescription(e.target.value)}
                disabled={locked}
              />
            </Field>
            <div className="special-photo">
              <div className="special-art">
                <MediaArtwork
                  src={preview ? "/api/art/" + preview : undefined}
                  alt="封面预览"
                />
              </div>
              <div>
                <strong>{coverId ? "手动封面" : "自动封面"}</strong>
                <p>
                  {coverId
                    ? "已固定图片，调整作品顺序不会更换封面。"
                    : "优先使用已发布作品的横图，其次使用海报。"}
                </p>
                <div className="special-buttons">
                  <FilePicker
                    label={uploading ? "上传中…" : "上传图片"}
                    buttonProps={{ size: "sm" }}
                    accept="image/jpeg,image/png"
                    onFiles={upload}
                    disabled={locked}
                  />
                  {coverId && (
                    <Button
                      variant="ghost"
                      disabled={locked}
                      onClick={() => setCover(null)}
                    >
                      恢复自动
                    </Button>
                  )}
                </div>
              </div>
            </div>
            {pictures.size > 0 && (
              <details>
                <summary>从已发布作品选择封面</summary>
                <div className="special-choices">
                  {[...pictures].map(([id, name]) => (
                    <button
                      type="button"
                      key={id}
                      disabled={locked}
                      aria-pressed={coverId === id}
                      title={name}
                      onClick={() => setCover(id)}
                    >
                      <span className="special-art">
                        <MediaArtwork src={"/api/art/" + id} alt="" />
                      </span>
                      <span>{name}</span>
                    </button>
                  ))}
                </div>
              </details>
            )}
          </>
        )}
        {error && (
          <Alert
            tone="danger"
            action={
              conflict ? (
                <Button
                  onClick={() => {
                    void client.invalidateQueries({
                      queryKey: ["special-management", record.id],
                    });
                    close();
                  }}
                >
                  放弃修改并刷新
                </Button>
              ) : undefined
            }
          >
            {error.message}
          </Alert>
        )}
      </div>
    </FormDialog>
  );
}
