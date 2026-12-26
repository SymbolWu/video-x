import { Button, Modal } from "@video-x/glass-ui";
import { useEffect, useRef, useState } from "react";
import type { ComponentReference } from "../Reference";
import { ModalExample } from "../Scenarios";

function ConfirmExample({ asyncCheck = false }: { asyncCheck?: boolean }) {
  const dialog = useRef<ReturnType<typeof Modal.confirm> | null>(null);
  const [done, setDone] = useState(false);
  const title = asyncCheck ? "重新检测" : "移除封面";
  useEffect(() => () => dialog.current?.destroy(), []);

  function show() {
    setDone(false);
    let attempts = 0;
    dialog.current = Modal.confirm({
      title,
      content: asyncCheck ? "检查所选样片。" : "确认移除这张示例封面？",
      okText: asyncCheck ? "开始检测" : "移除封面",
      danger: !asyncCheck,
      onOk: async () => {
        if (asyncCheck) {
          await new Promise<void>((resolve) => window.setTimeout(resolve, 500));
          if (++attempts === 1) throw new Error("样例检测失败");
        }
        setDone(true);
      },
    });
  }

  return (
    <div className="glass-demo-actions">
      <Button variant={asyncCheck ? "secondary" : "danger"} onClick={show}>
        {title}
      </Button>
      {done && (
        <span role="status">{asyncCheck ? "检测完成" : "已移除样例封面"}</span>
      )}
    </div>
  );
}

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
    {
      title: "危险操作确认",
      preview: <ConfirmExample />,
      code: 'Modal.confirm({\n  title: "移除封面",\n  content: "确认移除这张示例封面？",\n  okText: "移除封面",\n  danger: true,\n  onOk: removeCover,\n});',
    },
    {
      title: "异步确认与重试",
      description: "样例首次检测失败，重试后完成。",
      preview: <ConfirmExample asyncCheck />,
      code: 'Modal.confirm({\n  title: "重新检测",\n  content: "检查所选样片。",\n  okText: "开始检测",\n  onOk: checkSample,\n});',
    },
  ],
  props: [
    [
      "onKeyDown",
      "KeyboardEventHandler<HTMLDivElement>",
      "—",
      "监听弹窗内的按键，例如左右切换剧照",
    ],
    ["open", "boolean", "必填", "显示状态"],
    [
      "title",
      "ReactNode",
      "必填",
      "标题与无障碍名称，搜索弹窗仅保留无障碍名称",
    ],
    [
      "variant",
      '"default" | "search"',
      '"default"',
      "搜索弹窗通过 SearchPanel 组合输入框、分组结果与快捷键，示例见观看端布局",
    ],
    ["onClose", "() => void", "必填", "请求关闭时通知"],
    [
      "children",
      "ReactNode",
      "必填",
      "正文滚离顶部时标题下方显示淡线，回到顶部后隐藏",
    ],
    ["footer", "ReactNode", "—", "底部操作区域"],
    [
      "width",
      "number",
      "520 / 680",
      "普通弹窗宽 520 px，搜索弹窗宽 680 px，窄屏会收缩",
    ],
  ],
  nested: [
    {
      title: "Modal.confirm(options)",
      rows: [
        ["title", "string", "必填", "确认弹窗标题"],
        ["content", "ReactNode", "必填", "确认提示"],
        [
          "onOk",
          "() => void | Promise<void>",
          "—",
          "完成后关闭，失败时保留弹窗并提示重试",
        ],
        ["onCancel", "() => void", "—", "用户取消时通知"],
        ["okText", "string", '"确认"', "确认按钮文本"],
        ["cancelText", "string", '"取消"', "取消按钮文本"],
        ["danger", "boolean", "false", "确认按钮使用危险色"],
        ["返回值", "{ destroy: () => void }", "—", "主动关闭确认弹窗"],
      ],
    },
  ],
} satisfies ComponentReference;
