import { useState } from "react";
import {
  Tag,
  Button,
  Field,
  Icon,
  Input,
  Modal,
  ActorCard,
  GlassSurface,
  MediaCard,
  type ActorCardProps,
} from "@video-x/glass-ui";
import type { Film, Person } from "./data";
import { useSamples } from "./useSamples";
import { SampleSearch } from "./SampleSearch";

export function FilmTile({
  item,
  variant = "landscape",
  onPlay,
}: {
  item: Film;
  variant?: "admin" | "landscape" | "poster";
  onPlay?: (id: string) => void;
}) {
  const { favorites, toggleFavorite, select, checkpoints } = useSamples();
  const admin = variant === "admin";
  const below = !admin && !!onPlay;
  return (
    <MediaCard
      variant={variant}
      captionPlacement={below ? "below" : "overlay"}
      onPlay={below ? () => onPlay(item.id) : undefined}
      duration={Math.round(item.duration / 60) + " 分钟"}
      progress={((checkpoints.get(item.id) ?? 0) / item.duration) * 100}
      title={item.title}
      cover={item.cover}
      quality={item.quality}
      rating={item.rating}
      meta={
        admin
          ? item.year + " · " + item.genre + " · 1 个版本"
          : item.year + "  ·  " + item.genre
      }
      status={
        <Tag variant="status" tone="success" dot>
          已发布
        </Tag>
      }
      favorite={favorites.includes(item.id)}
      onFavoriteChange={() => toggleFavorite(item.id)}
      onOpen={() => select({ kind: "film", item, edit: admin })}
    />
  );
}

export function ActorTile({
  item,
  variant = "viewer",
}: {
  item: Person;
  variant?: ActorCardProps["variant"];
}) {
  const { select } = useSamples();
  const admin = variant === "admin";
  return (
    <ActorCard
      variant={variant}
      name={item.name}
      portrait={item.portrait}
      meta={
        admin
          ? "关联 " + item.films.length + " 部影片"
          : item.role === "旁白"
            ? "旁白"
            : "饰 " + item.role
      }
      onOpen={() => select({ kind: "actor", item, edit: admin })}
    />
  );
}

function FilmDetails({
  film,
  onPlay,
}: {
  film: Film;
  onPlay: (id: string) => void;
}) {
  const { actors, favorites, toggleFavorite, queue, toggleQueued } =
    useSamples();
  const liked = favorites.includes(film.id);
  const queued = queue.some((item) => item.id === film.id);
  return (
    <div className="studio-details">
      <div className="studio-still">
        <img src={film.cover} alt="" />
        <GlassSurface material="cinema" className="studio-metadata">
          <span>
            {film.year} · {film.genre}
          </span>
          <span className="studio-quality">{film.quality}</span>
          <span>
            <Icon name="star" size={15} />
            {film.rating.toFixed(1)}
          </span>
        </GlassSurface>
      </div>
      <p>{film.description}</p>
      <div className="studio-credit">
        {actors
          .filter((actor) => actor.films.includes(film.id))
          .map((actor) => (
            <span key={actor.id}>
              <img src={actor.portrait} alt="" />
              {actor.name}
            </span>
          ))}
      </div>
      <div className="studio-detail-actions">
        <Button
          variant="primary"
          icon={<Icon name="play" />}
          onClick={() => onPlay(film.id)}
        >
          播放预览
        </Button>
        <Button
          className="studio-favorite"
          aria-pressed={liked}
          icon={<Icon name="heart" size={17} />}
          onClick={() => toggleFavorite(film.id)}
        >
          {liked ? "取消收藏" : "加入收藏"}
        </Button>
        <Button
          aria-pressed={queued}
          icon={<Icon name="queue" size={17} />}
          onClick={() => toggleQueued(film.id)}
        >
          {queued ? "移出播放列表" : "加入播放列表"}
        </Button>
      </div>
    </div>
  );
}
export function SampleDialog({ onPlay }: { onPlay?: (id: string) => void }) {
  const {
    selection: active,
    select,
    save,
    movies,
    playInCinema,
  } = useSamples();
  const selection = active === "search" ? undefined : active;
  const [draft, setDraft] = useState<string>();
  const target = selection?.item;
  const name = target && ("name" in target ? target.name : target.title);
  const value = draft ?? name ?? "";
  const close = () => {
    select(undefined);
    setDraft(undefined);
  };
  const title = selection?.edit
    ? selection.kind === "film"
      ? "编辑影片样例"
      : "编辑演员样例"
    : name;
  return (
    <Modal
      open={!!active}
      variant={active === "search" ? "search" : "default"}
      title={active === "search" ? "搜索片库" : (title ?? "")}
      onClose={close}
      footer={
        selection?.edit ? (
          <div className="glass-actions">
            <Button onClick={close}>取消</Button>
            <Button
              variant="primary"
              type="submit"
              form="studio-edit"
              disabled={!value.trim()}
            >
              保存
            </Button>
          </div>
        ) : undefined
      }
    >
      {active === "search" ? (
        <SampleSearch />
      ) : selection?.edit ? (
        <form
          className="studio-edit"
          id="studio-edit"
          onSubmit={(event) => {
            event.preventDefault();
            if (value.trim()) {
              save(selection, value.trim());
              setDraft(undefined);
            }
          }}
        >
          <img
            src={
              selection.kind === "film"
                ? selection.item.cover
                : selection.item.portrait
            }
            alt=""
          />
          <Field
            htmlFor="sample-title"
            label={selection.kind === "film" ? "片名" : "姓名"}
            hint="仅修改本次预览中的样例。"
            error={!value.trim() ? "名称不能为空" : undefined}
          >
            <Input
              id="sample-title"
              value={value}
              onChange={(event) => setDraft(event.target.value)}
              aria-invalid={!value.trim()}
              maxLength={80}
            />
          </Field>
        </form>
      ) : selection?.kind === "film" ? (
        <FilmDetails film={selection.item} onPlay={onPlay ?? playInCinema} />
      ) : selection?.kind === "actor" ? (
        <>
          <div className="studio-edit">
            <img src={selection.item.portrait} alt="" />
            <strong>参演作品 · {selection.item.films.length}</strong>
          </div>
          <div className="studio-list">
            {movies
              .filter((movie) => selection.item.films.includes(movie.id))
              .map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => select({ kind: "film", item, edit: false })}
                >
                  <img src={item.cover} alt="" />
                  <span>{item.title}</span>
                  <Icon name="chevronRight" />
                </button>
              ))}
          </div>
        </>
      ) : null}
    </Modal>
  );
}
