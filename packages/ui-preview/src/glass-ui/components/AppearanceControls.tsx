import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import { previewScope } from "../PreviewFrame";
import type { ComponentReference } from "../Reference";

function AppearanceControlsExample({ variant }: { variant?: "settings" }) {
  const [value, setValue] = useState(() =>
    UI.loadAppearancePreferences(previewScope),
  );
  return (
    <div className="glass-demo-form">
      <UI.AppearanceControls
        variant={variant}
        value={value}
        onChange={setValue}
      />
      <output>
        {value.appearance === "light" ? "浅色" : "深色"} · {value.theme.label}
      </output>
    </div>
  );
}

export default {
  examples: [
    {
      title: "深浅背景与六种主色",
      description: "所选背景和主色在示例中显示，可分别核对按钮选中状态。",
      preview: <AppearanceControlsExample />,
      code: "<AppearanceControls value={preferences} onChange={setPreferences} />",
    },
    {
      title: "设置页",
      preview: <AppearanceControlsExample variant="settings" />,
      code: '<AppearanceControls variant="settings" value={preferences} onChange={setPreferences} />',
    },
  ],
  props: [
    ["children", "ReactNode", "—", "在配色下方继续排列其他偏好设置"],
    [
      "variant",
      '"compact" | "labeled" | "settings"',
      '"compact"',
      "紧凑色点、带色名的头像面板或间距更宽的设置页。",
    ],
    ["value", "AppearancePreferences", "必填", "当前背景和主色配置"],
    [
      "onChange",
      "(value: AppearancePreferences) => void",
      "必填",
      "用户选择后返回新配置，由调用方应用或保存",
    ],
  ],
  nested: [
    {
      title: "AppearancePreferences",
      rows: [
        ["appearance", '"light" | "dark"', "必填", "背景模式"],
        [
          "theme",
          "AppearanceTheme",
          "必填",
          "主色对象，可从 appearanceThemes 读取",
        ],
      ],
    },
  ],
} satisfies ComponentReference;
