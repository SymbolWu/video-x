import { useQueryClient } from "@tanstack/react-query";
import { playTimeLong } from "../../shared/mediaText";
import { Button, Icon, Toast } from "@video-x/glass-ui";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  api,
  newClientId,
  unwrap,
  type Schemas,
} from "@video-x/sdk-ts";

import { flush, queue } from "./playbackQueue";
import type { QueueActions } from "./QueueList";
import { ScreeningRoom } from "./ScreeningRoom";
type Event = Schemas["PlaybackEvent"];
type Session = Schemas["PlaybackSession"];
export function Playback({
  mediaId,
  editionId,
  title,
  selector,
  startOnChange,
  profileId,
  viewingQueue,
  onExit,
  onError,
}: {
  mediaId: string;
  editionId?: string;
  title: string;
  selector: React.ReactNode;
  startOnChange: boolean;
  profileId: string;
  viewingQueue: QueueActions;
  onExit?: () => void;
  onError?: (message: string) => void;
}) {
  const cache = useQueryClient();
  const prefix = "vx.play/" + profileId + "/" + mediaId + "/";
  const [plan, setPlan] = useState<Schemas["PlaybackPlan"]>(),
    [session, setSession] = useState<Session>(),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState<{ message: string; code?: string }>({
      message: "",
    });
  const { message, code } = notice;
  const setMessage = (message: string) => setNotice({ message });
  const lastPosition = useRef(0);
  const ref = useRef<HTMLVideoElement>(null),
    active = useRef<Session | undefined>(undefined),
    mounted = useRef(false),
    started = useRef(false),
    positioned = useRef(false),
    seq = useRef(0),
    last = useRef(0),
    opening = useRef(false);
  const sync = useCallback(async () => {
    for (const key of Object.keys(localStorage).filter((k) =>
      k.startsWith(prefix),
    ))
      await flush(key);
  }, [prefix]);
  const refresh = useCallback(async () => {
    await sync();
    const p = await unwrap(
      api.POST("/api/playback/plans", {
        body: { mediaId, editionId, intent: "play" },
      }),
    );
    if (mounted.current) setPlan(p);
  }, [mediaId, editionId, sync]);
  function transmit(kind: Event["kind"]) {
    const s = active.current,
      v = ref.current;
    const seconds = v?.currentTime ?? lastPosition.current;
    if (
      !s ||
      !positioned.current ||
      !Number.isFinite(seconds) ||
      (!started.current && kind !== "start")
    )
      return;
    const key = prefix + s.sessionId;
    queue(key, {
      eventId: newClientId(),
      seq: ++seq.current,
      partId: s.partId,
      positionMs: Math.min(s.durationMs, Math.round(seconds * 1000)),
      kind,
    });
    void flush(key)
      .then((status) => {
        if (kind === "start" || kind === "ended" || kind === "pause") {
          void cache.invalidateQueries({ queryKey: ["specials"] });
          void cache.invalidateQueries({ queryKey: ["watch-history"] });
          void cache.invalidateQueries({ queryKey: ["daily-picks"] });
          void cache.invalidateQueries({ queryKey: ["film-draw"] });
        }
        if (active.current?.sessionId !== s.sessionId) return;
        if (["taken_over", "closed", "invalid"].includes(status)) {
          active.current = undefined;
          v?.pause();
          setSession(undefined);
          setReady(false);
          const reason =
            status === "taken_over"
              ? "已在另一设备继续播放。"
              : "请重新打开播放器。";
          setMessage(reason);
          onError?.(reason);
          void refresh().catch(() => {});
        } else if (mounted.current) setMessage("");
      })
      .catch((error: Error) => {
        if (mounted.current && active.current?.sessionId === s.sessionId)
          setMessage(error.message || "观看进度待同步，恢复连接后重试。");
      });
  }
  function closePlayer() {
    const s = active.current;
    if (!s) return;
    if (started.current && !ref.current?.ended) transmit("pause");
    active.current = undefined;
    const key = prefix + s.sessionId;
    queue(key, "close");
    void flush(key)
      .then(() => {
        if (mounted.current) return refresh();
      })
      .catch(() => {
        if (mounted.current)
          setNotice((current) =>
            current.message ? current : { message: "观看进度待同步" },
          );
      });
  }
  useEffect(() => {
    mounted.current = true;
    void refresh().catch((error: unknown) => {
      if (!mounted.current) return;
      const message =
        error instanceof Error ? error.message : "播放信息读取失败。";
      setNotice({
        message,
        code: error instanceof ApiError ? error.code : undefined,
      });
      onError?.(message);
    });
    const background = () => {
      if (document.hidden && active.current) ref.current?.pause();
    };
    const pageHide = () => {
      if (active.current && started.current) transmit("pause");
    };
    const online = () => {
      void sync().catch(() => {});
    };
    document.addEventListener("visibilitychange", background);
    window.addEventListener("pagehide", pageHide);
    window.addEventListener("online", online);
    return () => {
      mounted.current = false;
      closePlayer();
      document.removeEventListener("visibilitychange", background);
      window.removeEventListener("pagehide", pageHide);
      window.removeEventListener("online", online);
    };
  }, [refresh, sync]);
  async function open(intent: "play" | "resume" | "restart") {
    if (opening.current || active.current) return;
    opening.current = true;
    setBusy(true);
    setMessage("");
    try {
      await sync();
      const p = await unwrap(
        api.POST("/api/playback/plans", {
          body: { mediaId, editionId, intent },
        }),
      );
      if (!mounted.current) return;
      if (!document.createElement("video").canPlayType(p.mime))
        throw Error("当前浏览器不支持这个视频容器。");
      const s = await unwrap(
        api.POST("/api/playback/sessions", {
          body: { mediaId, editionId, intent, requestId: newClientId() },
        }),
      );
      if (!mounted.current) {
        queue(prefix + s.sessionId, "close");
        void flush(prefix + s.sessionId).catch(() => {});
        return;
      }
      positioned.current = false;
      started.current = false;
      seq.current = 0;
      last.current = 0;
      lastPosition.current = 0;
      setReady(false);
      active.current = s;
      setSession(s);
    } catch (error) {
      const message = error instanceof Error ? error.message : "播放失败。";
      if (mounted.current) {
        setNotice({
          message,
          code: error instanceof ApiError ? error.code : undefined,
        });
        onError?.(message);
      }
    } finally {
      opening.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!startOnChange || autoStarted.current || !plan) return;
    autoStarted.current = true;
    void open(plan.mode === "resume" ? "resume" : "play");
  }, [startOnChange, plan]);
  const playButton = useRef<HTMLButtonElement>(null);
  const hadSession = useRef(false);
  useEffect(() => {
    if (!session && hadSession.current && !onExit)
      playButton.current?.focus({ preventScroll: true });
    hadSession.current = !!session;
  }, [session, onExit]);
  function exit() {
    closePlayer();
    setSession(undefined);
    setReady(false);
    onExit?.();
  }
  function prepare(v: HTMLVideoElement) {
    const s = active.current;
    if (!s || positioned.current) return;
    if (
      Math.abs(v.currentTime * 1000 - s.positionMs) > 2000 ||
      (s.positionMs > 0 && v.currentTime === 0)
    ) {
      setMessage("未能定位到保存的断点，请重试。");
      return;
    }
    positioned.current = true;
    setReady(true);
    void v.play().catch(() => {
      if (active.current === s && v.paused) setMessage("点击播放继续。");
    });
  }
  async function streamFailed(s: Session) {
    positioned.current = false;
    setReady(false);
    const response = await fetch(s.streamUrl, {
      method: "HEAD",
      signal: AbortSignal.timeout(6000),
    }).catch(() => null);
    if (!mounted.current || active.current?.sessionId !== s.sessionId) return;
    const code = response?.headers.get("x-video-x-playback-error");
    if (
      code === "MEDIA_ROOT_OFFLINE" ||
      code === "PLAYBACK_READER_UNAVAILABLE"
    ) {
      closePlayer();
      setSession(undefined);
      const reason =
        code === "MEDIA_ROOT_OFFLINE"
          ? "媒体盘离线，重新挂载后可继续播放。"
          : "媒体读取服务暂不可用，请重试。";
      setMessage(reason);
      onError?.(reason);
      return;
    }
    setMessage(
      "当前设备无法读取或解码这个视频，请检查文件或换用支持该编码的播放器。",
    );
  }
  return (
    <section className="work-player" aria-label="影片播放">
      {session ? (
        <ScreeningRoom
          key={session.sessionId}
          session={session}
          title={title}
          selector={selector}
          viewingQueue={{ ...viewingQueue, currentId: mediaId }}
          onClose={exit}
          videoRef={ref}
          ready={ready}
          message={message}
        >
          <video
            ref={ref}
            key={session.sessionId}
            src={session.streamUrl}
            playsInline
            preload="metadata"
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              if (session.positionMs > 0)
                v.currentTime = session.positionMs / 1000;
              else prepare(v);
            }}
            onSeeked={(e) => {
              if (!positioned.current) prepare(e.currentTarget);
              else if (started.current) transmit("seek");
            }}
            onPlaying={() => {
              if (positioned.current && !started.current) {
                started.current = true;
                last.current = Date.now();
                transmit("start");
              }
            }}
            onTimeUpdate={(e) => {
              lastPosition.current = e.currentTarget.currentTime;
              if (
                !e.currentTarget.paused &&
                !e.currentTarget.seeking &&
                started.current &&
                Date.now() - last.current >= 10000
              ) {
                last.current = Date.now();
                transmit("progress");
              }
            }}
            onPause={(e) => {
              if (!e.currentTarget.ended) transmit("pause");
            }}
            onEnded={() => {
              transmit("ended");
              active.current = undefined;
              setSession(undefined);
              setReady(false);
              const index = viewingQueue.items.findIndex(
                (film) => film.id === mediaId,
              );
              const next =
                index < 0 ? undefined : viewingQueue.items[index + 1];
              if (next) viewingQueue.play(next);
              else {
                onExit?.();
                void refresh().catch(() => {});
              }
            }}
            onError={() => void streamFailed(session)}
          />
        </ScreeningRoom>
      ) : (
        <div className="actions">
          <Button
            ref={playButton}
            variant="primary"
            icon={<Icon name="play" size={16} />}
            loading={busy}
            onClick={() =>
              void open(plan?.mode === "resume" ? "resume" : "play")
            }
          >
            {busy
              ? "准备中…"
              : plan?.mode === "resume"
                ? "继续播放 · " + playTimeLong(plan.positionMs)
                : plan?.completed
                  ? "重新播放"
                  : "播放"}
          </Button>
          {plan?.mode === "resume" && (
            <Button disabled={busy} onClick={() => void open("restart")}>
              从头播放
            </Button>
          )}
        </div>
      )}
      {message && !session && (
        <Toast
          placement="bottomRight"
          action={
            <>
              {plan?.mode !== "resume" &&
                code === "PLAYBACK_RESTART_REQUIRED" && (
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => void open("restart")}
                  >
                    从头播放
                  </Button>
                )}
              <Button
                size="sm"
                icon={<Icon name="close" size={16} />}
                aria-label="关闭播放提示"
                onClick={() => setMessage("")}
              />
            </>
          }
        >
          {message}
        </Toast>
      )}
    </section>
  );
}
