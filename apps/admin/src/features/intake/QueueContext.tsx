import { createContext, useContext, type ComponentProps } from "react";
import type { queueControls } from "./QueueControls";

// The draft editor, edition picker and system settings use the same forms outside the queue.
export const QueueContext = createContext<typeof queueControls | null>(null);

export function FormAction({
  variant,
  size,
  className,
  legacyClass,
  ...props
}: ComponentProps<"button"> & {
  variant?: "ghost" | "primary";
  size?: "sm";
  legacyClass?: string;
}) {
  const controls = useContext(QueueContext);
  if (!controls)
    return <button className={legacyClass ?? className} {...props} />;
  return (
    <controls.Button
      variant={variant}
      size={size}
      className={className}
      {...props}
    />
  );
}
