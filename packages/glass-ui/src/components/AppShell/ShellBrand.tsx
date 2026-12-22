import { Icon } from "../Icon/Icon";

export function ShellBrand({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <strong className="layout-brand">
      <span aria-hidden="true" />
      {!collapsed && (
        <b>
          video<i>×</i>
        </b>
      )}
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
