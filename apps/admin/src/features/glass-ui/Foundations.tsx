import { Input } from "@video-x/glass-ui/input";
import {
  appearanceThemes,
  type AppearancePreferences,
} from "@video-x/glass-ui/appearance";
import backdrop from "../design-system/assets/glass-panel.webp";

const colors = [
  ["背景", "--bg"],
  ["面板", "--panel"],
  ["浮起", "--raised"],
  ["描边", "--line"],
  ["正文", "--text"],
  ["次要", "--muted"],
  ["强调", "--accent"],
  ["成功", "--success"],
  ["警告", "--warning"],
  ["危险", "--danger"],
] as const;

const typography = [
  ["影片资料库", "页标题", 24, "var(--glass-ui-font-title)"],
  ["资料核对", "区块标题", 16, "var(--glass-ui-font-section)"],
  ["选择草稿后可核对和发布。", "正文", 13, "var(--glass-ui-font-body)"],
  ["表格与控件", "控件", 12, "var(--glass-ui-font-control)"],
  ["字段标签", "标签", 11, "var(--glass-ui-font-label)"],
  ["辅助信息", "说明", 10, "var(--glass-ui-font-caption)"],
] as const;

const spaces = [4, 8, 12, 16, 24, 32, 48];
const radii = ["xs", "md", "lg", "xl", "sheet"];

export function Foundations({
  appearance,
  onAppearanceChange,
  density,
  showMaterial = true,
}: {
  appearance: AppearancePreferences;
  onAppearanceChange: (value: AppearancePreferences) => void;
  showMaterial?: boolean;
  density: "compact" | "standard";
}) {
  return (
    <div className="glass-preview-foundations">
      <section className="glass-preview-specimen" id="color">
        <h2>颜色令牌</h2>
        <ul className="glass-preview-colors">
          {colors.map(([title, token]) => (
            <li key={token}>
              <span
                style={{ background: `var(${token})` }}
                aria-hidden="true"
              />
              <strong>{title}</strong>
              <code>{token}</code>
            </li>
          ))}
        </ul>
      </section>

      <section className="glass-preview-specimen glass-preview-type" id="scale">
        <h2>排版</h2>
        {typography.map(([sample, title, size, fontSize]) => (
          <p key={title} style={{ fontSize }}>
            {sample}{" "}
            <small>
              {title} · {size} px
            </small>
          </p>
        ))}
      </section>

      <div className="glass-preview-split" id="focus">
        <section className="glass-preview-specimen">
          <h2>间距 · 4 px 刻度</h2>
          <ul className="glass-preview-spacing" aria-label="间距刻度">
            {spaces.map((space, index) => (
              <li key={space}>
                <i
                  style={{ width: `var(--space-${index + 1})` }}
                  aria-hidden="true"
                />
                <code>{space}</code>
              </li>
            ))}
          </ul>
          <p className="glass-preview-caption">
            控件高度{" "}
            <strong>{density === "compact" ? "32 px" : "44 px"}</strong>
          </p>
        </section>
        <section className="glass-preview-specimen">
          <h2>圆角</h2>
          <ul className="glass-preview-radii">
            {radii.map((radius) => (
              <li key={radius}>
                <i
                  style={{ borderRadius: `var(--radius-${radius})` }}
                  aria-hidden="true"
                />
                <code>{radius}</code>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {showMaterial && (
        <section className="glass-preview-section" id="glass">
          <h2>材质</h2>
          <div className="glass-preview-split glass-preview-materials">
            <figure>
              <img src={backdrop} alt="" />
              <figcaption>原始背景</figcaption>
            </figure>
            <figure>
              <img src={backdrop} alt="" />
              <div
                className="glass-ui-surface"
                role="group"
                aria-label="毛玻璃示例"
              >
                <strong>导航、工具栏与浮层</strong>
                <small>默认 18 px 模糊 · 60% 底色不透明度</small>
              </div>
              <figcaption>共享材质</figcaption>
            </figure>
          </div>
        </section>
      )}

      <section
        className="glass-preview-specimen glass-preview-theme"
        id="theme"
      >
        <h2>主色与字段焦点</h2>
        <fieldset className="glass-preview-swatches">
          <legend>主色</legend>
          {appearanceThemes.map((theme) => (
            <label key={theme.id}>
              <input
                type="radio"
                name="theme"
                aria-label={theme.label}
                checked={theme.id === appearance.theme.id}
                onChange={() => onAppearanceChange({ ...appearance, theme })}
              />
              <span
                className="glass-preview-color"
                style={{ background: theme[appearance.appearance] }}
                aria-hidden="true"
              />
              <strong>{theme.label}</strong>
              <code>{theme[appearance.appearance]}</code>
            </label>
          ))}
        </fieldset>
        <div className="glass-preview-focus">
          <label htmlFor="glass-focus-example">片名</label>
          <Input id="glass-focus-example" defaultValue="潮汐来信" />
        </div>
      </section>
    </div>
  );
}
