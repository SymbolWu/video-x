import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  AccountPanel,
  applyAppearancePreferences,
  loadAppearancePreferences,
} from "@video-x/glass-ui";
import { PreviewFrame, previewScope, usePreviewSettings } from "./PreviewFrame";
import { Foundations } from "./Foundations";
import { previewRoute, Navigation, MenuButton } from "./Navigation";
import { Library, Showcase } from "./Showcase";
import { SampleProvider, useSamples } from "./useSamples";
import { SampleDialog } from "./SampleCards";
import "@video-x/glass-ui/styles.css";
import "./preview.css";
import "./studio.css";

const Catalog = lazy(() => import("./Catalog"));
const Blocks = lazy(() => import("./Blocks"));
const LayoutScene = lazy(() =>
  import("./LayoutDemo").then(({ LayoutScene }) => ({ default: LayoutScene })),
);
const Scenarios = lazy(() =>
  import("./Scenarios").then((module) => ({
    default: module.Scenarios,
  })),
);
const initial = loadAppearancePreferences(previewScope);
applyAppearancePreferences(initial);

function Studio() {
  const settings = usePreviewSettings(initial);
  const [route, setRoute] = useState(previewRoute);
  const { id, hash, title, component, foundation } = route;
  const { select, setAutoplay, current, actors, setSaved } = useSamples();
  useEffect(() => {
    function update() {
      const next = previewRoute();
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        !active.closest(".glass-preview-rail")
      )
        active.blur();
      select(undefined);
      setSaved(undefined);
      if (next.id !== "cinema") setAutoplay(false);
      setRoute(next);
    }
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, [select, setAutoplay, setSaved]);
  useEffect(() => {
    if (route.redirect) history.replaceState(null, "", route.hash);
    document.title = route.title + " · Glass UI";
    if (route.foundation) document.getElementById(route.id)?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [route]);
  const appearance = {
    appearance: settings.appearance,
    onAppearanceChange: settings.updateAppearance,
  };
  const controls = (
    <AccountPanel
      title="预览外观"
      name="本地用户"
      src={actors[0]?.portrait}
      value={settings.appearance}
      onChange={settings.updateAppearance}
    />
  );
  const halo = (
    <div className="studio-halo" aria-hidden="true">
      <img src={current.cover} alt="" />
    </div>
  );
  if (id === "layout-admin" || id === "layout-viewer") {
    return (
      <div className="studio">
        {halo}
        <div className="glass-preview">
          <Suspense fallback={<p role="status">加载预览…</p>}>
            <LayoutScene
              key={id}
              mode={id === "layout-admin" ? "admin" : "viewer"}
              controls={controls}
              standalone
            />
          </Suspense>
        </div>
      </div>
    );
  }
  return (
    <div className="studio">
      {halo}
      <PreviewFrame
        settings={settings}
        title={title}
        intro={component?.[2]}
        menu={<MenuButton hash={hash} />}
        rail={<Navigation hash={hash} />}
      >
        <Suspense fallback={<p role="status">加载预览…</p>}>
          {foundation ? (
            <Foundations {...appearance} density={settings.density} />
          ) : id === "scenarios" ? (
            <Scenarios {...appearance} />
          ) : id === "components" || component ? (
            <Catalog name={component?.[0]} key={hash} />
          ) : id === "library" ? (
            <Library />
          ) : id === "overview" || id === "cinema" ? (
            <Showcase key={id} cinema={id === "cinema"} />
          ) : (
            <Blocks page={id} key={id} controls={controls} />
          )}
        </Suspense>
      </PreviewFrame>
      {id !== "component-app-shell" && id !== "component-top-bar" && (
        <SampleDialog />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <SampleProvider>
    <Studio />
  </SampleProvider>,
);
