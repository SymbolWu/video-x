import { icon, mountIcons } from "./icons.js";

export { icon };

/* ---------- 基础工具 ---------- */
export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
export const starRow = (n = 0) => "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n);
export const fmtDate = (iso) => (iso ? iso.replaceAll("-", ".").slice(5) : "");
export const percent = (n) => `${Math.round(n)}%`;

/* ---------- 背景层 ---------- */
export function mountScene() {
  mountIcons();
  for (const cls of ["app-bg", "aurora", "grain"]) {
    if (document.querySelector("." + cls)) continue;
    const node = document.createElement("div");
    node.className = cls;
    if (cls === "aurora") node.innerHTML = "<i></i><i></i><i></i>";
    document.body.prepend(node);
  }
  document.body.style.position = "relative";
}

/* ---------- 指针柔光：给所有 .mat[data-sheen] 一块随鼠标移动的高光 ---------- */
export function initSheen() {
  document.addEventListener(
    "pointermove",
    (event) => {
      const el = event.target.closest?.(".mat[data-sheen]");
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${event.clientX - r.left}px`);
      el.style.setProperty("--my", `${event.clientY - r.top}px`);
    },
    { passive: true },
  );
}

/* ---------- 路由：#/film/dune2?from=library ---------- */
export function parseHash() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [pathPart, queryPart] = raw.split("?");
  const segs = pathPart.split("/").filter(Boolean);
  return {
    segs,
    name: segs[0] || "discover",
    id: segs[1] || "",
    query: new URLSearchParams(queryPart || ""),
  };
}
export function go(path) {
  if (location.hash === "#" + path) return;
  location.hash = path;
}
export function route(onChange) {
  const run = () => onChange(parseHash());
  window.addEventListener("hashchange", run);
  run();
}

/* ---------- 浮层与提示 ---------- */
let toastTimer;
export function toast(text) {
  let node = document.querySelector(".toast");
  if (!node) {
    node = document.createElement("div");
    node.className = "toast mat mat-panel";
    node.setAttribute("role", "status");
    document.body.append(node);
  }
  node.innerHTML = `${icon("check-circle")}<span>${esc(text)}</span>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.remove(), 2400);
}

let openMenu = null;
export function closeMenu() {
  openMenu?.remove();
  openMenu = null;
  document.querySelectorAll("[data-menu-open]").forEach((b) => b.removeAttribute("data-menu-open"));
}
document.addEventListener("pointerdown", (e) => {
  if (!openMenu) return;
  if (openMenu.contains(e.target) || e.target.closest("[data-menu-trigger]")) return;
  closeMenu();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeMenu();
});

export function menu(trigger, html, { align = "end", width } = {}) {
  const already = trigger.hasAttribute("data-menu-open");
  closeMenu();
  if (already) return;
  const box = document.createElement("div");
  box.className = "popover mat mat-panel";
  box.setAttribute("role", "menu");
  box.innerHTML = html;
  if (width) box.style.width = width;
  document.body.append(box);
  const r = trigger.getBoundingClientRect();
  const w = box.offsetWidth;
  box.style.top = `${r.bottom + 6}px`;
  box.style.left = (align === "end" ? Math.max(8, r.right - w) : r.left) + "px";
  trigger.setAttribute("data-menu-open", "");
  openMenu = box;
}

/* ---------- 滚动条位置稳定的滚动容器 ---------- */
export function scrollTopReset(el) {
  el?.scrollTo({ top: 0 });
}

/* ---------- 数字/文本 ---------- */
export const runtimeText = (m) => `${Math.floor(m / 60)} 小时 ${m % 60} 分`;
export const compactRuntime = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
export const initials = (name) => name.slice(0, 1);
