import { useEffect, useRef, useState } from "react";
import { Button, Segmented, Select } from "@video-x/glass-ui";
import { EditorError } from "./EditorParts";
import {
  frameSampleCount,
  frameTime,
  requestFrame,
  sampleFrames,
  type Frame,
  type VideoSource,
} from "./artworkFrames";

export type FrameOption = { label: string; source: VideoSource };
type Props = { sources: FrameOption[]; choose: (src: string) => void };

export function FrameSourceSelect({
  sources,
  index,
  select,
  disabled,
}: {
  sources: FrameOption[];
  index: string;
  select: (index: string) => void;
  disabled?: boolean;
}) {
  if (sources.length < 2) return null;
  return (
    <Select
      label="截取视频版本"
      value={index}
      options={sources.map(({ label }, i) => ({ value: String(i), label }))}
      onValueChange={select}
      disabled={disabled}
    />
  );
}

export function FramePicker({ sources, choose }: Props) {
  const [index, select] = useState("0");
  const option = sources[Number(index)] ?? sources[0];
  if (!option)
    return <EditorError error="视频绑定已改变，请关闭后重新选择。" />;
  const { source } = option;
  return (
    <>
      <FrameSourceSelect sources={sources} index={index} select={select} />
      <SourcePicker
        key={[source.id, source.revision, source.part].join("/")}
        source={source}
        choose={choose}
      />
    </>
  );
}

export function useFrameSamples(source: VideoSource, manual = false) {
  const [batch, setBatch] = useState(0);
  const completed = useRef(-1);
  const [frames, setFrames] = useState<Frame[]>([]);
  const [error, fail] = useState("");
  const [loading, setLoading] = useState(true);
  const { kind, id, revision, part } = source;
  useEffect(() => {
    if (manual || completed.current === batch) return;
    const controller = new AbortController();
    const signal = controller.signal;
    setLoading(true);
    fail("");
    sampleFrames({ kind, id, revision, part }, batch, signal, setFrames)
      .then(() => {
        if (!signal.aborted) completed.current = batch;
      })
      .catch((e) => {
        if (!signal.aborted) fail(e.message);
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [kind, id, revision, part, batch, manual]);
  function refresh() {
    setFrames([]);
    setLoading(true);
    fail("");
    setBatch((v) => v + 1);
  }
  return { frames, loading, error, refresh };
}

function SourcePicker({
  source,
  choose,
}: {
  source: VideoSource;
  choose: Props["choose"];
}) {
  const [manual, setManual] = useState(false);
  const [position, seek] = useState(0);
  const { frames, loading, error, refresh } = useFrameSamples(source, manual);
  return (
    <>
      <div className="frame-toolbar">
        <Segmented
          label="选帧方式"
          value={manual ? "manual" : "auto"}
          options={[
            { label: "自动选帧", value: "auto" },
            { label: "手动选帧", value: "manual" },
          ]}
          onValueChange={(v) => setManual(v === "manual")}
        />
        {!manual && (
          <Button size="sm" variant="secondary" onClick={refresh}>
            换一批
          </Button>
        )}
      </div>
      {manual ? (
        <ManualFrame
          source={source}
          initial={position}
          choose={choose}
          remember={seek}
        />
      ) : (
        <>
          <div className="frame-grid">
            {frames.map((frame) => (
              <button
                type="button"
                key={frame.timeUs}
                aria-label={"选择画面 " + frameTime(frame.timeUs, true)}
                onClick={() => {
                  seek(frame.timeUs);
                  setManual(true);
                }}
              >
                <img src={frame.src} alt="" />
                <time>{frameTime(frame.timeUs, true)}</time>
              </button>
            ))}
            {loading &&
              Array.from(
                { length: frameSampleCount - frames.length },
                (_, i) => <span aria-hidden key={i + "-loading"} />,
              )}
          </div>
          <EditorError error={error} />
          <div className="frame-toolbar">
            <span role="status">
              {loading
                ? "正在提取候选画面…"
                : frames.length
                  ? "选择一张画面，可继续逐帧微调。"
                  : ""}
            </span>
            {error && (
              <Button size="sm" onClick={refresh}>
                重试
              </Button>
            )}
          </div>
        </>
      )}
    </>
  );
}

type Seek = { mode: "frame" | "previous" | "next"; timeUs: number };

function ManualFrame({
  source,
  initial,
  remember,
  choose,
}: {
  source: VideoSource;
  initial: number;
  remember: (us: number) => void;
  choose: Props["choose"];
}) {
  const [request, setRequest] = useState<Seek>({
    mode: "frame",
    timeUs: initial,
  });
  const [frame, show] = useState<Frame>();
  const [cursor, seek] = useState(initial);
  const [error, fail] = useState("");
  const [loading, busy] = useState(true);
  const [playing, play] = useState(false);
  const [unsupported, disableVideo] = useState(false);
  const player = useRef<HTMLVideoElement>(null);
  const { id, kind, part, revision } = source;
  const duration = (frame?.durationMs ?? 0) * 1000;
  const url =
    "/api/art/video?" +
    new URLSearchParams({
      id,
      kind,
      part: String(part),
      revision: String(revision),
    });
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    busy(true);
    fail("");
    const timer = setTimeout(() => {
      requestFrame({ id, kind, part, revision, ...request }, signal)
        .then((next) => {
          if (signal.aborted) return;
          show(next);
          seek(next.timeUs);
          remember(next.timeUs);
        })
        .catch((e) => {
          if (!signal.aborted) fail(e.message);
        })
        .finally(() => {
          if (!signal.aborted) busy(false);
        });
    }, 90);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [id, kind, revision, part, request, remember]);
  function jump(timeUs: number, mode: Seek["mode"] = "frame") {
    busy(true);
    seek(timeUs);
    setRequest({ timeUs, mode });
  }
  function pause() {
    const video = player.current;
    if (!video) return;
    video.pause();
    play(false);
    // The frame visible at pause is the last one whose timestamp has passed.
    jump(
      Math.min(duration, Math.round(video.currentTime * 1e6) + 1),
      "previous",
    );
  }
  function start() {
    const video = player.current;
    if (!video || !frame) return;
    video.currentTime = frame.timeUs / 1e6;
    play(true);
    void video.play().catch((e) => {
      if (e.name !== "AbortError") {
        play(false);
        disableVideo(true);
        seek(frame.timeUs);
      }
    });
  }
  return (
    <div className="frame-manual">
      <div className="frame-screen">
        {frame && !playing && <img src={frame.src} alt="当前视频帧" />}
        {frame && !unsupported && (
          <video
            ref={player}
            muted
            playsInline
            hidden={!playing}
            preload="none"
            src={url}
            onTimeUpdate={(e) => {
              if (playing) seek(Math.round(e.currentTarget.currentTime * 1e6));
            }}
            onEnded={pause}
            onError={() => {
              disableVideo(true);
              play(false);
              seek(frame.timeUs);
            }}
          />
        )}
        {loading && <span role="status">正在读取画面…</span>}
      </div>
      {frame && (
        <>
          <div className="frame-time">
            <time>{frameTime(error ? frame.timeUs : cursor, true)}</time>
            <input
              aria-label="视频时间轴"
              type="range"
              min="0"
              max={duration}
              step="1"
              aria-valuetext={frameTime(error ? frame.timeUs : cursor, true)}
              onKeyDown={(event) => {
                const direction =
                  event.key === "ArrowRight" || event.key === "ArrowUp"
                    ? 1
                    : event.key === "ArrowLeft" || event.key === "ArrowDown"
                      ? -1
                      : 0;
                if (direction) {
                  event.preventDefault();
                  if (!loading)
                    jump(frame.timeUs, direction === 1 ? "next" : "previous");
                }
              }}
              value={error ? frame.timeUs : cursor}
              disabled={playing}
              onChange={(e) => {
                const us = Number(e.currentTarget.value);
                jump(us, us === duration ? "previous" : "frame");
              }}
            />
            <time>{frameTime(duration)}</time>
          </div>
          <div className="frame-steps">
            {[-10, -1, 0, 1, 10].map((seconds) =>
              seconds === 0 ? (
                <div className="frame-steps" key={seconds}>
                  <Button
                    size="sm"
                    disabled={playing || loading || frame.timeUs === 0}
                    onClick={() => jump(frame.timeUs, "previous")}
                  >
                    上一帧
                  </Button>
                  {!unsupported && (
                    <Button
                      size="sm"
                      disabled={loading}
                      variant="secondary"
                      onClick={playing ? pause : start}
                    >
                      {playing ? "暂停" : "播放"}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    disabled={playing || loading}
                    onClick={() => jump(frame.timeUs, "next")}
                  >
                    下一帧
                  </Button>
                </div>
              ) : (
                <Button
                  key={seconds}
                  size="sm"
                  disabled={playing || loading}
                  onClick={() => {
                    const us = Math.min(
                      duration,
                      Math.max(0, frame.timeUs + seconds * 1e6),
                    );
                    jump(us, us === duration ? "previous" : "frame");
                  }}
                >
                  {seconds > 0 ? "+" : ""}
                  {seconds} 秒
                </Button>
              ),
            )}
          </div>
        </>
      )}
      {unsupported && (
        <small>浏览器无法播放此视频，仍可拖动时间轴或逐帧选取。</small>
      )}
      <EditorError error={error} />
      <div className="frame-toolbar">
        {error && (
          <Button onClick={() => setRequest({ ...request })}>重试</Button>
        )}
        <Button
          variant="primary"
          disabled={!frame || loading || playing}
          onClick={() => frame && choose(frame.src)}
        >
          截取当前画面
        </Button>
      </div>
    </div>
  );
}
