import { ChoiceChipGroup } from "@video-x/ui";
import type { CSSProperties } from "react";
import { viewerThemes, type ViewerPreferences } from "./ViewerTheme";

export type ViewerAppearanceProps = {
  preferences: ViewerPreferences;
  onChange: (preferences: ViewerPreferences) => void;
};

const appearances = [
  { value: "dark", label: "深色" },
  { value: "light", label: "浅色" },
];

export function ViewerAppearanceControls({
  preferences,
  onChange,
}: ViewerAppearanceProps) {
  const { appearance, theme } = preferences;
  return (
    <div className="vx-appearance-controls">
      <div className="vx-appearance-row">
        <p>背景</p>
        <ChoiceChipGroup
          label="背景"
          className="vx-appearance-options"
          items={appearances}
          value={appearance}
          onValueChange={(value) =>
            onChange({
              theme,
              appearance: value === "light" ? "light" : "dark",
            })
          }
        />
      </div>
      <div className="vx-appearance-row">
        <p>主题配色</p>
        <ChoiceChipGroup
          label="主题配色"
          className="vx-accent-options"
          value={theme.id}
          onValueChange={(id) => {
            const next = viewerThemes.find((item) => item.id === id);
            if (next) onChange({ appearance, theme: next });
          }}
          items={viewerThemes.map((option) => ({
            value: option.id,
            label: option.label,
            icon: (
              <i
                className="vx-theme-dot"
                aria-hidden="true"
                style={{ "--swatch": option[appearance] } as CSSProperties}
              />
            ),
          }))}
        />
      </div>
    </div>
  );
}
