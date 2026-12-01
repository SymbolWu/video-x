export const viewerThemes = [
  { id: "rose", label: "玫瑰", color: "#ff7096", bg: "#08090c" },
  { id: "amber", label: "琥珀", color: "#f0b072", bg: "#08090c" },
  { id: "coral", label: "珊瑚", color: "#ff8f6b", bg: "#08090c" },
  { id: "jade", label: "翡翠", color: "#5fd3a8", bg: "#08090c" },
  { id: "azure", label: "天青", color: "#6fa8ff", bg: "#08090c" },
  { id: "violet", label: "紫罗兰", color: "#a98bfa", bg: "#08090c" },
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
