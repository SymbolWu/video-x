import "./profile.css";
import { Avatar, Button, SectionHeader } from "@video-x/ui";
import {
  ViewerAppearanceControls,
  type ViewerAppearanceProps,
} from "../../app/ViewerAppearanceControls";
import { Icon } from "../../shared/Icon";
export function ProfilePage({
  name,
  facts,
  appearanceSettings,
  likes,
  folders,
  watched,
  logout,
}: {
  name: string;
  facts?: { films: number; favorites: number; watched: number };
  appearanceSettings: ViewerAppearanceProps;
  likes: () => void;
  folders: () => void;
  watched: () => void;
  logout: () => void;
}) {
  return (
    <section className="vx-profile">
      <header className="vx-profile-identity">
        <Avatar name={name} size={56} />
        <h2>{name}</h2>
      </header>

      <div className="vx-profile-stats">
        <div>
          <strong>{facts?.films ?? 0}</strong>影片
        </div>
        <Button variant="ghost" className="vx-profile-stat" onClick={likes}>
          <strong>{facts?.favorites ?? 0}</strong>已喜欢
        </Button>
        <Button variant="ghost" className="vx-profile-stat" onClick={watched}>
          <strong>{facts?.watched ?? 0}</strong>已看
        </Button>
      </div>
      <SectionHeader title="观看与收藏" />
      <div className="vx-profile-actions">
        <Button
          variant="ghost"
          icon={<Icon name="folder" />}
          iconRight={<Icon name="chevron" />}
          onClick={folders}
        >
          <span>我的收藏</span>
        </Button>
        <Button
          variant="ghost"
          icon={<Icon name="check" />}
          iconRight={<Icon name="chevron" />}
          onClick={watched}
        >
          <span>看过的影片</span>
        </Button>
        <a href="/manage/">
          <Icon name="grid" />
          进入管理端
          <Icon name="chevron" />
        </a>
      </div>
      <SectionHeader title="外观" />
      <ViewerAppearanceControls {...appearanceSettings} />
      <div className="vx-profile-actions">
        <Button
          variant="ghost"
          icon={<Icon name="discover" />}
          onClick={logout}
        >
          <span>退出登录</span>
          <Icon name="chevron" />
        </Button>
      </div>
    </section>
  );
}
