import { useId, useState } from "react";
import {
  Tag,
  Empty,
  ImagePreview,
  Modal,
  Button,
  Field,
  FilePicker,
  Icon,
  Input,
  useSortable,
} from "@video-x/glass-ui";
import { uploadArtwork } from "../../shared/Artwork";
import { MediaArtwork } from "@video-x/glass-ui/v2";
import { EditorError } from "./EditorParts";
import { moveItem } from "./moveItem";
import type { Fields } from "./FilmWorkspace";
import { ArtworkStudio } from "./ArtworkStudio";
import { StillGenerator } from "./StillGenerator";
import type { FrameOption } from "./FramePicker";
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
    <Modal open title="调整剧照位置" onClose={close}>
      <form
        className="editor-stack"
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
            data-autofocus
            autoFocus
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setValue(event.target.value)}
          />
        </Field>
        <div className="glass-actions">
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
  onUploading,
  sources = [],
}: {
  mode: "cover" | "stills";
  sources?: FrameOption[];
  d: Fields;
  patch: (p: Partial<Fields>) => void;
  onUploading: (uploading: boolean) => void;
}) {
  const coverPickerId = useId();
  const [studio, openStudio] = useState<"video" | "stills">();
  const [generating, generate] = useState(false);
  const [error, setError] = useState("");
  const [ordering, setOrdering] = useState(false);
  const [preview, setPreview] = useState<CoverKey | number>();

  const [position, setPosition] = useState<number>();
  const stills = d.stillIds ?? [];

  async function upload(current: Target, files: File[]) {
    if (!files.length) return;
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

  function move(from: number, to: number) {
    patch({ stillIds: moveItem(stills, from, to) });
  }
  const sortable = useSortable({ onReorder: move });
  const stillActions = (
    <div className="glass-actions editor-still-actions">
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
        icon={<Icon name="film" size={15} />}
        disabledReason={
          !sources.length
            ? "暂无绑定视频"
            : stills.length >= stillLimit
              ? "剧照已满，请先移除部分图片。"
              : undefined
        }
        onClick={() => {
          setError("");
          generate(true);
        }}
      >
        从视频生成剧照
      </Button>
      <FilePicker
        label="添加剧照"
        accept="image/jpeg,image/png"
        multiple
        disabled={stills.length >= stillLimit}
        buttonProps={{
          size: "sm",
          variant: "primary",
          icon: <Icon name="plus" size={14} />,
        }}
        onFiles={(files) => void upload("stillIds", files)}
      />
    </div>
  );

  const currentCover = coverTypes.find((type) => type.key === preview);
  const images =
    typeof preview === "number"
      ? stills.map((id, index) => ({
          src: "/api/art/" + id,
          alt: "剧照 " + (index + 1),
        }))
      : currentCover
        ? [{ src: "/api/art/" + d[currentCover.key], alt: currentCover.title }]
        : [];
  return (
    <>
      <EditorError error={error} />
      {mode === "cover" ? (
        <div className="cover-studio">
          <div className="cover-tools">
            <Button
              size="sm"
              variant="secondary"
              disabled={!sources.length}
              onClick={() => openStudio("video")}
            >
              从视频截取
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!stills.length}
              onClick={() => openStudio("stills")}
            >
              从剧照选择
            </Button>
            {!sources.length && <small>暂无绑定视频</small>}
            {!stills.length && <small>暂无剧照</small>}
          </div>
          {studio && (
            <ArtworkStudio
              sources={sources}
              video={studio === "video"}
              d={d}
              patch={patch}
              close={() => openStudio(undefined)}
              onUploading={onUploading}
              limit={stillLimit}
            />
          )}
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
                    <strong>{title}</strong>
                    <Tag>{ratio} 预览</Tag>
                    <small className="cover-use">{use}</small>
                  </header>
                  <div
                    className="cover-media"
                    data-portrait={poster || undefined}
                    data-empty={!image || undefined}
                  >
                    {image ? (
                      <>
                        <MediaArtwork
                          src={"/api/art/" + image}
                          fit={poster ? "cover" : "contain"}
                          alt={isFallback ? "暂用的竖版海报" : title}
                        />
                        {isFallback && (
                          <span
                            className="cover-badge"
                            data-glass-material="cinema"
                          >
                            未设置横图，暂用竖版海报
                          </span>
                        )}
                      </>
                    ) : (
                      <Empty title="未设置" />
                    )}
                  </div>
                  <footer className="glass-actions">
                    {artwork && (
                      <>
                        <Button
                          size="sm"
                          variant="danger"
                          aria-label={"移除" + title}
                          onClick={() =>
                            Modal.confirm({
                              title: "移除" + title + "？",
                              content: "保存后生效，原图片素材会保留。",
                              danger: true,
                              okText: "确认移除",
                              onOk: () => {
                                patch({ [key]: null });
                                requestAnimationFrame(() =>
                                  document
                                    .getElementById(coverPickerId + key)
                                    ?.focus(),
                                );
                              },
                            })
                          }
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
                    <FilePicker
                      label={artwork ? "替换" : "选择图片"}
                      accept="image/jpeg,image/png"
                      onFiles={(files) => void upload(key, files)}
                      buttonProps={{
                        id: coverPickerId + key,
                        size: "sm",
                        variant: "secondary",
                        "aria-label": (artwork ? "替换" : "选择") + title,
                      }}
                    />
                  </footer>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          {stillActions}
          {generating && (
            <StillGenerator
              sources={sources}
              stills={stills}
              limit={stillLimit}
              onUploading={onUploading}
              apply={(stillIds) => patch({ stillIds })}
              close={() => generate(false)}
            />
          )}
          {stills.length ? (
            <ol className="editor-still-grid">
              {stills.map((id, index) => (
                <li key={id} {...sortable.getItemProps(index)}>
                  <span
                    className="editor-still-drag"
                    data-glass-material="cinema"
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
                    <MediaArtwork src={"/api/art/" + id} fit="contain" alt="" />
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
                      <div className="glass-actions">
                        <Button
                          size="sm"
                          aria-label={"前移第 " + (index + 1) + " 张剧照"}
                          icon={<Icon name="arrow" size={14} />}
                          disabled={!index}
                          onClick={() => move(index, index - 1)}
                        />
                        <Button
                          size="sm"
                          aria-label={"后移第 " + (index + 1) + " 张剧照"}
                          icon={<Icon name="arrowRight" size={14} />}
                          disabled={index === stills.length - 1}
                          onClick={() => move(index, index + 1)}
                        />
                        <Button
                          size="sm"
                          aria-label={"移除第 " + (index + 1) + " 张剧照"}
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
            <Empty title="还没有剧照" />
          )}
        </>
      )}
      {preview !== undefined && (
        <ImagePreview
          open
          images={images}
          title={currentCover?.title ?? "剧照"}
          index={typeof preview === "number" ? preview : 0}
          onIndexChange={setPreview}
          onClose={() => setPreview(undefined)}
        />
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
