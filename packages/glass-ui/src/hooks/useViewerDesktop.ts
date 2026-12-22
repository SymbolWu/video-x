import { useSyncExternalStore } from "react";

const desktop =
  typeof window !== "undefined"
    ? window.matchMedia?.("(min-width: 740px)")
    : undefined;

function subscribe(listener: () => void) {
  desktop?.addEventListener("change", listener);
  return () => desktop?.removeEventListener("change", listener);
}

export function useViewerDesktop() {
  return useSyncExternalStore(
    subscribe,
    () => desktop?.matches ?? false,
    () => false,
  );
}
