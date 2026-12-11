import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function TagExample() {
  const [visible, setVisible] = useState(true);
  return (
    <div className="glass-demo-actions">
      <UI.Tag>4K UHD</UI.Tag>
      {visible ? (
        <UI.Tag tone="accent" onRemove={() => setVisible(false)}>
          修复版
        </UI.Tag>
      ) : (
        <UI.Button size="sm" onClick={() => setVisible(true)}>
          恢复修复版
        </UI.Button>
      )}
    </div>
  );
}

export default {
  examples: [
    {
      title: "普通标签与可移除标签",
      preview: <TagExample />,
      code: '<Tag>4K UHD</Tag>\n<Tag tone="accent" onRemove={remove}>修复版</Tag>',
    },
    {
      title: "语义色标签",
      preview: (
        <>
          <div className="glass-demo-actions">
            <UI.Tag tone="success">已发布</UI.Tag>
            <UI.Tag tone="warning">待核对</UI.Tag>
            <UI.Tag tone="danger">失败</UI.Tag>
            <UI.Tag tone="accent">4K UHD</UI.Tag>
            <UI.Tag>1 个版本</UI.Tag>
          </div>
          <UI.Button href="#component-badge" variant="link" size="sm">
            查看带圆点的状态徽标
          </UI.Button>
        </>
      ),
      code: '<Tag tone="success">已发布</Tag>\n<Tag tone="warning">待核对</Tag>\n<Tag tone="danger">失败</Tag>\n<Tag tone="accent">4K UHD</Tag>\n<Tag>1 个版本</Tag>',
    },
  ],
  props: [
    ["children", "ReactNode", "必填", "标签文本"],
    ["tone", "Tone", '"neutral"', "neutral、accent、success、warning、danger"],
    ["onRemove", "() => void", "—", "传入后显示移除按钮，由调用方更新列表"],
  ],
} satisfies ComponentReference;
