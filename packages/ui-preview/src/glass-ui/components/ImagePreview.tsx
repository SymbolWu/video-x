import type { ComponentReference } from "../Reference";
import { MediaExample } from "../Scenarios";

export default {
  examples: [
    {
      title: "剧照组",
      description: "可以切换上一张和下一张，关闭后焦点返回原按钮。",
      preview: <MediaExample kind="images" />,
      code: "<ImagePreview\n  images={stills}\n  index={index}\n  onIndexChange={setIndex}\n  open={open}\n  onClose={close}\n/>",
    },
  ],
  props: [
    [
      "images",
      "readonly { src: string; alt: string }[]",
      "必填",
      "图片地址及替代文本",
    ],
    ["index", "number", "必填", "当前图片索引，从 0 开始"],
    ["onIndexChange", "(index: number) => void", "必填", "切换图片"],
    ["onClose", "() => void", "必填", "关闭预览"],
    ["open", "boolean", "必填", "是否显示图片弹窗"],
  ],
} satisfies ComponentReference;
