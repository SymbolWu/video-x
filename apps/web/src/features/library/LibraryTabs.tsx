import { PageHeader, Tabs, TabsList, TabsTrigger } from "@video-x/ui";
import { libraryEntityLabels, type LibraryEntity } from "./libraryModel";

const tabs = ["film", "actor", "series", "special"] as const;

export function LibraryTabs({
  desktop,
  entity,
  facts,
  setTab,
}: {
  desktop: boolean;
  entity: LibraryEntity;
  facts?: { films: number; actors: number; series: number };
  setTab: (entity: LibraryEntity) => void;
}) {
  return (
    <>
      {desktop && (
        <PageHeader
          className="vx-library-heading"
          title="片库"
          meta={
            facts
              ? `${facts.films} 部影片 · ${facts.actors} 位演员 · ${facts.series} 个系列`
              : undefined
          }
        />
      )}
      <Tabs
        value={entity}
        onValueChange={(value) => {
          const tab = tabs.find((tab) => tab === value);
          if (tab) setTab(tab);
        }}
        variant="underline"
        className="vx-entity-tabs"
      >
        <TabsList label="片库视图">
          {tabs.map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {libraryEntityLabels[tab]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </>
  );
}
