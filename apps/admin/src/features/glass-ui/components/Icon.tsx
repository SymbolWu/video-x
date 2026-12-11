import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function IconLibrary() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<UI.IconName>();
  const names = UI.iconNames.filter((name) =>
    name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="glass-demo-form">
      <div className="glass-doc-icon-tools">
        <UI.Input
          type="search"
          aria-label="搜索图标"
          placeholder="搜索图标名称"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
        <span role="status">
          {names.length} / {UI.iconNames.length} 个图标
        </span>
      </div>
      {names.length ? (
        <ul className="glass-doc-icons" aria-label="图标清单">
          {names.map((name) => (
            <li key={name}>
              <UI.Button
                variant="ghost"
                aria-pressed={selected === name}
                onClick={() => setSelected(name)}
              >
                <UI.Icon name={name} size={24} />
                <code>{name}</code>
              </UI.Button>
            </li>
          ))}
        </ul>
      ) : (
        <UI.Empty title="没有匹配的图标" />
      )}
      {selected && (
        <output className="glass-doc-icon-code">
          <code>{'<Icon name="' + selected + '" />'}</code>
        </output>
      )}
    </div>
  );
}

export default {
  examples: [
    {
      title: "全部图标",
      description: "按名称搜索，点选图标查看用法。",
      preview: <IconLibrary />,
      code: 'import { Icon, iconNames } from "@video-x/glass-ui";\n\niconNames.map((name) => <Icon key={name} name={name} />);',
    },
    {
      title: "尺寸与颜色",
      preview: (
        <div className="glass-demo-actions">
          <UI.Icon name="film" size={16} />
          <UI.Icon name="film" />
          <UI.Icon name="film" size={28} />
          <span style={{ color: "var(--accent)" }}>
            <UI.Icon name="film" size={24} />
          </span>
        </div>
      ),
      code: '<>\n  <Icon name="film" size={16} />\n  <Icon name="film" size={28} />\n  <span style={{ color: "var(--accent)" }}>\n    <Icon name="film" />\n  </span>\n</>',
    },
  ],
  props: [
    ["name", "IconName", "必填", "从 iconNames 选择图标"],
    ["size", "number", "20", "图标宽高，单位 px"],
    ["className", "string", "—", "可用 CSS color 调整图标颜色"],
    ["iconNames", "IconName[]", "全部名称", "遍历或搜索完整目录"],
  ],
} satisfies ComponentReference;
