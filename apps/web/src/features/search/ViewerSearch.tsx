import { useQueries } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import { Button, EmptyState, Modal, SearchField, Spinner } from "@video-x/ui";
import { Art } from "../../shared/Art";
import { Icon } from "../../shared/Icon";
import "./search.css";

type Result = {
  id: string;
  title: string;
  secondary: string;
  art?: string | null;
  pick: () => void;
};

export function ViewerSearch({
  close,
  film,
  related,
}: {
  close: () => void;
  film: (value: Schemas["Media"]) => void;
  related: (name: string, kind: "演员" | "系列", id: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [selected, select] = useState(-1);
  useEffect(() => {
    root.current?.querySelector<HTMLInputElement>(".vx-search-input")?.focus();
  }, []);
  const q = useDeferredValue(query.trim());
  const results = useQueries({
    queries: [
      {
        queryKey: ["viewer-search", "films", q],
        queryFn: ({ signal }) =>
          unwrap(
            api.GET("/api/media", {
              params: { query: { q: q || undefined, pageSize: 5 } },
              signal,
            }),
          ),
      },
      {
        queryKey: ["viewer-search", "people", q],
        queryFn: ({ signal }) =>
          unwrap(
            api.GET("/api/people", {
              params: { query: { q: q || undefined, pageSize: 3 } },
              signal,
            }),
          ),
      },
      {
        queryKey: ["viewer-search", "series", q],
        queryFn: ({ signal }) =>
          unwrap(
            api.GET("/api/franchises", {
              params: { query: { q: q || undefined, pageSize: 2 } },
              signal,
            }),
          ),
      },
    ] as const,
  });
  const groups: [string, Result[]][] = [
    [
      "影片",
      (results[0].data?.items ?? []).map((item) => ({
        id: item.id,
        title: item.title,
        secondary: [item.releaseYear, item.categoryName]
          .filter(Boolean)
          .join(" · "),
        art: item.posterId ?? item.backdropId,
        pick: () => film(item),
      })),
    ],
    [
      "演员",
      (results[1].data?.items ?? []).map((item) => ({
        id: item.id,
        title: item.fullName,
        secondary: item.workCount + " 部作品",
        art: item.portraitId,
        pick: () => related(item.fullName, "演员", item.id),
      })),
    ],
    [
      "系列",
      (results[2].data?.items ?? []).map((item) => ({
        id: item.id,
        title: item.name,
        secondary: item.workCount + " 部作品",
        art: item.coverId ?? item.coverIds?.[0],
        pick: () => related(item.name, "系列", item.id),
      })),
    ],
  ];
  const list = groups.flatMap(([, items]) => items);
  const choose = (item: Result) => {
    close();
    item.pick();
  };
  const hasError = results.some((result) => result.isError);
  const pending = results.some((result) => result.isPending);
  return (
    <Modal className="viewer-search-dialog" title="搜索片库" close={close}>
      <div className="viewer-search" ref={root}>
        <SearchField
          value={query}
          onValueChange={(value) => {
            setQuery(value);
            select(-1);
          }}
          label="搜索片库、演员、系列"
          placeholder="搜索影片、演员、系列…"
          onKeyDown={(event) => {
            if (!list.length) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const next =
                selected < 0
                  ? event.key === "ArrowDown"
                    ? 0
                    : list.length - 1
                  : (selected +
                      (event.key === "ArrowDown" ? 1 : -1) +
                      list.length) %
                    list.length;
              select(next);
              document
                .getElementById("viewer-hit-" + list[next]?.id)
                ?.scrollIntoView({ block: "nearest" });
            }
            if (event.key === "Enter")
              choose(list[selected < 0 ? 0 : selected]!);
          }}
        />
        <div className="viewer-search-results">
          {groups.map(
            ([name, items]) =>
              items.length > 0 && (
                <section key={name}>
                  <h3>{name}</h3>
                  {items.map((item) => (
                    <button
                      key={item.id}
                      id={"viewer-hit-" + item.id}
                      type="button"
                      data-current={list[selected]?.id === item.id}
                      onClick={() => choose(item)}
                    >
                      <Art
                        id={item.art}
                        alt=""
                        fallback={name === "演员" ? "user" : "film"}
                      />
                      <span>
                        <strong>{item.title}</strong>
                        <small>{item.secondary}</small>
                      </span>
                      <Icon name="upRight" size={13} />
                    </button>
                  ))}
                </section>
              ),
          )}
          {hasError && (
            <EmptyState
              icon={<Icon name="alert" size={28} />}
              title="部分结果读取失败"
              description="搜索服务暂时不可用，请稍后重试。"
              action={
                <Button
                  size="sm"
                  onClick={() =>
                    results
                      .filter((result) => result.isError)
                      .forEach((result) => void result.refetch())
                  }
                >
                  重试
                </Button>
              }
            />
          )}
          {!list.length && pending && !hasError && (
            <div className="viewer-search-pending" role="status">
              <Spinner />
              <span>搜索中…</span>
            </div>
          )}
          {!list.length && !pending && !hasError && (
            <EmptyState
              icon={<Icon name="search" size={28} />}
              title="没有匹配的作品"
              description="换一个片名、演员或系列试试。"
            />
          )}
        </div>
        <footer className="viewer-search-help">
          <span>↑↓ 选择</span>
          <span>↵ 打开</span>
          <span>Esc 关闭</span>
          <span className="spacer" />
          <span>
            {results[0].data?.total ?? 0} 部影片 · {results[1].data?.total ?? 0}{" "}
            位人物
          </span>
        </footer>
      </div>
    </Modal>
  );
}
