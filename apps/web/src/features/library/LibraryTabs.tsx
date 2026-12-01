import type { CSSProperties } from "react";

const tabs = ["影片", "演员", "系列"];

export function LibraryTabs({
  desktop,
  entity,
  facts,
  setTab,
}: {
  desktop: boolean;
  entity: string;
  facts?: { films: number; actors: number; series: number };
  setTab: (name: string) => void;
}) {
  return (
    <>
      {desktop && (
        <header className="vx-library-heading">
          <h1>片库</h1>
          {facts && (
            <p>
              {facts.films} 部影片 · {facts.actors} 位演员 · {facts.series}{" "}
              个系列
            </p>
          )}
        </header>
      )}
      <div
        className="vx-entity-tabs"
        role="tablist"
        aria-label="片库视图"
        style={{ "--entity-index": tabs.indexOf(entity) } as CSSProperties}
      >
        {tabs.map((tab, index) => (
          <button
            role="tab"
            aria-selected={entity === tab}
            key={tab}
            tabIndex={entity === tab ? 0 : -1}
            onKeyDown={(event) => {
              const next =
                event.key === "ArrowRight"
                  ? (index + 1) % tabs.length
                  : event.key === "ArrowLeft"
                    ? (index + tabs.length - 1) % tabs.length
                    : event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? tabs.length - 1
                        : -1;
              if (next < 0) return;
              event.preventDefault();
              setTab(tabs[next]!);
              event.currentTarget.parentElement
                ?.querySelectorAll("button")
                [next]?.focus();
            }}
            onClick={() => setTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>
    </>
  );
}
