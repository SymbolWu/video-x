import { BlockApi, type BlockName } from "./BlockApi";
import { useState } from "react";
import { Modal, MediaCard } from "@video-x/glass-ui";
import { SampleArt } from "./SampleArt";
import { MaterialLab } from "./MaterialLab";
import { LayoutDemo, MenuDemo } from "./LayoutDemo";
import { useSamples } from "./useSamples";
import { FilmTile, ActorTile } from "./SampleCards";
import { PlayerDemo } from "./PlayerDemo";
import type { ReactNode } from "react";

function Usage({
  names,
  children,
  example,
}: {
  names: BlockName[];
  children: ReactNode;
  example: string;
}) {
  return (
    <>
      <section className="studio-usage">
        <h2>{names.join(" · ")}</h2>
        <p>{children}</p>
        <pre>
          <code>{example}</code>
        </pre>
      </section>
      <BlockApi names={names} />
    </>
  );
}
function Materials() {
  return (
    <>
      <MaterialLab />
      <Usage
        names={["GlassSurface"]}
        example={
          'import "@video-x/glass-ui/styles.css";\nimport { GlassSurface } from "@video-x/glass-ui";'
        }
      >
        <a href="#component-modal">弹窗</a>和
        <a href="#component-drawer">抽屉</a>默认使用 60% 底色、18 px 模糊和 125%
        饱和度。蒙层模糊 2 px，深色不透明度为 26%，浅色为
        14%。系统要求减少透明度或不支持背景模糊时，面板使用实底。
      </Usage>
    </>
  );
}

export default function Blocks({
  page,
  controls,
}: {
  page: string;
  controls: ReactNode;
}) {
  const { movies, actors, playInCinema } = useSamples();
  const [missing, setMissing] = useState(false);
  const longTitle = "穿越冰川与山谷，直到云海尽头的第一缕阳光";
  if (page === "samples") return <SampleArt />;
  if (page === "materials") return <Materials />;
  if (page === "component-app-shell")
    return (
      <>
        <LayoutDemo controls={controls} />
        <Usage
          names={["AppShell"]}
          example={
            'import { AppShell } from "@video-x/glass-ui";\n\n<AppShell sideMenu={menu} topBar={{ leading: <Trail />, actions: <Account /> }}>\n  <Library />\n</AppShell>'
          }
        >
          外层容器决定框架高度，内容和侧栏分别滚动。容器宽度小于 680 px
          时，管理端从顶栏打开菜单抽屉，观看端将主导航移到底部。可在
          <a href="#component-side-menu">侧边菜单</a>和
          <a href="#component-top-bar">顶部栏</a>查看配置。
        </Usage>
      </>
    );
  if (page === "component-side-menu")
    return (
      <>
        <MenuDemo />
        <Usage
          names={["SideMenu"]}
          example={
            'import { SideMenu } from "@video-x/glass-ui";\n\n<SideMenu label="管理端导航" activeKey={page} onSelect={setPage}\n  groups={[{ title: "资料管理", items: [\n    { key: "films", label: "影片资料库", icon: "film", count: 5 },\n    { key: "actors", label: "演员资料", icon: "users" },\n  ] }]} />'
          }
        >
          两个菜单共用当前页。点击任一项对照展开和收起状态，也可以用 Tab
          聚焦图标查看完整名称。跨页导航可为菜单项传入 href。
        </Usage>
      </>
    );
  if (page === "component-top-bar")
    return (
      <>
        <LayoutDemo barOnly controls={controls} />
        <Usage
          names={["TopBar"]}
          example={
            'import { TopBar } from "@video-x/glass-ui";\n\n<TopBar\n  leading={<Brand />}\n  navigation={<ViewerNav />}\n  actions={<><ViewerTools /><Account /></>}\n/>'
          }
        >
          管理端左侧显示当前位置，右侧搜索当前资料。观看端用下划线标出当前页，右侧可搜索影片、演员和系列，打开播放列表或点击头像切换外观。放入
          <a href="#component-app-shell">应用框架</a>可联动侧边菜单和底部导航。
        </Usage>
      </>
    );
  if (page === "player")
    return (
      <>
        <PlayerDemo />
        <Usage
          names={["MediaPlayer", "MediaAction"]}
          example={
            'import { MediaPlayer } from "@video-x/glass-ui";\n\n<MediaPlayer {...controls} title="云海之上" poster={cover} />'
          }
        >
          静帧模拟播放。点击画面播放或暂停，悬停进度条预览时间。画面获得焦点后，空格切换播放，左右键跳转
          10 秒，M 静音，C 切换字幕，F 全屏。传入 children
          接入实际媒体时，由调用方接管画面操作。
        </Usage>
      </>
    );
  if (page === "cast")
    return (
      <>
        {(
          [
            ["portrait", "观看端 · 演员肖像"],
            ["viewer", "观看端 · 演职人员"],
            ["admin", "管理端 · 演员资料"],
          ] as const
        ).map(([variant, title]) => (
          <section className="studio-section" key={title}>
            <header>
              <h2>{title}</h2>
            </header>
            <div className="studio-grid">
              {actors.map((item) => (
                <ActorTile item={item} key={item.id} variant={variant} />
              ))}
            </div>
          </section>
        ))}
        <Usage
          names={["ActorCard"]}
          example={
            'import { ActorCard } from "@video-x/glass-ui";\n\n<ActorCard variant="viewer" name={name} portrait={photo} meta={role} onOpen={openProfile} />'
          }
        >
          观看端显示角色，点击可浏览参演作品。管理端演员列表使用
          variant="portrait" 和
          captionPlacement="below"，在圆角正方形内完整展示头像，文字直接排在照片下方。紧凑编辑入口使用
          variant="admin"。未提供头像时显示姓名首字。
        </Usage>
      </>
    );
  return (
    <>
      {(["landscape", "poster", "admin"] as const).map((variant, index) => (
        <section key={variant} className="studio-section">
          <header>
            <h2>
              {["观看端 · 横版", "观看端 · 海报", "管理端 · 资料卡"][index]}
            </h2>
          </header>
          <div className="studio-grid">
            {(variant === "admin" ? movies.slice(1) : movies.slice(0, 4)).map(
              (item) => (
                <FilmTile
                  key={item.id}
                  item={item}
                  variant={variant}
                  onPlay={variant === "admin" ? undefined : playInCinema}
                />
              ),
            )}
          </div>
        </section>
      ))}
      <section className="studio-section">
        <header>
          <h2>缺图与长片名</h2>
        </header>
        <div className="studio-grid">
          <MediaCard
            title={longTitle}
            captionPlacement="below"
            meta="暂无封面"
            onOpen={() => setMissing(true)}
          />
          <Modal
            open={missing}
            title={longTitle}
            onClose={() => setMissing(false)}
          >
            暂无封面，仍可查看完整片名和影片资料。
          </Modal>
        </div>
      </section>
      <Usage
        names={["MediaCard", "MediaArtwork"]}
        example={
          'import { MediaCard } from "@video-x/glass-ui";\n\n<MediaCard variant="landscape" captionPlacement="below" title={title}\n  cover={cover} poster={poster} meta={year} rating={score}\n  duration={runtime} progress={percent} favorite={liked} onFavoriteChange={setLiked}\n  onPlay={play} onCollect={openCollections} onOpen={openDetail} />'
        }
      >
        观看端使用
        captionPlacement="below"，片名和年份排在图下。横图与海报互为后备，均缺失或加载失败时保留卡位。悬停或键盘聚焦可选播放和详情，正式片库还提供加入收藏夹。喜欢按钮独立切换。管理端资料卡通过
        status 显示资料状态。
      </Usage>
    </>
  );
}
