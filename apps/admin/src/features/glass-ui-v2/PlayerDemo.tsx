import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Drawer, Icon } from "@video-x/glass-ui";
import { MediaAction, MediaPlayer } from "@video-x/glass-ui/v2";
import { useSamples } from "./useSamples";

function useTimeline(
  id: string,
  duration: number,
  playing: boolean,
  rate: number,
) {
  const { checkpoints } = useSamples();
  const [times, setTimes] = useState(() => Object.fromEntries(checkpoints));
  const position = times[id] ?? 0;
  useEffect(() => {
    checkpoints.set(id, position);
  }, [checkpoints, id, position]);
  const running = playing && position < duration;
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const tick = window.setInterval(() => {
      const now = performance.now();
      const delta = (rate * (now - last)) / 1000;
      last = now;
      setTimes((old) => ({
        ...old,
        [id]: Math.min((old[id] ?? 0) + delta, duration),
      }));
    }, 250);
    return () => window.clearInterval(tick);
  }, [running, rate, duration, id]);
  return {
    position,
    running,
    seek: (seconds: number) => setTimes((old) => ({ ...old, [id]: seconds })),
  };
}

export function PlayerDemo({ showDetails = false }: { showDetails?: boolean }) {
  const {
    current,
    select,
    movies,
    favorites,
    toggleFavorite,
    play,
    autoplay,
    setAutoplay,
  } = useSamples();
  const [queue, setQueue] = useState(false);
  const [rate, setRate] = useState(1);
  const [volume, setVolume] = useState(72);
  const [muted, setMuted] = useState(false);
  const [captions, setCaptions] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const { position, running, seek } = useTimeline(
    current.id,
    current.duration,
    autoplay,
    rate,
  );
  // Mount the controls before showModal so the browser can focus the picture.
  useLayoutEffect(() => {
    if (expanded) dialog.current?.showModal();
  }, [expanded]);
  function player(full: boolean) {
    return (
      <MediaPlayer
        title={current.title}
        poster={current.cover}
        label={running ? "模拟播放中" : "播放器预览"}
        meta={
          <>
            <span>
              {current.year}　·　{current.genre}
            </span>
            <span className="studio-quality">{current.quality}</span>
          </>
        }
        actions={
          <>
            {showDetails && !full && (
              <MediaAction
                label="影片详情"
                icon="info"
                onClick={() =>
                  select({ kind: "film", item: current, edit: false })
                }
              />
            )}
            <MediaAction
              icon="heart"
              label={"收藏" + current.title}
              pressed={favorites.includes(current.id)}
              onClick={() => toggleFavorite(current.id)}
            />
            {!full && (
              <MediaAction
                icon="queue"
                label="播放队列"
                onClick={() => setQueue(true)}
              />
            )}
          </>
        }
        playing={running}
        position={position}
        duration={current.duration}
        onPlayingChange={(next) => {
          if (next && position >= current.duration) seek(0);
          setAutoplay(next);
        }}
        onSeek={(value) => {
          seek(value);
          if (value === current.duration) setAutoplay(false);
        }}
        rate={rate}
        onRateChange={setRate}
        volume={muted ? 0 : volume}
        onVolumeChange={(value) => {
          if (value > 0) setVolume(value);
          setMuted(value === 0);
        }}
        onToggleMute={() => setMuted((previous) => !previous)}
        captions={current.caption}
        captionsEnabled={captions}
        onCaptionsChange={setCaptions}
        expanded={full}
        onExpand={() => {
          if (full) dialog.current?.close();
          else setExpanded(true);
        }}
      />
    );
  }
  return (
    <>
      {player(false)}
      <dialog
        ref={dialog}
        aria-label="全屏播放预览"
        className="studio-fullscreen"
        onClose={() => setExpanded(false)}
      >
        {expanded && player(true)}
      </dialog>
      <Drawer title="播放队列" open={queue} onClose={() => setQueue(false)}>
        <div className="studio-list">
          {movies.map((item) => (
            <button
              type="button"
              key={item.id}
              aria-current={current.id === item.id ? "true" : undefined}
              onClick={() => {
                setQueue(false);
                play(item.id);
              }}
            >
              <img src={item.cover} alt="" />
              <span>
                {item.title}
                <small>
                  {item.genre} · {item.quality}
                </small>
              </span>
              <Icon name={current.id === item.id ? "activity" : "play"} />
            </button>
          ))}
        </div>
      </Drawer>
    </>
  );
}
