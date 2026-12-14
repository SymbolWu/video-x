import { useState } from "react";
import {
  loadAppearancePreferences,
  saveAppearancePreferences,
} from "@video-x/glass-ui/appearance";
import { AppearanceControls } from "@video-x/glass-ui/appearance-controls";
import { Avatar } from "@video-x/glass-ui/avatar";
import { Button } from "@video-x/glass-ui/button";
import { Icon } from "@video-x/glass-ui/icon";
import { Popover } from "@video-x/glass-ui/popover";
import { viewerBase } from "./viewer-link";

export function AdminUserMenu({
  userName,
  logout,
}: {
  userName: string;
  logout: () => Promise<void>;
}) {
  const [preferences, setPreferences] = useState(() =>
    loadAppearancePreferences("admin"),
  );
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setError("");
    setLeaving(true);
    try {
      await logout();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "退出失败，请重试");
      setLeaving(false);
    }
  }

  return (
    <Popover
      label="用户菜单"
      align="end"
      trigger={
        <Button
          className="admin-user-trigger"
          aria-label="用户菜单"
          tooltip=""
          icon={<Avatar name={userName} size={28} />}
        />
      }
    >
      <div className="admin-user-menu">
        <div className="layout-appearance">
          <strong>外观</strong>
          <AppearanceControls
            value={preferences}
            onChange={(next) => {
              saveAppearancePreferences("admin", next);
              setPreferences(next);
            }}
          />
        </div>
        <div className="admin-user-actions">
          <Button
            variant="ghost"
            href={viewerBase() || "/"}
            icon={<Icon name="play" size={17} />}
          >
            进入观看端
            <Icon name="arrowRight" size={16} />
          </Button>
          <Button
            variant="ghost"
            icon={<Icon name="logOut" size={17} />}
            loading={leaving}
            onClick={signOut}
          >
            退出登录
          </Button>
          {error && <p role="alert">{error}</p>}
        </div>
      </div>
    </Popover>
  );
}
