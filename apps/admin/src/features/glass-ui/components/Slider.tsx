import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function SliderExample({ stepped }: { stepped?: boolean }) {
  const [value, setValue] = useState(stepped ? 4 : 36);
  return (
    <div className="glass-demo-form">
      <UI.Slider
        label={stepped ? "等级" : "进度"}
        value={value}
        max={stepped ? 10 : 100}
        step={stepped ? 2 : 1}
        onValueChange={setValue}
      />
      <output>{value}</output>
    </div>
  );
}

export default {
  examples: [
    {
      title: "百分比",
      preview: <SliderExample />,
      code: '<Slider label="进度" value={position} onValueChange={setPosition} />',
    },
    {
      title: "自定义范围与步长",
      preview: <SliderExample stepped />,
      code: '<Slider\n  label="等级"\n  min={0}\n  max={10}\n  step={2}\n  value={level}\n  onValueChange={setLevel}\n/>',
    },
    {
      title: "禁用",
      preview: (
        <UI.Slider
          label="禁用进度"
          disabled
          value={36}
          onValueChange={() => undefined}
        />
      ),
      code: '<Slider\n  label="禁用进度"\n  disabled\n  value={36}\n  onValueChange={() => undefined}\n/>',
    },
  ],
  props: [
    ["label", "string", "必填", "滑条的无障碍名称"],
    ["value", "number", "必填", "受控数值"],
    ["min / max", "number", "0 / 100", "数值边界"],
    ["step", "number", "1", "步长"],
    ["disabled", "boolean", "false", "禁用拖动与方向键"],
    ["onValueChange", "(value: number) => void", "必填", "滑条数值变化"],
  ],
} satisfies ComponentReference;
