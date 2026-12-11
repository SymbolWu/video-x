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
      title: "尺寸与外观",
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
            borderless
            label="无边框选择器"
            options={categoriesExample}
            placeholder="无边框"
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
      code: '<>\n  <Select size="xs" options={options} label="超小选择器" />\n  <Select borderless options={options} label="无边框" />\n  <Select disabled options={options} label="禁用" />\n</>',
    },
  ],
  props: [
    ["id", "string", "—", "与外部标签关联"],
    ["label", "string", "必填", "控件的无障碍名称"],
    ["options", "readonly SelectOption[]", "必填", "候选项集合"],
    ["value / defaultValue", "string", "—", "受控或初始选中值"],
    ["onValueChange", "(value: string) => void", "—", "返回当前选中项的 value"],
    ["placeholder", "string", '"请选择"', "暂无选中时的提示"],
    ["disabled", "boolean", "false", "禁用选择和键盘操作"],
    ["borderless", "boolean", "false", "隐藏默认描边"],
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
