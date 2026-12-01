export const viewerThemes = [
  {
    id: "rose",
    label: "玫瑰",
    color: "#ff7096",
    bg: "#08090c",
    rgb: "255 112 150",
    glow: ["255 112 150", "142 166 255", "243 181 122"],
  },
  {
    id: "amber",
    label: "琥珀",
    color: "#f0b072",
    bg: "#08090c",
    rgb: "240 176 114",
    glow: ["240 176 114", "255 126 96", "170 150 255"],
  },
  {
    id: "coral",
    label: "珊瑚",
    color: "#ff8f6b",
    bg: "#08090c",
    rgb: "255 143 107",
    glow: ["255 143 107", "255 110 150", "140 160 255"],
  },
  {
    id: "jade",
    label: "翡翠",
    color: "#5fd3a8",
    bg: "#08090c",
    rgb: "95 211 168",
    glow: ["95 211 168", "90 180 255", "240 200 120"],
  },
  {
    id: "azure",
    label: "天青",
    color: "#6fa8ff",
    bg: "#08090c",
    rgb: "111 168 255",
    glow: ["111 168 255", "160 120 255", "90 210 200"],
  },
  {
    id: "violet",
    label: "紫罗兰",
    color: "#a98bfa",
    bg: "#08090c",
    rgb: "169 139 250",
    glow: ["169 139 250", "255 120 180", "110 180 255"],
  },
] as const;

export type ViewerTheme = (typeof viewerThemes)[number];

export function loadViewerTheme() {
  try {
    const saved = localStorage.getItem("video-x-viewer-theme");
    const id =
      saved === "blue" ? "azure" : saved === "orchid" ? "violet" : saved;
    return viewerThemes.find((theme) => theme.id === id) ?? viewerThemes[0];
  } catch {
    return viewerThemes[0];
  }
}
