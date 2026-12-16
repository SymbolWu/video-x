import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";
import { categoriesExample } from "../Scenarios";

function SearchExample() {
  const [value, setValue] = useState<string>();
  return (
    <UI.Select
      searchable
      label="搜索主分类"
      options={categoriesExample}
      value={value}
      onValueChange={setValue}
    />
  );
}

function TriggerExamples() {
  return (
    <div className="glass-demo-select-variants">
      {(["default", "simple"] as const).map((variant) =>
        [false, true].map((borderless) => {
          const id = `trigger-${variant}-${borderless ? "plain" : "bordered"}`;
          const label =
            (variant === "simple" ? "简洁版" : "标准版") +
            (borderless ? " · 无边框" : " · 有边框");
          return (
            <UI.Field key={id} label={label} htmlFor={id}>
              <UI.Select
                id={id}
                label={label}
                variant={variant}
                borderless={borderless}
                options={categoriesExample}
                defaultValue="drama"
              />
            </UI.Field>
          );
        }),
      )}
    </div>
  );
}

export default {
  examples: [
    {
      title: "单选与禁用选项",
      preview: (
        <UI.Select
          label="选择主分类"
          options={categoriesExample}
          defaultValue="drama"
        />
      ),
      code: '<Select\n  label="选择主分类"\n  options={options}\n  defaultValue="drama"\n/>',
    },
    {
      title: "可搜索选择",
      description: "输入「剧情」可筛选选项，按回车选择。",
      preview: <SearchExample />,
      code: '<Select\n  searchable\n  label="搜索主分类"\n  options={options}\n  value={value}\n  onValueChange={setValue}\n/>',
    },
    {
      title: "触发器外观与边框",
      description:
        "标准版使用实色底，简洁版平时透明，悬停或展开时显示浅底。两种外观都可以隐藏边框。",
      preview: <TriggerExamples />,
      code: '<>\n  <Select label="标准版" options={options} />\n  <Select label="标准版无边框" options={options} borderless />\n  <Select label="简洁版" options={options} variant="simple" />\n  <Select label="简洁版无边框" options={options} variant="simple" borderless />\n</>',
    },
    {
      title: "尺寸与状态",
      preview: (
        <div className="glass-demo-form">
          <UI.Select
            size="xs"
            label="超小选择器"
            options={categoriesExample}
            defaultValue="documentary"
          />
          <UI.Select
            size="sm"
            label="小选择器"
            options={categoriesExample}
            placeholder="小尺寸"
          />
          <UI.Select
            size="lg"
            label="大选择器"
            options={categoriesExample}
            placeholder="大尺寸"
          />
          <UI.Select
            invalid
            label="错误选择器"
            options={categoriesExample}
            placeholder="未选择"
          />
          <UI.Select
            disabled
            label="禁用选择器"
            options={categoriesExample}
            defaultValue="drama"
          />
        </div>
      ),
      code: '<>\n  <Select size="xs" options={options} label="超小选择器" />\n  <Select invalid options={options} label="错误选择器" />\n  <Select disabled options={options} label="禁用" />\n</>',
    },
  ],
  props: [
    ["id", "string", "—", "与外部标签关联"],
    ["label", "string", "必填", "控件的无障碍名称"],
    ["options", "readonly SelectOption[]", "必填", "候选项集合"],
    ["value / defaultValue", "string", "—", "受控或初始选中值"],
    ["onValueChange", "(value: string) => void", "—", "选中值变化时触发"],
    [
      "onSelect",
      "(value: string) => void",
      "—",
      "每次选定时触发，包括再次选择当前项",
    ],
    ["placeholder", "string", '"请选择"', "暂无选中时的提示"],
    ["disabled", "boolean", "false", "禁用选择和键盘操作"],
    ["variant", '"default" | "simple"', '"default"', "标准版或简洁版触发器"],
    [
      "borderless",
      "boolean",
      "false",
      "隐藏触发器描边，保留底色、键盘焦点和错误提示",
    ],
    ["size", "ControlSize", '"md"', "支持 xs、sm、md、lg"],
    ["invalid", "boolean", "false", "错误描边和无障碍错误标记"],
    ["searchable", "boolean", "false", "启用按选项名称搜索"],
  ],
  nested: [
    {
      title: "SelectOption",
      rows: [
        ["value", "string", "必填", "选项标识"],
        ["label", "string", "必填", "选项文本"],
        ["disabled", "boolean", "false", "禁用选项"],
      ],
    },
  ],
} satisfies ComponentReference;
