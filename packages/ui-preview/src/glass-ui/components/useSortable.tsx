import type { ComponentReference } from "../Reference";
import { SortExample } from "../Scenarios";

export default {
  examples: [
    {
      title: "拖拽与按钮排序",
      description: "用鼠标拖拽条目，或聚焦「上移」按钮后按回车。",
      preview: <SortExample />,
      code: "const sortable = useSortable({ onReorder: move });\n\nitems.map((item, index) => <li key={item.id} {...sortable.getItemProps(index)}>{item.title}</li>);",
    },
  ],
  props: [
    [
      "onReorder",
      "(from: number, to: number) => void",
      "必填",
      "拖放完成的来源和目标索引",
    ],
    [
      "getItemProps",
      "(index: number) => DragItemProps",
      "返回值",
      "将返回属性展开到可拖动元素",
    ],
    [
      "dragIndex / overIndex",
      "number | null",
      "返回值",
      "当前拖动和悬停的索引",
    ],
  ],
} satisfies ComponentReference;
