import { useId, useRef } from "react";
import { Button, type ButtonProps } from "../Button/Button";
import { Icon } from "../Icon/Icon";

export function FilePicker({
  label = "选择文件",
  accept,
  multiple,
  disabled,
  onFiles,
  buttonProps,
}: {
  label?: string;
  buttonProps?: Pick<
    ButtonProps,
    "aria-label" | "id" | "size" | "variant" | "icon"
  >;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const input = (
    <input
      type="file"
      ref={field}
      hidden={!!buttonProps}
      id={id}
      aria-label={label}
      accept={accept}
      multiple={multiple}
      disabled={disabled}
      onChange={(event) => {
        if (event.currentTarget.files?.length)
          onFiles(Array.from(event.currentTarget.files));
        event.currentTarget.value = "";
      }}
    />
  );
  if (buttonProps)
    return (
      <>
        {input}
        <Button
          {...buttonProps}
          disabled={disabled}
          onClick={() => field.current?.click()}
        >
          {label}
        </Button>
      </>
    );
  return (
    <label
      className="glass-file-picker"
      htmlFor={id}
      data-disabled={disabled || undefined}
    >
      <Icon name="folder" size={17} />
      {label}
      {input}
    </label>
  );
}
