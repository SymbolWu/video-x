import { useEffect, useRef, useState } from "react";
import { Drawer, Icon } from "@video-x/glass-ui";
import { useSearchShortcut } from "./useSearchShortcut";
import { PreviewRail } from "./PreviewFrame";
import { componentHref, components, resolvePreviewHash } from "./sections";

const basics = [
  { id: "overview", title: "组件总览" },
  { id: "color", title: "颜色令牌" },
  { id: "scale", title: "排版" },
  { id: "focus", title: "间距与圆角" },
  { id: "materials", title: "玻璃材质" },
  { id: "theme", title: "主色与焦点" },
];
export const layoutComponents = [
  [
    "AppShell",
    "应用框架",
    "组合侧栏、顶栏与独立滚动的内容区，切换管理端和观看端",
  ],
  ["SideMenu", "侧边菜单", "分组导航、当前页、计数和收起状态"],
  ["TopBar", "顶部栏", "放置面包屑、主导航、搜索、播放列表和用户操作"],
] as const;
const additions = [
  {
    label: "应用布局",
    links: layoutComponents.map(([name, title, keywords]) => ({
      id: componentHref(name).slice(1),
      title: name + " " + title,
      keywords,
    })),
  },
  {
    label: "媒体区块",
    links: [
      { id: "player", title: "播放器", keywords: "MediaPlayer MediaAction" },
      {
        id: "media",
        title: "影视卡片",
        keywords: "MediaCard MediaArtwork 影片 海报",
      },
      { id: "cast", title: "演员卡片", keywords: "ActorCard" },
    ],
  },
  {
    label: "组合案例",
    links: [
      { id: "cinema", title: "家庭影院", keywords: "观看端" },
      { id: "library", title: "资料管理", keywords: "管理端" },
      { id: "scenarios", title: "组合场景", keywords: "表格 弹窗 文件选择" },
      { id: "samples", title: "样例素材", keywords: "图片 封面 头像 剧照" },
    ],
  },
];
const pages = [
  ...basics.map((item) => ({
    ...item,
    keywords: item.id === "materials" ? "GlassSurface 毛玻璃" : "",
  })),
  ...additions.flatMap((group) => group.links),
  { id: "layout-admin", title: "管理端布局预览", keywords: "" },
  { id: "layout-viewer", title: "观看端布局预览", keywords: "" },
  { id: "components", title: "组件目录", keywords: "全部组件 基础组件" },
  ...components.map(([name, label, keywords]) => ({
    id: componentHref(name).slice(1),
    title: name + " " + label,
    keywords: name === "Segmented" ? keywords + " SegmentedControl" : keywords,
  })),
];
export function previewRoute() {
  const hash = resolvePreviewHash(location.hash);
  const page = pages.find((item) => "#" + item.id === hash) ?? pages[0]!;
  const component = components.find(([name]) => componentHref(name) === hash);
  const foundation =
    page.id !== "overview" &&
    page.id !== "materials" &&
    basics.some((item) => item.id === page.id);
  return {
    id: page.id,
    hash: "#" + page.id,
    redirect: hash !== location.hash,
    foundation,
    title: foundation ? "令牌与材质" : page.title,
    component,
  };
}

export function Navigation({
  hash,
  close,
}: {
  hash: string;
  close?: () => void;
}) {
  const [query, setQuery] = useState("");
  const keyword = query.trim().toLowerCase();
  const search = useRef<HTMLInputElement>(null);
  const matches = keyword
    ? pages.filter((item) =>
        (item.title + " " + item.keywords).toLowerCase().includes(keyword),
      )
    : [];
  useSearchShortcut(search, !close);
  useEffect(() => setQuery(""), [hash]);
  function navLink(item: { id: string; title: string }) {
    const href = "#" + item.id;
    return (
      <a
        key={item.id}
        href={href}
        aria-current={hash === href ? "page" : undefined}
        onClick={() => setQuery("")}
      >
        {item.title}
      </a>
    );
  }
  return (
    <PreviewRail
      hash={hash}
      sections={basics}
      close={close}
      top={
        <label className="studio-search">
          <Icon name="search" size={15} />
          <input
            type="search"
            ref={search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="搜索组件和区块"
            placeholder="查找菜单"
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter" && matches[0]) {
                location.hash = matches[0].id;
                setQuery("");
                close?.();
              }
              if (event.key === "Escape" && query) {
                event.stopPropagation();
                setQuery("");
              }
            }}
          />
          {!query && !close && <kbd>⌘ K</kbd>}
        </label>
      }
      results={
        keyword ? (
          <nav aria-label="搜索结果" className="studio-results">
            {matches.length ? (
              matches.map(navLink)
            ) : (
              <p role="status">没有匹配的组件</p>
            )}
          </nav>
        ) : undefined
      }
      extra={additions.map((group) => (
        <div
          className="glass-preview-nav-group"
          key={group.label}
          role="group"
          aria-label={group.label}
        >
          <span className="glass-preview-nav-label">{group.label}</span>
          {group.links.map(navLink)}
        </div>
      ))}
    />
  );
}

export function MenuButton({ hash }: { hash: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="studio-menu"
        aria-label="打开目录"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Icon name="list" size={18} />
      </button>
      <Drawer
        open={open}
        placement="left"
        title="Glass UI"
        onClose={() => setOpen(false)}
      >
        <div className="studio-drawer">
          <Navigation hash={hash} close={() => setOpen(false)} />
        </div>
      </Drawer>
    </>
  );
}
