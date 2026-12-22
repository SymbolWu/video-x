import { useEffect, useRef, useState } from "react";
import { Button, Empty, Icon, SearchField } from "@video-x/glass-ui";
import { series } from "./data";
import { useSamples } from "./useSamples";

export function SampleSearch() {
  const { movies, actors, select } = useSamples();
  const [query, setQuery] = useState("");
  const [collection, setCollection] = useState<(typeof series)[number]>();
  const root = useRef<HTMLDivElement>(null);
  function focusField() {
    root.current?.querySelector("input")?.focus();
  }
  useEffect(() => {
    // Let the dialog remember the trigger before moving focus to the field.
    const frame = requestAnimationFrame(focusField);
    return () => cancelAnimationFrame(frame);
  }, [collection]);
  const keyword = query.trim().toLowerCase();
  const match = (name: string) => name.toLowerCase().includes(keyword);
  const groups = [
    {
      title: "影片",
      items: movies
        .filter(
          (item) =>
            (!collection || collection.films.includes(item.id)) &&
            match(item.title),
        )
        .map((item) => ({
          id: item.id,
          name: item.title,
          image: item.cover,
          meta: item.year + " · " + item.genre,
          pick: () => select({ kind: "film", item, edit: false }),
        })),
    },
    {
      title: "演员",
      items: actors
        .filter((item) => !collection && match(item.name))
        .map((item) => ({
          id: item.id,
          name: item.name,
          image: item.portrait,
          meta: item.films.length + " 部作品",
          pick: () => select({ kind: "actor", item, edit: false }),
        })),
    },
    {
      title: "系列",
      items: series
        .filter((item) => !collection && match(item.name))
        .map((item) => ({
          id: item.name,
          name: item.name,
          image: movies.find((film) => item.films.includes(film.id))?.cover,
          meta: item.films.length + " 部影片",
          pick: () => {
            setQuery("");
            setCollection(item);
          },
        })),
    },
  ];
  const first = groups.find((group) => group.items.length)?.items[0];
  return (
    <div
      className="studio-film-search"
      ref={root}
      onKeyDown={(event) => {
        if (
          event.nativeEvent.isComposing ||
          !["ArrowUp", "ArrowDown"].includes(event.key)
        )
          return;
        const hits = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            "input, .studio-list button",
          ),
        );
        const index = hits.indexOf(event.target as HTMLElement);
        if (index < 0) return;
        event.preventDefault();
        hits[
          (index + (event.key === "ArrowDown" ? 1 : -1) + hits.length) %
            hits.length
        ]?.focus();
      }}
    >
      {collection && (
        <Button
          variant="ghost"
          icon={<Icon name="chevronLeft" size={15} />}
          onClick={() => {
            setQuery("");
            setCollection(undefined);
          }}
        >
          {collection.name} · 返回全部
        </Button>
      )}
      <SearchField
        label="搜索片库、演员、系列"
        placeholder={collection ? "搜索系列中的影片" : "搜索影片、演员、系列…"}
        value={query}
        onValueChange={setQuery}
        onSearch={(value) => {
          if (value) first?.pick();
          else focusField();
        }}
      />
      <div className="studio-search-hits">
        {groups.map(
          ({ title, items }) =>
            items.length > 0 && (
              <section key={title} aria-label={title}>
                <h3>{title}</h3>
                <div className="studio-list">
                  {items.map((hit) => (
                    <button key={hit.id} type="button" onClick={hit.pick}>
                      <img src={hit.image} alt="" />
                      <span>{hit.name}</span>
                      <small>{hit.meta}</small>
                      <Icon name="chevronRight" size={15} />
                    </button>
                  ))}
                </div>
              </section>
            ),
        )}
        {!first && (
          <Empty
            title="没有匹配的结果"
            action={
              <Button
                onClick={() => {
                  setQuery("");
                  focusField();
                }}
              >
                清除搜索
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}
