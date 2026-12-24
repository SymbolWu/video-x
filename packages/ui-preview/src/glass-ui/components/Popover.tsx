import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

function Preference() {
  return <UI.Checkbox label="显示已发布" defaultChecked />;
}

export default {
  examples: [
    {
      title: "可操作的内容",
      preview: (
        <UI.Popover label="视图偏好" trigger={<UI.Button>视图偏好</UI.Button>}>
          <Preference />
        </UI.Popover>
      ),
      code: '<Popover label="视图偏好" trigger={<Button>视图偏好</Button>}>\n  <Checkbox label="显示已发布" />\n</Popover>',
    },
    {
      title: "末端对齐",
      preview: (
        <UI.Popover
          align="end"
          label="文件信息"
          trigger={<UI.Button>文件信息</UI.Button>}
        >
          MP4 · 1080p
        </UI.Popover>
      ),
      code: '<Popover align="end" label="文件信息" trigger={<Button>文件信息</Button>}>\n  MP4 · 1080p\n</Popover>',
    },
  ],
  props: [
    ["trigger", "ReactElement", "必填", "用于打开浮层的可聚焦控件"],
    ["label", "string", "必填", "浮层的无障碍名称"],
    [
      "children",
      "ReactNode | (close) => ReactNode",
      "必填",
      "浮层内容，可在操作后调用 close 关闭并返回触发器",
    ],
    ["align", '"start" | "end"', '"start"', "弹出层与触发器的对齐"],
  ],
} satisfies ComponentReference;
