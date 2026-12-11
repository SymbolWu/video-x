import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function DateExample({ bounded }: { bounded?: boolean }) {
  const [date, setDate] = useState("2026-12-11");
  return (
    <UI.DatePicker
      label={bounded ? "十二月档期" : "上映日期"}
      min={bounded ? "2026-12-01" : undefined}
      max={bounded ? "2026-12-31" : undefined}
      value={date}
      onValueChange={setDate}
    />
  );
}

export default {
  examples: [
    {
      title: "选择和清空日期",
      preview: <DateExample />,
      code: '<DatePicker label="上映日期" value={date} onValueChange={setDate} />',
    },
    {
      title: "限制可选范围",
      preview: <DateExample bounded />,
      code: '<DatePicker\n  label="十二月档期"\n  min="2026-12-01"\n  max="2026-12-31"\n  value={date}\n  onValueChange={setDate}\n/>',
    },
    {
      title: "无边框与禁用",
      preview: (
        <div className="glass-demo-form">
          <UI.DatePicker
            borderless
            label="无边框日期"
            onValueChange={() => undefined}
          />
          <UI.DatePicker
            disabled
            label="禁用日期"
            value="2026-12-11"
            onValueChange={() => undefined}
          />
        </div>
      ),
      code: '<>\n  <DatePicker borderless label="无边框日期" onValueChange={() => undefined} />\n  <DatePicker\n    disabled\n    label="禁用日期"\n    value="2026-12-11"\n    onValueChange={() => undefined}\n  />\n</>',
    },
  ],
  props: [
    ["id", "string", "—", "与外部标签关联"],
    ["label", "string", "必填", "日期框的无障碍名称"],
    ["value", "string", "空", "YYYY-MM-DD 格式的当前值"],
    ["onValueChange", "(date: string) => void", "必填", "选中日期或清空时通知"],
    ["min", "string", '"1800-01-01"', "最早日期"],
    ["max", "string", '"2500-12-31"', "最晚日期"],
    ["borderless", "boolean", "false", "隐藏默认描边"],
    ["invalid", "boolean", "false", "标记错误状态"],
    ["disabled", "boolean", "false", "禁用日期输入"],
  ],
} satisfies ComponentReference;
