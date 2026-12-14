import { useEffect, type RefObject } from "react";

export function useSearchShortcut(
  ref: RefObject<HTMLInputElement | HTMLButtonElement | null>,
  enabled: boolean,
) {
  useEffect(() => {
    if (!enabled) return;
    function shortcut(event: KeyboardEvent) {
      const trigger = ref.current;
      if (
        event.defaultPrevented ||
        event.isComposing ||
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== "k" ||
        !trigger?.offsetWidth ||
        Array.from(
          document.querySelectorAll('[role="dialog"],dialog[open]'),
        ).some((node) => node.getClientRects().length)
      )
        return;
      event.preventDefault();
      trigger.focus();
      if (trigger instanceof HTMLInputElement) trigger.select();
      else trigger.click();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [ref, enabled]);
}
