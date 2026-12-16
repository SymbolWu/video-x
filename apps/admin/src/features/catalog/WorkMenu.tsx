import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Button, Drawer, Icon, Popover } from "@video-x/glass-ui";
const compact = window.matchMedia("(max-width: 739px)");
function subscribe(callback: () => void) {
  compact.addEventListener("change", callback);
  return () => compact.removeEventListener("change", callback);
}

export function WorkMenu({
  title,
  icon,
  label,
  children,
}: {
  title: string;
  icon: "sort" | "filter";
  label: ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const narrow = useSyncExternalStore(subscribe, () => compact.matches);
  const [open, setOpen] = useState(false);
  const trigger = (
    <Button
      data-work-menu={icon}
      variant="ghost"
      icon={<Icon name={icon} size={16} />}
      {...(narrow
        ? {
            "aria-haspopup": "dialog" as const,
            "aria-expanded": open,
            onClick: () => setOpen(true),
          }
        : {})}
    >
      {label}
    </Button>
  );
  if (narrow)
    return (
      <>
        {trigger}
        <Drawer
          placement="bottom"
          open={open}
          title={title}
          onClose={() => setOpen(false)}
        >
          {children(() => setOpen(false))}
        </Drawer>
      </>
    );
  return (
    <Popover label={title} align="end" trigger={trigger} shiftY>
      {children}
    </Popover>
  );
}
