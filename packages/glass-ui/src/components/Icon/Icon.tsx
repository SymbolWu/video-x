import type { ReactNode } from "react";

export const iconPaths = {
  activity: <path d="M3 12h4l2.5-7L14 19l2.5-7H21" />,
  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 17h.01" />
    </>
  ),
  arrow: <path d="m14 5-7 7 7 7" />,
  arrowRight: <path d="M5 12h14m-5-5 5 5-5 5" />,
  bookmark: <path d="M6 4h12v17l-6-4-6 4Z" />,
  calendar: (
    <path d="M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm-1 5h16M8 3v4m8-4v4" />
  ),
  captions: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="3" />
      <path d="M10 10a2.5 2.5 0 1 0 0 4m8-4a2.5 2.5 0 1 0 0 4" />
    </>
  ),
  check: <path d="m5 12 4 4L19 6" />,
  chevron: <path d="m9 5 7 7-7 7" />,
  chevronLeft: <path d="m14 6-6 6 6 6" />,
  chevronRight: <path d="m10 6 6 6-6 6" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  cpu: (
    <path d="M8 8h8v8H8zM4 9h2M4 15h2M18 9h2M18 15h2M9 4v2M15 4v2M9 18v2M15 18v2" />
  ),
  discover: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.7 8.3-2.1 5.3-5.3 2.1 2.1-5.3Z" />
    </>
  ),
  dots: (
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>
  ),
  trash: <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />,
  edit: <path d="m15 4 5 5M4 20l4-1L21 6l-5-5L3 14l1 6Z" />,
  quickEdit: (
    <>
      <path d="M10 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M7 8h7M7 12h3" />
      <path
        d="m18 10-5.5 7H17l-1 5 6-8h-5z"
        fill="currentColor"
        strokeWidth="1.1"
      />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  eyeOff: (
    <>
      <path d="m3 3 18 18M10.6 6.6A8 8 0 0 1 12 6.5c5.4 0 9.5 5.5 9.5 5.5a15.4 15.4 0 0 1-2.3 2.4M6.1 8.2A16.2 16.2 0 0 0 2.5 12s4.1 5.5 9.5 5.5a9 9 0 0 0 3.5-.7" />
      <path d="M10.4 10.4a2.3 2.3 0 0 0 3.2 3.2" />
    </>
  ),
  film: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 4v16m10-16v16M3 9h4m-4 6h4m10-6h4m-4 6h4" />
    </>
  ),
  filmGrid: <path d="M4 4h16v16H4zM4 9h16M4 15h16M9 4v16M15 4v16" />,
  filter: (
    <>
      <path d="M4 7h16M4 17h16" />
      <circle cx="9" cy="7" r="2" fill="currentColor" />
      <circle cx="15" cy="17" r="2" fill="currentColor" />
    </>
  ),
  folder: <path d="M3 7V5h6l2 3h10v12H3Z" />,
  folderRounded: (
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  ),
  globe: (
    <path d="M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0ZM2 12h20M12 2c6 5 6 15 0 20-6-5-6-15 0-20Z" />
  ),
  grid: (
    <>
      <rect x="4" y="4" width="6" height="6" rx="1" />
      <rect x="14" y="4" width="6" height="6" rx="1" />
      <rect x="4" y="14" width="6" height="6" rx="1" />
      <rect x="14" y="14" width="6" height="6" rx="1" />
    </>
  ),
  heart: (
    <path d="M20.5 4.9a5.2 5.2 0 0 0-7.4 0L12 6l-1.1-1.1a5.2 5.2 0 0 0-7.4 7.4L12 21l8.5-8.7a5.2 5.2 0 0 0 0-7.4Z" />
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  inbox: <path d="M3 13 5.5 5h13L21 13v6H3zM3 13h5l1 2h6l1-2h5" />,
  landscape: <path d="M3 5h18v14H3z" />,
  layers: <path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5" />,
  library: <path d="M4 4h5v16H4zM13 4h5v16h-5zM21 5v14" />,
  list: <path d="M4 6h2m3 0h11M4 12h2m3 0h11M4 18h2m3 0h11" />,
  logOut: <path d="M10 4H4v16h6M10 12h11m-4-4 4 4-4 4" />,
  pause: (
    <>
      <rect
        x="7"
        y="5"
        width="3.5"
        height="14"
        rx="0.6"
        fill="currentColor"
        strokeWidth="0"
      />
      <rect
        x="13.5"
        y="5"
        width="3.5"
        height="14"
        rx="0.6"
        fill="currentColor"
        strokeWidth="0"
      />
    </>
  ),
  play: <path d="m8 4 12 8-12 8Z" fill="currentColor" strokeWidth="0" />,
  plus: <path d="M12 5v14M5 12h14" />,
  queue: <path d="M3 6h17M3 12h11M3 18h11m3-4 4 3-4 3Z" />,
  refresh: <path d="M20 8V3l-4 4a8 8 0 1 0 3 9M20 3h-5" />,
  search: (
    <>
      <circle cx="10.7" cy="10.7" r="6.7" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  settings: (
    <path d="m9 3-1 3-3 1-2 3 2 2v3l2 3h3l2 3 3-2 3-1v-3l3-2-2-3V7l-3-1-2-3H9Zm7 9a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" />
  ),
  sort: <path d="M8 4v16m-4-4 4 4 4-4M15 5h6M15 10h4M15 15h2" />,
  star: (
    <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z" />
  ),
  tag: (
    <path d="M20 13.5 13.5 20a2 2 0 0 1-2.8 0L4 13.3V4h9.3l6.7 6.7a2 2 0 0 1 0 2.8zM8 8h.01" />
  ),
  upload: <path d="M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6" />,
  upRight: <path d="M7 17 17 7M9 7h8v8" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2" />
    </>
  ),
  users: (
    <path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 1 1 0 7M18 20a6 6 0 0 0-2-4.5" />
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof iconPaths;

export const iconNames = Object.keys(iconPaths) as IconName[];

export function Icon({
  name,
  size = 20,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      aria-hidden="true"
    >
      {iconPaths[name] ?? iconPaths.grid}
    </svg>
  );
}
