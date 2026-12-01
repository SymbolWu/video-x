// 主题只换主色与氛围光：六套主色，六种氛围。选择存在 localStorage。
import { icon } from "./icons.js";

export const THEMES = [
  { id: "rose", name: "玫瑰", en: "Rose", accent: "#ff7096" },
  { id: "amber", name: "琥珀", en: "Amber", accent: "#f0b072" },
  { id: "coral", name: "珊瑚", en: "Coral", accent: "#ff8f6b" },
  { id: "jade", name: "翡翠", en: "Jade", accent: "#5fd3a8" },
  { id: "azure", name: "天青", en: "Azure", accent: "#6fa8ff" },
  { id: "violet", name: "紫罗兰", en: "Violet", accent: "#a98bfa" },
];
const KEY = "vx-theme";

export function currentTheme() {
  const id = document.documentElement.dataset.theme || "rose";
  return THEMES.find((t) => t.id === id) || THEMES[0];
}

export function applyTheme(id, { persist = true } = {}) {
  const theme = THEMES.find((t) => t.id === id) || THEMES[0];
  document.documentElement.dataset.theme = theme.id;
  if (persist) {
    try {
      localStorage.setItem(KEY, theme.id);
    } catch {
      /* 隐私模式忽略 */
    }
  }
  document.querySelectorAll("[data-theme-id]").forEach((el) => {
    el.setAttribute("aria-checked", String(el.dataset.themeId === theme.id));
    el.setAttribute("aria-pressed", String(el.dataset.themeId === theme.id));
  });
  document.dispatchEvent(new CustomEvent("vx-theme", { detail: theme.id }));
  return theme.id;
}

const rows = () =>
  THEMES.map(
    (t) => `
    <button class="theme-row" role="menuitemradio" data-theme-id="${t.id}" aria-checked="false">
      <i style="--c: ${t.accent}"></i>
      <span>${t.name}</span>
      <small>${t.accent.toUpperCase()}</small>
    </button>`,
  ).join("");

/** web / admin 右下角的主题入口；嵌在总览 iframe 里时不显示。 */
export function mountThemeDock() {
  if (window.self !== window.top) return;
  if (document.querySelector(".theme-dock")) return;
  const dock = document.createElement("div");
  dock.className = "theme-dock";
  dock.innerHTML = `
    <div class="theme-dock-menu" role="menu" aria-label="主题主色" hidden>
      <div class="theme-dock-title">主色 · 影响强调与氛围光</div>
      ${rows()}
    </div>
    <button class="theme-dock-btn" aria-label="切换主题" aria-expanded="false">
      ${icon("palette", "ic-18")}
    </button>`;
  document.body.append(dock);

  const btn = dock.querySelector(".theme-dock-btn");
  const panel = dock.querySelector(".theme-dock-menu");
  const close = () => {
    panel.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  };
  btn.addEventListener("click", () => {
    const open = panel.hidden;
    panel.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (open) panel.querySelector('[aria-checked="true"]')?.focus();
  });
  dock.addEventListener("click", (event) => {
    const row = event.target.closest("[data-theme-id]");
    if (!row) return;
    applyTheme(row.dataset.themeId);
    close();
    btn.focus();
  });
  panel.addEventListener("keydown", (event) => {
    const rows = [...panel.querySelectorAll(".theme-row")];
    const index = rows.indexOf(document.activeElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      rows[(index + 1 + rows.length) % rows.length].focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      rows[(index - 1 + rows.length) % rows.length].focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      rows[0].focus();
    } else if (event.key === "End") {
      event.preventDefault();
      rows[rows.length - 1].focus();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      close();
      btn.focus();
    }
  });
  document.addEventListener("pointerdown", (event) => {
    if (!panel.hidden && !dock.contains(event.target)) close();
  });
  applyTheme(currentTheme().id, { persist: false });
}

/** 供总览与手机「我的」使用的色板。 */
export function themeSwatchesHTML() {
  const active = currentTheme().id;
  return THEMES.map(
    (t) => `
    <button class="theme-chip" data-theme-id="${t.id}" aria-pressed="${t.id === active}" aria-label="${t.name} ${t.accent}">
      <i style="--c: ${t.accent}"></i><span>${t.name}</span>
    </button>`,
  ).join("");
}