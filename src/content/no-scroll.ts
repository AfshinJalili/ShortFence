function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const el = target as HTMLElement;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (el.isContentEditable) return true;
  return Boolean(el.closest("input, textarea, select, [contenteditable='true']"));
}

function isIndependentScrollContainer(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  let node: Element | null = target;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node);
    const oy = style.overflowY;
    const scrollable =
      (oy === "auto" || oy === "scroll" || oy === "overlay") &&
      node.scrollHeight > node.clientHeight + 8;
    if (scrollable) {
      const cls = typeof node.className === "string" ? node.className.toLowerCase() : "";
      const id = node.id.toLowerCase();
      if (
        cls.includes("comment") ||
        cls.includes("panel") ||
        cls.includes("dialog") ||
        cls.includes("sheet") ||
        id.includes("content") ||
        node.getAttribute("role") === "dialog"
      ) {
        return true;
      }
      if (!location.pathname.startsWith("/shorts/")) return true;
      if (node.closest("#comments, ytd-comments, tp-yt-paper-dialog, [role='dialog']")) {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

function isNavKey(key: string): boolean {
  return (
    key === "ArrowUp" ||
    key === "ArrowDown" ||
    key === "PageUp" ||
    key === "PageDown"
  );
}

function looksLikeShortsNavControl(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const el = target.closest("button, a, [role='button']");
  if (!el) return false;
  const label = (
    el.getAttribute("aria-label") ||
    el.getAttribute("title") ||
    el.textContent ||
    ""
  ).toLowerCase();
  return (
    label.includes("next video") ||
    label.includes("previous video") ||
    label.includes("next short") ||
    label.includes("previous short") ||
    label.includes("go to next") ||
    label.includes("go to previous")
  );
}

export function createNoScrollGuard(enabled: () => boolean): () => void {
  const onWheel = (event: WheelEvent): void => {
    if (!enabled()) return;
    if (isEditableTarget(event.target) || isIndependentScrollContainer(event.target)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  const onTouchMove = (event: TouchEvent): void => {
    if (!enabled()) return;
    if (isEditableTarget(event.target) || isIndependentScrollContainer(event.target)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (!enabled()) return;
    if (isEditableTarget(event.target)) return;
    if (event.key === " " || event.code === "Space") return;
    if (!isNavKey(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const onClick = (event: MouseEvent): void => {
    if (!enabled()) return;
    if (looksLikeShortsNavControl(event.target)) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  window.addEventListener("wheel", onWheel, { capture: true, passive: false });
  window.addEventListener("touchmove", onTouchMove, { capture: true, passive: false });
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("click", onClick, true);

  return () => {
    window.removeEventListener("wheel", onWheel, true);
    window.removeEventListener("touchmove", onTouchMove, true);
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("click", onClick, true);
  };
}
