import type { ComponentProps, ReactNode } from "react";
import { PageHeader, Tabs } from "@video-x/glass-ui";
import { LibraryToolbar } from "./LibraryToolbar";
import { libraryEntityLabels, type LibraryEntity } from "./libraryModel";

const tabs = ["film", "actor", "series", "special"] as const;

export function LibraryView({
  enabled,
  desktop,
  toolbar,
  facts,
  setTab,
  actions,
  children,
}: {
  enabled: boolean;
  desktop: boolean;
  toolbar: ComponentProps<typeof LibraryToolbar>;
  facts?: { films: number; actors: number; series: number };
  setTab: (entity: LibraryEntity) => void;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { entity } = toolbar;
  const content = (
    <>
      <LibraryToolbar {...toolbar} />
      {children}
    </>
  );
  if (!enabled) return content;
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
          children: key === entity ? content : null,
        }))}
      />
    </section>
  );
}
