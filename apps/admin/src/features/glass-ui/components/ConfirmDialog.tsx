import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function ConfirmExample() {
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  return (
    <div className="glass-demo-actions">
      <UI.Button
        variant="danger"
        onClick={() => {
          setOpen(true);
          setConfirmed(false);
        }}
      >
        移除封面
      </UI.Button>
      {confirmed && <span role="status">已移除样例封面</span>}
      <UI.ConfirmDialog
        title="移除封面"
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          setConfirmed(true);
        }}
        danger
      >
        确认移除这张示例封面？
      </UI.ConfirmDialog>
    </div>
  );
}
function LoadingConfirmation() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  return (
    <>
      <UI.Button onClick={() => setOpen(true)}>重新检测</UI.Button>
      <UI.ConfirmDialog
        open={open}
        loading={loading}
        title="重新检测"
        confirmLabel="开始检测"
        onClose={() => setOpen(false)}
        onConfirm={() => {
          setLoading(true);
          window.setTimeout(() => {
            setLoading(false);
            setOpen(false);
          }, 800);
        }}
      >
        检查所选样片。
      </UI.ConfirmDialog>
    </>
  );
}

export default {
  examples: [
    {
      title: "危险操作确认",
      preview: <ConfirmExample />,
      code: '<ConfirmDialog\n  danger\n  open={open}\n  title="移除封面"\n  onClose={close}\n  onConfirm={remove}\n>\n  确认移除这张封面？\n</ConfirmDialog>',
    },
    {
      title: "处理中的确认",
      preview: <LoadingConfirmation />,
      code: '<ConfirmDialog\n  loading={saving}\n  open={open}\n  title="重新检测"\n  confirmLabel="开始检测"\n  onClose={close}\n  onConfirm={run}\n>\n  检查所选样片。\n</ConfirmDialog>',
    },
  ],
  props: [
    ["open", "boolean", "必填", "显示状态"],
    ["title", "string", "必填", "可见标题与无障碍名称"],
    ["onClose", "() => void", "必填", "请求关闭时通知"],
    ["children", "ReactNode", "必填", "面板正文"],
    ["onConfirm", "() => void", "必填", "确认动作"],
    ["confirmLabel", "string", '"确认"', "确认按钮文本"],
    ["danger", "boolean", "false", "确认按钮使用危险色"],
    ["loading", "boolean", "false", "显示确认进度并禁用按钮"],
  ],
} satisfies ComponentReference;
