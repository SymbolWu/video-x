import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";
import { CollectionExample } from "../Scenarios";

function SideDrawer({ placement }: { placement: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const title = placement === "left" ? "左侧资料" : "右侧资料";
  return (
    <>
      <UI.Button onClick={() => setOpen(true)}>{title}</UI.Button>
      <UI.Drawer
        open={open}
        title={title}
        placement={placement}
        onClose={() => setOpen(false)}
      >
        潮汐来信 · 纪录片
      </UI.Drawer>
    </>
  );
}

export default {
  examples: [
    {
      title: "左右抽屉",
      preview: (
        <div className="glass-demo-actions">
          <SideDrawer placement="left" />
          <SideDrawer placement="right" />
        </div>
      ),
      code: '<Drawer placement="right" open={open} title="影片摘要" onClose={close}>\n  潮汐来信\n</Drawer>',
    },
    {
      title: "底部面板",
      preview: <CollectionExample />,
      code: '<Drawer\n  placement="bottom"\n  open={open}\n  title="加入收藏夹"\n  onClose={close}\n  footer={actions}\n>\n  {options}\n</Drawer>',
    },
  ],
  props: [
    [
      "container",
      "HTMLElement",
      "document.body",
      "挂载抽屉与蒙层的容器，全屏播放时传入画面容器",
    ],
    ["open", "boolean", "必填", "显示状态"],
    ["title", "string", "必填", "可见标题与无障碍名称"],
    ["onClose", "() => void", "必填", "请求关闭时通知"],
    [
      "children",
      "ReactNode",
      "必填",
      "正文滚离顶部时标题下方显示淡线，回到顶部后隐藏",
    ],
    ["footer", "ReactNode", "—", "底部操作区域"],
    ["placement", '"left" | "right" | "bottom"', '"right"', "抽屉打开方向"],
    [
      "variant",
      '"default" | "queue"',
      '"default"',
      "播放列表使用 queue，搭配 PlaybackQueue 展示影片。观看端示例在桌面右侧打开，手机从底部打开。",
    ],
  ],
} satisfies ComponentReference;
