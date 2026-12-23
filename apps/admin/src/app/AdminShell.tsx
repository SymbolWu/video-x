import type { ReactNode } from "react";
import {
  Breadcrumb,
  AppShell,
  LibrarySource,
  ShellBrand,
  type SideMenuProps,
  type IconName,
} from "@video-x/glass-ui";
import { AdminUserMenu } from "./AdminUserMenu";
import "./admin-shell.css";
const studioNavIcons = {
  intake: "inbox",
  media: "grid",
  people: "users",
  franchises: "layers",
  specials: "filmGrid",
  categories: "folderRounded",
  collections: "bookmark",
  tags: "tag",
  organizations: "film",
  enrich: "refresh",
  jobs: "activity",
  archive: "folder",
  settings: "cpu",
} as const satisfies Record<string, IconName>;

export type Kind = keyof typeof studioNavIcons;
export const routes: Record<Kind, string> = {
  intake: "ingest",
  media: "media",
  people: "actors",
  franchises: "series",
  specials: "specials",
  categories: "categories",
  collections: "collections",
  jobs: "jobs",
  settings: "settings",
  tags: "tags",
  organizations: "organizations",
  enrich: "enrich",
  archive: "archive",
};
export const labels = {
  intake: "录入工作台",
  media: "影片资料库",
  people: "演员",
  franchises: "系列",
  specials: "特辑管理",
  categories: "分类",
  collections: "收藏夹",
  jobs: "后台任务",
  settings: "系统状态",
  tags: "标签",
  organizations: "片商",
  enrich: "演员资料补全",
  archive: "归档",
};

const sections: { name: string; keys: Kind[] }[] = [
  { name: "工作区", keys: ["intake", "media"] },
  {
    name: "资料维护",
    keys: [
      "people",
      "franchises",
      "specials",
      "collections",
      "categories",
      "tags",
      "organizations",
    ],
  },
  {
    name: "运行",
    keys: ["jobs", "settings"],
  },
];
export function AdminShell({
  kind,
  pending,
  filmEditing = false,
  draftEditing = false,
  userName,
  logout,
  children,
}: {
  kind: Kind;
  pending?: number;
  filmEditing?: boolean;
  draftEditing?: boolean;
  userName: string;
  logout: () => Promise<void>;
  children: ReactNode;
}) {
  const group = sections.find(({ keys }) => keys.includes(kind));
  const title = draftEditing
    ? "完整草稿编辑"
    : filmEditing
      ? "影片资料编辑"
      : labels[kind];
  const menu: SideMenuProps = {
    label: "管理导航",
    activeKey: kind,
    brand: (collapsed) => (
      <a href={"#" + routes.intake} aria-label="video—x 管理端首页">
        <ShellBrand collapsed={collapsed} />
      </a>
    ),
    footer: (collapsed) => <LibrarySource collapsed={collapsed} />,
    groups: sections.map(({ name, keys }) => ({
      title: name,
      items: keys.map((key) => ({
        key,
        href: "#" + routes[key],
        label: labels[key],
        icon: studioNavIcons[key],
        count: key === "intake" ? pending : undefined,
      })),
    })),
  };

  return (
    <div className="vx-admin">
      <AppShell
        sideMenu={menu}
        topBar={{
          leading: (
            <Breadcrumb
              items={[{ label: group?.name ?? "管理端" }, { label: title }]}
            />
          ),
          actions: <AdminUserMenu userName={userName} logout={logout} />,
        }}
      >
        <main
          className={
            "vx-content" +
            (kind === "intake" || filmEditing ? " intake-layout" : "")
          }
        >
          {children}
        </main>
      </AppShell>
    </div>
  );
}
