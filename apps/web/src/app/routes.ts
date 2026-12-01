import type { LibraryScope } from "../features/library/WorkProfile";

export type ViewerNav = "发现" | "片库" | "收藏" | "我的";

const navPaths: Record<ViewerNav, string> = {
  发现: "discover",
  片库: "library",
  收藏: "collections",
  我的: "me",
};

const pathNavs: Record<string, ViewerNav> = {
  discover: "发现",
  library: "片库",
  collections: "收藏",
  me: "我的",
};

export type ViewerRoute = {
  nav: ViewerNav;
  scope?: LibraryScope;
  filmId?: string;
};

export function routeFromHash(hash: string): ViewerRoute {
  const clean = hash.replace(/^#\/?/, "");
  const [pathPart, queryPart = ""] = clean.split("?");
  const parts = (pathPart ?? "").split("/").filter(Boolean);
  if (parts[0] === "film" && parts[1]) return { nav: "片库", filmId: parts[1] };
  const nav = pathNavs[parts[0] ?? ""] ?? "发现";
  const name = new URLSearchParams(queryPart).get("name") ?? "";
  if (nav === "片库" && parts[2]) {
    const kind =
      parts[1] === "person" ? "演员" : parts[1] === "series" ? "系列" : null;
    if (kind) return { nav, scope: { kind, id: parts[2], name } };
  }
  if (nav === "收藏" && parts[1]) {
    return { nav, scope: { kind: "收藏夹", id: parts[1], name } };
  }
  return { nav };
}

export function hashForRoute(
  nav: ViewerNav,
  scope?: LibraryScope | null,
  filmId?: string | null,
) {
  if (filmId) return "#/film/" + filmId;
  if (!scope) return "#/" + navPaths[nav];
  const name = scope.name ? "?name=" + encodeURIComponent(scope.name) : "";
  if (scope.kind === "收藏夹") return "#/collections/" + scope.id + name;
  return (
    "#/library/" +
    (scope.kind === "演员" ? "person" : "series") +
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
