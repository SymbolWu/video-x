const paths = {
  activity: "M3 12h4l2.5-7L14 19l2.5-7H21",
  arrow: "M5 12h14m-5-5 5 5-5 5",
  bookmark: "M6 3h12v18l-6-4.5L6 21z",
  calendar:
    "M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm-1 5h16M8 3v4m8-4v4",
  chevronLeft: "m14 6-6 6 6 6",
  chevronRight: "m10 6 6 6-6 6",
  cpu: "M8 8h8v8H8zM4 9h2M4 15h2M18 9h2M18 15h2M9 4v2M15 4v2M9 18v2M15 18v2",
  edit: "m15 4 5 5M4 20l4-1L21 6l-5-5L3 14l1 6Z",
  film: "M4 3h16v18H4zM4 8h16M4 16h16M8 3v18M16 3v18",
  filmGrid: "M4 4h16v16H4zM4 9h16M4 15h16M9 4v16M15 4v16",
  folder: "M3 5h6l2 3h10v12H3V5Z",
  folderRounded:
    "M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  globe:
    "M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0ZM2 12h20M12 2c6 5 6 15 0 20-6-5-6-15 0-20Z",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  inbox: "M3 13 5.5 5h13L21 13v6H3zM3 13h5l1 2h6l1-2h5",
  layers: "m12 3 9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17l9 5 9-5",
  landscape: "M3 5h18v14H3z",
  list: "M4 6h2m3 0h11M4 12h2m3 0h11M4 18h2m3 0h11",
  library: "M4 4h5v16H4zM13 4h5v16h-5zM21 5v14",
  play: "m9 5 11 7-11 7V5Z",
  plus: "M12 5v14M5 12h14",
  refresh: "M20 8V3l-4 4a8 8 0 1 0 3 9M20 3h-5",
  search: "m21 21-5-5M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z",
  settings:
    "m9 3-1 3-3 1-2 3 2 2v3l2 3h3l2 3 3-2 3-1v-3l3-2-2-3V7l-3-1-2-3H9Zm7 9a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  tag: "M20 13.5 13.5 20a2 2 0 0 1-2.8 0L4 13.3V4h9.3l6.7 6.7a2 2 0 0 1 0 2.8zM8 8h.01",
  upload: "M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6",
  user: "M20 21v-2a7 7 0 0 0-14 0v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  users:
    "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 1 1 0 7M18 20a6 6 0 0 0-2-4.5",
} as const;
export const studioNavIcons = {
  intake: "inbox",
  media: "filmGrid",
  people: "users",
  franchises: "layers",
  categories: "folderRounded",
  collections: "bookmark",
  tags: "tag",
  organizations: "film",
  enrich: "refresh",
  jobs: "activity",
  archive: "folder",
  settings: "cpu",
} as const;
export function StudioIcon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      className="icon sm"
      width={16}
      height={16}
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
