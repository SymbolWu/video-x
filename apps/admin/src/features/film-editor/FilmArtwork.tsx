import { useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Badge,
  Button,
  ErrorNotice,
  Field,
  Icon,
  IconButton,
  Input,
  Modal,
  SectionHeader,
  useSortable,
} from "@video-x/ui";
import { uploadArtwork } from "../../shared/Artwork";
import { StudioIcon } from "../../shared/StudioIcon";
import { moveItem } from "./moveItem";
import { useSectionActions } from "./EditorParts";
import type { Fields } from "./FilmWorkspace";
import "./film-artwork.css";

type CoverKey = "posterId" | "backdropId";
type Target = CoverKey | "stillIds";
const coverTypes: {
  key: CoverKey;
  title: string;
  ratio: string;
  use: string;
}[] = [
  { key: "posterId", title: "竖版海报", ratio: "2∶3", use: "用于海报卡片" },
  {
    key: "backdropId",
    title: "横版封面",
    ratio: "16∶9",
    use: "用于横图卡片和影片详情",
  },
];
const stillLimit = 100;

function ArtworkImage({ id, label }: { id: string; label: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span className="editor-image-empty">图片读取失败</span>
  ) : (
    <img
      src={"/api/art/" + id}
      alt={label}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

function CoverImage({ id, label }: { id: string; label: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span className="editor-image-empty">图片读取失败</span>
  ) : (
    <>
      <span
        className="editor-cover-fill"
        style={{ backgroundImage: "url(/api/art/" + id + ")" }}
        aria-hidden="true"
      />
      <img
        src={"/api/art/" + id}
        alt={label}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    </>
  );
}

function PositionDialog({
  current,
  total,
  close,
  move,
}: {
  current: number;
  total: number;
  close: () => void;
  move: (position: number) => void;
}) {
  const [value, setValue] = useState(String(current + 1));
  const next = Number(value);
  const valid =
    Number.isInteger(next) && next > 0 && next <= total && next !== current + 1;
  return (
    <Modal title="调整剧照位置" close={close}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) move(next - 1);
        }}
      >
        <Field
          label="移动到第几位"
          htmlFor="still-position"
          hint={"位置范围 1 至 " + total + "。"}
        >
          <Input
            id="still-position"
            type="number"
            min={1}
            max={total}
            value={value}
            autoFocus
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setValue(event.target.value)}
          />
        </Field>
        <div className="actions">
          <Button variant="ghost" onClick={close}>
            取消
          </Button>
          <Button type="submit" variant="primary" disabled={!valid}>
            移动
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function FilmArtwork({
  mode,
  d,
  patch,
  variant,
  onUploading,
}: {
  mode: "封面" | "剧照";
  d: Fields;
  variant?: "v2";
  patch: (p: Partial<Fields>) => void;
  onUploading: (uploading: boolean) => void;
}) {
  const imageInput = useRef<HTMLInputElement>(null);
  const coverPickerId = useId();
  const target = useRef<Target>("posterId");
  const [error, setError] = useState("");
  const [ordering, setOrdering] = useState(false);
  const [preview, setPreview] = useState<CoverKey | number>();
  const [removeCover, setRemoveCover] = useState<CoverKey>();
  const [position, setPosition] = useState<number>();
  const stills = d.stillIds ?? [];
  const actionsSlot = useSectionActions();
  const actionsInHeader = variant === "v2" && actionsSlot;

  function choose(key: Target) {
    target.current = key;
    if (imageInput.current) {
      imageInput.current.multiple = key === "stillIds";
      imageInput.current.click();
    }
  }
  async function upload(files: File[]) {
    if (!files.length) return;
    const current = target.current;
    const remaining = current === "stillIds" ? stillLimit - stills.length : 1;
    if (files.length > remaining) {
      setError("最多保留 " + stillLimit + " 张剧照，请减少本次选择的图片。");
      return;
    }
    setError("");
    onUploading(true);
    const ids: string[] = [];
    const failures: string[] = [];
    try {
      for (const file of files) {
        try {
          ids.push(await uploadArtwork(file));
        } catch (err) {
          failures.push(file.name + "：" + (err as Error).message);
        }
      }
      if (ids.length) {
        if (current === "stillIds")
          patch({ stillIds: [...new Set([...stills, ...ids])] });
        else patch({ [current]: ids[0] });
      }
      setError(failures.join("；"));
    } finally {
      onUploading(false);
    }
  }

  const selectFile = (
    <input
      ref={imageInput}
      type="file"
      accept="image/jpeg,image/png"
      hidden
      onChange={(event) => {
        const files = Array.from(event.currentTarget.files ?? []);
        event.currentTarget.value = "";
        void upload(files);
      }}
    />
  );
  function move(from: number, to: number) {
    patch({ stillIds: moveItem(stills, from, to) });
  }
  const sortable = useSortable({ onReorder: move });
  function emptyImage(content: ReactNode) {
    return (
      <div className="editor-image-empty">
        <StudioIcon name="landscape" />
        {content}
      </div>
    );
  }

  const stillActions = (
    <div className="editor-inline-actions editor-still-actions">
      <Badge tone="neutral">{stills.length} 张</Badge>
      {stills.length > 1 && <span className="editor-sort-hint">拖动排序</span>}
      {stills.length > 0 && (
        <Button
          size="sm"
          variant="secondary"
          aria-pressed={ordering}
          onClick={() => setOrdering(!ordering)}
        >
          {ordering ? "完成整理" : "调整顺序"}
        </Button>
      )}
      <Button
        size="sm"
        variant="primary"
        icon={<Icon name="plus" size={14} />}
        disabled={stills.length >= stillLimit}
        onClick={() => choose("stillIds")}
      >
        添加剧照
      </Button>
    </div>
  );

  const currentCover = coverTypes.find((type) => type.key === preview);
  const pendingRemoval = coverTypes.find((type) => type.key === removeCover);
  const currentImage =
    typeof preview === "number"
      ? stills[preview]
      : currentCover && d[currentCover.key];
  const title =
    currentCover?.title ??
    (typeof preview === "number"
      ? "剧照 · " + (preview + 1) + " / " + stills.length
      : "");
  return (
    <>
      {selectFile}
      <ErrorNotice error={error} />
      {mode === "封面" ? (
        <div className="cover-studio">
          <div
            className="cover-grid"
            data-empty={(!d.posterId && !d.backdropId) || undefined}
          >
            {coverTypes.map(({ key, title, ratio, use }) => {
              const artwork = d[key];
              const poster = key === "posterId";
              const image = artwork ?? (poster ? null : d.posterId);
              const isFallback = !artwork && !!image;
              return (
                <section className="cover-asset" key={key} aria-label={title}>
                  <header className="cover-meta">
                    <h3 className="cover-title">{title}</h3>
                    <Badge>{ratio} 预览</Badge>
                    <p className="cover-use">{use}</p>
                  </header>
                  <div
                    className="cover-media"
                    data-portrait={poster || undefined}
                    data-empty={!image || undefined}
                  >
                    {image ? (
                      <>
                        <CoverImage
                          key={image}
                          id={image}
                          label={isFallback ? "暂用的竖版海报" : title}
                        />
                        {isFallback && (
                          <span className="cover-badge">
                            未设置横图，暂用竖版海报
                          </span>
                        )}
                      </>
                    ) : (
                      emptyImage("未设置")
                    )}
                  </div>
                  <footer className="cover-actions">
                    {artwork && (
                      <>
                        <Button
                          size="sm"
                          variant="danger"
                          aria-label={"移除" + title}
                          onClick={() => setRemoveCover(key)}
                        >
                          移除
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={"预览" + title}
                          onClick={() => setPreview(key)}
                        >
                          预览
                        </Button>
                      </>
                    )}
                    <Button
                      id={coverPickerId + key}
                      size="sm"
                      variant="secondary"
                      aria-label={(artwork ? "替换" : "选择") + title}
                      onClick={() => choose(key)}
                    >
                      {artwork ? "替换" : "选择图片"}
                    </Button>
                  </footer>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          {actionsInHeader ? (
            createPortal(stillActions, actionsSlot)
          ) : (
            <SectionHeader
              title="剧照列表"
              count={stills.length}
              action={stillActions}
            />
          )}
          {stills.length ? (
            <ol className="editor-still-grid">
              {stills.map((id, index) => (
                <li key={id} {...sortable.getItemProps(index)}>
                  <span
                    className="editor-still-drag"
                    title="拖动排序"
                    aria-hidden="true"
                  >
                    ⠿
                  </span>
                  <Button
                    className="editor-still-preview"
                    variant="ghost"
                    aria-label={"预览第 " + (index + 1) + " 张剧照"}
                    onClick={() => setPreview(index)}
                  >
                    <ArtworkImage id={id} label="" />
                  </Button>
                  {ordering && (
                    <div className="editor-still-order">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={"调整第 " + (index + 1) + " 张剧照的位置"}
                        onClick={() => setPosition(index)}
                      >
                        第 {index + 1} 位
                      </Button>
                      <div className="editor-inline-actions">
                        <IconButton
                          size="sm"
                          label={"前移第 " + (index + 1) + " 张剧照"}
                          icon={<Icon name="arrow" size={14} />}
                          disabled={!index}
                          onClick={() => move(index, index - 1)}
                        />
                        <IconButton
                          size="sm"
                          label={"后移第 " + (index + 1) + " 张剧照"}
                          icon={<Icon name="arrowRight" size={14} />}
                          disabled={index === stills.length - 1}
                          onClick={() => move(index, index + 1)}
                        />
                        <IconButton
                          size="sm"
                          label={"移除第 " + (index + 1) + " 张剧照"}
                          icon={<Icon name="close" size={14} />}
                          onClick={() =>
                            patch({
                              stillIds: stills.filter((item) => item !== id),
                            })
                          }
                        />
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            emptyImage("还没有剧照")
          )}
        </>
      )}
      {pendingRemoval && (
        <Modal
          className="cover-remove-dialog"
          title={"移除" + pendingRemoval.title + "？"}
          close={() => setRemoveCover(undefined)}
        >
          <p>保存后生效，原图片素材会保留。</p>
          <div className="actions">
            <Button
              variant="ghost"
              autoFocus
              onClick={() => setRemoveCover(undefined)}
            >
              取消
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                const { key } = pendingRemoval;
                patch({ [key]: null });
                setRemoveCover(undefined);
                requestAnimationFrame(() => {
                  document.getElementById(coverPickerId + key)?.focus();
                });
              }}
            >
              确认移除
            </Button>
          </div>
        </Modal>
      )}
      {currentImage && (
        <Modal title={title} close={() => setPreview(undefined)}>
          <div
            className="film-image-preview"
            data-portrait={currentCover?.key === "posterId" || undefined}
          >
            <ArtworkImage key={currentImage} id={currentImage} label={title} />
          </div>
          {typeof preview === "number" && (
            <div className="actions editor-preview-actions">
              <Button
                variant="secondary"
                disabled={preview === 0}
                onClick={() => setPreview(preview - 1)}
              >
                上一张
              </Button>
              <Button
                variant="secondary"
                disabled={preview === stills.length - 1}
                onClick={() => setPreview(preview + 1)}
              >
                下一张
              </Button>
            </div>
          )}
        </Modal>
      )}
      {position !== undefined && (
        <PositionDialog
          current={position}
          total={stills.length}
          close={() => setPosition(undefined)}
          move={(next) => {
            move(position, next);
            setPosition(undefined);
          }}
        />
      )}
    </>
  );
}
