import { useEffect, useState } from "react";
import { routes, type Kind } from "./AdminShell";
function legacyDestination(): Kind | undefined {
  if (location.hash === "#changes") return "intake";
  if (location.hash === "#sources") return "settings";
}
function locationKind(): Kind {
  const segment = location.hash.slice(1).split("/")[0];
  return (
    legacyDestination() ??
    (Object.keys(routes) as Kind[]).find(
      (k) => routes[k] === (segment === "media-v2" ? "media" : segment),
    ) ??
    "intake"
  );
}
function profileId() {
  return (
    location.hash.match(
      /^#(?:actors|series|collections)\/([0-9a-f-]{36})$/i,
    )?.[1] ?? ""
  );
}
function filmId() {
  return (
    location.hash.match(/^#(?:media|media-v2)\/([0-9a-f-]{36})$/i)?.[1] ?? ""
  );
}

function navigate(hash: string, state: object) {
  history.pushState(state, "", hash);
  window.dispatchEvent(new Event("hashchange"));
}

export function openFilm(id: string) {
  if (location.hash === "#media/" + id) return;
  navigate("#media/" + id, { returnToFilmList: true });
}

export function openEpisode(id: string) {
  history.replaceState(
    { ...history.state, episodeOrigin: { id, scroll: window.scrollY } },
    "",
  );
  navigate("#media/" + id, { returnToFilmList: true, returnToEpisode: true });
}

export function openIntakeForEdition() {
  history.replaceState({ ...history.state, restoreVersions: true }, "");
  navigate("#ingest", { returnToEdition: true });
}

export function openDraft(id: string) {
  const queueHash = location.hash.startsWith("#ingest")
    ? location.hash
    : "#ingest";
  history.replaceState(
    { ...history.state, queueScroll: window.scrollY, queueFocus: id },
    "",
  );
  navigate("#draft/" + id, {
    returnToQueue: true,
    queueHash,
    intakeFilters: history.state?.intakeFilters,
  });
}

export function goToIntake(path: string, state: object = {}) {
  const hash = path ? "#ingest/" + path : "#ingest";
  if (history.state?.returnToEdition) {
    history.replaceState({ ...state, returnToEdition: true }, "", hash);
    window.dispatchEvent(new Event("hashchange"));
  } else navigate(hash, state);
}

export function returnFromDraft(batchId?: string) {
  if (history.state?.returnToQueue) history.back();
  else location.hash = batchId ? "ingest/batch/" + batchId : "ingest/drafts";
}

export function returnFromFilm() {
  if (history.state?.returnToFilmList) history.back();
  else location.hash = "media";
}
export function useAdminRoute() {
  function current() {
    return {
      kind: locationKind(),
      recordId: profileId(),
      filmId: filmId(),
      draft: location.hash.startsWith("#draft/"),
      intakePath: String(
        location.hash.startsWith("#draft/")
          ? (history.state?.queueHash ?? "#ingest")
          : location.hash,
      )
        .split("/")
        .slice(1)
        .join("/"),
    };
  }
  const [route, setRoute] = useState(current);
  useEffect(() => {
    function navigate() {
      const legacy = legacyDestination();
      if (legacy) history.replaceState(history.state, "", "#" + routes[legacy]);
      const mediaV2 = location.hash.match(/^#media-v2(\/.*)?$/);
      if (mediaV2)
        history.replaceState(history.state, "", "#media" + (mediaV2[1] ?? ""));
      const next = current();
      setRoute(next);
      if (next.recordId || next.filmId || next.draft || !history.state?.catalog)
        window.scrollTo(0, 0);
    }
    navigate();
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  return route;
}
