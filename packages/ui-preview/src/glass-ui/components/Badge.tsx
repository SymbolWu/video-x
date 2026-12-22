import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function Counter() {
  const [count, setCount] = useState(4);
  return (
    <div className="glass-demo-badges">
      <UI.Badge count={count} label={count + " 条未读消息"}>
        <span className="glass-demo-badge-icon">
          <UI.Icon name="inbox" size={23} />
        </span>
      </UI.Badge>
      <div className="glass-demo-actions">
        <UI.Button size="sm" onClick={() => setCount(count + 1)}>
          加 1
        </UI.Button>
        <UI.Button
          size="sm"
          disabled={!count}
          onClick={() => setCount(count - 1)}
        >
          减 1
        </UI.Button>
        <UI.Button
          size="sm"
          variant="ghost"
          disabled={!count}
          onClick={() => setCount(0)}
        >
          清零
        </UI.Button>
      </div>
    </div>
  );
}

export default {
  examples: [
    {
      title: "未读消息",
      description: "角标跟随内容右上角，计数清零时保留原图标。",
      preview: <Counter />,
      code: '<Badge count={count} label={count + " 条未读消息"}>\n  <Icon name="inbox" size={23} />\n</Badge>',
    },
    {
      title: "数字、上限与红点",
      preview: (
        <div className="glass-demo-badges">
          <UI.Badge count={4}>
            <UI.Avatar name="林屿" />
          </UI.Badge>
          <UI.Badge count={12} size="small">
            <UI.Avatar name="夏川澪" />
          </UI.Badge>
          <UI.Badge count={128}>
            <UI.Avatar name="陈野" />
          </UI.Badge>
          <UI.Badge dot label="有新消息">
            <UI.Avatar name="米娅" />
          </UI.Badge>
        </div>
      ),
      code: '<Badge count={4}><Avatar name="林屿" /></Badge>\n<Badge count={12} size="small"><Avatar name="夏川澪" /></Badge>\n<Badge count={128}><Avatar name="陈野" /></Badge>\n<Badge dot label="有新消息"><Avatar name="米娅" /></Badge>',
    },
    {
      title: "独立计数",
      preview: (
        <div className="glass-demo-badge-counts">
          <UI.Badge count={0} showZero />
          <UI.Badge count={4} />
          <UI.Badge count={24} />
          <UI.Badge count={36} overflowCount={9} />
          <UI.Badge count={128} />
        </div>
      ),
      code: "<Badge count={0} showZero />\n<Badge count={4} />\n<Badge count={24} />\n<Badge count={36} overflowCount={9} />\n<Badge count={128} />",
    },
  ],
  props: [
    ["children", "ReactNode", "—", "需要标记的内容。省略时独立显示徽标"],
    ["count", "number", "—", "非负整数，超过上限时仍保留完整的无障碍读数"],
    ["overflowCount", "number", "99", "最大显示值，超过后显示上限与加号"],
    ["showZero", "boolean", "false", "计数为零时仍显示"],
    ["dot", "boolean", "false", "只显示红点，省略计数也可使用"],
    ["size", '"default" | "small"', '"default"', "数字徽标尺寸"],
    ["label", "string", "—", "说明计数含义，默认读出完整数字或「有新消息」"],
  ],
} satisfies ComponentReference;
