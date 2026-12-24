import type { LibraryScope } from "../features/library/libraryModel";

export const viewerNavLabels = {
  discover: "发现",
  library: "片库",
  collections: "收藏",
  me: "我的",
} as const;

export type ViewerNav = keyof typeof viewerNavLabels;

export function isViewerNav(value: string): value is ViewerNav {
  return Object.hasOwn(viewerNavLabels, value);
}

export type DiscoverView = "daily" | "history" | "random";
export type ViewerRoute = {
  discover?: DiscoverView;
  nav: ViewerNav;
  scope?: LibraryScope;
  filmId?: string;
};

export function routeFromHash(hash: string): ViewerRoute {
  const clean = hash.replace(/^#\/?/, "");
  const [pathPart, queryPart = ""] = clean.split("?");
  const parts = (pathPart ?? "").split("/").filter(Boolean);
  const [section = "", subpath, id] = parts;
  if (section === "film" && subpath) return { nav: "library", filmId: subpath };
  const nav = isViewerNav(section) ? section : "discover";
  if (
    nav === "discover" &&
    (subpath === "daily" || subpath === "history" || subpath === "random")
  )
    return { nav, discover: subpath };
  const name = new URLSearchParams(queryPart).get("name") ?? "";
  if (nav === "library" && id) {
    const kind =
      subpath === "special"
        ? "special"
        : subpath === "person"
          ? "actor"
          : subpath === "series"
            ? "series"
            : null;
    if (kind) return { nav, scope: { kind, id, name } };
  }
  if (nav === "collections" && subpath) {
    return { nav, scope: { kind: "collection", id: subpath, name } };
  }
  return { nav };
}

export function hashForRoute(
  nav: ViewerNav,
  scope?: LibraryScope | null,
  filmId?: string | null,
) {
  if (filmId) return "#/film/" + filmId;
  if (!scope) return "#/" + nav;
  const name = scope.name ? "?name=" + encodeURIComponent(scope.name) : "";
  if (scope.kind === "collection") return "#/collections/" + scope.id + name;
  return (
    "#/library/" +
    (scope.kind === "actor" ? "person" : scope.kind) +
    "/" +
    scope.id +
    name
  );
}

export function sameRoute(
  nav: ViewerNav,
  scope: LibraryScope | null | undefined,
  route: ViewerRoute,
) {
  return (
    !route.filmId &&
    nav === route.nav &&
    (scope?.kind ?? null) === (route.scope?.kind ?? null) &&
    (scope?.id ?? null) === (route.scope?.id ?? null)
  );
}
