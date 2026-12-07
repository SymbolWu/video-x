import type { ReactNode } from "react";

export type ChoiceChipItem = {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
};

export function ChoiceChip({
  label,
  selected,
  onSelect,
  shape = "pill",
  disabled,
  icon,
  className,
}: {
  label: ReactNode;
  selected: boolean;
  onSelect: () => void;
  shape?: "pill" | "rounded";
  disabled?: boolean;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={"vx-choice-chip" + (className ? " " + className : "")}
      data-shape={shape}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export function ChoiceChipGroup(
  props:
    | {
        items: ChoiceChipItem[];
        value: string;
        onValueChange: (value: string) => void;
        multiple?: false;
        label: string;
        shape?: "pill" | "rounded";
        className?: string;
      }
    | {
        items: ChoiceChipItem[];
        value: string[];
        onValueChange: (value: string[]) => void;
        multiple: true;
        label: string;
        shape?: "pill" | "rounded";
        className?: string;
      },
) {
  const selected = props.multiple
    ? (props.value as string[])
    : [props.value as string];
  return (
    <div
      className={
        "vx-choice-chip-group" + (props.className ? " " + props.className : "")
      }
      role="group"
      aria-label={props.label}
    >
      {props.items.map((item) => {
        const isSelected = selected.includes(item.value);
        return (
          <ChoiceChip
            key={item.value}
            label={item.label}
            icon={item.icon}
            selected={isSelected}
            shape={props.shape}
            disabled={item.disabled}
            onSelect={() => {
              if (props.multiple) {
                props.onValueChange(
                  isSelected
                    ? selected.filter((entry) => entry !== item.value)
                    : [...selected, item.value],
                );
              } else {
                props.onValueChange(item.value);
              }
            }}
          />
        );
      })}
    </div>
  );
}
