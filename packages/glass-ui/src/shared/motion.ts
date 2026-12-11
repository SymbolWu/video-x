import { useSyncExternalStore } from "react";

const preference =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : undefined;

export function useReducedMotion() {
  return useSyncExternalStore(subscribe, prefersReducedMotion, () => true);
}

function subscribe(listener: () => void) {
  preference?.addEventListener("change", listener);
  return () => preference?.removeEventListener("change", listener);
}

function prefersReducedMotion() {
  return preference?.matches ?? false;
}

// An interrupted transition can finish without firing transitionend.
export const overlayMotion = {
  motionName: "glass-overlay-motion",
  motionDeadline: 250,
};

function collapsedHeight() {
  return { height: 0 };
}

function expandedHeight(node: HTMLElement) {
  return { height: node.scrollHeight };
}

export const expandMotion = {
  motionName: "glass-expand-motion",
  motionAppear: false,
  motionDeadline: 250,
  onAppearStart: collapsedHeight,
  onAppearActive: expandedHeight,
  onEnterStart: collapsedHeight,
  onEnterActive: expandedHeight,
  onLeaveStart: (node: HTMLElement) => ({ height: node.offsetHeight }),
  onLeaveActive: collapsedHeight,
};
