import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

type TabsVariant = "underline" | "pill";
type TabsContextValue = {
  value: string;
  setValue: (value: string) => void;
  baseId: string;
  variant: TabsVariant;
};

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabs() {
  const context = useContext(TabsContext);
  if (!context) throw new Error("Tabs 子组件必须在 <Tabs> 内使用");
  return context;
}

const part = (value: string) => encodeURIComponent(value);

export function Tabs({
  defaultValue = "",
  value,
  onValueChange,
  variant = "underline",
  children,
  className,
}: {
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  variant?: TabsVariant;
  children: ReactNode;
  className?: string;
}) {
  const [internal, setInternal] = useState(defaultValue);
  const current = value ?? internal;
  const baseId = useId();
  return (
    <TabsContext
      value={{
        value: current,
        setValue: (next) => {
          if (value === undefined) setInternal(next);
          onValueChange?.(next);
        },
        baseId,
        variant,
      }}
    >
      <div className={"vx-tabs" + (className ? " " + className : "")}>
        {children}
      </div>
    </TabsContext>
  );
}

export function TabsList({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) {
  const { baseId, value, variant } = useTabs();
  const list = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });
  useLayoutEffect(() => {
    if (variant !== "underline") return;
    const nav = list.current;
    function update() {
      const active = nav?.querySelector<HTMLElement>(
        '[role="tab"][aria-selected="true"]',
      );
      if (!active) return;
      const label = active.querySelector<HTMLElement>(".vx-tabs-trigger-label");
      if (label) {
        const navRect = nav!.getBoundingClientRect();
        const labelRect = label.getBoundingClientRect();
        setIndicator({
          left: labelRect.left - navRect.left,
          width: labelRect.width,
        });
      } else {
        setIndicator({ left: active.offsetLeft, width: active.offsetWidth });
      }
    }
    update();
    const observer = new ResizeObserver(update);
    if (nav) observer.observe(nav);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [value, variant]);
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const tabs = Array.from(
      list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [],
    );
    const index = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft")
      next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    tabs[next]?.focus();
    tabs[next]?.click();
  }
  return (
    <div
      ref={list}
      className="vx-tabs-list"
      data-variant={variant}
      role="tablist"
      aria-label={label}
      aria-orientation="horizontal"
      data-tabs-id={baseId}
      onKeyDown={onKeyDown}
    >
      {children}
      {variant === "underline" && (
        <span
          className="vx-tabs-indicator"
          style={{ left: indicator.left, width: indicator.width }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}

export function TabsTrigger({
  value,
  children,
}: {
  value: string;
  children: ReactNode;
}) {
  const context = useTabs();
  const selected = context.value === value;
  return (
    <button
      type="button"
      role="tab"
      id={context.baseId + "-tab-" + part(value)}
      aria-selected={selected}
      aria-controls={context.baseId + "-panel-" + part(value)}
      tabIndex={selected ? 0 : -1}
      className="vx-tabs-trigger"
      onClick={() => context.setValue(value)}
    >
      <span className="vx-tabs-trigger-label">{children}</span>
    </button>
  );
}

export function TabsPanel({
  value,
  children,
}: {
  value: string;
  children: ReactNode;
}) {
  const context = useTabs();
  const selected = context.value === value;
  return (
    <div
      role="tabpanel"
      id={context.baseId + "-panel-" + part(value)}
      aria-labelledby={context.baseId + "-tab-" + part(value)}
      hidden={!selected}
      tabIndex={0}
      className="vx-tabs-panel"
    >
      {children}
    </div>
  );
}
