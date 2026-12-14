import { Icon } from "@video-x/glass-ui/icon";

export function ShellBrand({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <strong className="layout-brand">
      <span>
        <Icon name="play" size={19} />
      </span>
      {!collapsed && <b>video—x</b>}
    </strong>
  );
}

export function LibrarySource({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="layout-source">
      <Icon name="folderRounded" size={17} />
      {!collapsed && <span>本地媒体库</span>}
    </div>
  );
}
