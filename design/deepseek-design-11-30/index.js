import { mountIcons } from "./assets/js/icons.js";

mountIcons();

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
