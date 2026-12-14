import { useState } from "react";
import { Input } from "../Input/Input";
import { Icon } from "../Icon/Icon";

export function SearchField({
  label = "搜索",
  value,
  defaultValue = "",
  placeholder,
  title,
  maxLength,
  submitLabel = label,
  clearLabel = "清空搜索",
  onValueChange,
  onSearch,
  borderless,
  disabled,
  autoFocus,
}: {
  label?: string;
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  title?: string;
  maxLength?: number;
  submitLabel?: string;
  clearLabel?: string;
  onValueChange?: (value: string) => void;
  onSearch?: (value: string) => void;
  borderless?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const [local, setLocal] = useState(defaultValue);
  const text = value ?? local;
  function change(next: string) {
    setLocal(next);
    onValueChange?.(next);
  }
  return (
    <div
      className="glass-search"
      role={onSearch ? "search" : undefined}
      data-borderless={borderless || undefined}
    >
      <Input
        type="search"
        data-autofocus={autoFocus || undefined}
        autoFocus={autoFocus}
        aria-label={label}
        placeholder={placeholder}
        title={title}
        maxLength={maxLength}
        autoComplete="off"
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
          aria-label={clearLabel}
          onClick={(event) => {
            event.currentTarget.parentElement?.querySelector("input")?.focus();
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
        aria-label={submitLabel}
        onClick={() => onSearch?.(text.trim())}
      >
        <Icon name="search" size={16} />
      </button>
    </div>
  );
}
