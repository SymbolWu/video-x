import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { ErrorNotice } from "@video-x/ui";
import { PublishedWorkspace } from "../features/film-editor/PublishedWorkspace";
import { AdminShell } from "./AdminShell";
import {
  openEpisode,
  openFilm,
  openIntakeForEdition,
  returnFromFilm,
  useAdminRoute,
} from "./AdminRoute";
import { CatalogPage } from "../features/catalog/CatalogPage";
import { ProfileEditor } from "../features/catalog/ProfileEditor";
import { CategoryPage } from "../features/catalog/CategoryPage";
import { TagPage } from "../features/dictionaries/TagPage";
import { StudioPage } from "../features/dictionaries/Dictionary";
import {
  ActorEnrichment,
  ArchivedRecords,
} from "../features/catalog/CatalogTools";
import { SystemStatus } from "../features/operations/SystemStatus";
import { JobsPage } from "../features/operations/JobsPage";
import { Intake } from "../features/intake/Intake";

export function Admin({
  userName,
  logout,
}: {
  userName: string;
  logout: () => Promise<void>;
}) {
  const { kind, recordId, filmId, draft } = useAdminRoute();
  const [person, setPerson] = useState<Schemas["Person"] | null>(null);
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: () => unwrap(api.GET("/api/categories")),
  });
  const pending = useQuery({
    queryKey: ["intake", "pending-count"],
    queryFn: async () =>
      (
        await unwrap(
          api.GET("/api/imports", {
            params: { query: { status: "pending", pageSize: 1 } },
          }),
        )
      ).total,
  });
  const options = categories.data ?? [];
  function page() {
    switch (kind) {
      case "intake":
        return (
          <Intake
            categories={options}
            toMedia={openFilm}
            returnToEdition={
              !draft && history.state?.returnToEdition
                ? () => history.back()
                : undefined
            }
          />
        );
      case "media":
        return filmId ? (
          <PublishedWorkspace
            key={filmId}
            id={filmId}
            categories={options}
            back={returnFromFilm}
            navigation={{
              restoredEpisode: history.state?.episodeOrigin,
              restoreVersions: !!history.state?.restoreVersions,
              inEpisode: !!history.state?.returnToEpisode,
              openEpisode,
              openIntake: openIntakeForEdition,
            }}
          />
        ) : (
          <CatalogPage
            key={kind}
            kind={kind}
            detailId=""
            categories={options}
          />
        );
      case "people":
      case "franchises":
      case "collections":
        return (
          <CatalogPage
            key={kind}
            kind={kind}
            detailId={recordId}
            categories={options}
          />
        );
      case "categories":
        return <CategoryPage query={categories} />;
      case "tags":
        return <TagPage categories={categories} />;
      case "organizations":
        return <StudioPage />;
      case "jobs":
        return <JobsPage />;
      case "settings":
        return <SystemStatus />;
      case "archive":
        return <ArchivedRecords />;
      case "enrich":
        return <ActorEnrichment editPerson={setPerson} />;
    }
  }
  return (
    <AdminShell
      kind={kind}
      draftEditing={draft}
      filmEditing={!!filmId}
      pending={pending.data}
      userName={userName}
      logout={logout}
    >
      {kind !== "categories" && kind !== "tags" && (
        <ErrorNotice error={categories.error} />
      )}
      {page()}
      {kind === "enrich" && person && (
        <ProfileEditor
          kind="people"
          selected={person}
          categories={options}
          close={() => setPerson(null)}
        />
      )}
    </AdminShell>
  );
}
