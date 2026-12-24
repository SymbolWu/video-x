import type { CSSProperties, ReactNode } from "react";
import {
  themes,
  type AppearancePreferences,
} from "@video-x/design-tokens/appearance";
import { Segmented } from "../Segmented/Segmented";

export type AppearanceControlsProps = {
  value: AppearancePreferences;
  onChange: (value: AppearancePreferences) => void;
  variant?: "compact" | "labeled" | "settings";
  children?: ReactNode;
};

export function AppearanceControls({
  value,
  onChange,
  variant = "compact",
  children,
}: AppearanceControlsProps) {
  const labeled = variant !== "compact";
  return (
    <div
      className={labeled ? "glass-appearance-labeled" : "glass-appearance"}
      data-variant={variant}
    >
      {labeled && <span>背景</span>}
      <Segmented
        variant="pills"
        label="背景模式"
        value={value.appearance}
        options={[
          { value: "dark", label: "深色" },
          { value: "light", label: "浅色" },
        ]}
        onValueChange={(appearance) => onChange({ ...value, appearance })}
      />
      {labeled && <span>主题配色</span>}
      <div
        className={
          labeled ? "glass-appearance-options" : "glass-appearance-palette"
        }
        role="group"
        aria-label="主题色"
      >
        {themes.map((theme) => (
          <button
            key={theme.id}
            type="button"
            aria-label={theme.label}
            aria-pressed={theme.id === value.theme.id}
            title={theme.label}
            style={{ "--swatch": theme[value.appearance] } as CSSProperties}
            onClick={() => onChange({ ...value, theme })}
          >
            {labeled && theme.label}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
