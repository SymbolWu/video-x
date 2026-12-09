import { useId, type KeyboardEvent } from "react";
import { Icon } from "../icon/Icon";

export function SearchField({
  value,
  onValueChange,
  label,
  placeholder = "搜索",
  shortcut,
  onClear,
  onKeyDown,
  onSubmit,
  submitLabel = "搜索",
  maxLength,
  title,
  disabled,
  id,
  className,
}: {
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  placeholder?: string;
  shortcut?: string;
  onClear?: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  onSubmit?: (value: string) => void;
  submitLabel?: string;
  maxLength?: number;
  title?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}) {
  const generated = useId();
  const inputId = id ?? generated;
  const Container = onSubmit ? "form" : "div";
  return (
    <Container
      className={"vx-search" + (className ? " " + className : "")}
      role={onSubmit ? "search" : undefined}
      data-disabled={disabled || undefined}
      onSubmit={
        onSubmit
          ? (event) => {
              event.preventDefault();
              onSubmit(value);
            }
          : undefined
      }
    >
      {onSubmit ? (
        <button
          type="submit"
          className="vx-search-submit"
          aria-label={submitLabel}
          disabled={disabled}
        >
          <Icon name="search" size={16} />
        </button>
      ) : (
        <Icon name="search" size={16} className="vx-search-icon" />
      )}
      <input
        id={inputId}
        className="vx-search-input"
        type="search"
        value={value}
        aria-label={label}
        placeholder={placeholder}
        maxLength={maxLength}
        title={title}
        disabled={disabled}
        autoComplete="off"
        onKeyDown={onKeyDown}
        onChange={(event) => onValueChange(event.target.value)}
      />
      {value ? (
        <button
          type="button"
          className="vx-search-clear"
          aria-label="清除搜索"
          disabled={disabled}
          onClick={() => {
            onValueChange("");
            onClear?.();
          }}
        >
          <Icon name="close" size={13} />
        </button>
      ) : shortcut ? (
        <kbd className="vx-search-kbd">{shortcut}</kbd>
      ) : null}
    </Container>
  );
}
