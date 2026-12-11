import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    {
      title: "发布状态与媒体属性",
      preview: (
        <div className="glass-demo-actions">
          <UI.Badge dot tone="success">
            已发布
          </UI.Badge>
          <UI.Badge dot tone="warning">
            待核对
          </UI.Badge>
          <UI.Badge tone="danger">失败</UI.Badge>
          <UI.Badge tone="accent">4K UHD</UI.Badge>
          <UI.Badge>1 个版本</UI.Badge>
        </div>
      ),
      code: '<Badge dot tone="success">已发布</Badge>\n<Badge dot tone="warning">待核对</Badge>\n<Badge tone="danger">失败</Badge>\n<Badge tone="accent">4K UHD</Badge>\n<Badge>1 个版本</Badge>',
    },
    {
      title: "状态圆点",
      preview: (
        <div className="glass-demo-actions">
          <UI.Badge dot tone="success">
            在线
          </UI.Badge>
          <UI.Badge dot tone="warning">
            待核对
          </UI.Badge>
          <UI.Badge dot tone="danger">
            离线
          </UI.Badge>
        </div>
      ),
      code: '<>\n  <Badge dot tone="success">\n    在线\n  </Badge>\n  <Badge dot tone="warning">\n    待核对\n  </Badge>\n  <Badge dot tone="danger">\n    离线\n  </Badge>\n</>',
    },
  ],
  props: [
    ["children", "ReactNode", "必填", "状态文字"],
    ["tone", "Tone", '"neutral"', "neutral、accent、success、warning、danger"],
    ["dot", "boolean", "false", "显示状态圆点"],
  ],
} satisfies ComponentReference;
