import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  categories,
  componentHref,
  components,
  resolvePreviewHash,
} from "./sections";
import { ComponentIndex } from "./ComponentIndex";
import { Foundations } from "./Foundations";
import { referencePages } from "./Reference";
import { createRoot } from "react-dom/client";
import { AppearanceControls } from "@video-x/glass-ui/appearance-controls";
import { SegmentedControl } from "@video-x/glass-ui/segmented-control";
import {
  applyAppearancePreferences,
  loadAppearancePreferences,
  saveAppearancePreferences,
  type AppearancePreferences,
} from "@video-x/glass-ui/appearance";
import "@video-x/glass-ui/styles.css";
import "./preview.css";

const Scenarios = lazy(() =>
  import("./Scenarios").then((module) => ({ default: module.Scenarios })),
);

const initialAppearance = loadAppearancePreferences("glass-ui");
const sections = [
  { id: "color", title: "颜色令牌" },
  { id: "scale", title: "排版" },
  { id: "focus", title: "间距与圆角" },
  { id: "glass", title: "毛玻璃" },
  { id: "theme", title: "主色与焦点" },
];

function GlassPreview() {
  const [appearance, setAppearance] = useState(initialAppearance);
  const [density, setDensity] = useState<"standard" | "compact">("compact");
  const componentNav = useRef<HTMLElement>(null);

  const [hash, setHash] = useState(() => resolvePreviewHash(location.hash));
  useEffect(() => {
    function updateHash(event?: HashChangeEvent) {
      const focused = document.activeElement;
      // Let the current demo handle blur before React unmounts its controls.
      if (
        event &&
        focused instanceof HTMLElement &&
        !focused.closest(".glass-preview-rail")
      ) {
        focused.blur();
      }
      const next = resolvePreviewHash(location.hash);
      if (next !== location.hash) history.replaceState(null, "", next);
      setHash(next);
      if (next.startsWith("#component") || next === "#scenarios")
        window.scrollTo(0, 0);
    }
    updateHash();
    window.addEventListener("hashchange", updateHash);
    return () => window.removeEventListener("hashchange", updateHash);
  }, []);
  const component = components.find(([name]) => componentHref(name) === hash);
  const Page = component && referencePages.get(component[0]);
  const catalog = hash === "#components" || !!Page;
  const scenario = hash === "#scenarios";
  useEffect(() => {
    if (!catalog && !scenario && hash)
      document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [catalog, scenario, hash]);
  useLayoutEffect(() => {
    const nav = componentNav.current;
    const current = nav?.querySelector('[aria-current="page"]');
    if (!nav || !current) return;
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
  }, [hash]);

  function updateAppearance(next: AppearancePreferences) {
    saveAppearancePreferences("glass-ui", next);
    setAppearance(next);
  }

  return (
    <div className="glass-preview">
      <header className="glass-preview-top">
        <a className="glass-preview-brand" href="./glass-ui.html">
          video—x <span>Glass UI</span>
        </a>
        <div className="glass-preview-settings">
          <div className="glass-preview-density">
            <span aria-hidden="true">密度</span>
            <SegmentedControl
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
        <aside className="glass-preview-rail">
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
                aria-labelledby={"nav-" + id}
                className="glass-preview-nav-group"
              >
                <span className="glass-preview-nav-label" id={"nav-" + id}>
                  {label}
                </span>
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
            <a href="#scenarios" aria-current={scenario ? "page" : undefined}>
              组合场景
            </a>
          </nav>
          <a className="glass-preview-previous" href="./gallery.html">
            现有组件库 <span aria-hidden="true">↗</span>
          </a>
        </aside>
        <main className="glass-preview-main">
          <header className="glass-preview-header">
            {!catalog && !scenario && (
              <span className="glass-preview-kicker">Foundations</span>
            )}
            <h1>
              {component
                ? component[0] + " " + component[1]
                : scenario
                  ? "组合场景"
                  : catalog
                    ? "组件目录"
                    : "令牌与材质"}
            </h1>
            {component && <p>{component[2]}</p>}
            {scenario && <p>用样例验证表格、弹窗与文件选择等组合。</p>}
            {!catalog && !scenario && (
              <p>颜色、字号、间距、圆角和毛玻璃材质均由共享令牌定义。</p>
            )}
          </header>

          {catalog || scenario ? (
            <Suspense fallback={<p role="status">加载预览…</p>}>
              {scenario ? (
                <Scenarios
                  appearance={appearance}
                  onAppearanceChange={updateAppearance}
                />
              ) : Page ? (
                <Page key={hash} />
              ) : (
                <ComponentIndex />
              )}
            </Suspense>
          ) : (
            <Foundations
              appearance={appearance}
              onAppearanceChange={updateAppearance}
              density={density}
            />
          )}
        </main>
      </div>
    </div>
  );
}

applyAppearancePreferences(initialAppearance);
createRoot(document.getElementById("root")!).render(<GlassPreview />);
