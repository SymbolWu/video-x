import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  applyAppearancePreferences,
  loadAppearancePreferences,
} from "@video-x/glass-ui/appearance";
import { PreviewFrame, usePreviewSettings } from "../glass-ui/PreviewFrame";
import { Foundations } from "../glass-ui/Foundations";
import { previewRoute, Navigation, MenuButton } from "./Navigation";
import { Library, Showcase } from "./Showcase";
import { SampleProvider, useSamples } from "./useSamples";
import { SampleDialog } from "./SampleCards";
import "@video-x/glass-ui/v2.css";
import "../glass-ui/preview.css";
import "./studio.css";

const Catalog = lazy(() => import("./Catalog"));
const Blocks = lazy(() => import("./Blocks"));
const Scenarios = lazy(() =>
  import("../glass-ui/Scenarios").then((module) => ({
    default: module.Scenarios,
  })),
);
const initial = loadAppearancePreferences("glass-ui-v2");
applyAppearancePreferences(initial);

function Studio() {
  const settings = usePreviewSettings("glass-ui-v2", initial);
  const [route, setRoute] = useState(previewRoute);
  const { id, hash, title, component, foundation } = route;
  const { select, setAutoplay, current, setSaved } = useSamples();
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
    if (location.hash && component && location.hash !== hash)
      history.replaceState(null, "", hash);
    document.title = title + " · Glass UI 2.0";
    if (foundation) document.getElementById(id)?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [foundation, id, title, component, hash]);
  const appearance = {
    appearance: settings.appearance,
    onAppearanceChange: settings.updateAppearance,
  };
  return (
    <div className="studio">
      <div className="studio-halo" aria-hidden="true">
        <img src={current.cover} alt="" />
      </div>
      <PreviewFrame
        settings={settings}
        brand="Glass UI 2.0"
        home="#overview"
        title={title}
        intro={component?.[2]}
        menu={<MenuButton hash={hash} />}
        rail={<Navigation hash={hash} />}
      >
        <Suspense fallback={<p role="status">加载预览…</p>}>
          {foundation ? (
            <Foundations
              {...appearance}
              density={settings.density}
              showMaterial={false}
            />
          ) : id === "scenarios" ? (
            <Scenarios {...appearance} />
          ) : id === "components" || component ? (
            <Catalog name={component?.[0]} key={hash} />
          ) : id === "library" ? (
            <Library />
          ) : id === "overview" || id === "cinema" ? (
            <Showcase key={id} cinema={id === "cinema"} />
          ) : (
            <Blocks page={id} key={id} />
          )}
        </Suspense>
      </PreviewFrame>
      <SampleDialog />
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <SampleProvider>
    <Studio />
  </SampleProvider>,
);
