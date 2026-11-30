import { icon, mountIcons } from "./icons.js";

export { icon };

/* ---------- 基础工具 ---------- */
export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
export const fmtDate = (iso) => (iso ? iso.replaceAll("-", ".").slice(5) : "");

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

/* ---------- 图片：把 -2x.webp 自动补成 1x/2x srcset ---------- */
export function upgradeImages(root = document) {
  root.querySelectorAll('img[src$="-2x.webp"]:not([srcset])').forEach((img) => {
    const src = img.getAttribute("src");
    img.srcset = `${src.replace("-2x.webp", "-1x.webp")} 1x, ${src} 2x`;
    if (!img.getAttribute("loading")) img.loading = "lazy";
    img.decoding = "async";
  });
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
let toastHost = null;
export function setToastHost(el) {
  toastHost = el;
}
export function toast(text) {
  let node = document.querySelector(".toast");
  if (!node) {
    node = document.createElement("div");
    node.className = "toast mat mat-panel" + (toastHost ? " toast-inline" : "");
    node.setAttribute("role", "status");
    (toastHost || document.body).append(node);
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

/* ---------- 数字/文本 ---------- */
export const runtimeText = (m) => `${Math.floor(m / 60)} 小时 ${m % 60} 分`;
export const compactRuntime = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
export const initials = (name) => name.slice(0, 1);