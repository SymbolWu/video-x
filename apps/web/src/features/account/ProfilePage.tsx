import "./profile.css";
import { viewerThemes, type ViewerTheme } from "../../app/ViewerTheme";
import type { CSSProperties } from "react";
import { Icon } from "../../shared/Icon";
export function ProfilePage({
  name,
  facts,
  theme,
  chooseTheme,
  likes,
  folders,
  watched,
  logout,
}: {
  name: string;
  facts?: { films: number; favorites: number; watched: number };
  theme: ViewerTheme;
  chooseTheme: (theme: ViewerTheme) => void;
  likes: () => void;
  folders: () => void;
  watched: () => void;
  logout: () => void;
}) {
  return (
    <section className="vx-profile">
      <header className="vx-profile-identity">
        <span className="vx-profile-avatar" aria-hidden="true">
          {name.slice(0, 1)}
        </span>
        <h2>{name}</h2>
      </header>

      <div className="vx-profile-stats">
        <div>
          <strong>{facts?.films ?? 0}</strong>影片
        </div>
        <button onClick={likes}>
          <strong>{facts?.favorites ?? 0}</strong>已喜欢
        </button>
        <button onClick={watched}>
          <strong>{facts?.watched ?? 0}</strong>已看
        </button>
      </div>
      <h3>观看与收藏</h3>
      <div className="vx-profile-actions">
        <button onClick={folders}>
          <Icon name="folder" />
          我的收藏
          <Icon name="chevron" />
        </button>
        <button onClick={watched}>
          <Icon name="check" />
          看过的影片
          <Icon name="chevron" />
        </button>
        <a href="/manage/">
          <Icon name="grid" />
          进入管理端
          <Icon name="chevron" />
        </a>
      </div>
      <h3>外观</h3>
      <div
        className="vx-settings-themes vx-profile-themes"
        aria-label="主题配色"
        role="group"
      >
        {viewerThemes.map((option) => (
          <button
            key={option.id}
            style={{ "--swatch": option.color } as CSSProperties}
            aria-pressed={theme.id === option.id}
            onClick={() => chooseTheme(option)}
          >
            <i aria-hidden="true" />
            {option.label}
          </button>
        ))}
      </div>
      <div className="vx-profile-actions">
        <button onClick={logout}>
          <Icon name="discover" />
          退出登录
          <Icon name="chevron" />
        </button>
      </div>
    </section>
  );
}
