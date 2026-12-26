import { useState } from "react";
import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

function ControlledToast() {
  const [position, setPosition] = useState<"bottom" | "bottomRight">();
  return (
    <div className="glass-demo-actions">
      <UI.Button onClick={() => setPosition("bottom")}>底部居中</UI.Button>
      <UI.Button onClick={() => setPosition("bottomRight")}>右下角</UI.Button>
      {position && (
        <UI.Toast
          placement={position}
          action={
            <UI.Button size="sm" onClick={() => setPosition(undefined)}>
              关闭提示
            </UI.Button>
          }
        >
          已加入播放列表
        </UI.Toast>
      )}
    </div>
  );
}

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
      title: "由页面控制的底部提示",
      description:
        "两个位置共用浮层毛玻璃，减少透明度时使用实底。页面控制关闭时机，播放失败时可保留重试或从头播放操作。",
      preview: <ControlledToast />,
      code: '{failed && <Toast role="alert" placement="bottomRight" action={<Button onClick={retry}>重试</Button>}>播放失败</Toast>}',
    },
    {
      title: "成功提示",
      description:
        "右上角通知沿用浮层毛玻璃，图标标识状态。页内 Alert 保留实底。",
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
    ["children", "ReactNode", "必填", "受控提示的内容"],
    ["placement", '"bottom" | "bottomRight"', '"bottom"', "底部居中或右下角"],
    ["role", '"status" | "alert"', '"status"', "普通消息或需立即播报的错误"],
    ["action", "ReactNode", "—", "关闭、重试等操作"],
    [
      "ToastProvider",
      "组件",
      "—",
      "包裹调用 useToast 的内容，通知从右上角弹出",
    ],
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
