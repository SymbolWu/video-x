export const themes = [
  {
    id: "rose",
    label: "玫瑰",
    dark: "#ff7096",
    light: "#a82451",
    glow: ["142 166 255", "243 181 122"],
  },
  {
    id: "amber",
    label: "琥珀",
    dark: "#f0b072",
    light: "#895016",
    glow: ["255 126 96", "170 150 255"],
  },
  {
    id: "coral",
    label: "珊瑚",
    dark: "#ff8f6b",
    light: "#ac3a28",
    glow: ["255 110 150", "140 160 255"],
  },
  {
    id: "jade",
    label: "翡翠",
    dark: "#5fd3a8",
    light: "#126951",
    glow: ["90 180 255", "240 200 120"],
  },
  {
    id: "azure",
    label: "天青",
    dark: "#6fa8ff",
    light: "#255aa7",
    glow: ["160 120 255", "90 210 200"],
  },
  {
    id: "violet",
    label: "紫罗兰",
    dark: "#a98bfa",
    light: "#6343a6",
    glow: ["255 120 180", "110 180 255"],
  },
] as const;

export type Theme = (typeof themes)[number];
type AppearanceScope =
  | "viewer"
  | "admin"
  | "gallery"
  | "glass-ui"
  | "glass-ui-v2";
type Appearance = "dark" | "light";
export type AppearancePreferences = { appearance: Appearance; theme: Theme };

export function loadAppearancePreferences(
  scope: AppearanceScope,
): AppearancePreferences {
  try {
    const saved = localStorage.getItem(`video-x-${scope}-theme`);
    const id =
      saved === "blue" ? "azure" : saved === "orchid" ? "violet" : saved;
    return {
      appearance:
        localStorage.getItem(`video-x-${scope}-appearance`) === "light"
          ? "light"
          : "dark",
      theme: themes.find((theme) => theme.id === id) ?? themes[0],
    };
  } catch {
    return { appearance: "dark", theme: themes[0] };
  }
}

export function applyAppearancePreferences({
  appearance,
  theme,
}: AppearancePreferences) {
  const root = document.documentElement;
  const accent = theme[appearance];
  const rgb = [1, 3, 5]
    .map((offset) => Number.parseInt(accent.slice(offset, offset + 2), 16))
    .join(" ");
  root.dataset.vxAppearance = appearance;
  root.style.setProperty("--accent", accent);
  root.style.setProperty("--accent-on-dark", theme.dark);
  root.style.setProperty("--accent-rgb", rgb);
  root.style.setProperty("--glow-b-rgb", theme.glow[0]);
  root.style.setProperty("--glow-c-rgb", theme.glow[1]);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", appearance === "light" ? "#f5f6fa" : "#101115");
}

export function saveAppearancePreferences(
  scope: AppearanceScope,
  preferences: AppearancePreferences,
) {
  applyAppearancePreferences(preferences);
  try {
    localStorage.setItem(`video-x-${scope}-theme`, preferences.theme.id);
    localStorage.setItem(`video-x-${scope}-appearance`, preferences.appearance);
  } catch {
    // The current page still applies the preference when storage is unavailable.
  }
}
