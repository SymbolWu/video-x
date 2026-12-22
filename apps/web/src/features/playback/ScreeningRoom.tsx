import "./playback.css";
import { QueueList, type QueueActions } from "./QueueList";
import { Icon } from "../../shared/Icon";
import {
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
export function ScreeningRoom({
  title,
  selector,
  viewingQueue,
  onClose,
  children,
  message,
  videoRef,
  ready,
}: {
  title: string;
  selector: (container: HTMLElement) => ReactNode;
  viewingQueue: QueueActions;
  onClose: () => void;
  children: ReactNode;
  message: string;
  videoRef: RefObject<HTMLVideoElement | null>;
  ready: boolean;
}) {
  const [queueOpen, setQueueOpen] = useState(false);
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  useLayoutEffect(() => {
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [dialog]);
  const [visible, show] = useState(true);
  const [clock, setClock] = useState({
    current: 0,
    duration: 0,
    paused: true,
    muted: false,
  });
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const update = () =>
      setClock({
        current: video.currentTime,
        duration: Number.isFinite(video.duration) ? video.duration : 0,
        paused: video.paused,
        muted: video.muted,
      });
    const events = [
      "timeupdate",
      "loadedmetadata",
      "play",
      "pause",
      "volumechange",
    ];
    events.forEach((name) => video.addEventListener(name, update));
    update();
    return () =>
      events.forEach((name) => video.removeEventListener(name, update));
  }, [dialog, videoRef]);
  useEffect(() => {
    if (!dialog || clock.paused || queueOpen) return;
    let timer: ReturnType<typeof setTimeout>;
    const reveal = () => {
      show(true);
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (
          !dialog.contains(document.activeElement) ||
          document.activeElement === dialog
        )
          show(false);
      }, 3500);
    };
    reveal();
    dialog.addEventListener("pointermove", reveal);
    dialog.addEventListener("focusin", reveal);
    return () => {
      clearTimeout(timer);
      dialog.removeEventListener("pointermove", reveal);
      dialog.removeEventListener("focusin", reveal);
    };
  }, [dialog, clock.paused, queueOpen]);
  const changeTime = (seconds: number) => {
    const video = videoRef.current;
    if (video && ready && clock.duration)
      video.currentTime = Math.min(clock.duration, Math.max(0, seconds));
  };
  const switchPlayback = () => {
    const video = videoRef.current;
    if (video && ready) {
      if (video.paused) void video.play().catch(() => {});
      else video.pause();
    }
  };
  const fullscreen = () => {
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => {});
    else if (dialog?.requestFullscreen)
      void dialog.requestFullscreen().catch(() => {});
  };
  const format = (seconds: number) => {
    const min = Math.floor(seconds / 60);
    return min + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
  };
  return (
    <dialog
      ref={setDialog}
      className="screening-room"
      aria-label={title + " · 正在播放"}
      data-controls={visible || clock.paused || queueOpen || Boolean(message)}
      onKeyDown={(event) => {
        if (
          event.target !== dialog &&
          event.target instanceof HTMLElement &&
          event.target.closest("button, input, select, [role=combobox]")
        )
          return;
        const key = event.key.toLowerCase();
        if (key === " " || key === "k") switchPlayback();
        else if (key === "arrowleft") changeTime(clock.current - 10);
        else if (key === "arrowright") changeTime(clock.current + 10);
        else if (key === "f") fullscreen();
        else if (key === "m" && videoRef.current)
          videoRef.current.muted = !videoRef.current.muted;
        else return;
        event.preventDefault();
        show(true);
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (queueOpen) setQueueOpen(false);
        else onClose();
      }}
    >
      <header className="screening-controls">
        <button type="button" onClick={onClose}>
          ← 退出播放
        </button>
        <strong>{title}</strong>
        {dialog && selector(dialog)}
        <button
          type="button"
          aria-label="播放列表"
          aria-expanded={queueOpen}
          onClick={() => setQueueOpen(!queueOpen)}
        >
          <Icon name="queue" size={18} />
        </button>
      </header>
      <div
        className="screening-stage"
        onClick={() => show((current) => !current)}
      >
        {children}
      </div>
      <div className="screening-transport">
        <input
          aria-label="播放进度"
          type="range"
          min={0}
          max={clock.duration || 1}
          step={0.1}
          value={Math.min(clock.current, clock.duration)}
          disabled={!ready}
          onChange={(event) => changeTime(Number(event.target.value))}
        />
        <div>
          <button
            className="screening-toggle"
            disabled={!ready}
            onClick={switchPlayback}
            aria-label={clock.paused ? "播放" : "暂停"}
          >
            <Icon name={clock.paused ? "play" : "pause"} size={16} />
          </button>
          <button
            disabled={!ready}
            onClick={() => changeTime(clock.current - 10)}
            aria-label="后退十秒"
          >
            −10
          </button>
          <button
            disabled={!ready}
            onClick={() => changeTime(clock.current + 10)}
            aria-label="前进十秒"
          >
            +10
          </button>
          <span>
            {format(clock.current)} / {format(clock.duration)}
          </span>
          <button
            onClick={() => {
              if (videoRef.current) videoRef.current.muted = !clock.muted;
            }}
          >
            {clock.muted ? "取消静音" : "静音"}
          </button>
          <button onClick={fullscreen}>全屏</button>
        </div>
      </div>
      {queueOpen && (
        <aside className="screening-queue" aria-label="播放列表">
          <h2>播放列表</h2>
          <div className="screening-queue-items">
            <QueueList {...viewingQueue} />
          </div>
        </aside>
      )}
      {message && <small role="status">{message}</small>}
    </dialog>
  );
}
