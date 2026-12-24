import { useRef, type ReactNode } from "react";
import { Icon } from "../Icon/Icon";
import { GlassSurface } from "../GlassSurface/GlassSurface";
import { MediaArtwork } from "../MediaArtwork/MediaArtwork";
import { time, Range, SeekBar } from "./Timeline";
import { PlayerIcon } from "./PlayerIcon";

export type MediaPlayerProps = {
  title: string;
  poster?: string;
  children?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  label?: string;
  leading?: ReactNode;
  fill?: boolean;
  controlsVisible?: boolean;
  playing: boolean;
  position: number;
  duration: number;
  onPlayingChange: (next: boolean) => void;
  onSeek: (seconds: number) => void;
  volume: number;
  onVolumeChange: (volume: number) => void;
  onToggleMute?: () => void;
  rate: number;
  onRateChange: (rate: number) => void;
  captions?: string;
  captionsEnabled?: boolean;
  onCaptionsChange?: (show: boolean) => void;
  expanded?: boolean;
  onExpand?: () => void;
};

const rates = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function MediaPlayer({
  title,
  poster,
  children,
  meta,
  actions,
  label,
  leading,
  fill,
  controlsVisible = true,
  playing,
  position,
  duration,
  onPlayingChange,
  onSeek,
  volume,
  onVolumeChange,
  onToggleMute,
  rate,
  onRateChange,
  captions,
  captionsEnabled,
  onCaptionsChange,
  expanded,
  onExpand,
}: MediaPlayerProps) {
  const beforeMute = useRef(75);
  function toggleMute() {
    if (onToggleMute) return onToggleMute();
    if (volume > 0) beforeMute.current = volume;
    onVolumeChange(volume ? 0 : beforeMute.current);
  }
  const length = Number.isFinite(duration)
    ? Math.max(0, Math.floor(duration))
    : 0;
  const current = Number.isFinite(position)
    ? Math.max(0, Math.min(length, Math.floor(position)))
    : 0;
  const speed = Number.isInteger(rate) ? rate.toFixed(1) : String(rate);
  return (
    <section
      className="g2-player"
      data-expanded={expanded || undefined}
      data-fill={fill || undefined}
      data-controls={controlsVisible ? undefined : "hidden"}
      aria-label={"播放器 · " + title}
    >
      {children ?? (
        <>
          <MediaArtwork src={poster} alt="" priority />
          <button
            type="button"
            className="g2-open"
            disabled={!length}
            aria-label={playing ? "在画面上暂停" : "在画面上播放"}
            aria-keyshortcuts={[
              "Space",
              "ArrowLeft",
              "ArrowRight",
              "M",
              onCaptionsChange && "C",
              onExpand && "F",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() => onPlayingChange(!playing)}
            onKeyDown={(event) => {
              if (
                event.ctrlKey ||
                event.altKey ||
                event.metaKey ||
                event.shiftKey ||
                event.nativeEvent.isComposing
              )
                return;
              const key = event.key.toLowerCase();
              if (key === "arrowleft" || key === "arrowright") {
                event.preventDefault();
                onSeek(
                  Math.min(
                    length,
                    Math.max(0, current + (key === "arrowleft" ? -10 : 10)),
                  ),
                );
              } else if (!event.repeat) {
                if (key === "m") toggleMute();
                if (key === "c") onCaptionsChange?.(!captionsEnabled);
                if (key === "f") onExpand?.();
              }
            }}
          />
        </>
      )}
      <div className="g2-player-top">
        {leading}
        {label && (
          <span
            data-glass-material="cinema"
            className="g2-player-label"
            data-playing={playing || undefined}
          >
            <PlayerIcon name="wave" />
            {label}
          </span>
        )}
        <div>{actions}</div>
      </div>
      {captionsEnabled && captions ? (
        <div className="g2-captions">
          <span>{captions}</span>
        </div>
      ) : (
        <div className="g2-player-title">
          <strong title={title}>{title}</strong>
          {meta && <div>{meta}</div>}
        </div>
      )}
      <GlassSurface className="g2-dock" material="cinema">
        <SeekBar max={length} value={current} onChange={onSeek} />
        <div className="g2-controls">
          <button
            type="button"
            className="g2-action g2-play"
            disabled={!length}
            aria-label={playing ? "暂停" : "播放"}
            onClick={() => onPlayingChange(!playing)}
          >
            <Icon name={playing ? "pause" : "play"} size={24} />
          </button>
          <button
            type="button"
            className="g2-action"
            disabled={!length}
            aria-label="后退 10 秒"
            onClick={() => onSeek(Math.max(current - 10, 0))}
          >
            <PlayerIcon name="back" />
          </button>
          <button
            type="button"
            className="g2-action"
            disabled={!length}
            aria-label="前进 10 秒"
            onClick={() => onSeek(Math.min(current + 10, length))}
          >
            <PlayerIcon name="forward" />
          </button>
          <div className="g2-sound">
            <button
              type="button"
              className="g2-action"
              aria-label={volume ? "静音" : "恢复音量"}
              onClick={toggleMute}
            >
              <PlayerIcon name={volume ? "sound" : "mute"} />
            </button>
            <Range
              label="音量"
              max={100}
              value={volume}
              valueText={volume + "%"}
              onChange={onVolumeChange}
            />
          </div>
          <span className="g2-time">
            {time(current)} <span>{time(length)}</span>
          </span>
          <button
            type="button"
            className="g2-action g2-speed"
            aria-label={"切换倍速，当前 " + speed + " 倍"}
            onClick={() =>
              onRateChange(rates[(rates.indexOf(rate) + 1) % rates.length] ?? 1)
            }
          >
            {speed}×
          </button>
          {onCaptionsChange && (
            <button
              type="button"
              className="g2-action g2-cc"
              aria-label="字幕"
              aria-pressed={!!captionsEnabled}
              onClick={() => onCaptionsChange(!captionsEnabled)}
            >
              <PlayerIcon name="captions" />
            </button>
          )}
          {onExpand && (
            <button
              type="button"
              className="g2-action"
              aria-label={expanded ? "退出全屏" : "全屏"}
              onClick={onExpand}
            >
              <PlayerIcon name={expanded ? "shrink" : "expand"} />
            </button>
          )}
        </div>
      </GlassSurface>
    </section>
  );
}
