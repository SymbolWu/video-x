import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

const views = [
  { value: "list", label: "列表" },
  { value: "card", label: "横图" },
  { value: "poster", label: "海报" },
];

function SegmentedExample({ unavailable }: { unavailable?: boolean }) {
  const [value, setValue] = useState("list");
  return (
    <UI.Segmented
      label={unavailable ? "部分不可用的视图" : "视图"}
      value={value}
      onValueChange={setValue}
      options={views.map((view) => ({
        ...view,
        disabled: unavailable && view.value === "poster",
      }))}
    />
  );
}

function HighlightExample() {
  const [highlight, setHighlight] = useState(true);
  const [value, setValue] = useState("list");
  return (
    <div className="glass-demo-form">
      <div className="glass-demo-actions">
        {(["segmented", "pills"] as const).map((variant) => (
          <UI.Segmented
            key={variant}
            label={variant === "segmented" ? "分段高光示例" : "胶囊高光示例"}
            variant={variant}
            highlight={highlight}
            value={value}
            onValueChange={setValue}
            options={views}
          />
        ))}
      </div>
      <UI.Switch
        label="显示高光"
        checked={highlight}
        onCheckedChange={setHighlight}
      />
    </div>
  );
}

function AmountExample() {
  const [amount, setAmount] = useState("10");
  return (
    <UI.Segmented
      block
      label="选片数量"
      value={amount}
      onValueChange={setAmount}
      options={["1", "10", "20"].map((value) => ({
        value,
        label: value + " 部",
      }))}
    />
  );
}

function CategoryExample() {
  const [category, setCategory] = useState("全部");
  return (
    <UI.Segmented
      label="无边框分类"
      variant="pills"
      borderless
      value={category}
      onValueChange={setCategory}
      options={["全部", "剧情", "科幻"].map((value) => ({
        value,
        label: value,
      }))}
    />
  );
}

export default {
  examples: [
    {
      title: "横图、海报与列表",
      preview: <SegmentedExample />,
      code: '<Segmented\n  label="视图"\n  options={options}\n  value={view}\n  onValueChange={setView}\n/>',
    },
    {
      title: "选中项高光",
      description: "两组共用选项和高光开关。切换视图时，高光会跟随选中项移动。",
      preview: <HighlightExample />,
      code: '<Segmented label="视图" highlight={false} options={options} value={view} onValueChange={setView} />\n<Segmented label="胶囊视图" variant="pills" highlight options={options} value={view} onValueChange={setView} />',
    },
    {
      title: "随便看看 · 等宽选项",
      preview: <AmountExample />,
      code: '<Segmented\n  block\n  label="选片数量"\n  value={amount}\n  onValueChange={setAmount}\n  options={["1", "10", "20"].map((value) => ({ value, label: value + " 部" }))}\n/>',
    },
    {
      title: "含禁用选项",
      preview: <SegmentedExample unavailable />,
      code: '<Segmented\n  label="部分不可用的视图"\n  value={view}\n  onValueChange={setView}\n  options={[\n    { value: "list", label: "列表" },\n    { value: "card", label: "横图" },\n    { value: "poster", label: "海报", disabled: true },\n  ]}\n/>',
    },
    {
      title: "整组选项禁用",
      preview: (
        <UI.Segmented
          label="不可切换的视图"
          options={views.map((view) => ({ ...view, disabled: true }))}
          value="card"
          onValueChange={() => undefined}
        />
      ),
      code: '<Segmented\n  label="不可切换的视图"\n  options={options.map((option) => ({ ...option, disabled: true }))}\n  value="card"\n  onValueChange={setView}\n/>',
    },
    {
      title: "无边框分类",
      preview: <CategoryExample />,
      code: '<Segmented label="无边框分类" variant="pills" borderless value={category} onValueChange={setCategory} options={["全部", "剧情", "科幻"].map(value => ({ value, label: value }))} />',
    },
  ],
  props: [
    [
      "highlight",
      "boolean",
      "分段开启，胶囊关闭",
      "控制选中项和滑块的顶部高光，保留选中底色和切换动效",
    ],
    [
      "borderless",
      "boolean",
      "false",
      "仅对 pills 生效，隐藏描边，保留焦点和选中底色",
    ],
    ["label", "string", "必填", "选项组的无障碍名称"],
    [
      "options",
      "{ value: T; label: ReactNode; disabled?: boolean }[]",
      "必填",
      "可选项",
    ],
    ["value", "T", "必填", "受控的当前值"],
    ["onValueChange", "(value: T) => void", "必填", "选择其他项时通知"],
    ["block", "boolean", "false", "铺满容器，单行时选项等宽"],
    ["wrap", "boolean", "false", "空间不足时选项和长文本换行，滑块可跨行移动"],
    [
      "variant",
      '"segmented" | "pills"',
      '"segmented"',
      "分段轨道或独立胶囊按钮",
    ],
  ],
} satisfies ComponentReference;
