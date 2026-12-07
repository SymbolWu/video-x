import { PageHeader, Tabs, TabsList, TabsTrigger } from "@video-x/ui";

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
        onValueChange={setTab}
        variant="underline"
        className="vx-entity-tabs"
      >
        <TabsList label="片库视图">
          {tabs.map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {tab}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </>
  );
}
