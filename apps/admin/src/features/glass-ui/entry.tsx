import { lazy, Suspense, useEffect, useState } from "react";
import { componentHref, components, resolvePreviewHash } from "./sections";
import { ComponentIndex } from "./ComponentIndex";
import { Foundations } from "./Foundations";
import { referencePages } from "./Reference";
import { createRoot } from "react-dom/client";
import { PreviewFrame, PreviewRail, usePreviewSettings } from "./PreviewFrame";
import {
  applyAppearancePreferences,
  loadAppearancePreferences,
} from "@video-x/glass-ui/appearance";
import "@video-x/glass-ui/styles.css";
import "./preview.css";

const Scenarios = lazy(() =>
  import("./Scenarios").then((module) => ({ default: module.Scenarios })),
);

const initialAppearance = loadAppearancePreferences("glass-ui");

function GlassPreview() {
  const settings = usePreviewSettings("glass-ui", initialAppearance);
  const { appearance, updateAppearance, density } = settings;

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
  return (
    <PreviewFrame
      settings={settings}
      rail={<PreviewRail hash={hash} />}
      title={
        component
          ? component[0] + " " + component[1]
          : scenario
            ? "组合场景"
            : catalog
              ? "组件目录"
              : "令牌与材质"
      }
      kicker={!catalog && !scenario ? "Foundations" : undefined}
      intro={
        component?.[2] ??
        (scenario
          ? "用样例验证表格、弹窗与文件选择等组合。"
          : catalog
            ? undefined
            : "颜色、字号、间距、圆角和毛玻璃材质均由共享令牌定义。")
      }
    >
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
    </PreviewFrame>
  );
}

applyAppearancePreferences(initialAppearance);
createRoot(document.getElementById("root")!).render(<GlassPreview />);
