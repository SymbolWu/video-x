import type {
  ActorCardProps,
  AppShellProps,
  SideMenuProps,
  TopBarProps,
  GlassSurfaceProps,
  MediaActionProps,
  MediaArtworkProps,
  MediaCardProps,
  MediaPlayerProps,
} from "@video-x/glass-ui";
import { ApiTable } from "./Reference";

type Properties<T> = readonly [keyof T & string, string, string, string][];
const props = {
  AppShell: [
    [
      "sideMenu",
      "Omit<SideMenuProps, 'collapsed'>",
      "—",
      "桌面侧栏底部提供收起和展开按钮，窄屏从顶栏打开抽屉",
    ],
    [
      "topBar",
      "TopBarProps",
      "必填",
      "顶栏配置。无侧栏时，窄屏主导航移动到底部",
    ],
    ["children", "ReactNode", "必填", "独立滚动的页面内容"],
  ] satisfies Properties<AppShellProps>,
  SideMenu: [
    ["label", "string", "必填", "导航名称与抽屉标题"],
    [
      "groups",
      "{ title, items: SideMenuItem[] }[]",
      "必填",
      "每项包含 key、label、icon，可传 count 和 href",
    ],
    ["activeKey", "string", "必填", "当前页对应的唯一 key"],
    [
      "onSelect",
      "(key: string) => void",
      "—",
      "选择菜单项时触发，未提供 href 的项用此回调切换页面",
    ],
    ["collapsed", "boolean", "false", "仅显示图标，悬停和聚焦时显示名称与数量"],
    [
      "brand",
      "ReactNode | ((collapsed: boolean) => ReactNode)",
      "—",
      "菜单上方的品牌标识，收起时可只显示图标",
    ],
    [
      "footer",
      "ReactNode | ((collapsed: boolean) => ReactNode)",
      "—",
      "固定在菜单底部的账户或状态",
    ],
  ] satisfies Properties<SideMenuProps>,
  TopBar: [
    ["leading", "ReactNode", "—", "左侧品牌或当前位置"],
    [
      "navigation",
      "ReactNode",
      "—",
      "紧跟品牌的主导航，窄屏下单独成行或移至底部",
    ],
    ["actions", "ReactNode", "—", "右侧搜索、账户等操作"],
  ] satisfies Properties<TopBarProps>,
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
    ["leading", "ReactNode", "—", "状态标签前的返回等操作"],
    ["fill", "boolean", "false", "填满有明确高度的播放器容器"],
    [
      "controlsVisible",
      "boolean",
      "true",
      "显示控制栏、片名和遮罩。隐藏时仍可用键盘聚焦控件",
    ],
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
    [
      "captionPlacement",
      "overlay | below",
      "overlay",
      "below 在圆角正方形内完整显示原图，文字放在下方，无玻璃底",
    ],
    ["id", "string", "—", "卡片操作元素的 ID，用于返回时恢复焦点"],
    ["href", "string", "—", "资料页链接，支持在新标签页打开"],
    ["name", "string", "必填", "演员姓名"],
    ["portrait", "string", "—", "演员照片地址"],
    ["meta", "ReactNode", "必填", "角色名或关联作品数"],
    [
      "onOpen",
      "() => void",
      "必填",
      "打开资料或编辑弹窗，提供链接时在跳转前调用",
    ],
  ] satisfies Properties<ActorCardProps>,
  MediaCard: [
    ["openId", "string", "—", "封面入口的元素 ID，用于返回列表时定位原卡片"],
    [
      "variant",
      "landscape | poster | admin",
      "landscape",
      "横版、海报或管理卡片",
    ],
    ["title", "string", "必填", "片名"],
    ["cover", "string", "—", "横版封面地址"],
    ["poster", "string", "—", "竖版海报地址"],
    [
      "captionPlacement",
      "overlay | below",
      "overlay",
      "观看端使用 below 将标题排在封面下方",
    ],
    ["quality", "string", "—", "叠层和管理端卡片的版本标签"],
    ["duration", "string", "—", "图下标题卡片右下角的时长"],
    ["progress", "number", "—", "观看进度百分比，正值时显示底部进度条"],
    ["onPlay", "() => void", "—", "图下标题卡片的快捷播放操作"],
    ["onCollect", "() => void", "—", "打开收藏夹选择，与喜欢状态分开"],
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
