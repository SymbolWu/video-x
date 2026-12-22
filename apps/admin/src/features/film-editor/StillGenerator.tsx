import { useEffect, useRef, useState } from "react";
import { Button, Icon, Modal } from "@video-x/glass-ui";
import { EditorError } from "./EditorParts";
import {
  FrameSourceSelect,
  useFrameSamples,
  type FrameOption,
} from "./FramePicker";
import {
  frameSampleCount,
  frameTime,
  requestFrame,
  uploadFrameImage,
  type VideoSource,
} from "./artworkFrames";

type Props = {
  sources: FrameOption[];
  stills: string[];
  limit: number;
  onUploading: (busy: boolean) => void;
  apply: (ids: string[]) => void;
  close: () => void;
};

export function StillGenerator(props: Props) {
  const [index, select] = useState("0");
  const source = (props.sources[Number(index)] ?? props.sources[0])?.source;
  if (!source)
    return (
      <Modal open title="从视频生成剧照" onClose={props.close}>
        <EditorError error="视频绑定已改变，请关闭后重新选择。" />
      </Modal>
    );
  return (
    <StillBatch
      key={[source.kind, source.id, source.revision, source.part].join("/")}
      {...props}
      source={source}
      index={index}
      select={select}
    />
  );
}

function StillBatch({
  sources,
  source,
  index,
  select,
  stills,
  limit,
  onUploading,
  apply,
  close,
}: Props & {
  source: VideoSource;
  index: string;
  select: (value: string) => void;
}) {
  const { frames, loading, error, refresh } = useFrameSamples(source);
  const [selection, choose] = useState<number[]>();
  const [progress, setProgress] = useState(0);
  const [failure, fail] = useState<{ message: string; retry: boolean }>();
  const pending = useRef<AbortController | null>(null);
  const uploaded = useRef(new Map<number, string>());
  const remaining = Math.max(0, limit - stills.length);
  const selected = selection ?? frames.slice(0, remaining).map((f) => f.timeUs);
  const busy = progress > 0;
  const full = selected.length >= remaining;
  const all = full || selected.length === frames.length;

  useEffect(
    () => () => {
      if (pending.current) {
        pending.current.abort();
        onUploading(false);
      }
    },
    [onUploading],
  );

  function cancel() {
    pending.current?.abort();
    close();
  }

  function reset() {
    choose(undefined);
    fail(undefined);
    uploaded.current.clear();
    refresh();
  }

  async function add() {
    if (pending.current || !selected.length || selected.length > remaining)
      return;
    const controller = new AbortController();
    const { signal } = controller;
    pending.current = controller;
    onUploading(true);
    fail(undefined);
    let current = 0;
    try {
      const ids = new Set(stills);
      // Read one full frame at a time. Keep completed uploads for an in-place retry.
      const chosen = frames.filter((f) => selected.includes(f.timeUs));
      for (const [i, { timeUs }] of chosen.entries()) {
        current = timeUs;
        setProgress(i + 1);
        let id = uploaded.current.get(timeUs);
        if (!id) {
          const frame = await requestFrame(
            { ...source, mode: "frame", timeUs },
            signal,
          );
          signal.throwIfAborted();
          const image = new Image();
          image.src = frame.src;
          await image.decode();
          signal.throwIfAborted();
          id = await uploadFrameImage(image, undefined, signal);
          signal.throwIfAborted();
          uploaded.current.set(timeUs, id);
        }
        ids.add(id);
      }
      if (ids.size === stills.length) {
        fail({
          message: "所选画面已在剧照中，请换一批或重新选择。",
          retry: false,
        });
        return;
      }
      apply([...ids]);
      close();
    } catch (err) {
      if (!signal.aborted)
        fail({
          message:
            frameTime(current, true) +
            " 生成失败，" +
            (err as Error).message +
            " 可重试或取消选择该画面。",
          retry: true,
        });
    } finally {
      if (!signal.aborted) {
        pending.current = null;
        setProgress(0);
        onUploading(false);
      }
    }
  }

  return (
    <Modal
      open
      className="artwork-studio"
      width={900}
      title="从视频生成剧照"
      onClose={cancel}
      footer={
        <div className="glass-actions">
          <Button variant="ghost" onClick={cancel}>
            取消
          </Button>
          <Button
            variant="primary"
            loading={busy}
            disabled={
              loading ||
              !!error ||
              failure?.retry === false ||
              !selected.length ||
              selected.length > remaining
            }
            onClick={add}
          >
            {busy
              ? "正在生成 " + progress + " / " + selected.length
              : failure?.retry
                ? "重试添加"
                : loading || !selected.length
                  ? "添加剧照"
                  : "添加 " + selected.length + " 张剧照"}
          </Button>
        </div>
      }
    >
      <div className="still-generator">
        <FrameSourceSelect
          sources={sources}
          index={index}
          select={select}
          disabled={busy}
        />
        <div className="frame-toolbar">
          <span role="status">
            {loading
              ? "正在提取候选画面…"
              : "已选 " + selected.length + " / " + frames.length + " 张"}
          </span>
          <div className="glass-actions">
            <Button
              size="sm"
              variant="ghost"
              disabled={loading || busy || !frames.length || !!error}
              onClick={() => {
                choose(all ? [] : undefined);
                fail(undefined);
              }}
            >
              {remaining < frames.length
                ? all
                  ? "清空选择"
                  : "选前 " + remaining + " 张"
                : all
                  ? "取消全选"
                  : "全选"}
            </Button>
            <Button size="sm" disabled={busy} onClick={reset}>
              {error ? "重试" : "换一批"}
            </Button>
          </div>
        </div>
        <div className="frame-grid still-choices">
          {frames.map(({ timeUs, src }) => {
            const checked = selected.includes(timeUs);
            return (
              <button
                key={timeUs}
                type="button"
                aria-label={"选择剧照 " + frameTime(timeUs, true)}
                aria-pressed={checked}
                disabled={busy || loading || !!error || (!checked && full)}
                onClick={() => {
                  choose(
                    checked
                      ? selected.filter((t) => t !== timeUs)
                      : [...selected, timeUs],
                  );
                  fail(undefined);
                }}
              >
                <img src={src} alt="" />
                <span aria-hidden="true">
                  {checked && <Icon name="check" size={14} />}
                </span>
                <time>{frameTime(timeUs, true)}</time>
              </button>
            );
          })}
          {loading &&
            Array.from({ length: frameSampleCount - frames.length }, (_, i) => (
              <span aria-hidden key={i + "-loading"} />
            ))}
        </div>
        <EditorError error={error || failure?.message} />
        <small>
          {remaining < frames.length && "还可添加 " + remaining + " 张。"}
          按时间顺序追加原比例画面，自动跳过重复图片。保存资料后生效。
        </small>
      </div>
    </Modal>
  );
}
