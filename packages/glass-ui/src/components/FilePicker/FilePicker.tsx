import { useId } from "react";
import { Icon } from "../Icon/Icon";

export function FilePicker({
  label = "选择文件",
  accept,
  multiple,
  disabled,
  onFiles,
}: {
  label?: string;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const id = useId();
  return (
    <label
      className="glass-file-picker"
      htmlFor={id}
      data-disabled={disabled || undefined}
    >
      <Icon name="folder" size={17} />
      {label}
      <input
        type="file"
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
    </label>
  );
}
