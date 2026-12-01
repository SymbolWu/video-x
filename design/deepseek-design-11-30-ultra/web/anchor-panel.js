let current;

export function panelOpen() {
  return Boolean(current);
}

export function closePanel(restoreFocus = false) {
  if (!current) return;
  const { trigger, element, listeners } = current;
  current = null;
  listeners.abort();
  element.hidePopover();
  element.remove();
  trigger.setAttribute("aria-expanded", "false");
  if (restoreFocus) trigger.focus({ preventScroll: true });
}

export function togglePanel(trigger, variant, label, content) {
  const alreadyOpen = current?.trigger === trigger;
  closePanel(alreadyOpen);
  if (alreadyOpen) return null;

  const element = document.createElement("div");
  element.id = trigger.getAttribute("aria-controls");
  element.className = `anchor-panel anchor-${variant} mat mat-panel`;
  element.setAttribute("popover", "manual");
  element.setAttribute("role", "region");
  element.setAttribute("aria-label", label);
  element.tabIndex = -1;
  element.innerHTML = content;
  trigger.after(element);
  trigger.setAttribute("aria-expanded", "true");
  const listeners = new AbortController();
  const { signal } = listeners;
  current = { trigger, element, listeners };

  const position = () => {
    const gap = 6;
    const edge = 8;
    const rect = trigger.getBoundingClientRect();
    const width = element.offsetWidth;
    const below = Math.max(0, document.documentElement.clientHeight - rect.bottom - gap - edge);
    const above = Math.max(0, rect.top - gap - edge);
    const useAbove = below < Math.min(200, element.scrollHeight) && above > below;
    element.style.maxHeight = `${useAbove ? above : below}px`;
    element.style.left = `${Math.max(edge, Math.min(rect.right - width, document.documentElement.clientWidth - width - edge))}px`;
    element.style.top = `${useAbove ? rect.top - gap - element.offsetHeight : rect.bottom + gap}px`;
  };
  const outside = (event) => {
    if (!trigger.contains(event.target) && !element.contains(event.target)) closePanel();
  };

  element.showPopover();
  position();
  element.focus({ preventScroll: true });
  window.addEventListener("resize", position, { signal });
  window.addEventListener("scroll", position, { signal, passive: true });
  document.addEventListener("pointerdown", outside, { signal });
  document.addEventListener("focusin", outside, { signal });
  return element;
}
