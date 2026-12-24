import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap, ApiError, type Schemas } from "@video-x/sdk-ts";
import {
  Button,
  Card,
  Icon,
  SectionHeader,
  Segmented,
} from "@video-x/glass-ui";
import {
  favoriteLabels,
  ratingLabel,
  seenLabels,
  type Filters,
} from "../library/filterModel";

type Selection = {
  source?: { filters: Schemas["PickFilters"]; label: string };
  filtered: boolean;
  seen: Filters["seen"];
  amount: 1 | 10 | 20;
  sessionId?: string;
};
const initial: Selection = { filtered: false, seen: "all", amount: 10 };

export function useDrawState(profile: string) {
  const key = "vx-draw-" + profile;
  const [selection, setSelection] = useState<Selection>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
      if (
        saved?.sessionId &&
        [1, 10, 20].includes(saved.amount) &&
        Object.hasOwn(seenLabels, saved.seen)
      )
        return saved;
    } catch {
      /* Storage can be disabled. */
    }
    return initial;
  });
  const [librarySelection, setLibrarySelection] = useState<Selection>();
  function save(next: Selection) {
    setLibrarySelection(undefined);
    setSelection(next);
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* Retain it in memory. */
    }
  }
  function fromLibrary(
    params: Schemas["PickFilters"],
    filters: Filters,
    category: string,
  ) {
    const { q, categoryId, episodesOnly, year, favorite, ratingMin, unrated } =
      params;
    const label = [
      q && "「" + q + "」",
      categoryId && category,
      episodesOnly && "仅分集",
      year,
      filters.favorite !== "all" && favoriteLabels.film[filters.favorite],
      filters.rating !== "all" && ratingLabel(filters.rating),
    ]
      .filter(Boolean)
      .join(" · ");
    const source = label
      ? {
          filters: {
            q,
            categoryId,
            episodesOnly,
            year,
            favorite,
            ratingMin,
            unrated,
          },
          label,
        }
      : undefined;
    setLibrarySelection({
      ...initial,
      source,
      filtered: !!source,
      seen: filters.seen,
    });
  }
  return { selection, librarySelection, save, fromLibrary };
}

export function RandomPage({
  selection,
  save,
  card,
  open,
}: Pick<ReturnType<typeof useDrawState>, "selection" | "save"> & {
  card: (film: Schemas["Media"]) => ReactNode;
  open: (film: Schemas["Media"]) => void;
}) {
  const cache = useQueryClient();
  const [draft, edit] = useState<Selection | null>(
    selection.sessionId ? null : selection,
  );
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const { sessionId, amount, source } = selection;
  const current = useQuery({
    queryKey: ["film-draw", sessionId],
    enabled: !!sessionId,
    retry: false,
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/api/discover/draw/{id}", {
          params: { path: { id: sessionId! } },
          signal,
        }),
      ),
  });
  const result = current.data;
  const isExpired = (e: Error | null) =>
    e instanceof ApiError && e.code === "PICKS_EXPIRED";
  const expired = isExpired(error) || isExpired(current.error);
  async function draw(options: Selection, previous?: Schemas["DrawResult"]) {
    if (pending.current) return;
    const request = new AbortController();
    pending.current = request;
    if (!previous) edit(options);
    setBusy(true);
    setError(null);
    try {
      if (previous)
        await cache.cancelQueries({
          queryKey: ["film-draw", previous.sessionId],
        });
      const next = await unwrap(
        api.POST("/api/discover/draw", {
          signal: request.signal,
          body: {
            amount: options.amount,
            filters: {
              ...(options.filtered ? options.source?.filters : {}),
              watched:
                options.seen === "all" ? undefined : options.seen === "watched",
            },
            sessionId: previous?.sessionId,
            batch: previous?.batch,
          },
        }),
      );
      if (request.signal.aborted) return;
      cache.setQueryData(["film-draw", next.sessionId], next);
      save({ ...options, sessionId: next.sessionId });
      edit(null);
      if (options.amount === 1 && next.items[0]) open(next.items[0]);
    } catch (e) {
      if (!request.signal.aborted) {
        if (e instanceof Error && isExpired(e)) edit(options);
        setError(e as Error);
      }
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }
  const form = draft ?? (expired ? selection : null);
  const all = result && result.total <= amount;
  return (
    <section className="draw-page">
      <SectionHeader
        title="随便看看"
        description={
          !form && result
            ? [
                result.items.length + " 部",
                selection.filtered ? source?.label : "全部影片",
                selection.seen === "all" ? "" : seenLabels[selection.seen],
                "第 " + result.batch + " 批",
              ]
                .filter(Boolean)
                .join(" · ")
            : undefined
        }
        actions={
          !form && result ? (
            <div className="draw-actions">
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  edit(selection);
                  setError(null);
                }}
              >
                调整条件
              </Button>
              <Button
                size="sm"
                variant="primary"
                loading={busy}
                disabled={all}
                icon={<Icon name="refresh" size={14} />}
                onClick={() => void draw(selection, result)}
              >
                {busy ? "选片中…" : amount === 1 ? "再抽一部" : "换一批"}
              </Button>
            </div>
          ) : undefined
        }
      />
      {expired && <p role="status">本轮选片已过期，已保留条件，请重新抽取。</p>}
      {error && !isExpired(error) && <p role="alert">{error.message}</p>}
      {!form && current.error && (
        <p role="alert">
          读取失败{" "}
          <Button variant="ghost" onClick={() => void current.refetch()}>
            重试
          </Button>
        </p>
      )}
      {form ? (
        <Card ariaLabel="选片条件">
          <fieldset className="draw-options" disabled={busy}>
            <div>
              <h3>选片范围</h3>
              {source ? (
                <Segmented
                  block
                  label="选片范围"
                  value={form.filtered ? "filtered" : "all"}
                  options={[
                    { value: "filtered", label: "当前筛选结果" },
                    { value: "all", label: "全部影片" },
                  ]}
                  onValueChange={(v) =>
                    edit({ ...form, filtered: v === "filtered" })
                  }
                />
              ) : (
                <p>全部影片</p>
              )}
              {form.filtered && <p>{source?.label}</p>}
            </div>
            <div>
              <h3>选片数量</h3>
              <Segmented
                block
                label="选片数量"
                value={String(form.amount)}
                options={[1, 10, 20].map((n) => ({
                  value: String(n),
                  label: n + " 部",
                }))}
                onValueChange={(v) =>
                  edit({ ...form, amount: Number(v) as Selection["amount"] })
                }
              />
            </div>
            <div>
              <h3>观看状态</h3>
              <Segmented
                block
                label="观看状态"
                value={form.seen}
                options={Object.entries(seenLabels).map(([value, label]) => ({
                  value,
                  label,
                }))}
                onValueChange={(v) =>
                  edit({ ...form, seen: v as Filters["seen"] })
                }
              />
            </div>
            <div className="draw-actions">
              {result && !expired && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    edit(null);
                    setError(null);
                  }}
                >
                  取消
                </Button>
              )}
              <Button
                icon={<Icon name="refresh" size={16} />}
                loading={busy}
                size="lg"
                variant="primary"
                onClick={() => void draw(form)}
              >
                {busy ? "选片中…" : expired ? "重新抽取" : "随机选片"}
              </Button>
            </div>
          </fieldset>
        </Card>
      ) : result ? (
        <>
          {!result.items.length ? (
            <p className="discover-empty">没有匹配的影片，请调整条件</p>
          ) : all ? (
            <p role="status">已展示全部匹配影片</p>
          ) : null}
          <div className="vx-film-grid">{result.items.map(card)}</div>
        </>
      ) : (
        !current.error && <p>正在读取…</p>
      )}
    </section>
  );
}
