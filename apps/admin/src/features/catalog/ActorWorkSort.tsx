import { useState, useSyncExternalStore } from "react";
import { Button, Divider, Drawer, Icon, Popover } from "@video-x/glass-ui";
import { actorDefaultOrder, type WorkOrder } from "./useFilmography";

const fields = { createdAt: "添加时间", year: "发行年份", rating: "我的评分" };
const compact = window.matchMedia("(max-width: 739px)");
function subscribe(callback: () => void) {
  compact.addEventListener("change", callback);
  return () => compact.removeEventListener("change", callback);
}
type SortProps = { order: WorkOrder; apply: (order: WorkOrder) => void };

function SortOptions({ order, apply }: SortProps) {
  const [draft, setDraft] = useState(order);
  function option<K extends keyof WorkOrder>(
    key: K,
    value: WorkOrder[K],
    label: string,
  ) {
    const active = draft[key] === value;
    return (
      <Button
        key={value}
        variant="ghost"
        aria-pressed={active}
        onClick={() => setDraft({ ...draft, [key]: value })}
      >
        {label}
        {active && <Icon name="check" size={16} />}
      </Button>
    );
  }
  return (
    <div className="actor-sort-options">
      {(["createdAt", "year", "rating"] as const).map((key) =>
        option("sort", key, fields[key]),
      )}
      <Divider />
      {option("direction", "desc", "降序 ↓")}
      {option("direction", "asc", "升序 ↑")}
      <Divider />
      <div className="glass-actions">
        <Button variant="ghost" onClick={() => setDraft(actorDefaultOrder)}>
          重置
        </Button>
        <Button variant="primary" onClick={() => apply(draft)}>
          确认
        </Button>
      </div>
    </div>
  );
}

export function ActorWorkSort({ order, apply }: SortProps) {
  const narrow = useSyncExternalStore(subscribe, () => compact.matches);
  const [open, setOpen] = useState(false);
  const trigger = (
    <Button
      variant="ghost"
      icon={<Icon name="sort" size={16} />}
      {...(narrow
        ? {
            "aria-haspopup": "dialog" as const,
            "aria-expanded": open,
            onClick: () => setOpen(true),
          }
        : {})}
    >
      {fields[order.sort]} {order.direction === "desc" ? "↓" : "↑"}
    </Button>
  );
  function options(close: () => void) {
    return (
      <SortOptions
        order={order}
        apply={(value) => {
          close();
          apply(value);
        }}
      />
    );
  }
  if (narrow)
    return (
      <>
        {trigger}
        <Drawer
          placement="bottom"
          open={open}
          title="排序方式"
          onClose={() => setOpen(false)}
        >
          {options(() => setOpen(false))}
        </Drawer>
      </>
    );
  return (
    <Popover label="排序方式" align="end" trigger={trigger}>
      {options}
    </Popover>
  );
}
