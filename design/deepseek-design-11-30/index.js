import { mountIcons } from "./assets/js/icons.js";
import { THEMES, applyTheme, currentTheme } from "./assets/js/theme.js";

mountIcons();

// 主题色板：点一下同时切换本页与三端 iframe
const grid = document.getElementById("theme-grid");
if (grid) {
  grid.innerHTML = THEMES.map(
    (t) => `
    <button class="theme-card" data-theme-id="${t.id}" aria-pressed="false">
      <span class="theme-preview" style="--c: ${t.accent}">
        <i class="t-dot"></i>
        <span class="t-btn">播放</span>
        <span class="t-chip">4K UHD</span>
      </span>
      <span class="theme-meta"><b>${t.name}</b><span class="hex">${t.en} · ${t.accent.toUpperCase()}</span></span>
    </button>`,
  ).join("");

  const syncFrame = (frame) => {
    try {
      const doc = frame.contentDocument;
      if (!doc || !doc.documentElement) return;
      doc.documentElement.dataset.theme = currentTheme().id;
    } catch {
      /* 跨域时忽略 */
    }
  };
  const syncFrames = () => document.querySelectorAll("iframe").forEach(syncFrame);

  grid.addEventListener("click", (event) => {
    const card = event.target.closest("[data-theme-id]");
    if (!card) return;
    applyTheme(card.dataset.themeId);
    syncFrames();
  });

  document.querySelectorAll("iframe").forEach((frame) => {
    frame.addEventListener("load", () => syncFrame(frame));
    if (frame.contentDocument?.readyState === "complete") syncFrame(frame);
  });
  // 预览图偶尔比父页面晚一拍加载完，补一次
  setTimeout(syncFrames, 500);
  applyTheme(currentTheme().id, { persist: false });
  syncFrames();
}

// 预览窗按卡片宽度整体缩放 iframe，页面上看到的是真实运行页面，不是截图。
function fit() {
  document.querySelectorAll("[data-fit]").forEach((card) => {
    const box = card.querySelector(".shot");
    const frame = box?.querySelector("iframe");
    if (!frame) return;
    const baseW = Number(frame.dataset.w) || 1440;
    const baseH = Number(frame.dataset.h) || 900;
    const width = box.clientWidth;
    if (!width) return;
    const scale = width / baseW;
    frame.style.transform = `scale(${scale})`;
    box.style.height = Math.round(baseH * scale) + "px";
  });
}
fit();
window.addEventListener("resize", fit);
window.addEventListener("load", fit);