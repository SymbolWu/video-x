import type { Schemas } from "@video-x/sdk-ts";
import { SubtitlePanel } from "./SubtitlePanel";
import "./playback.css";
import {
  Drawer,
  MediaAction,
  MediaPlayer,
  useViewerDesktop,
} from "@video-x/glass-ui";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { QueueList, type QueueActions } from "./QueueList";

export function ScreeningRoom({
  session,
  title,
  selector,
  viewingQueue,
  onClose,
  children,
  message,
  videoRef,
  ready,
}: {
  session: Schemas["PlaybackSession"];
  title: string;
  selector: ReactNode;
  viewingQueue: QueueActions;
  onClose: () => void;
  children: ReactNode;
  message: string;
  videoRef: RefObject<HTMLVideoElement | null>;
  ready: boolean;
}) {
  const desktop = useViewerDesktop();
  const [queueOpen, setQueueOpen] = useState(false);
  const [subtitlesOpen, setSubtitlesOpen] = useState(false);
  const drawerOpen = queueOpen || subtitlesOpen;
  const dialog = useRef<HTMLDialogElement>(null);
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [visible, show] = useState(true);
  const [clock, setClock] = useState({
    current: 0,
    duration: 0,
    paused: true,
    volume: 100,
    rate: 1,
  });

  useLayoutEffect(() => {
    if (!stage) return;
    const room = dialog.current!;
    room.showModal();
    stage.focus({ preventScroll: true });
    const update = () => setExpanded(document.fullscreenElement === stage);
    document.addEventListener("fullscreenchange", update);
    return () => {
      document.removeEventListener("fullscreenchange", update);
      room.close();
    };
  }, [stage]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const update = () =>
      setClock({
        current: video.currentTime,
        duration: Number.isFinite(video.duration) ? video.duration : 0,
        paused: video.paused,
        volume: video.muted ? 0 : Math.round(video.volume * 100),
        rate: video.playbackRate,
      });
    const events = [
      "timeupdate",
      "seeking",
      "seeked",
      "durationchange",
      "play",
      "pause",
      "volumechange",
      "ratechange",
    ];
    events.forEach((name) => video.addEventListener(name, update));
    update();
    return () =>
      events.forEach((name) => video.removeEventListener(name, update));
  }, [videoRef]);

  useEffect(() => {
    const room = dialog.current;
    if (!room || clock.paused || drawerOpen) return;
    let timer: ReturnType<typeof setTimeout>;
    const scheduleHide = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (
          !room.querySelector(
            'button:focus-visible, input:focus-visible, [aria-expanded="true"], :active:is(input)',
          )
        )
          show(false);
      }, 3500);
    };
    const reveal = (event: Event) => {
      if (event.type === "pointerup" && event.target === videoRef.current)
        return;
      show(true);
      scheduleHide();
    };
    if (visible) scheduleHide();
    const events = ["pointermove", "pointerup", "focusin", "keydown"];
    events.forEach((name) => room.addEventListener(name, reveal));
    return () => {
      clearTimeout(timer);
      events.forEach((name) => room.removeEventListener(name, reveal));
    };
  }, [clock.paused, drawerOpen, videoRef, visible]);

  function seek(seconds: number) {
    const video = videoRef.current;
    if (video && ready && clock.duration)
      video.currentTime = Math.min(clock.duration, Math.max(0, seconds));
  }
  function play(playing: boolean) {
    const video = videoRef.current;
    if (!video || !ready) return;
    if (playing) void video.play().catch(() => {});
    else video.pause();
  }
  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    if (!video.volume) {
      video.volume = 1;
      video.muted = false;
    } else video.muted = !video.muted;
  }
  function fullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else if (expanded || !stage?.requestFullscreen) {
      setExpanded(!expanded);
    } else {
      // A dialog cannot itself enter fullscreen. Fill the viewport if the host denies it.
      void stage.requestFullscreen().catch(() => setExpanded(true));
    }
  }
  return (
    <dialog
      ref={dialog}
      data-expanded={expanded || undefined}
      className="screening-room"
      aria-label={title + " · 正在播放"}
      onKeyDownCapture={(event) => {
        if (event.key === "Escape" && subtitlesOpen) {
          event.preventDefault();
          event.stopPropagation();
          setSubtitlesOpen(false);
          return;
        }
        if (
          event.key === "Escape" &&
          (drawerOpen ||
            (event.target instanceof HTMLElement &&
              event.target.matches('[role="combobox"][aria-expanded="true"]')))
        )
          event.preventDefault();
      }}
      onKeyDown={(event) => {
        if (
          drawerOpen ||
          event.defaultPrevented ||
          event.ctrlKey ||
          event.altKey ||
          event.metaKey ||
          event.shiftKey ||
          event.nativeEvent.isComposing
        )
          return;
        const target = event.target;
        if (
          !(target instanceof HTMLElement) ||
          target.closest("input, select, [role=combobox]")
        )
          return;
        const video = videoRef.current;
        if (!video) return;
        const key = event.key.toLowerCase();
        if (key === " " && target.closest("button")) return;
        if (key === " " || key === "k") {
          if (!event.repeat) play(video.paused);
        } else if (key === "arrowleft") seek(video.currentTime - 10);
        else if (key === "arrowright") seek(video.currentTime + 10);
        else if (key === "f" && !event.repeat) fullscreen();
        else if (key === "m" && !event.repeat) toggleMute();
        else return;
        event.preventDefault();
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (subtitlesOpen) setSubtitlesOpen(false);
        else if (queueOpen) setQueueOpen(false);
        else if (expanded) fullscreen();
        else onClose();
      }}
    >
      <div
        className="screening-stage"
        ref={setStage}
        tabIndex={-1}
        aria-keyshortcuts="Space K ArrowLeft ArrowRight M F"
        onClick={(event) => {
          if (event.target === videoRef.current) {
            stage?.focus({ preventScroll: true });
            show((current) => !current);
          }
        }}
      >
        <MediaPlayer
          fill
          expanded={expanded}
          controlsVisible={visible || clock.paused || drawerOpen || !!message}
          title={title}
          leading={
            <MediaAction icon="arrow" label="退出播放" onClick={onClose} />
          }
          actions={
            <>
              {selector}
              {!!session.subtitles?.tracks.length && (
                <MediaAction
                  icon="captions"
                  label="外挂字幕"
                  onClick={() => setSubtitlesOpen(true)}
                />
              )}
              <MediaAction
                icon="queue"
                label="播放列表"
                onClick={() => setQueueOpen(true)}
              />
            </>
          }
          playing={!clock.paused}
          position={clock.current}
          duration={ready ? clock.duration : 0}
          onPlayingChange={play}
          onSeek={seek}
          volume={clock.volume}
          onVolumeChange={(value) => {
            const video = videoRef.current;
            if (video) {
              video.muted = false;
              video.volume = value / 100;
            }
          }}
          onToggleMute={toggleMute}
          rate={clock.rate}
          onRateChange={(rate) => {
            if (videoRef.current) videoRef.current.playbackRate = rate;
          }}
          onExpand={fullscreen}
        >
          {children}
        </MediaPlayer>
        {stage && !!session.subtitles?.tracks.length && (
          <SubtitlePanel
            sessionId={session.sessionId}
            subtitles={session.subtitles}
            stage={stage}
            videoRef={videoRef}
            open={subtitlesOpen}
            close={() => setSubtitlesOpen(false)}
          />
        )}
        {message && <small role="status">{message}</small>}
        {stage && (
          <Drawer
            container={stage}
            open={queueOpen}
            title="播放列表"
            variant="queue"
            placement={desktop ? "right" : "bottom"}
            onClose={() => setQueueOpen(false)}
          >
            <QueueList {...viewingQueue} />
          </Drawer>
        )}
      </div>
    </dialog>
  );
}
