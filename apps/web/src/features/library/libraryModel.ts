export const libraryEntityLabels = {
  film: "影片",
  actor: "演员",
  series: "系列",
} as const;

export type LibraryEntity = keyof typeof libraryEntityLabels;

export const libraryScopeLabels = {
  actor: libraryEntityLabels.actor,
  series: libraryEntityLabels.series,
  collection: "收藏夹",
} as const;

export type LibraryScope = {
  kind: keyof typeof libraryScopeLabels;
  id: string;
  name: string;
};

export type OpenLibraryScope = (
  name: string,
  kind: LibraryScope["kind"],
  id: string,
  trigger?: HTMLElement,
) => void;
