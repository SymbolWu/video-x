import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    {
      title: "导航状态",
      preview: (
        <UI.SectionNav
          label="分区导航示例"
          items={[
            { href: "#color", label: "主题与颜色" },
            { href: "#scale", label: "字号与尺寸" },
            { href: "#glass", label: "毛玻璃" },
          ]}
          current="#scale"
        />
      ),
      code: '<SectionNav\n  label="分区导航示例"\n  items={[\n    { href: "#color", label: "主题与颜色" },\n    { href: "#scale", label: "字号与尺寸" },\n    { href: "#glass", label: "毛玻璃" },\n  ]}\n  current="#scale"\n/>',
    },
  ],
  props: [
    ["label", "string", "必填", "导航区的无障碍名称"],
    [
      "items",
      "readonly { href: string; label: ReactNode }[]",
      "必填",
      "锚点与显示名称",
    ],
    ["current", "string", "—", "当前项的 href"],
  ],
} satisfies ComponentReference;
