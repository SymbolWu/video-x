// 统一图标集：24 网格、1.6 描边、圆头圆角。集中注入一次 <symbol>，页面里只写 <svg><use/></svg>。
const P = {
  play: "M8.6 5.4v13.2L19.4 12z",
  pause: "M9 5v14M15 5v14",
  stop: "M7 7h10v10H7z",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20.5 20.5 16 16",
  heart: "M12 20s-7.2-4.4-8.8-8.6A4.7 4.7 0 0 1 12 6.5a4.7 4.7 0 0 1 8.8 4.9C19.2 15.6 12 20 12 20z",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  check: "M20 6.5 9.2 17.3 4 12.1",
  x: "M18 6 6 18M6 6l12 12",
  "chevron-down": "m6 9 6 6 6-6",
  "chevron-up": "m18 15-6-6-6 6",
  "chevron-right": "m9 6 6 6-6 6",
  "chevron-left": "m15 6-6 6 6 6",
  "arrow-right": "M4 12h15m-6-6 6 6-6 6",
  "arrow-left": "M20 12H5m6 6-6-6 6-6",
  "arrow-up-right": "M7 17 17 7M8 7h9v9",
  "more-h": "M6 12h.01M12 12h.01M18 12h.01",
  "more-v": "M12 6v.01M12 12v.01M12 18v.01",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  filter: "M4 6h16M7 12h10M10 18h4",
  sort: "M7 4v16m0 0-3.5-3.5M7 20l3.5-3.5M17 20V4m0 0-3.5 3.5M17 4l3.5 3.5",
  sliders: "M4 8h10M18 8h2M4 16h4M12 16h8M14 5v6M8 13v6",
  settings:
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7.1 19.7l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 14.9H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.3 8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9A1.7 1.7 0 0 0 10 3.9V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.6 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  film: "M4 4h16v16H4zM4 9h16M4 15h16M9 4v16M15 4v16",
  users:
    "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 20a6 6 0 0 0-2-4.5",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 21a7.5 7.5 0 0 1 15 0",
  layers: "m12 3 9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17l9 5 9-5",
  tag: "M20 13.5 13.5 20a2 2 0 0 1-2.8 0L4 13.3V4h9.3l6.7 6.7a2 2 0 0 1 0 2.8zM8 8h.01",
  folder: "M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  "hard-drive": "M3 12h18M5 12l1.6-6.2A2 2 0 0 1 8.5 4h7a2 2 0 0 1 1.9 1.8L19 12v5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM7.5 15.5h.01M11 15.5h.01",
  activity: "M3 12h4l2.5-7L14 19l2.5-7H21",
  star: "m12 3.6 2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.9-5.2 2.9 1-5.9L3.5 9.8l5.9-.8z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3 2",
  monitor: "M3 5h18v11H3zM9 20h6M12 16v4",
  smartphone: "M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM11 18h2",
  shield: "M12 3 20 6v6c0 5-4 7.5-8 9-4-1.5-8-4-8-9V6z",
  bell: "M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6zM10 20a2 2 0 0 0 4 0",
  command: "M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z",
  refresh: "M20.5 12a8.5 8.5 0 1 1-2.6-6.1M20.5 4v5h-5",
  download: "M12 4v11m0 0 4-4m-4 4-4-4M4 19h16",
  upload: "M12 20V9m0 0 4 4m-4-4-4 4M4 5h16",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  lock: "M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  cast: "M3 18.5a2.5 2.5 0 0 1 2.5 2.5M3 14a7 7 0 0 1 7 7M3 9.5A11.5 11.5 0 0 1 14.5 21M3 5h18v10",
  volume: "M4 9.5h3L12 5v14L7 14.5H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11",
  "volume-off": "M4 9.5h3L12 5v14L7 14.5H4zM16 9.5l5 5M21 9.5l-5 5",
  maximize: "M4 9V4h5M20 15v5h-5M15 4h5v5M9 20H4v-5",
  queue: "M4 6h12M4 12h12M4 18h7M17 15v6l5-3z",
  bookmark: "M6 3h12v18l-6-4.5L6 21z",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5h.01",
  alert: "M12 3.5 22 20H2zM12 9v5M12 17h.01",
  link: "M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1",
  external: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  trash: "M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v6M14 11v6",
  edit: "M4 20h4L20 8l-4-4L4 16zM15 5l4 4",
  copy: "M9 9h11v11H9zM4 15V4h11",
  move: "M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3",
  power: "M12 3v9M7.5 6.5a8 8 0 1 0 9 0",
  database: "M12 8c4.4 0 8-1.3 8-3s-3.6-3-8-3-8 1.3-8 3 3.6 3 8 3zM4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  cpu: "M8 8h8v8H8zM4 9h2M4 15h2M18 9h2M18 15h2M9 4v2M15 4v2M9 18v2M15 18v2",
  wifi: "M4 9a13 13 0 0 1 16 0M7 12.5a8.5 8.5 0 0 1 10 0M10 16a3.5 3.5 0 0 1 4 0M12 19.5h.01",
  "check-circle": "M21 11.5a9 9 0 1 1-4.6-7.8M21 4.5 12 13.5l-2.5-2.5",
  sparkle: "m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9z",
  palette: "M12 3a9 9 0 1 0 0 18c1.3 0 2-.9 2-2s-.7-2-2-2h-1.2a1.8 1.8 0 0 1 0-3.6H15a4 4 0 0 0 0-8h-3z",
  camera: "M4 8h3l1.5-2h7L17 8h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  subtitles: "M4 5h16v14H4zM7 11h4M7 15h8M14 11h3",
  scissors: "M6 4l12 12M6 20 18 8M8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
  "panel-left": "M4 4h16v16H4zM9 4v16",
  "rotate": "M4 10a8 8 0 0 1 14-3M20 4v5h-5M20 14a8 8 0 0 1-14 3M4 20v-5h5",
  compass: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z",
  flame: "M12 3c4 4 5 6 5 9a5 5 0 0 1-10 0c0-1.5.8-3 2-4 .3 1.5 1.2 2.3 2 2.5C10.4 8 11 5 12 3z",
  "mic-off": "M4 4l16 16",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
  smile: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01",
  "square-stack": "M8 8h12v12H8zM4 16V4h12",
  keyboard: "M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M7 14h10",
  inbox: "M3 13 5.5 5h13L21 13v6H3zM3 13h5l1 2h6l1-2h5",
  merge: "M8 6a2 2 0 1 0-4 0 2 2 0 0 0 4 0zM8 18a2 2 0 1 0-4 0 2 2 0 0 0 4 0zM20 12a2 2 0 1 0-4 0 2 2 0 0 0 4 0zM6 8v8M17.5 12H12a6 6 0 0 0-6-4",
  "corner-down-right": "M4 5v6a3 3 0 0 0 3 3h13M16 10l4 4-4 4",
  grip: "M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01",
};

// 面状图标：播放三角、实心圆点之类，描边在 12px 下会糊，直接填色
const SOLID = new Set(["play", "stop"]);
const sprite = Object.entries(P)
  .map(([k, d]) =>
    SOLID.has(k)
      ? `<symbol id="i-${k}" viewBox="0 0 24 24"><path d="${d}" fill="currentColor" stroke="none"/></symbol>`
      : `<symbol id="i-${k}" viewBox="0 0 24 24"><path d="${d}"/></symbol>`,
  )
  .join("");

export function mountIcons() {
  if (document.getElementById("vx-icons")) return;
  const host = document.createElement("div");
  host.id = "vx-icons";
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  host.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg">${sprite}</svg>`;
  document.body.prepend(host);
}

export function icon(name, cls = "") {
  return `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}
