import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    {
      title: "横向分隔",
      preview: (
        <div className="glass-demo-form">
          <span>文件信息</span>
          <UI.Divider />
          <span>播放版本</span>
        </div>
      ),
      code: "文件信息\n<Divider />\n播放版本",
    },
    {
      title: "工具栏竖向分隔",
      preview: (
        <div className="glass-demo-actions">
          <UI.Button variant="ghost">编辑</UI.Button>
          <UI.Divider vertical decorative />
          <UI.Button variant="ghost">预览</UI.Button>
        </div>
      ),
      code: "<Divider vertical decorative />",
    },
  ],
  props: [
    ["vertical", "boolean", "false", "竖向分隔"],
    ["decorative", "boolean", "false", "隐藏辅助技术的分隔语义"],
  ],
} satisfies ComponentReference;
