import type { ReactNode } from "react";
import type { Schemas } from "@video-x/sdk-ts";
import { Button, Icon, Segmented, Tag } from "@video-x/glass-ui";
import { WorkMenu } from "./WorkMenu";
import "./work-filters.css";

export const favoriteOptions = [
  { value: "", label: "全部" },
  { value: "true", label: "已收藏" },
  { value: "false", label: "未收藏" },
] as const;

export function categoryOptions(categories: Schemas["Category"][]) {
  return [
    { value: "", label: "全部分类" },
    ...categories.map((c) => ({ value: c.id, label: c.name })),
  ];
}

export function FilterChoices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="work-filter-state">
      <span>{label}</span>
      <Segmented
        variant="pills"
        label={label}
        options={[...options]}
        value={value}
        onValueChange={onChange}
      />
    </div>
  );
}

export function FilterMenu({
  title,
  filters,
  children,
}: {
  title: string;
  filters: Record<string, string>;
  children: (close: () => void) => ReactNode;
}) {
  const count = Object.values(filters).filter(Boolean).length;
  return (
    <WorkMenu
      title={title}
      icon="filter"
      label={
        <>筛选{count > 0 && <b className="work-filter-badge">{count}</b>}</>
      }
    >
      {children}
    </WorkMenu>
  );
}

export function FilterPanel({
  title,
  close,
  reset,
  apply,
  submitLabel,
  children,
}: {
  title: string;
  close: () => void;
  reset: () => void;
  apply: () => void;
  submitLabel: string;
  children: ReactNode;
}) {
  return (
    <div className="work-filters glass-ui-controls">
      <div className="work-filters-title">
        <strong>{title}</strong>
        <Button
          aria-label="关闭筛选"
          tooltip=""
          size="xs"
          icon={<Icon name="close" size={16} />}
          onClick={close}
        />
      </div>
      <div className="work-filters-body">{children}</div>
      <div className="work-filter-footer">
        <Button variant="ghost" onClick={reset}>
          重置
        </Button>
        <Button
          variant="primary"
          onClick={() => {
            apply();
            close();
          }}
        >
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}

export function FilterTags<T extends Record<string, string>>({
  filters,
  labels,
  empty,
  apply,
}: {
  filters: T;
  labels: Record<keyof T, string | undefined>;
  empty: T;
  apply: (next: T) => void;
}) {
  if (!Object.values(filters).some(Boolean)) return null;
  return (
    <div className="work-filter-summary" role="group" aria-label="已选筛选条件">
      {(Object.keys(labels) as (keyof T & string)[])
        .filter((key) => filters[key])
        .map((key) => (
          <Tag
            tone="accent"
            key={key}
            removeLabel={"移除" + labels[key]}
            onRemove={() => apply({ ...filters, [key]: "" })}
          >
            <span>{labels[key]}</span>
          </Tag>
        ))}
      <Button size="sm" variant="ghost" onClick={() => apply(empty)}>
        清除筛选
      </Button>
    </div>
  );
}
