import {
  themes,
  type AppearancePreferences,
} from "@video-x/design-tokens/appearance";
import { SegmentedControl } from "../SegmentedControl/SegmentedControl";

export function AppearanceControls({
  value,
  onChange,
}: {
  value: AppearancePreferences;
  onChange: (value: AppearancePreferences) => void;
}) {
  return (
    <div className="glass-appearance">
      <SegmentedControl
        variant="pills"
        label="背景模式"
        value={value.appearance}
        options={[
          { value: "dark", label: "深色" },
          { value: "light", label: "浅色" },
        ]}
        onValueChange={(appearance) => onChange({ ...value, appearance })}
      />
      <div
        className="glass-appearance-palette"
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
            style={{ backgroundColor: theme[value.appearance] }}
            onClick={() => onChange({ ...value, theme })}
          />
        ))}
      </div>
    </div>
  );
}
