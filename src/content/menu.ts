// A popup menu built on platform primitives:
// - the trigger is a command invoker (commandfor + command="toggle-popover"),
//   so the browser opens/closes it on click, Enter and Space and light-dismisses it;
// - the menu is a popover="auto" placed right after its trigger, positioned with
//   CSS anchor positioning (implicit anchor from the invoker);
// - items live in a focusgroup="menu nomemory" for arrow-key navigation, with a
//   small script fallback where focusgroup isn't supported (Firefox today).

export type MenuEntry =
  | { kind: "header"; node: Node }
  | { kind: "separator" }
  | { kind: "heading"; text: string }
  | { kind: "note"; text: string }
  | { kind: "group"; label: string; items: MenuEntry[] }
  | { kind: "link"; href: string; text: string; meta?: string; icon?: SVGElement; newTab?: boolean }
  | { kind: "command"; text: string; meta?: string; icon?: SVGElement; run: () => void }
  | { kind: "check"; text: string; icon?: SVGElement; checked: boolean; onChange: (checked: boolean) => void };

export type Menu = {
  trigger: HTMLButtonElement;
  popover: HTMLElement;
  /** Re-renders the items (only while open, so focus isn't yanked around). */
  refresh: () => void;
  isOpen: () => boolean;
};

const hasFocusGroup = "focusGroup" in HTMLElement.prototype;
const hasAnchorPositioning = CSS.supports("position-area: block-end");
const CHECK_CLOSE_DELAY_MS = 300;

let pointerTrigger: HTMLButtonElement | null = null;

export function createMenu(opts: {
  id: string;
  trigger: HTMLButtonElement;
  className: string;
  build: () => MenuEntry[];
  placement: "inline-start" | "block-end";
  onOpen?: () => void;
}): Menu {
  const { trigger } = opts;
  if (!trigger.id) trigger.id = `${opts.id}-trigger`;
  trigger.type = "button";
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("commandfor", opts.id);
  trigger.setAttribute("command", "toggle-popover");

  const popover = document.createElement("div");
  popover.id = opts.id;
  popover.className = `sf-yt sf-menu ${opts.className}`;
  popover.setAttribute("popover", "auto");

  let enterOnOpen = false;

  const render = (): void => {
    popover.replaceChildren(...renderEntries(opts.build(), trigger.id, () => close()));
    if (!hasFocusGroup) applyFallbackRoles(popover);
  };

  const close = (): void => {
    if (!popover.matches(":popover-open")) return;
    trigger.focus({ preventScroll: true });
    popover.hidePopover();
  };

  // Keyboard opens enter the menu; pointer opens leave focus on the trigger.
  trigger.addEventListener("pointerdown", () => {
    pointerTrigger = trigger;
  });
  trigger.addEventListener("keydown", (event) => {
    pointerTrigger = null;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (popover.matches(":popover-open")) {
        firstItem(popover)?.focus();
      } else {
        enterOnOpen = true;
        trigger.click();
      }
    } else if (event.key === "Enter" || event.key === " ") {
      enterOnOpen = !popover.matches(":popover-open");
    }
  });

  popover.addEventListener("beforetoggle", (event) => {
    if ((event as ToggleEvent).newState !== "open") return;
    render();
    opts.onOpen?.();
  });
  popover.addEventListener("toggle", (event) => {
    const open = (event as ToggleEvent).newState === "open";
    trigger.setAttribute("aria-expanded", String(open));
    if (!open) return;
    if (!hasAnchorPositioning) placeWithScript(popover, trigger, opts.placement);
    if (enterOnOpen && pointerTrigger !== trigger) {
      firstItem(popover)?.focus();
    } else {
      trigger.focus({ preventScroll: true });
    }
    enterOnOpen = false;
    pointerTrigger = null;
  });

  // Hover follows focus.
  popover.addEventListener("pointermove", (event) => {
    const item = (event.target as Element | null)?.closest<HTMLElement>("[focusgroup] :is(button, a)");
    if (item && document.activeElement !== item) item.focus({ preventScroll: true });
  });

  // Escape inside the menu closes it and returns focus to the trigger.
  popover.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
    if (event.key === "Tab") popover.hidePopover();
  });

  // Close when focus moves anywhere outside the trigger and menu.
  document.addEventListener("focusin", (event) => {
    if (!popover.matches(":popover-open")) return;
    const t = event.target as Node | null;
    if (t && (popover.contains(t) || trigger.contains(t))) return;
    popover.hidePopover();
  });

  // YouTube binds global shortcuts (ArrowDown = next Short, k = pause, ...).
  // Keep our keys to ourselves once our handlers have run.
  for (const el of [trigger, popover]) {
    el.addEventListener("keydown", (event) => event.stopPropagation());
  }

  if (!hasFocusGroup) installFocusGroupFallback(popover);

  return {
    trigger,
    popover,
    refresh: () => {
      if (!popover.matches(":popover-open")) return;
      const active = document.activeElement;
      const index = active ? items(popover).indexOf(active as HTMLElement) : -1;
      render();
      if (index >= 0) items(popover)[index]?.focus({ preventScroll: true });
    },
    isOpen: () => popover.matches(":popover-open"),
  };
}

function renderEntries(entries: MenuEntry[], labelledBy: string, closeMenu: () => void): Node[] {
  const out: Node[] = [];
  let group: HTMLElement | null = null;
  const ensureGroup = (): HTMLElement => {
    if (!group) {
      group = document.createElement("div");
      group.setAttribute("focusgroup", "menu nomemory");
      group.setAttribute("aria-labelledby", labelledBy);
      out.push(group);
    }
    return group;
  };
  for (const entry of entries) {
    if (entry.kind === "header") {
      out.push(entry.node);
      continue;
    }
    ensureGroup().append(...renderItem(entry, closeMenu));
  }
  return out;
}

function renderItem(entry: MenuEntry, closeMenu: () => void): Node[] {
  switch (entry.kind) {
    case "header":
      return [entry.node];
    case "separator":
      return [document.createElement("hr")];
    case "heading": {
      const h = document.createElement("div");
      h.className = "sf-m-h";
      h.setAttribute("aria-hidden", "true");
      h.textContent = entry.text;
      return [h];
    }
    case "note": {
      const p = document.createElement("div");
      p.className = "sf-m-empty";
      p.textContent = entry.text;
      return [p];
    }
    case "group": {
      const g = document.createElement("div");
      g.setAttribute("role", "group");
      g.setAttribute("aria-label", entry.label);
      for (const child of entry.items) g.append(...renderItem(child, closeMenu));
      return [g];
    }
    case "link": {
      const a = document.createElement("a");
      a.href = entry.href;
      if (entry.newTab) {
        a.target = "_blank";
        a.rel = "noopener";
      }
      if (entry.icon) a.append(entry.icon);
      a.append(textSpan(entry.text));
      if (entry.meta) {
        const meta = document.createElement("span");
        meta.className = "sf-m-meta";
        meta.textContent = entry.meta;
        a.append(meta);
      }
      a.addEventListener("click", () => closeMenu());
      return [a];
    }
    case "command": {
      const b = document.createElement("button");
      b.type = "button";
      if (entry.icon) b.append(entry.icon);
      b.append(textSpan(entry.text));
      if (entry.meta) {
        const meta = document.createElement("span");
        meta.className = "sf-m-meta";
        meta.textContent = entry.meta;
        b.append(meta);
      }
      b.addEventListener("click", () => {
        closeMenu();
        entry.run();
      });
      return [b];
    }
    case "check": {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "menuitemcheckbox");
      b.setAttribute("aria-checked", String(entry.checked));
      if (entry.icon) b.append(entry.icon);
      b.append(textSpan(entry.text));
      const toggle = (): void => {
        const next = b.getAttribute("aria-checked") !== "true";
        b.setAttribute("aria-checked", String(next));
        entry.onChange(next);
      };
      // Space toggles and stays open; Enter/click toggle, then close once the
      // new check mark has been visible for a moment.
      b.addEventListener("keydown", (event) => {
        if (event.key === " ") {
          event.preventDefault();
          toggle();
        }
      });
      b.addEventListener("click", () => {
        toggle();
        window.setTimeout(closeMenu, CHECK_CLOSE_DELAY_MS);
      });
      return [b];
    }
  }
}

function textSpan(text: string): HTMLSpanElement {
  const span = document.createElement("span");
  span.className = "sf-m-text";
  span.textContent = text;
  return span;
}

function items(popover: HTMLElement): HTMLElement[] {
  return [...popover.querySelectorAll<HTMLElement>("[focusgroup] :is(button, a[href])")].filter(
    (el) => !(el as HTMLButtonElement).disabled && el.getAttribute("aria-disabled") !== "true",
  );
}

function firstItem(popover: HTMLElement): HTMLElement | undefined {
  return items(popover)[0];
}

// ---- fallbacks ----

function applyFallbackRoles(popover: HTMLElement): void {
  for (const group of popover.querySelectorAll('[focusgroup~="menu"]')) {
    group.setAttribute("role", "menu");
    for (const item of group.querySelectorAll("button:not([role]), a[href]:not([role])")) {
      item.setAttribute("role", "menuitem");
    }
  }
}

function installFocusGroupFallback(popover: HTMLElement): void {
  popover.addEventListener(
    "keydown",
    (event) => {
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      const list = items(popover);
      const current = list.indexOf(document.activeElement as HTMLElement);
      if (current < 0 || list.length === 0) return;
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? list.length - 1
            : (current + (event.key === "ArrowUp" ? -1 : 1) + list.length) % list.length;
      event.preventDefault();
      event.stopImmediatePropagation();
      list[next]?.focus({ preventScroll: true });
    },
    true,
  );
}

/** Used only where CSS anchor positioning is unavailable. */
function placeWithScript(
  menu: HTMLElement,
  anchor: HTMLElement,
  placement: "inline-start" | "block-end",
): void {
  const a = anchor.getBoundingClientRect();
  const m = menu.getBoundingClientRect();
  const pad = 8;
  let left: number;
  let top: number;
  if (placement === "inline-start") {
    left = a.left - m.width - 12;
    top = a.top + a.height / 2 - m.height / 2;
    if (left < pad) left = a.right + 12;
  } else {
    left = a.right - m.width;
    top = a.bottom + 8;
    if (top + m.height > window.innerHeight - pad) top = a.top - m.height - 8;
  }
  left = Math.max(pad, Math.min(left, window.innerWidth - m.width - pad));
  top = Math.max(pad, Math.min(top, window.innerHeight - m.height - pad));
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;
}
