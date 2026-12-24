import type { ComponentReference } from "../Reference";
import { MediaExample } from "../Scenarios";

export default {
  examples: [
    {
      title: "剧照组",
      description:
        "顶部显示计数和翻页按钮，切换横竖图时保持弹窗高度。用左右方向键翻页，按 Esc 关闭后焦点返回原按钮。",
      preview: <MediaExample kind="images" />,
      code: '<ImagePreview\n  variant="stills"\n  images={stills}\n  index={index}\n  onIndexChange={setIndex}\n  open={open}\n  onClose={close}\n/>',
    },
  ],
  props: [
    [
      "variant",
      '"default" | "stills"',
      '"default"',
      "默认在底部翻页，剧照模式将操作放在顶部",
    ],
    [
      "title",
      "string",
      "图片预览或剧照预览",
      "弹窗名称，剧照模式下仅供读屏使用",
    ],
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
