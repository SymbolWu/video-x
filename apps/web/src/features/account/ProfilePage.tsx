import { useState } from "react";
import {
  Alert,
  AppearanceControls,
  Avatar,
  Button,
  Card,
  GlassSurface,
  Icon,
  SectionHeader,
  Segmented,
  type AppearanceControlsProps,
} from "@video-x/glass-ui";
import type { Schemas } from "@video-x/sdk-ts";
import { adminHref } from "../../app/admin-link";
import type { CoverView } from "../../shared/Art";
import "./profile.css";

export type ProfileEntry = "likes" | "watchedCount" | "folders" | "watched";

export function ProfilePage({
  name,
  facts,
  factsError,
  retry,
  appearanceSettings,
  detailCover,
  setDetailCover,
  browse,
  history,
  logout,
}: {
  name: string;
  facts?: Schemas["BrowseFacts"];
  factsError: Error | null;
  retry: () => void;
  appearanceSettings: AppearanceControlsProps;
  detailCover: CoverView;
  setDetailCover: (value: CoverView) => void;
  browse: (entry: ProfileEntry) => void;
  history: () => void;
  logout: () => Promise<void>;
}) {
  const [leaving, setLeaving] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  async function signOut() {
    if (leaving) return;
    setLeaving(true);
    setLogoutError("");
    try {
      await logout();
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : "退出失败，请重试。",
      );
      setLeaving(false);
    }
  }

  function entry(key: ProfileEntry) {
    return { "data-profile-entry": key, onClick: () => browse(key) };
  }

  return (
    <section className="vx-profile" aria-label="我的资料">
      <GlassSurface className="vx-profile-summary" material="mist">
        <header className="vx-profile-identity">
          <Avatar name={name} size={56} />
          <h1>{name}</h1>
          <Button
            variant="ghost"
            icon={<Icon name="logOut" size={17} />}
            loading={leaving}
            onClick={signOut}
          >
            {leaving ? "正在退出…" : "退出登录"}
          </Button>
        </header>
        {logoutError && <Alert tone="danger">{logoutError}</Alert>}
        <div className="vx-profile-stats" aria-busy={!facts && !factsError}>
          <div>
            <strong>{facts?.films ?? "—"}</strong>
            <span>影片</span>
          </div>
          <Button variant="ghost" {...entry("likes")}>
            <strong>{facts?.favorites ?? "—"}</strong>
            <span>
              已喜欢
              <Icon name="chevronRight" size={13} />
            </span>
          </Button>
          <Button variant="ghost" {...entry("watchedCount")}>
            <strong>{facts?.watched ?? "—"}</strong>
            <span>
              已看
              <Icon name="chevronRight" size={13} />
            </span>
          </Button>
        </div>
        {factsError && (
          <Alert
            tone="danger"
            action={
              <Button size="sm" onClick={retry}>
                重试
              </Button>
            }
          >
            {factsError.message}
          </Alert>
        )}
      </GlassSurface>
      <Card variant="subtle">
        <SectionHeader title="观看与收藏" />
        <div className="vx-profile-actions">
          <Button
            variant="ghost"
            icon={<Icon name="play" />}
            data-discover-link="entry"
            onClick={history}
          >
            观看历史
            <Icon name="chevronRight" size={16} />
          </Button>
          <Button
            variant="ghost"
            icon={<Icon name="folderRounded" />}
            {...entry("folders")}
          >
            我的收藏
            <Icon name="chevronRight" size={16} />
          </Button>
          <Button
            variant="ghost"
            icon={<Icon name="eye" />}
            {...entry("watched")}
          >
            看过的影片
            <Icon name="chevronRight" size={16} />
          </Button>
          <Button
            variant="ghost"
            icon={<Icon name="grid" />}
            href={adminHref()}
          >
            进入管理端
            <Icon name="upRight" size={17} />
          </Button>
        </div>
      </Card>
      <Card variant="subtle">
        <SectionHeader title="外观" />
        <AppearanceControls {...appearanceSettings} variant="labeled" />
        <div className="glass-appearance-labeled vx-detail-cover-setting">
          <span>详情页封面</span>
          <Segmented
            label="详情页封面"
            variant="pills"
            value={detailCover}
            onValueChange={setDetailCover}
            options={[
              { value: "backdrop", label: "横版封面" },
              { value: "poster", label: "竖版海报" },
            ]}
          />
        </div>
      </Card>
    </section>
  );
}
