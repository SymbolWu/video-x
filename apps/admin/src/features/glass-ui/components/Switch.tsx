import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function SwitchDemo() {
  const [show, setShow] = useState(true);
  return (
    <div className="glass-demo-actions">
      <UI.Switch label="显示已发布" checked={show} onCheckedChange={setShow} />
      <span role="status">{show ? "显示已发布" : "隐藏已发布"}</span>
    </div>
  );
}

export default {
  examples: [
    {
      title: "即时切换",
      preview: <SwitchDemo />,
      code: '<Switch label="显示已发布" checked={show} onCheckedChange={setShow} />',
    },
    {
      title: "禁用的开关",
      preview: (
        <div className="glass-demo-actions">
          <UI.Switch label="自动播放" disabled defaultChecked />
          <UI.Switch label="自动下载" disabled />
        </div>
      ),
      code: '<>\n  <Switch label="自动播放" disabled defaultChecked />\n  <Switch label="自动下载" disabled />\n</>',
    },
  ],
  props: [
    ["label", "ReactNode", "必填", "开关文本"],
    ["checked / defaultChecked", "boolean", "false", "受控或初始状态"],
    ["onCheckedChange", "(checked: boolean) => void", "—", "切换后的状态"],
    ["disabled", "boolean", "false", "禁用开关"],
  ],
} satisfies ComponentReference;
