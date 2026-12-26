import type { UIEvent } from "react";

// Only the body adjacent to the heading matters, not any nested scroll area.
export function handleOverlayScroll({
  currentTarget: body,
}: UIEvent<HTMLDivElement>) {
  body.toggleAttribute("data-scrolled", body.scrollTop > 0);
}
