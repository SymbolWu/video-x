import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    {
      title: "鼠标与键盘",
      description: "鼠标悬浮或 Tab 聚焦后显示，按 Esc 关闭。",
      preview: (
        <UI.Tooltip label="打开当前行的资料">
          <UI.Button>预览</UI.Button>
        </UI.Tooltip>
      ),
      code: '<Tooltip label="打开当前行的资料"><Button>预览</Button></Tooltip>',
    },
    {
      title: "四个方向",
      preview: (
        <div className="glass-demo-actions">
          <UI.Tooltip side="top" label="top 方向">
            <UI.Button>top</UI.Button>
          </UI.Tooltip>
          <UI.Tooltip side="right" label="right 方向">
            <UI.Button>right</UI.Button>
          </UI.Tooltip>
          <UI.Tooltip side="bottom" label="bottom 方向">
            <UI.Button>bottom</UI.Button>
          </UI.Tooltip>
          <UI.Tooltip side="left" label="left 方向">
            <UI.Button>left</UI.Button>
          </UI.Tooltip>
        </div>
      ),
      code: '<Tooltip side="bottom" label="下方提示"><Button>预览</Button></Tooltip>',
    },
  ],
  props: [
    ["label", "ReactNode", "必填", "提示内容"],
    ["children", "ReactElement", "必填", "用于悬浮或聚焦的单个控件"],
    [
      "side",
      '"top" | "right" | "bottom" | "left"',
      '"top"',
      "相对控件的首选位置",
    ],
  ],
} satisfies ComponentReference;
