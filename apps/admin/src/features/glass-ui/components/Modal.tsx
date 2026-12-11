import type { ComponentReference } from "../Reference";
import { ModalExample } from "../Scenarios";

export default {
  examples: [
    {
      title: "含底部操作的弹窗",
      preview: <ModalExample kind="category" />,
      code: '<Modal\n  title="设置主分类"\n  open={open}\n  onClose={close}\n  footer={<Button onClick={close}>完成</Button>}\n>\n  <Select label="主分类" options={options} />\n</Modal>',
    },
    {
      title: "打开子弹窗",
      description: "选择目录后可按 Esc 逐层关闭。",
      preview: <ModalExample kind="group" />,
      code: '<Modal title="创建分集容器" open={open} onClose={close}>\n  <Button onClick={chooseFolder}>选择目录</Button>\n</Modal>',
    },
  ],
  props: [
    ["open", "boolean", "必填", "显示状态"],
    ["title", "string", "必填", "可见标题与无障碍名称"],
    ["onClose", "() => void", "必填", "请求关闭时通知"],
    ["children", "ReactNode", "必填", "面板正文"],
    ["footer", "ReactNode", "—", "底部操作区域"],
    ["width", "number", "520", "弹窗宽度，窄屏会收缩"],
  ],
} satisfies ComponentReference;
