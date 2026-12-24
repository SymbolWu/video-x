import type { ReactNode } from "react";
import { Icon } from "../Icon/Icon";
import { SearchField } from "../SearchField/SearchField";

export type SearchGroup = {
  label: string;
  items: {
    id: string;
    title: string;
    artwork: ReactNode;
    meta: string;
    onSelect: () => void;
  }[];
};

export function SearchPanel({
  value,
  onValueChange,
  label,
  placeholder,
  groups,
  summary,
  leading,
  children,
  shortcut = "Esc",
}: {
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  placeholder: string;
  groups: SearchGroup[];
  summary: ReactNode;
  leading?: ReactNode;
  children?: ReactNode;
  shortcut?: string;
}) {
  const first = groups.find((group) => group.items.length)?.items[0];
  return (
    <div
      className="glass-search-panel"
      onKeyDown={(event) => {
        if (
          event.nativeEvent.isComposing ||
          !["ArrowDown", "ArrowUp"].includes(event.key)
        )
          return;
        const targets = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            "input, .glass-search-hit",
          ),
        );
        const index = targets.indexOf(event.target as HTMLElement);
        if (index < 0) return;
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        targets[(index + step + targets.length) % targets.length]?.focus();
      }}
    >
      <SearchField
        autoFocus
        value={value}
        onValueChange={onValueChange}
        label={label}
        placeholder={placeholder}
        onSearch={(text) => {
          if (text) first?.onSelect();
        }}
      />
      <div className="glass-search-results">
        {leading}
        {groups.map(
          ({ label, items }) =>
            items.length > 0 && (
              <section key={label} aria-label={label}>
                <h3>{label}</h3>
                {items.map((item) => (
                  <button
                    key={item.id}
                    className="glass-search-hit"
                    type="button"
                    onClick={item.onSelect}
                  >
                    <span className="glass-search-art">{item.artwork}</span>
                    <strong>{item.title}</strong>
                    <small>{item.meta}</small>
                    <Icon name="chevronRight" size={15} />
                  </button>
                ))}
              </section>
            ),
        )}
        {children}
      </div>
      <footer>
        <span>↑↓ 选择</span>
        <span>↵ 打开</span>
        <span>{shortcut} 关闭</span>
        <span>{summary}</span>
      </footer>
    </div>
  );
}
