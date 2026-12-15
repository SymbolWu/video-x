import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Button,
  Card,
  Icon,
  PageHeader,
  PageLayout,
  SectionNav,
  Tabs,
  Tag,
} from "@video-x/glass-ui";
import { MediaArtwork } from "@video-x/glass-ui/v2";
import { validReleaseDate } from "@video-x/ui";
import type { Schemas } from "@video-x/sdk-ts";
import { QueueContext } from "../intake/QueueContext";
import { queueControls } from "../intake/QueueControls";
import { EditorError } from "./EditorParts";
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
  source: "来源核对",
};
export type Tab = keyof typeof editorSections;
export function sectionId(tab: Tab) {
  return "film-section-" + tab;
}

export type FieldIssue = { field: "title" | "releaseDate"; message: string };
export type SaveStatus = {
  text: string;
  tone?: "positive" | "attention";
  idle?: boolean;
};

export function checkFields(d: Fields): FieldIssue | null {
  if (!d.title.trim()) return { field: "title", message: "请填写作品标题。" };
  if (!validReleaseDate(d.releaseDate))
    return { field: "releaseDate", message: "请填写完整有效的发行日期。" };
  return null;
}

export function Frame({
  sections,
  tab,
  select,
  title,
  identifier,
  metaDetail,
  poster,
  backLabel,
  back,
  aside,
  actions,
  status,
  error,
  issue,
  locked,
  previewHref,
  onReset,
  canReset,
  stillCount,
}: {
  sections: Partial<Record<Tab, ReactNode>>;
  tab: Tab;
  select: (t: Tab) => void;
  title: string;
  identifier?: string | null;
  metaDetail?: string | null;
  poster?: string | null;
  backLabel: string;
  back: () => void;
  aside: ReactNode;
  actions: ReactNode;
  status: SaveStatus;
  error: unknown;
  issue?: FieldIssue | null;
  locked?: boolean;
  previewHref?: string;
  onReset?: () => void;
  canReset?: boolean;
  stillCount: number;
}) {
  const tabs = (Object.keys(sections) as Tab[]).filter((key) => sections[key]);
  const draft = !!sections.source;
  const [active, setActive] = useState(tab);
  useLayoutEffect(() => {
    if (tab !== "basic" || !issue) return;
    // Tabs reveals a previously hidden panel after the active key changes.
    const frame = requestAnimationFrame(() => {
      document
        .getElementById(
          issue.field === "title" ? "film-title" : "film-release-date",
        )
        ?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [tab, issue]);
  useEffect(() => {
    if (!draft) return;
    function onScroll() {
      let current: Tab = "basic";
      for (const candidate of tabs) {
        const element = document.getElementById(sectionId(candidate));
        if (element && element.getBoundingClientRect().top <= 150)
          current = candidate;
      }
      setActive(current);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [tabs.join("|"), draft]);
  const description = [identifier, metaDetail].filter(Boolean).join(" · ");
  const feedback = !status.idle && (
    <div role="status">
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
    </div>
  );
  const items = tabs.map((key) => ({
    key,
    label: editorSections[key],
    disabled: locked,
    children: (
      <div key={key} className="editor-section" id={sectionId(key)}>
        <Card
          title={editorSections[key]}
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
    ),
  }));
  return (
    <QueueContext.Provider value={queueControls}>
      <section className="film-editor" data-draft={draft || undefined}>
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
              actions={
                draft ? (
                  <Tag>入库草稿</Tag>
                ) : (
                  <div className="glass-actions">
                    {feedback}
                    <div className="glass-actions">
                      {previewHref && (
                        <Button
                          variant="secondary"
                          href={previewHref}
                          target="_blank"
                          rel="noreferrer"
                          icon={<Icon name="eye" />}
                        >
                          预览
                        </Button>
                      )}
                      <Button
                        icon={<Icon name="refresh" />}
                        onClick={onReset}
                        disabled={locked || !canReset}
                      >
                        重置
                      </Button>
                      {actions}
                    </div>
                  </div>
                )
              }
            />
          }
        >
          <EditorError error={error} />
          {draft && (
            <SectionNav
              label="影片编辑分区"
              current={"#" + sectionId(active)}
              items={tabs.map((key) => ({
                href: "#" + sectionId(key),
                label: editorSections[key],
              }))}
              onSelect={(href) => {
                const next = tabs.find((key) => "#" + sectionId(key) === href);
                if (!next || locked) return;
                select(next);
                document
                  .getElementById(sectionId(next))
                  ?.scrollIntoView({ block: "start" });
              }}
            />
          )}
          <div className="editor-layout" inert={locked}>
            {draft ? (
              <div className="editor-panels">
                {items.map((item) => item.children)}
              </div>
            ) : (
              <Tabs
                items={items}
                value={tab}
                onValueChange={(key) => select(key as Tab)}
              />
            )}
            <aside
              className="editor-aside"
              aria-label={draft ? "影片概况" : "观看端预览"}
            >
              {aside}
            </aside>
          </div>
          {draft && (
            <footer className="editor-save-bar">
              <div className="editor-save-inner">
                {feedback}
                <div className="glass-actions">{actions}</div>
              </div>
            </footer>
          )}
        </PageLayout>
      </section>
    </QueueContext.Provider>
  );
}
export function useLeaveGuard(dirty: boolean, locked = false) {
  const permitted = useRef(false);
  const canLeave = useCallback(() => {
    if (locked) return false;
    if (!dirty || permitted.current) return true;
    permitted.current = window.confirm("离开编辑并放弃未保存的修改？");
    return permitted.current;
  }, [dirty, locked]);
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
