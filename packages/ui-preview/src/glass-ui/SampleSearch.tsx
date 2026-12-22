import { useEffect, useRef, useState } from "react";
import { Button, Empty, Icon, SearchPanel } from "@video-x/glass-ui";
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
  const matchedMovies = movies.filter(
    (item) =>
      (!collection || collection.films.includes(item.id)) && match(item.title),
  );
  const matchedActors = actors.filter(
    (item) => !collection && match(item.name),
  );
  const groups = [
    {
      label: "影片",
      items: matchedMovies.map((item) => ({
        id: item.id,
        title: item.title,
        artwork: <img src={item.cover} alt="" />,
        meta: item.year + " · " + item.genre,
        onSelect: () => select({ kind: "film", item, edit: false }),
      })),
    },
    {
      label: "演员",
      items: matchedActors.map((item) => ({
        id: item.id,
        title: item.name,
        artwork: <img src={item.portrait} alt="" />,
        meta: item.films.length + " 部作品",
        onSelect: () => select({ kind: "actor", item, edit: false }),
      })),
    },
    {
      label: "系列",
      items: series
        .filter((item) => !collection && match(item.name))
        .map((item) => ({
          id: item.name,
          title: item.name,
          artwork: (
            <img
              src={movies.find((film) => item.films.includes(film.id))?.cover}
              alt=""
            />
          ),
          meta: item.films.length + " 部作品",
          onSelect: () => {
            setQuery("");
            setCollection(item);
          },
        })),
    },
  ];
  return (
    <div ref={root}>
      <SearchPanel
        label="搜索片库、演员、系列"
        placeholder={collection ? "搜索系列中的影片" : "搜索影片、演员、系列…"}
        value={query}
        onValueChange={setQuery}
        groups={groups}
        summary={`${matchedMovies.length} 部影片 · ${matchedActors.length} 位人物`}
        leading={
          collection && (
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
          )
        }
      >
        {groups.every((group) => !group.items.length) && (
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
      </SearchPanel>
    </div>
  );
}
