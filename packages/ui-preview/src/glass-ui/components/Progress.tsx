import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function ProgressExample() {
  const [progress, setProgress] = useState(40);
  return (
    <div className="glass-demo-form">
      <UI.Progress label="正在整理" value={progress} />
      <div>
        <UI.Button
          disabled={progress === 100}
          onClick={() => setProgress(Math.min(100, progress + 20))}
        >
          推进 20%
        </UI.Button>
      </div>
    </div>
  );
}

export default {
  examples: [
    {
      title: "开始、处理中与完成",
      preview: (
        <div className="glass-demo-form">
          <UI.Progress label="排队中" value={0} />
          <UI.Progress label="正在整理" value={68} />
          <UI.Progress label="已完成" value={100} />
        </div>
      ),
      code: '<>\n  <Progress label="排队中" value={0} />\n  <Progress label="正在整理" value={68} />\n  <Progress label="已完成" value={100} />\n</>',
    },
    {
      title: "更新进度",
      preview: <ProgressExample />,
      code: '<Progress label="正在整理" value={progress} />',
    },
    {
      title: "细进度条",
      preview: (
        <UI.Progress size="sm" label="已看进度" value={25} showInfo={false} />
      ),
      code: '<Progress size="sm" label="已看进度" value={25} showInfo={false} />',
    },
  ],
  props: [
    ["size", '"sm" | "md"', '"md"', "轨道高度分别为 2px 和 8px"],
    ["label", "string", "必填", "进度条的无障碍名称"],
    ["value", "number", "必填", "当前进度，值限制在 0–100"],
    ["showInfo", "boolean", "true", "是否在轨道右侧显示百分比"],
  ],
} satisfies ComponentReference;
