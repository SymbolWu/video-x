import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";
import { TableExample } from "../Scenarios";

const emptyColumns: UI.TableColumn<{ id: string }>[] = [
  { key: "id", title: "编号", width: 180, render: (row) => row.id },
  {
    key: "status",
    title: "状态",
    width: 100,
    align: "center",
    render: () => "待核对",
  },
];

export default {
  examples: [
    {
      title: "固定列、选择与行操作",
      description:
        "勾选行或将鼠标移到操作图标上。缩小窗口可横向滚动，固定列仍可操作。",
      preview: <TableExample />,
      code: '<Table\n  label="录入列表"\n  columns={columns}\n  rows={rows}\n  rowKey={(row) => row.id}\n  minWidth={735}\n  isRowSelected={isSelected}\n/>',
    },
    {
      title: "自定义空状态",
      preview: (
        <UI.Table
          label="空表格"
          columns={emptyColumns}
          rows={[]}
          rowKey={(row) => row.id}
          empty={<UI.Empty title="暂无草稿" />}
        />
      ),
      code: '<Table\n  label="空表格"\n  columns={columns}\n  rows={[]}\n  rowKey={(row) => row.id}\n  empty={<Empty title="暂无草稿" />}\n/>',
    },
  ],
  props: [
    ["label", "string", "必填", "表格区域的无障碍名称"],
    ["columns", "readonly TableColumn<T>[]", "必填", "列定义"],
    ["rows", "readonly T[]", "必填", "行数据"],
    ["rowKey", "(row: T) => string", "必填", "生成稳定的行标识"],
    ["minWidth", "number", "—", "表格滚动区域的最小内容宽度"],
    ["empty", "ReactNode", '"暂无数据"', "无行数据时显示"],
    ["isRowSelected", "(row: T) => boolean", "—", "设置行选中样式"],
  ],
  nested: [
    {
      title: "TableColumn",
      rows: [
        ["key", "string", "必填", "列标识"],
        ["title", "ReactNode", "必填", "列标题"],
        ["width", "number", "—", "宽度，单位 px"],
        ["align", '"left" | "center" | "right"', "—", "单元格对齐"],
        ["fixed", '"left" | "right"', "—", "横向滚动时的固定侧"],
        ["render", "(row: T) => ReactNode", "必填", "单元格渲染函数"],
      ],
    },
  ],
} satisfies ComponentReference;
