import { useState } from "react";
import { Input } from "../Input/Input";
import { Icon } from "../Icon/Icon";

export function SearchField({
  label = "搜索",
  value,
  defaultValue = "",
  placeholder,
  onValueChange,
  onSearch,
  borderless,
  disabled,
}: {
  label?: string;
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  onValueChange?: (value: string) => void;
  onSearch?: (value: string) => void;
  borderless?: boolean;
  disabled?: boolean;
}) {
  const [local, setLocal] = useState(defaultValue);
  const text = value ?? local;
  function change(next: string) {
    setLocal(next);
    onValueChange?.(next);
  }
  return (
    <div className="glass-search" data-borderless={borderless || undefined}>
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={text}
        disabled={disabled}
        onChange={(event) => change(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (
            event.key === "Enter" &&
            !event.nativeEvent.isComposing &&
            onSearch
          ) {
            event.preventDefault();
            onSearch(text.trim());
          }
        }}
      />
      {text && (
        <button
          type="button"
          disabled={disabled}
          aria-label="清空搜索"
          onClick={() => {
            change("");
            onSearch?.("");
          }}
        >
          <Icon name="close" size={14} />
        </button>
      )}
      <button
        type="button"
        disabled={disabled || !onSearch}
        aria-label={label}
        onClick={() => onSearch?.(text.trim())}
      >
        <Icon name="search" size={16} />
      </button>
    </div>
  );
}
