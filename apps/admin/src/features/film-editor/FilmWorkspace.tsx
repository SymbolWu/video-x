import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  ErrorNotice,
  IconButton,
  SectionNav,
  Tabs,
  TabsList,
  TabsTrigger,
  validReleaseDate,
} from "@video-x/ui";
import type { Schemas } from "@video-x/sdk-ts";
import { StudioIcon } from "../../shared/StudioIcon";
import { EditorIdentity, EditorSection } from "./EditorParts";
import "./film-workspace.css";
import "./film-workspace-v2.css";

export type Fields = Schemas["ImportFields"];
export type Tab =
  | "基本资料"
  | "封面"
  | "剧照"
  | "演职员"
  | "归类与关联"
  | "分集"
  | "版本与文件"
  | "来源核对";
export const commonTabs: Tab[] = [
  "基本资料",
  "封面",
  "剧照",
  "演职员",
  "归类与关联",
];
const sectionIcons = {
  基本资料: "edit",
  封面: "landscape",
  剧照: "filmGrid",
  演职员: "users",
  归类与关联: "tag",
  分集: "list",
  版本与文件: "layers",
  来源核对: "refresh",
} as const satisfies Record<Tab, Parameters<typeof StudioIcon>[0]["name"]>;
const sectionIds: Record<Tab, string> = {
  基本资料: "film-section-basic",
  封面: "film-section-cover",
  剧照: "film-section-stills",
  演职员: "film-section-credits",
  归类与关联: "film-section-taxonomy",
  分集: "film-section-episodes",
  版本与文件: "film-section-versions",
  来源核对: "film-section-source",
};
export function sectionId(tab: Tab) {
  return sectionIds[tab];
}

const EditorFocusContext = createContext<Tab | null>(null);

export function Section({
  tab,
  variant,
  badge,
  children,
}: {
  tab: Tab;
  variant?: "v2";
  badge?: ReactNode;
  children: ReactNode;
}) {
  if (variant === "v2")
    return (
      <V2Section tab={tab} badge={badge}>
        {children}
      </V2Section>
    );
  return (
    <Card
      className="editor-section"
      id={sectionId(tab)}
      ariaLabel={tab}
      title={
        <>
          <StudioIcon name={sectionIcons[tab]} />
          <span>{tab}</span>
        </>
      }
    >
      {children}
    </Card>
  );
}

function V2Section({
  tab,
  badge,
  children,
}: {
  tab: Tab;
  badge?: ReactNode;
  children: ReactNode;
}) {
  const focused = useContext(EditorFocusContext);
  return (
    <EditorSection
      id={sectionId(tab)}
      label={tab}
      icon={sectionIcons[tab]}
      active={focused === tab}
      badge={badge}
    >
      {children}
    </EditorSection>
  );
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
  tabs,
  tab,
  select,
  title,
  identifier,
  metaDetail,
  poster,
  backLabel,
  back,
  meta,
  published,
  aside,
  actions,
  status,
  error,
  issue,
  locked,
  variant,
  preview,
  previewHref,
  onReset,
  canReset,
  children,
}: {
  tabs: Tab[];
  tab: Tab;
  select: (t: Tab) => void;
  title: string;
  identifier?: string | null;
  metaDetail?: string | null;
  poster?: string | null;
  backLabel: string;
  back: () => void;
  meta: string;
  published?: boolean;
  aside?: ReactNode;
  actions: ReactNode;
  status: SaveStatus;
  error: unknown;
  issue?: FieldIssue | null;
  locked?: boolean;
  variant?: "v2";
  preview?: ReactNode;
  previewHref?: string;
  onReset?: () => void;
  canReset?: boolean;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Tab>(tab);
  useLayoutEffect(() => {
    if (tab === "基本资料" && issue && active === tab) {
      panel.current
        ?.querySelector<HTMLInputElement>(
          '[data-editor-field="' + issue.field + '"]',
        )
        ?.focus();
    }
  }, [tab, issue, active]);
  useEffect(() => setActive(tab), [tab]);
  useEffect(() => {
    if (variant === "v2") return;
    function onScroll() {
      let current = tabs[0];
      for (const candidate of tabs) {
        const element = document.getElementById(sectionId(candidate));
        if (element && element.getBoundingClientRect().top <= 150) {
          current = candidate;
        }
      }
      if (current) setActive(current);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [tabs.join("|"), variant]);
  function navigate(next: Tab) {
    select(next);
    setActive(next);
    if (variant === "v2") return;
    requestAnimationFrame(() => {
      document
        .getElementById(sectionId(next))
        ?.scrollIntoView({ block: "start", behavior: "auto" });
    });
  }
  const navItems = tabs.map((t) => ({
    id: sectionId(t),
    label: t,
    icon: <StudioIcon name={sectionIcons[t]} />,
  }));
  if (variant === "v2") {
    return (
      <section className="film-editor film-editor-v2">
        <header className="v2-command">
          <IconButton
            className="editor-back"
            size="sm"
            label={"← " + backLabel}
            icon={<StudioIcon name="chevronLeft" />}
            onClick={back}
            disabled={locked}
          />
          {poster && (
            <span className="editor-head-art" aria-hidden="true">
              <img
                src={"/api/art/" + poster}
                alt=""
                onError={(event) => {
                  event.currentTarget.parentElement!.hidden = true;
                }}
              />
            </span>
          )}
          <EditorIdentity
            title={title}
            identifier={identifier}
            metaDetail={metaDetail}
          />
          <div className="v2-command-actions">
            <Badge
              className="editor-kind"
              tone={published ? "success" : "neutral"}
              dot={published}
            >
              {meta}
            </Badge>
            {!status.idle && (
              <span
                className="v2-command-status"
                data-tone={status.tone}
                role="status"
              >
                <i aria-hidden="true" />
                {status.text}
              </span>
            )}
            {previewHref && (
              <ButtonLink
                className="v2-command-button"
                size="sm"
                variant="secondary"
                href={previewHref}
                target="_blank"
                rel="noreferrer"
                icon={<StudioIcon name="eye" />}
              >
                预览
              </ButtonLink>
            )}
            {onReset && (
              <Button
                className="v2-command-button"
                size="sm"
                variant="secondary"
                icon={<StudioIcon name="refresh" />}
                onClick={onReset}
                disabled={locked || !canReset}
              >
                重置
              </Button>
            )}
            {actions}
          </div>
        </header>
        <div className="v2-tabs">
          <Tabs
            value={sectionId(active)}
            onValueChange={(id) => {
              const next = tabs.find(
                (candidate) => sectionId(candidate) === id,
              );
              if (next && !locked) navigate(next);
            }}
          >
            <TabsList label="影片编辑分区">
              {tabs.map((t) => (
                <TabsTrigger key={t} value={sectionId(t)}>
                  <StudioIcon name={sectionIcons[t]} />
                  <span>{t}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
        <div className="v2-body">
          <EditorFocusContext.Provider value={active}>
            <main className="v2-form" ref={panel} inert={locked}>
              <ErrorNotice error={error} />
              {children}
            </main>
          </EditorFocusContext.Provider>
          {preview && (
            <aside className="v2-preview" aria-label="观看端预览">
              {preview}
            </aside>
          )}
        </div>
      </section>
    );
  }
  return (
    <section className="film-editor">
      <header className="editor-heading">
        <IconButton
          className="editor-back"
          size="sm"
          label={"← " + backLabel}
          icon={<StudioIcon name="chevronLeft" />}
          onClick={back}
          disabled={locked}
        />
        {poster && (
          <span className="editor-head-art" aria-hidden="true">
            <img
              src={"/api/art/" + poster}
              alt=""
              onError={(event) => {
                event.currentTarget.parentElement!.hidden = true;
              }}
            />
          </span>
        )}
        <EditorIdentity
          title={title}
          identifier={identifier}
          metaDetail={metaDetail}
        />
        <Badge
          className="editor-kind"
          tone={published ? "success" : "neutral"}
          dot={published}
        >
          {meta}
        </Badge>
      </header>
      <SectionNav
        items={navItems}
        active={sectionId(active)}
        disabled={locked}
        onSelect={(id) => {
          const next = tabs.find((candidate) => sectionId(candidate) === id);
          if (next && !locked) navigate(next);
        }}
      />
      <div className="editor-layout">
        <div className="editor-main">
          <ErrorNotice error={error} />
          <div className="editor-sections-stack" inert={locked} ref={panel}>
            {children}
          </div>
        </div>
        {aside && (
          <aside className="editor-aside" aria-label="影片概况">
            {aside}
          </aside>
        )}
      </div>
      <footer className="editor-save-bar">
        <div className="editor-save-inner">
          <span className="editor-save-status" role="status">
            <Badge
              tone={
                status.tone === "positive"
                  ? "success"
                  : status.tone === "attention"
                    ? "warning"
                    : "neutral"
              }
              dot={Boolean(status.tone)}
            >
              {status.text}
            </Badge>
          </span>
          <div className="editor-actions">{actions}</div>
        </div>
      </footer>
    </section>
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
