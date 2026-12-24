import { useState } from "react";
import { Button, Divider, Icon } from "@video-x/glass-ui";
import { WorkMenu } from "./WorkMenu";
import "./work-sort.css";

const fields = {
  createdAt: "添加时间",
  year: "发行年份",
  rating: "我的评分",
  count: "作品数量",
};
export type Order<K extends keyof typeof fields> = {
  sort: K;
  direction: "asc" | "desc";
};
type SortProps<K extends keyof typeof fields> = {
  options: readonly K[];
  labels?: Partial<Record<K, string>>;
  defaultOrder: Order<K>;
  order: Order<K>;
  apply: (order: Order<K>) => void;
};

function SortOptions<K extends keyof typeof fields>({
  options,
  labels,
  defaultOrder,
  order,
  apply,
}: SortProps<K>) {
  const [draft, setDraft] = useState(order);
  function option<P extends keyof Order<K>>(
    key: P,
    value: Order<K>[P],
    label: string,
  ) {
    const active = draft[key] === value;
    return (
      <Button
        key={value}
        variant="option"
        aria-pressed={active}
        onClick={() => setDraft({ ...draft, [key]: value })}
      >
        {label}
        {active && <Icon name="check" size={16} />}
      </Button>
    );
  }
  return (
    <div className="work-sort-options">
      {options.map((key) => option("sort", key, labels?.[key] ?? fields[key]))}
      <Divider />
      {option("direction", "desc", "降序 ↓")}
      {option("direction", "asc", "升序 ↑")}
      <Divider />
      <div className="glass-actions">
        <Button variant="ghost" onClick={() => setDraft(defaultOrder)}>
          重置
        </Button>
        <Button variant="primary" onClick={() => apply(draft)}>
          确认
        </Button>
      </div>
    </div>
  );
}

export function WorkSort<K extends keyof typeof fields>({
  options,
  labels,
  defaultOrder,
  order,
  apply,
}: SortProps<K>) {
  return (
    <WorkMenu
      title="排序方式"
      icon="sort"
      label={
        (labels?.[order.sort] ?? fields[order.sort]) +
        (order.direction === "desc" ? " ↓" : " ↑")
      }
    >
      {(close) => (
        <SortOptions
          options={options}
          labels={labels}
          defaultOrder={defaultOrder}
          order={order}
          apply={(value) => {
            close();
            apply(value);
          }}
        />
      )}
    </WorkMenu>
  );
}
