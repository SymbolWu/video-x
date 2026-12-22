import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

function ToastExample() {
  const toast = UI.useToast();
  return (
    <UI.Button
      onClick={() => toast({ message: "资料已保存", tone: "success" })}
    >
      显示成功提示
    </UI.Button>
  );
}
function ToastStates() {
  const toast = UI.useToast();
  return (
    <div className="glass-demo-actions">
      <UI.Button
        onClick={() => toast({ message: "尚未选择草稿", tone: "warning" })}
      >
        显示警告
      </UI.Button>
      <UI.Button
        variant="danger"
        onClick={() =>
          toast({ message: "网络连接失败", tone: "danger", duration: 8 })
        }
      >
        显示失败
      </UI.Button>
    </div>
  );
}

export default {
  examples: [
    {
      title: "成功提示",
      preview: (
        <UI.ToastProvider>
          <ToastExample />
        </UI.ToastProvider>
      ),
      code: '<ToastProvider>\n  <SaveButton />\n</ToastProvider>;\n\nconst toast = useToast();\ntoast({ message: "资料已保存", tone: "success" })',
    },
    {
      title: "警告、失败与持续时间",
      preview: (
        <UI.ToastProvider>
          <ToastStates />
        </UI.ToastProvider>
      ),
      code: 'toast({ message: "网络连接失败", tone: "danger", duration: 8 });',
    },
  ],
  props: [
    ["children", "ReactNode", "必填", "ToastProvider 下可调用 useToast 的内容"],
    [
      "useToast()",
      "(options: ToastOptions) => void",
      "—",
      "返回触发通知的函数",
    ],
  ],
  nested: [
    {
      title: "ToastOptions",
      rows: [
        ["message", "ReactNode", "必填", "提示内容"],
        ["tone", "Tone", '"neutral"', "状态色"],
        ["duration", "number", "4", "显示秒数"],
      ],
    },
  ],
} satisfies ComponentReference;
