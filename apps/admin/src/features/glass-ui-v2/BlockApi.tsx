import type {
  ActorCardProps,
  GlassSurfaceProps,
  MediaActionProps,
  MediaArtworkProps,
  MediaCardProps,
  MediaPlayerProps,
} from "@video-x/glass-ui/v2";
import { ApiTable } from "../glass-ui/Reference";

type Properties<T> = readonly [keyof T & string, string, string, string][];
const props = {
  GlassSurface: [
    [
      "material",
      "mist | frost | dense | cinema",
      "frost",
      "从轻透、磨砂、凝霜和映像中选择一种材质",
    ],
    ["blur", "number", "随材质", "模糊半径，单位为 px"],
    ["tintOpacity", "number", "随材质", "底色不透明度，范围为 0–100"],
  ] satisfies Properties<GlassSurfaceProps>,
  MediaAction: [
    ["icon", "IconName", "必填", "操作图标"],
    ["label", "string", "必填", "操作名称"],
    ["pressed", "boolean", "—", "切换型操作的选中状态"],
    ["onClick", "() => void", "必填", "发出操作请求"],
  ] satisfies Properties<MediaActionProps>,
  MediaPlayer: [
    ["title", "string", "必填", "影片名称"],
    ["poster", "string", "—", "预览画面"],
    ["children", "ReactNode", "—", "替换预览图的媒体元素"],
    ["meta", "ReactNode", "—", "年份、类型与版本"],
    ["label", "string", "—", "左上角状态标签"],
    ["actions", "ReactNode", "—", "右上角的收藏、队列等操作"],
    ["position", "number", "必填", "当前时间，单位为秒"],
    ["duration", "number", "必填", "总时长，单位为秒"],
    ["onSeek", "(seconds: number) => void", "必填", "拖动或跳转到指定时间"],
    ["playing", "boolean", "必填", "是否正在播放"],
    ["onPlayingChange", "(next: boolean) => void", "必填", "播放或暂停"],
    ["volume", "number", "必填", "音量，范围为 0–100"],
    [
      "onVolumeChange",
      "(volume: number) => void",
      "必填",
      "调整音量，静音时传入 0",
    ],
    [
      "onToggleMute",
      "() => void",
      "—",
      "由调用方切换静音，便于在多个控制栏间共享音量记忆",
    ],
    ["rate", "number", "必填", "播放倍速"],
    [
      "onRateChange",
      "(rate: number) => void",
      "必填",
      "在 0.5 到 2 倍速间循环切换",
    ],
    ["captions", "string", "—", "当前字幕"],
    ["captionsEnabled", "boolean", "—", "是否显示字幕"],
    ["onCaptionsChange", "(show: boolean) => void", "—", "提供后显示字幕按钮"],
    ["expanded", "boolean", "—", "是否展开"],
    ["onExpand", "() => void", "—", "提供后显示全屏按钮，容器由调用方控制"],
  ] satisfies Properties<MediaPlayerProps>,
  ActorCard: [
    [
      "variant",
      "viewer | portrait | admin",
      "viewer",
      "观看端紧凑卡、肖像卡或管理端资料卡",
    ],
    ["name", "string", "必填", "演员姓名"],
    ["portrait", "string", "—", "演员照片地址"],
    ["meta", "ReactNode", "必填", "角色名或关联作品数"],
    ["onOpen", "() => void", "必填", "打开资料或编辑弹窗"],
  ] satisfies Properties<ActorCardProps>,
  MediaCard: [
    [
      "variant",
      "landscape | poster | admin",
      "landscape",
      "横版、海报或管理卡片",
    ],
    ["title", "string", "必填", "片名"],
    ["cover", "string", "—", "横版封面地址"],
    ["poster", "string", "—", "竖版海报地址"],
    ["quality", "string", "—", "版本标签"],
    ["meta", "ReactNode", "—", "年份或分类等辅助内容"],
    ["rating", "number", "—", "观看端评分"],
    ["status", "ReactNode", "—", "管理端状态"],
    ["favorite", "boolean", "false", "收藏状态"],
    [
      "onFavoriteChange",
      "(next: boolean) => void",
      "—",
      "提供后在观看端显示收藏操作",
    ],
    ["onOpen", "() => void", "必填", "打开详情或编辑弹窗"],
  ] satisfies Properties<MediaCardProps>,
  MediaArtwork: [
    ["src", "string", "—", "首选图片地址"],
    ["fallbackSrc", "string", "—", "首选图缺失或失败时的备选地址"],
    ["alt", "string", "必填", "图片的替代文字，装饰图传空字符串"],
    [
      "fit",
      "cover | contain",
      "cover",
      "裁剪填充或完整显示，外层需设置定位和尺寸",
    ],
    ["priority", "boolean", "false", "首屏图片立即加载"],
  ] satisfies Properties<MediaArtworkProps>,
};
export type BlockName = keyof typeof props;
export function BlockApi({ names }: { names: BlockName[] }) {
  return (
    <div className="glass-docs">
      {names.map((name) => (
        <section key={name}>
          <h2>{name} API</h2>
          <ApiTable label={name + " 属性"} rows={props[name]} />
        </section>
      ))}
    </div>
  );
}
