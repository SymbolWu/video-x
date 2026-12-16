import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Alert,
  Button,
  Card,
  Icon,
  PageHeader,
  PageLayout,
  SectionNav,
  Select,
  Skeleton,
  Tag,
} from "@video-x/glass-ui";
import { MediaArtwork } from "@video-x/glass-ui/v2";
import { validReleaseDate } from "@video-x/ui";
import type { Schemas } from "@video-x/sdk-ts";
import { QueueContext } from "../intake/QueueContext";
import { queueControls } from "../intake/QueueControls";
import { singleRelation } from "./relationChoices";
import "./film-workspace.css";

export type Fields = Schemas["ImportFields"];
const editorSections = {
  basic: "基本资料",
  cover: "封面",
  stills: "剧照",
  credits: "演职员",
  taxonomy: "归类与关联",
  episodes: "分集",
  versions: "版本与文件",
  editions: "播放版本",
  source: "来源核对",
};
type SectionKey = keyof typeof editorSections;
export function sectionId(key: SectionKey) {
  return "film-section-" + key;
}

export type FieldIssue = {
  field: "title" | "identifier" | "releaseDate" | "franchiseIds" | "studioIds";
  message: string;
};
export type SaveStatus =
  | {
      text: string;
      tone?: "positive" | "attention";
      detail?: string;
    }
  | { error: string; title?: string };

export function checkFields(d: Fields, original?: Fields): FieldIssue | null {
  if (!d.title.trim()) return { field: "title", message: "请填写作品标题。" };
  if (!d.identifier?.trim())
    return { field: "identifier", message: "请填写主编号 / 番号。" };
  if (d.releaseDate && !validReleaseDate(d.releaseDate))
    return { field: "releaseDate", message: "请填写完整有效的发行日期。" };
  for (const [field, kind] of [
    ["franchiseIds", "series"],
    ["studioIds", "studios"],
  ] as const) {
    const ids = d[field] ?? [];
    if (
      (ids.length > 1 &&
        JSON.stringify(original?.[field]) !== JSON.stringify(ids)) ||
      (!original && !ids.length && (d.sourceNames?.[kind].length ?? 0) > 1)
    )
      return {
        field,
        message: "请在「归类与关联」中只保留" + singleRelation(kind) + "。",
      };
  }
  return null;
}

function EditorLayout({
  keys,
  actionsLabel,
  locked,
  children,
  aside,
  feedback,
  actions,
}: {
  children: ReactNode;
  aside: ReactNode;
  feedback: ReactNode;
  actions: ReactNode;
  keys: SectionKey[];
  actionsLabel: string;
  locked: boolean;
}) {
  const layout = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const jumpTarget = useRef<SectionKey | null>(null);
  const [active, setActive] = useState<SectionKey>("basic");
  useLayoutEffect(() => {
    const root = layout.current!;
    const tools = controls.current!;
    const panels = keys.map((key) => document.getElementById(sectionId(key))!);
    let threshold = 0;
    function measure() {
      // Reserve the full page heading, even when a long title wraps.
      root.style.setProperty(
        "--editor-layout-top",
        root.getBoundingClientRect().top + window.scrollY + "px",
      );
      // On narrow screens the controls sit above the panels and may wrap.
      root.style.setProperty(
        "--editor-controls-height",
        tools.offsetHeight + "px",
      );
      threshold = parseFloat(getComputedStyle(panels[0]!).scrollMarginTop) + 8;
      update();
    }
    function update() {
      const atEnd =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 2;
      // Near the end several short sections can share one scroll position.
      if (atEnd && jumpTarget.current) return;
      jumpTarget.current = null;
      const index = atEnd
        ? keys.length - 1
        : panels.findLastIndex(
            (panel) => panel.getBoundingClientRect().top <= threshold,
          );
      setActive(keys[Math.max(index, 0)]!);
    }
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [root.parentElement!, tools, ...panels])
      observer.observe(element);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", measure);
    };
  }, [keys.join("|")]);

  function jump(next: SectionKey) {
    if (locked) return;
    const panel = document.getElementById(sectionId(next));
    if (next === "basic") window.scrollTo({ top: 0 });
    else panel?.scrollIntoView({ block: "start" });
    panel
      ?.querySelector<HTMLElement>(".editor-section-title")
      ?.focus({ preventScroll: true });
    jumpTarget.current = next;
    setActive(next);
  }
  return (
    <div className="editor-layout" ref={layout}>
      <div className="editor-navigation" inert={locked}>
        <SectionNav
          label="影片编辑分区"
          current={"#" + sectionId(active)}
          items={keys.map((key, index) => ({
            href: "#" + sectionId(key),
            label: (
              <>
                <span aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {editorSections[key]}
              </>
            ),
          }))}
          onSelect={(href) => {
            const next = keys.find((key) => "#" + sectionId(key) === href);
            if (next) jump(next);
          }}
        />
      </div>
      <div className="editor-sidebar">
        <aside className="editor-aside" aria-label="影片概况">
          {aside}
        </aside>
        <div
          className="editor-controls"
          ref={controls}
          role="group"
          aria-label={actionsLabel}
        >
          <div className="editor-jump">
            <Select
              label="影片编辑分区"
              variant="simple"
              value={active}
              disabled={locked}
              options={keys.map((value) => ({
                value,
                label: editorSections[value],
              }))}
              onSelect={(key) => jump(key as SectionKey)}
            />
          </div>
          <div className="editor-message">{feedback}</div>
          <div className="editor-actions">{actions}</div>
        </div>
      </div>
      <div className="editor-panels" inert={locked}>
        {children}
      </div>
    </div>
  );
}

export function EditorSkeleton({
  label,
  previewTitle,
  back,
}: {
  label: string;
  previewTitle: string;
  back?: ReactNode;
}) {
  return (
    <section className="film-editor">
      <PageLayout
        header={
          <>
            {back}
            <Skeleton label={label} rows={2} />
          </>
        }
      >
        <div className="editor-layout">
          <div className="editor-navigation">
            <Skeleton rows={7} />
          </div>
          <Card title="基本资料">
            <Skeleton rows={12} />
          </Card>
          <Card title={previewTitle}>
            <Skeleton rows={9} />
          </Card>
        </div>
      </PageLayout>
    </section>
  );
}

export function Frame({
  sections,
  title,
  identifier,
  metaDetail,
  poster,
  backLabel,
  back,
  headerActions,
  aside,
  actionsLabel,
  actions,
  status,
  issue,
  locked,
  stillCount,
}: {
  sections: Partial<Record<SectionKey, ReactNode>>;
  title: string;
  identifier?: string | null;
  metaDetail?: string | null;
  poster?: string | null;
  backLabel: string;
  back: () => void;
  headerActions?: ReactNode;
  aside: ReactNode;
  actionsLabel: string;
  actions: ReactNode;
  status: SaveStatus;
  issue?: FieldIssue | null;
  locked: boolean;
  stillCount: number;
}) {
  const keys = (Object.keys(sections) as SectionKey[]).filter(
    (key) => sections[key],
  );
  useLayoutEffect(() => {
    if (!issue) return;
    const frame = requestAnimationFrame(() => {
      const field = document.getElementById(
        {
          title: "film-title",
          identifier: "film-identifier",
          releaseDate: "film-release-date",
          franchiseIds: "film-series",
          studioIds: "film-studios",
        }[issue.field],
      );
      field?.scrollIntoView({ block: "center" });
      field?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [issue]);

  const description = [identifier, metaDetail].filter(Boolean).join(" · ");
  const feedback =
    "error" in status ? (
      <Alert tone="danger" title={status.title}>
        {status.error}
      </Alert>
    ) : (
      <div role="status" className="editor-feedback">
        <Tag
          variant="status"
          dot
          tone={
            status.tone === "positive"
              ? "success"
              : status.tone === "attention"
                ? "warning"
                : "neutral"
          }
        >
          {status.text}
        </Tag>
        {status.detail && <span>{status.detail}</span>}
      </div>
    );
  return (
    <QueueContext.Provider value={queueControls}>
      <section className="film-editor">
        <PageLayout
          header={
            <PageHeader
              leading={
                <>
                  <Button
                    aria-label={"← " + backLabel}
                    icon={<Icon name="chevronLeft" />}
                    onClick={back}
                    disabled={locked}
                  />
                  {poster && (
                    <div className="editor-head-art">
                      <MediaArtwork src={"/api/art/" + poster} alt="" />
                    </div>
                  )}
                </>
              }
              title={
                <bdi className="editor-title" title={title}>
                  {title}
                </bdi>
              }
              description={
                description && (
                  <bdi className="editor-description" title={description}>
                    {description}
                  </bdi>
                )
              }
              actions={headerActions}
            />
          }
        >
          <EditorLayout
            keys={keys}
            locked={locked}
            aside={aside}
            feedback={feedback}
            actionsLabel={actionsLabel}
            actions={actions}
          >
            {keys.map((key) => (
              <div key={key} className="editor-section" id={sectionId(key)}>
                <Card
                  title={
                    <span className="editor-section-title" tabIndex={-1}>
                      {editorSections[key]}
                    </span>
                  }
                  ariaLabel={editorSections[key]}
                  actions={
                    key === "stills" ? (
                      <Tag>{stillCount} 张</Tag>
                    ) : key === "basic" ? (
                      <Tag>必填 2</Tag>
                    ) : undefined
                  }
                >
                  {sections[key]}
                </Card>
              </div>
            ))}
          </EditorLayout>
        </PageLayout>
      </section>
    </QueueContext.Provider>
  );
}
export function useLeaveGuard(dirty: boolean, locked = false) {
  const permitted = useRef(false);
  const canLeave = useCallback(
    (confirmed = false) => {
      if (locked) return false;
      if (!dirty || permitted.current) return true;
      permitted.current =
        confirmed || window.confirm("离开编辑并放弃未保存的修改？");
      return permitted.current;
    },
    [dirty, locked],
  );
  useEffect(() => {
    permitted.current = false;
    if (!dirty) return;
    const original = location.href;
    const originalState = history.state;
    const unload = (e: BeforeUnloadEvent) => {
      if (!permitted.current) e.preventDefault();
    };
    const click = (e: MouseEvent) => {
      const a =
        e.target instanceof Element
          ? e.target.closest<HTMLAnchorElement>("a[href]")
          : null;
      if (
        a &&
        !a.hash.startsWith("#film-section-") &&
        a.href !== original &&
        a.target !== "_blank" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !canLeave()
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const navigation = (e: HashChangeEvent) => {
      if (location.href !== original && !canLeave()) {
        history.pushState(originalState, "", original);
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    window.addEventListener("hashchange", navigation, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", click, true);
      window.removeEventListener("hashchange", navigation, true);
    };
  }, [dirty, canLeave]);
  return canLeave;
}
