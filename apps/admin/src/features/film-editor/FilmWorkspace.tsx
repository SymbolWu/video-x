import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Badge,
  Card,
  ErrorNotice,
  IconButton,
  SectionNav,
  validReleaseDate,
} from "@video-x/ui";
import type { Schemas } from "@video-x/sdk-ts";
import { StudioIcon } from "../../shared/StudioIcon";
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

export function Section({ tab, children }: { tab: Tab; children: ReactNode }) {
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
export type FieldIssue = { field: "title" | "releaseDate"; message: string };
export type SaveStatus = { text: string; tone?: "positive" | "attention" };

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
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Tab>(tab);
  useLayoutEffect(() => {
    if (tab === "基本资料" && issue) {
      panel.current
        ?.querySelector<HTMLInputElement>(
          '[data-editor-field="' + issue.field + '"]',
        )
        ?.focus();
    }
  }, [tab, issue]);
  useEffect(() => setActive(tab), [tab]);
  useEffect(() => {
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
  }, [tabs.join("|")]);
  function navigate(next: Tab) {
    select(next);
    setActive(next);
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
        <div className="v2-workbench">
          <aside className="v2-rail">
            <SectionNav
              items={navItems}
              active={sectionId(active)}
              disabled={locked}
              onSelect={(id) => {
                const next = tabs.find(
                  (candidate) => sectionId(candidate) === id,
                );
                if (next && !locked) navigate(next);
              }}
            />
            {aside && <div className="v2-rail-summary">{aside}</div>}
          </aside>
          <div className="v2-main">
            <header className="editor-heading v2-heading">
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
              <div className="editor-identity">
                <h1 title={title}>{title}</h1>
                {(identifier || metaDetail) && (
                  <p>
                    {identifier && <code>{identifier}</code>}
                    {identifier && metaDetail && (
                      <span className="editor-meta-sep" aria-hidden="true">
                        ·
                      </span>
                    )}
                    {metaDetail && <span>{metaDetail}</span>}
                  </p>
                )}
              </div>
              <Badge
                className="editor-kind"
                tone={published ? "success" : "neutral"}
                dot={published}
              >
                {meta}
              </Badge>
            </header>
            <ErrorNotice error={error} />
            <div className="v2-sections" inert={locked} ref={panel}>
              {children}
            </div>
          </div>
        </div>
        <footer className="v2-save">
          <div className="v2-save-inner">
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
        <div className="editor-identity">
          <h1 title={title}>{title}</h1>
          {(identifier || metaDetail) && (
            <p>
              {identifier && <code>{identifier}</code>}
              {identifier && metaDetail && (
                <span className="editor-meta-sep" aria-hidden="true">
                  ·
                </span>
              )}
              {metaDetail && <span>{metaDetail}</span>}
            </p>
          )}
        </div>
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
