import type { ReactNode } from "react";
import { PageHeader, Tabs } from "@video-x/glass-ui";
import { libraryEntityLabels, type LibraryEntity } from "./libraryModel";

const tabs = ["film", "actor", "series", "special"] as const;

export function LibraryTabs({
  enabled,
  desktop,
  entity,
  facts,
  setTab,
  actions,
  children,
}: {
  enabled: boolean;
  desktop: boolean;
  entity: LibraryEntity;
  facts?: { films: number; actors: number; series: number };
  setTab: (entity: LibraryEntity) => void;
  actions?: ReactNode;
  children: ReactNode;
}) {
  if (!enabled) return children;
  return (
    <section className="vx-entity-tabs" aria-label="片库视图">
      {desktop && (
        <PageHeader
          title="片库"
          description={
            facts
              ? `${facts.films} 部影片 · ${facts.actors} 位演员 · ${facts.series} 个系列`
              : undefined
          }
          actions={actions}
        />
      )}
      <Tabs
        value={entity}
        onValueChange={(value) => {
          const tab = tabs.find((tab) => tab === value);
          if (tab) setTab(tab);
        }}
        items={tabs.map((key) => ({
          key,
          label: libraryEntityLabels[key],
          children: key === entity ? children : null,
        }))}
      />
    </section>
  );
}
