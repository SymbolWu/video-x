import { useEffect, useRef, useState, type RefObject } from "react";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Button, Drawer, Alert, useViewerDesktop } from "@video-x/glass-ui";

type Cue = Schemas["SubtitleCue"];
export function SubtitlePanel({
  sessionId,
  subtitles,
  stage,
  videoRef,
  open,
  close,
}: {
  sessionId: string;
  subtitles: Schemas["PlaybackSubtitles"];
  stage: HTMLElement;
  videoRef: RefObject<HTMLVideoElement | null>;
  open: boolean;
  close: () => void;
}) {
  const desktop = useViewerDesktop();
  const [tracks, setTracks] = useState(subtitles.tracks);
  const [selected, setSelected] = useState(subtitles.selectedId);
  const [content, setContent] = useState<{ id: string; cues: Cue[] }>();
  const [error, setError] = useState("");
  const [syncError, setSyncError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);
  const track = useRef<TextTrack | null>(null);
  const current = tracks.find((t) => t.id === selected);
  const delay = current?.offsetMs ?? 0;

  useEffect(() => {
    setError("");
    if (!selected) return;
    const controller = new AbortController();
    void unwrap(
      api.GET("/api/playback/sessions/{id}/subtitles/{subtitleId}", {
        params: { path: { id: sessionId, subtitleId: selected } },
        signal: controller.signal,
      }),
    )
      .then((result) => {
        if (!controller.signal.aborted)
          setContent({ id: selected, cues: result.cues });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("字幕加载失败，可重试或切换字幕。");
      });
    return () => controller.abort();
  }, [sessionId, selected, retry]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !selected || content?.id !== selected) return;
    // A single native track keeps cues tied to the video clock on seek, rate changes and fullscreen.
    if (!video.addTextTrack || !window.VTTCue) {
      setError("当前浏览器无法显示这份字幕。");
      return;
    }
    const native = (track.current ??= video.addTextTrack(
      "subtitles",
      "外挂字幕",
    ));
    const cues: VTTCue[] = [];
    const embedded = Array.from(video.textTracks).filter(
      (t) =>
        t !== native &&
        t.mode === "showing" &&
        (t.kind === "captions" || t.kind === "subtitles"),
    );
    for (const item of embedded) item.mode = "disabled";
    native.mode = "showing";
    try {
      for (const { startMs, endMs, text } of content.cues) {
        if (endMs + delay <= 0) continue;
        const cue = new VTTCue(
          Math.max(0, startMs + delay) / 1000,
          (endMs + delay) / 1000,
          text
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;"),
        );
        cue.line = -3;
        native.addCue(cue);
        cues.push(cue);
      }
    } catch {
      setError("当前浏览器无法显示这份字幕。");
    }
    return () => {
      native.mode = "disabled";
      for (const item of embedded) item.mode = "showing";
      for (const cue of cues) native.removeCue(cue);
    };
  }, [videoRef, selected, content, delay]);

  function choose(id: string | null, offsetMs?: number) {
    if (saving) return;
    setSelected(id);
    setSaving(true);
    void unwrap(
      api.POST("/api/playback/sessions/{id}/subtitles", {
        params: { path: { id: sessionId } },
        body: { subtitleId: id, offsetMs },
        keepalive: true,
      }),
    )
      .then(() => setSyncError(false))
      .catch(() => setSyncError(true))
      .finally(() => setSaving(false));
    if (offsetMs !== undefined)
      setTracks((old) =>
        old.map((t) => (t.id === id ? { ...t, offsetMs } : t)),
      );
  }
  return (
    <>
      {!open && error && <small role="status">{error}</small>}
      <Drawer
        open={open}
        title="外挂字幕"
        container={stage}
        variant="queue"
        placement={desktop ? "right" : "bottom"}
        onClose={close}
      >
        <div className="subtitle-choices">
          {syncError && (
            <Alert tone="warning">
              未能同步，当前播放仍可使用。
              <Button
                size="sm"
                aria-disabled={saving}
                onClick={() => choose(selected, current?.offsetMs)}
              >
                重试同步
              </Button>
            </Alert>
          )}
          <Button
            aria-disabled={saving}
            variant={selected ? "secondary" : "primary"}
            aria-pressed={!selected}
            onClick={() => choose(null)}
          >
            关闭字幕
          </Button>
          {tracks.map((t) => (
            <Button
              aria-disabled={saving}
              key={t.id}
              variant={selected === t.id ? "primary" : "secondary"}
              aria-pressed={selected === t.id}
              onClick={() => choose(t.id)}
            >
              {t.label} · {t.language}
              {t.isDefault ? " · 默认" : ""}
            </Button>
          ))}
          {error ? (
            <>
              <Alert tone="danger">{error}</Alert>
              <Button onClick={() => setRetry(retry + 1)}>重试</Button>
            </>
          ) : (
            current && (
              <>
                {content?.id !== selected && (
                  <small role="status">正在加载字幕…</small>
                )}
                <strong aria-live="polite">
                  字幕时间 ·{" "}
                  {delay === 0
                    ? "已同步"
                    : (delay > 0 ? "延后 " : "提前 ") +
                      Math.abs(delay) / 1000 +
                      " 秒"}
                </strong>
                <div>
                  <Button
                    size="sm"
                    aria-disabled={saving}
                    disabled={delay <= -60000}
                    onClick={() => choose(current.id, delay - 500)}
                  >
                    提前 0.5 秒
                  </Button>
                  <Button
                    size="sm"
                    aria-disabled={saving}
                    disabled={!delay}
                    onClick={() => choose(current.id, 0)}
                  >
                    重置
                  </Button>
                  <Button
                    size="sm"
                    aria-disabled={saving}
                    disabled={delay >= 60000}
                    onClick={() => choose(current.id, delay + 500)}
                  >
                    延后 0.5 秒
                  </Button>
                </div>
              </>
            )
          )}
        </div>
      </Drawer>
    </>
  );
}
