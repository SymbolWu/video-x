import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function RetryAlert() {
  const [retried, setRetried] = useState(false);
  return retried ? (
    <UI.Alert tone="success" title="重新加载成功" />
  ) : (
    <UI.Alert
      tone="danger"
      title="加载失败"
      action={<UI.Button onClick={() => setRetried(true)}>重试</UI.Button>}
    >
      未能读取影片资料。
    </UI.Alert>
  );
}

export default {
  examples: [
    {
      title: "提示、警告与成功",
      preview: (
        <div className="glass-demo-form">
          <UI.Alert title="可核对 3 条草稿" />
          <UI.Alert title="资料已保存" tone="success" />
          <UI.Alert title="还有必填项未补齐" tone="warning" />
        </div>
      ),
      code: '<>\n  <Alert title="可核对 3 条草稿" />\n  <Alert title="资料已保存" tone="success" />\n  <Alert title="还有必填项未补齐" tone="warning" />\n</>',
    },
    {
      title: "失败与重试",
      preview: <RetryAlert />,
      code: '<Alert\n  tone="danger"\n  title="加载失败"\n  action={<Button onClick={retry}>重试</Button>}\n>\n  未能读取影片资料。\n</Alert>',
    },
  ],
  props: [
    ["title", "ReactNode", "—", "提示标题"],
    ["children", "ReactNode", "—", "详细说明"],
    ["tone", "Tone", '"neutral"', "提示状态，danger 用 alert 语义"],
    ["action", "ReactNode", "—", "提供重试等后续操作"],
  ],
} satisfies ComponentReference;
