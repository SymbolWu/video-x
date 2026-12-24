import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function ButtonWithIcon() {
  const [count, setCount] = useState(0);
  return (
    <div className="glass-demo-actions">
      <UI.Button
        icon={<UI.Icon name="plus" size={16} />}
        onClick={() => setCount(count + 1)}
        tooltip="新建一条草稿"
      >
        新建草稿
      </UI.Button>
      <span role="status">已新建 {count} 条</span>
    </div>
  );
}

function IconActions() {
  const [action, setAction] = useState<string>();
  return (
    <div className="glass-demo-actions">
      <UI.Button
        aria-label="预览"
        icon={<UI.Icon name="eye" size={16} />}
        onClick={() => setAction("预览")}
      />
      <UI.Button
        aria-label="编辑"
        variant="secondary"
        icon={<UI.Icon name="edit" size={16} />}
        onClick={() => setAction("编辑")}
      />
      <UI.Button
        aria-label="确认"
        size="xs"
        icon={<UI.Icon name="check" size={14} />}
        disabledReason="请补齐资料后确认"
      />
      {action && <span role="status">已触发{action}</span>}
    </div>
  );
}

function HighlightComparison() {
  const [disabled, setDisabled] = useState(false);
  const [highlight, setHighlight] = useState(true);
  return (
    <div className="glass-demo-form">
      <div className="glass-demo-highlights">
        {[undefined, highlight].map((enabled) => {
          const label = enabled === undefined ? "默认样式" : "自定义高光";
          return (
            <div key={label} role="group" aria-label={label}>
              <span>{label}</span>
              <UI.Button
                variant="primary"
                highlight={enabled}
                disabled={disabled}
              >
                主按钮
              </UI.Button>
              <UI.Button highlight={enabled} disabled={disabled}>
                次要按钮
              </UI.Button>
            </div>
          );
        })}
      </div>
      <div className="glass-demo-actions">
        <UI.Switch
          label="显示高光"
          checked={highlight}
          onCheckedChange={setHighlight}
        />
        <UI.Checkbox
          label="模拟禁用"
          checked={disabled}
          onCheckedChange={setDisabled}
        />
      </div>
    </div>
  );
}

function OptionExample() {
  const [selected, setSelected] = useState(true);
  return (
    <UI.Button
      variant="option"
      aria-pressed={selected}
      onClick={() => setSelected(!selected)}
    >
      仅显示已看 {selected && <UI.Icon name="check" size={16} />}
    </UI.Button>
  );
}

export default {
  examples: [
    {
      title: "按钮类型",
      preview: (
        <div className="glass-demo-actions">
          <UI.Button variant="primary">保存资料</UI.Button>
          <UI.Button>取消</UI.Button>
          <UI.Button variant="ghost">更多操作</UI.Button>
          <UI.Button variant="link">抓取资料</UI.Button>
          <UI.Button variant="danger">移除</UI.Button>
        </div>
      ),
      code: '<>\n  <Button variant="primary">保存资料</Button>\n  <Button>取消</Button>\n  <Button variant="ghost">更多操作</Button>\n  <Button variant="link">抓取资料</Button>\n  <Button variant="danger">移除</Button>\n</>',
    },
    {
      title: "柔和高光对照",
      description: "切换自定义按钮的顶部高光，观察它在不同主色和外观下的变化。",
      preview: <HighlightComparison />,
      code: '<Button variant="primary" highlight>主按钮</Button>\n<Button highlight={false}>次要按钮</Button>',
    },
    {
      title: "尺寸",
      preview: (
        <div className="glass-demo-actions">
          <UI.Button key="xs" size="xs">
            xs
          </UI.Button>
          <UI.Button key="sm" size="sm">
            sm
          </UI.Button>
          <UI.Button key="md" size="md">
            md
          </UI.Button>
          <UI.Button key="lg" size="lg">
            lg
          </UI.Button>
        </div>
      ),
      code: '<>\n  <Button size="xs">xs</Button>\n  <Button size="sm">sm</Button>\n  <Button size="md">md</Button>\n  <Button size="lg">lg</Button>\n</>',
    },
    {
      title: "图标与提示",
      description: "点击后会更新草稿数。",
      preview: <ButtonWithIcon />,
      code: '<Button icon={<Icon name="plus" />} onClick={add} tooltip="新建一条草稿">\n  新建草稿\n</Button>',
    },
    {
      title: "纯图标按钮",
      description: "传入图标和可访问名称。悬浮或按 Tab 可查看操作提示。",
      preview: <IconActions />,
      code: '<>\n  <Button icon={<Icon name="eye" />} aria-label="预览" onClick={preview} />\n  <Button\n    icon={<Icon name="check" />}\n    aria-label="确认"\n    size="xs"\n    disabledReason="请补齐资料后确认"\n  />\n</>',
    },
    {
      title: "链接与打开方式",
      description: "传入 href 以使用浏览器的链接行为，可以指定在新标签页打开。",
      preview: (
        <div className="glass-demo-actions">
          <UI.Button href="#scenarios">查看组合场景</UI.Button>
          <UI.Button
            href="#components"
            target="_blank"
            rel="noreferrer"
            variant="secondary"
          >
            新窗口打开目录
          </UI.Button>
          <UI.Button href="#scenarios" disabledReason="请先保存资料">
            打开发布结果
          </UI.Button>
        </div>
      ),
      code: '<>\n  <Button href="#scenarios">查看组合场景</Button>\n  <Button href="#components" target="_blank" rel="noreferrer" variant="secondary">\n    新窗口打开目录\n  </Button>\n</>',
    },
    {
      title: "加载与禁用",
      description: "悬浮或使用 Tab 聚焦「发布所选」可查看禁用原因。",
      preview: (
        <div className="glass-demo-actions">
          <UI.Button loading variant="primary">
            保存中
          </UI.Button>
          <UI.Button variant="primary" disabled>
            保存资料
          </UI.Button>
          <UI.Button disabled>暂不可用</UI.Button>
          <UI.Button disabledReason="请先选择草稿">发布所选</UI.Button>
        </div>
      ),
      code: '<>\n  <Button loading variant="primary">\n    保存中\n  </Button>\n  <Button variant="primary" disabled>保存资料</Button>\n  <Button disabled>暂不可用</Button>\n  <Button disabledReason="请先选择草稿">发布所选</Button>\n</>',
    },
    {
      title: "可选操作",
      preview: <OptionExample />,
      code: '<Button variant="option" aria-pressed={selected} onClick={() => setSelected(!selected)}>仅显示已看 {selected && <Icon name="check" size={16} />}</Button>',
    },
  ],
  props: [
    [
      "variant",
      '"secondary" | "primary" | "ghost" | "link" | "danger" | "option"',
      '"secondary"、"ghost" 或 "link"',
      "普通按钮默认有边框，纯图标按钮默认透明，带 href 默认使用链接外观",
    ],
    ["size", '"xs" | "sm" | "md" | "lg"', '"md"', "默认尺寸跟随预览密度"],
    [
      "highlight",
      "boolean",
      "随按钮类型",
      "开启时显示贴顶高光，关闭时隐藏高光和次要按钮的细亮边。禁用或加载时沿用禁用样式",
    ],
    ["icon", "ReactNode", "—", "文字前的图标。只有图标时自动使用正方形尺寸"],
    ["aria-label", "string", "—", "为纯图标按钮提供可访问名称和默认提示"],
    ["href", "string", "—", "导航目标。提供后渲染原生链接"],
    ["target / rel", "string", "—", "带 href 时，可设置链接打开方式和关系"],
    ["loading", "boolean", "false", "显示加载指示并阻止点击"],
    ["disabled", "boolean", "false", "禁用操作"],
    [
      "tooltip",
      "string",
      "—",
      "覆盖悬浮或聚焦时的提示。传空字符串可关闭默认提示",
    ],
    ["disabledReason", "string", "—", "禁用操作，并提供可聚焦的原因提示"],
    ["children", "ReactNode", "—", "按钮内容"],
    [
      "原生属性",
      'ComponentPropsWithRef<"button"> | ComponentPropsWithRef<"a">',
      'type 为 "button"',
      "透传对应元素的 onClick、ref 和无障碍属性。普通按钮支持 type 与 form",
    ],
  ],
} satisfies ComponentReference;
