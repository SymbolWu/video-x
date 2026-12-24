import type { ReactElement } from "react";

export const placements = {
  bottomStart: {
    points: ["tl", "bl"],
    offset: [0, 6],
    overflow: { adjustX: true, adjustY: true, shiftX: true },
  },
  bottomEnd: {
    points: ["tr", "br"],
    offset: [0, 6],
    overflow: { adjustX: true, adjustY: true, shiftX: true },
  },
};

export type TriggerElement = ReactElement<{
  "aria-haspopup"?: "menu" | "dialog";
  "aria-expanded"?: boolean;
  "aria-controls"?: string;
}>;

export function popupContainer(trigger: HTMLElement) {
  return (
    trigger.closest<HTMLElement>(
      ".glass-dialog, .glass-drawer-section, :fullscreen, dialog[open]",
    ) ?? trigger.ownerDocument.body
  );
}
