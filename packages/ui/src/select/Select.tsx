import * as SelectPrimitive from "@radix-ui/react-select";
import {
  createContext,
  useContext,
  useId,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
export type SelectOption = { value: string; label: string; disabled?: boolean };
const EMPTY_SELECT_VALUE = "__video_x_empty__";

const SelectGroupContext = createContext<{
  openId: string | null;
  setOpenId: Dispatch<SetStateAction<string | null>>;
} | null>(null);

export function SelectGroup({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <SelectGroupContext value={{ openId, setOpenId }}>
      <div className={className} data-select-group="">
        {children}
      </div>
    </SelectGroupContext>
  );
}

/** Shared themed select. Radix owns keyboard navigation, focus and form association. */
export function Select({
  options,
  value,
  defaultValue,
  onValueChange,
  label,
  id: triggerId,
  name,
  required,
  disabled,
  portalContainer,
  size = "md",
  borderless,
}: {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  label: string;
  id?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  portalContainer?: HTMLElement;
  size?: "xs" | "sm" | "md" | "lg";
  borderless?: boolean;
}) {
  const group = useContext(SelectGroupContext);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const dismissedByPointer = useRef(false);
  const encode = (value: string) => value || EMPTY_SELECT_VALUE;
  return (
    <SelectPrimitive.Root
      name={name}
      required={required}
      disabled={disabled}
      open={group ? group.openId === id : undefined}
      onOpenChange={
        group
          ? (open) =>
              group.setOpenId((current) =>
                open ? id : current === id ? null : current,
              )
          : undefined
      }
      value={value === undefined ? undefined : encode(value)}
      defaultValue={
        defaultValue === undefined ? undefined : encode(defaultValue)
      }
      onValueChange={(next) =>
        onValueChange?.(next === EMPTY_SELECT_VALUE ? "" : next)
      }
    >
      <SelectPrimitive.Trigger
        id={triggerId}
        ref={trigger}
        className="select-trigger"
        data-size={size}
        data-borderless={borderless || undefined}
        aria-label={label}
      >
        <SelectPrimitive.Value placeholder="请选择" />
        <SelectPrimitive.Icon className="select-icon">
          <svg
            width={size === "xs" ? 12 : 16}
            height={size === "xs" ? 12 : 16}
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="m4 6 4 4 4-4"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal container={portalContainer}>
        <SelectPrimitive.Content
          className="select-content vx-glass-menu"
          position="popper"
          sideOffset={7}
          collisionPadding={12}
          onPointerDownOutside={
            group
              ? () => {
                  dismissedByPointer.current = true;
                }
              : undefined
          }
          onCloseAutoFocus={(event) => {
            const groupElement = trigger.current?.closest(
              "[data-select-group]",
            );
            if (
              dismissedByPointer.current ||
              groupElement?.querySelector('.select-trigger[data-state="open"]')
            ) {
              event.preventDefault();
            }
            dismissedByPointer.current = false;
          }}
        >
          <SelectPrimitive.ScrollUpButton className="select-scroll">
            ⌃
          </SelectPrimitive.ScrollUpButton>
          <SelectPrimitive.Viewport className="select-viewport">
            {options.map((option) => (
              <SelectPrimitive.Item
                className="select-item"
                key={option.value}
                value={encode(option.value)}
                disabled={option.disabled}
              >
                <SelectPrimitive.ItemText>
                  {option.label}
                </SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="select-check">
                  ✓
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
          <SelectPrimitive.ScrollDownButton className="select-scroll">
            ⌄
          </SelectPrimitive.ScrollDownButton>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
