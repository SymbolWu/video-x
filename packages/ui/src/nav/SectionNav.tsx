import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

export type SectionNavItem = {
  id: string;
  label: string;
  icon?: ReactNode;
};

export function SectionNav({
  items,
  active,
  onSelect,
  label = "分区导航",
  className,
  disabled,
}: {
  items: SectionNavItem[];
  active: string;
  onSelect: (id: string) => void;
  label?: string;
  className?: string;
  disabled?: boolean;
}) {
  const nav = useRef<HTMLElement>(null);
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });
  useLayoutEffect(() => {
    function update() {
      const activeItem = nav.current?.querySelector<HTMLElement>(
        '[aria-current="page"]',
      );
      if (!activeItem) return;
      setIndicator({
        left: activeItem.offsetLeft,
        width: activeItem.offsetWidth,
      });
    }
    update();
    const observer = new ResizeObserver(update);
    if (nav.current) observer.observe(nav.current);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [active, items]);
  return (
    <nav
      ref={nav}
      className={"vx-section-nav" + (className ? " " + className : "")}
      aria-label={label}
    >
      {items.map((item) => (
        <button
          type="button"
          key={item.id}
          aria-current={active === item.id ? "page" : undefined}
          disabled={disabled}
          onClick={() => onSelect(item.id)}
        >
          {item.icon && (
            <span className="vx-section-nav-icon" aria-hidden="true">
              {item.icon}
            </span>
          )}
          {item.label}
        </button>
      ))}
      <span
        className="vx-section-nav-indicator"
        style={{ left: indicator.left, width: indicator.width }}
        aria-hidden="true"
      />
    </nav>
  );
}
