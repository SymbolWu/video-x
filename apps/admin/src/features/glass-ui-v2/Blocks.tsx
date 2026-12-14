import { BlockApi, type BlockName } from "./BlockApi";
import { useState } from "react";
import { Modal } from "@video-x/glass-ui";
import { MediaCard } from "@video-x/glass-ui/v2";
import { MaterialLab } from "./MaterialLab";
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
          'import "@video-x/glass-ui/v2.css";\nimport { GlassSurface } from "@video-x/glass-ui/v2";'
        }
      >
        在页面根元素设置
        data-glass-version="2"，让弹窗和下拉菜单同步使用凝霜。画面上用深色映像保证字幕可读。系统要求减少透明度或不支持背景模糊时，材质自动使用实底。
      </Usage>
    </>
  );
}

export default function Blocks({ page }: { page: string }) {
  const { movies, actors } = useSamples();
  const [missing, setMissing] = useState(false);
  const longTitle = "穿越冰川与山谷，直到云海尽头的第一缕阳光";
  if (page === "materials") return <Materials />;
  if (page === "player")
    return (
      <>
        <PlayerDemo />
        <Usage
          names={["MediaPlayer", "MediaAction"]}
          example={
            'import { MediaPlayer } from "@video-x/glass-ui/v2";\n\n<MediaPlayer {...controls} title="云海之上" poster={cover} />'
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
            'import { ActorCard } from "@video-x/glass-ui/v2";\n\n<ActorCard variant="viewer" name={name} portrait={photo} meta={role} onOpen={openProfile} />'
          }
        >
          观看端显示角色，点击可浏览参演作品。管理端使用
          variant="admin"，显示关联数并进入编辑。未提供头像时显示姓名首字。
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
            {movies.slice(1).map((item) => (
              <FilmTile key={item.id} item={item} variant={variant} />
            ))}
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
          'import { MediaCard } from "@video-x/glass-ui/v2";\n\n<MediaCard variant="landscape" title={title} cover={cover} poster={poster}\n  meta={year} rating={score} favorite={liked} onFavoriteChange={setLiked} onOpen={openDetail} />'
        }
      >
        横图与海报互为后备，均缺失或加载失败时保留卡位。管理端完整显示原图，资料状态通过
        status 传入。收藏和打开详情是两个独立操作。
      </Usage>
    </>
  );
}
