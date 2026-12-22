import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AppearanceControls } from "@video-x/glass-ui/appearance-controls";
import { Segmented } from "@video-x/glass-ui/segmented";
import {
  saveAppearancePreferences,
  type AppearancePreferences,
} from "@video-x/glass-ui/appearance";
import { categories, componentHref } from "./sections";

export function usePreviewSettings(
  scope: "glass-ui" | "glass-ui-v2",
  initial: AppearancePreferences,
) {
  const [appearance, setAppearance] = useState(initial);
  const [density, setDensity] = useState<"compact" | "standard">("compact");
  function updateAppearance(next: AppearancePreferences) {
    saveAppearancePreferences(scope, next);
    setAppearance(next);
  }
  return { appearance, updateAppearance, density, setDensity };
}
type Settings = ReturnType<typeof usePreviewSettings>;

export function PreviewFrame({
  settings,
  brand = "Glass UI",
  home = "./glass-ui.html",
  menu,
  rail,
  title,
  intro,
  kicker,
  children,
}: {
  settings: Settings;
  brand?: string;
  home?: string;
  menu?: ReactNode;
  rail: ReactNode;
  title: string;
  intro?: string;
  kicker?: string;
  children: ReactNode;
}) {
  const { density, setDensity, appearance, updateAppearance } = settings;
  return (
    <div className="glass-preview">
      <header className="glass-preview-top">
        {menu}
        <a className="glass-preview-brand" href={home}>
          video—x <span>{brand}</span>
        </a>
        <div className="glass-preview-settings">
          <div className="glass-preview-density">
            <span aria-hidden="true">密度</span>
            <Segmented
              variant="pills"
              label="密度"
              value={density}
              options={[
                { value: "compact", label: "紧凑" },
                { value: "standard", label: "标准" },
              ]}
              onValueChange={(mode) => {
                document.documentElement.dataset.vxDensity = mode;
                setDensity(mode);
              }}
            />
          </div>
          <AppearanceControls value={appearance} onChange={updateAppearance} />
        </div>
      </header>
      <div className="glass-preview-shell">
        {rail}
        <main className="glass-preview-main">
          <header className="glass-preview-header">
            {kicker && <span className="glass-preview-kicker">{kicker}</span>}
            <h1>{title}</h1>
            {intro && <p>{intro}</p>}
          </header>
          {children}
        </main>
      </div>
    </div>
  );
}

export const foundations = [
  { id: "color", title: "颜色令牌" },
  { id: "scale", title: "排版" },
  { id: "focus", title: "间距与圆角" },
  { id: "glass", title: "毛玻璃" },
  { id: "theme", title: "主色与焦点" },
];

export function PreviewRail({
  hash,
  sections = foundations,
  top,
  extra,
  results,
  previous,
  close,
}: {
  hash: string;
  sections?: typeof foundations;
  top?: ReactNode;
  extra?: ReactNode;
  results?: ReactNode;
  previous?: ReactNode;
  close?: () => void;
}) {
  const componentNav = useRef<HTMLElement>(null);
  const hasShortcuts = !!extra;
  useLayoutEffect(() => {
    const nav = componentNav.current;
    const current = nav?.querySelector('[aria-current="page"]');
    if (!nav) return;
    if (!current) {
      if (hasShortcuts) nav.scrollTop = 0;
      return;
    }
    const revealCurrent = () => {
      const { top, bottom } = nav.getBoundingClientRect();
      const link = current.getBoundingClientRect();
      if (link.top < top) {
        nav.scrollTop += Math.floor(link.top - top);
      } else if (link.bottom > bottom) {
        nav.scrollTop += Math.ceil(link.bottom - bottom);
      }
    };
    revealCurrent();
    const observer = new ResizeObserver(revealCurrent);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [hash, results, hasShortcuts]);

  return (
    <aside
      className="glass-preview-rail"
      onClick={
        close
          ? (event) => {
              if (event.target instanceof Element && event.target.closest("a"))
                close();
            }
          : undefined
      }
    >
      {top}
      {results ?? (
        <>
          <nav aria-label="设计基线">
            <span className="glass-preview-nav-label">基础</span>
            {sections.map(({ id, title }) => (
              <a
                key={id}
                href={"#" + id}
                aria-current={hash === "#" + id ? "location" : undefined}
              >
                {title}
              </a>
            ))}
          </nav>
          <nav
            ref={componentNav}
            aria-label="组件与场景"
            className="glass-preview-components"
          >
            {extra}
            <a
              href="#components"
              aria-current={hash === "#components" ? "page" : undefined}
            >
              全部组件
            </a>
            {categories.map(({ id, label, components }) => (
              <div
                key={id}
                role="group"
                aria-label={label}
                className="glass-preview-nav-group"
              >
                <span className="glass-preview-nav-label">{label}</span>
                {components.map(([name, title]) => {
                  const href = componentHref(name);
                  return (
                    <a
                      key={name}
                      href={href}
                      aria-current={hash === href ? "page" : undefined}
                    >
                      <span>{name}</span>
                      <span>{title}</span>
                    </a>
                  );
                })}
              </div>
            ))}
            <a
              href="#scenarios"
              aria-current={hash === "#scenarios" ? "page" : undefined}
            >
              组合场景
            </a>
          </nav>
        </>
      )}
      {previous ?? (
        <a className="glass-preview-previous" href="./gallery.html">
          现有组件库 <span aria-hidden="true">↗</span>
        </a>
      )}
    </aside>
  );
}
