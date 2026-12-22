import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import { previewScope } from "../PreviewFrame";
import type { ComponentReference } from "../Reference";

function AppearanceControlsExample() {
  const [value, setValue] = useState(() =>
    UI.loadAppearancePreferences(previewScope),
  );
  return (
    <div className="glass-demo-form">
      <UI.AppearanceControls value={value} onChange={setValue} />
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
  ],
  props: [
    [
      "variant",
      '"compact" | "labeled"',
      '"compact"',
      "紧凑色点或带色名的双行网格。头像面板使用 labeled。",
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
