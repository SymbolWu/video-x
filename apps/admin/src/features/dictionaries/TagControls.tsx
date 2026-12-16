import { Button, Segmented, Icon } from "@video-x/glass-ui";
import type { ReactNode } from "react";
import "./tag-controls.css";

export function TagCategories({
  options,
  value,
  change,
}: {
  options: { value: string; label: string }[];
  value: string;
  change: (value: string) => void;
}) {
  return (
    <div className="tag-categories">
      <Segmented
        wrap
        label="标签分类"
        options={options}
        value={value}
        onValueChange={change}
      />
    </div>
  );
}

export function TagButton({
  children,
  selected,
  inactive,
  label,
  onClick,
}: {
  children: ReactNode;
  selected?: boolean;
  inactive?: boolean;
  label?: string;
  onClick: () => void;
}) {
  return (
    <Button
      size="sm"
      className="tag-chip"
      variant="ghost"
      aria-label={label}
      aria-pressed={selected}
      data-inactive={inactive || undefined}
      onClick={onClick}
      icon={selected && <Icon name="check" size={14} />}
    >
      {children}
    </Button>
  );
}

export function normalizeSearch(value: string) {
  return value.trim().normalize("NFKC").toLocaleLowerCase();
}

const order = [
  "年份",
  "主题",
  "角色",
  "行为",
  "体型",
  "服装",
  "玩法",
  "类别",
  "地点",
];
function rank(name: string) {
  if (name === "其他") return order.length + 1;
  const i = order.indexOf(name);
  return i < 0 ? order.length : i;
}
export function compareTopics(a: string, b: string) {
  return rank(a) - rank(b) || a.localeCompare(b, "zh-CN");
}
