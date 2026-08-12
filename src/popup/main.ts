import "@shared/browser-polyfill";
import { PRODUCT_NAME } from "@shared/brand";
import { formatResetTime } from "@shared/date";
import { sendMessage } from "@shared/messages";

const productName = document.getElementById("product-name");
const countLabel = document.getElementById("count-label");
const remainingLabel = document.getElementById("remaining-label");
const resetLabel = document.getElementById("reset-label");
const barFill = document.getElementById("bar-fill");
const recentList = document.getElementById("recent-list");
const empty = document.getElementById("empty");
const errorEl = document.getElementById("error");
const navToggle = document.getElementById("nav-toggle") as HTMLInputElement | null;
const openOptions = document.getElementById("open-options");

if (productName) productName.textContent = PRODUCT_NAME;

function showError(message: string): void {
  if (!errorEl) return;
  errorEl.textContent = message;
  errorEl.classList.remove("hidden");
}

async function load(): Promise<void> {
  try {
    const summary = await sendMessage({ type: "GET_TODAY_SUMMARY" });
    if (countLabel) countLabel.textContent = `${summary.count} / ${summary.limit}`;
    if (remainingLabel) {
      remainingLabel.textContent =
        summary.remaining === 1 ? "1 left" : `${summary.remaining} left`;
    }
    if (resetLabel) {
      resetLabel.textContent = `Resets ${formatResetTime(summary.nextResetAt)}`;
    }
    if (barFill) {
      const pct =
        summary.limit <= 0
          ? 100
          : Math.min(100, Math.round((summary.count / summary.limit) * 100));
      barFill.style.width = `${pct}%`;
    }
    if (navToggle) navToggle.checked = summary.disableFeedNavigation;

    if (recentList) {
      recentList.replaceChildren();
      for (const view of summary.recent) {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = view.url;
        a.target = "_blank";
        a.rel = "noreferrer";
        a.textContent = view.title ?? view.videoId;
        li.append(a);
        recentList.append(li);
      }
    }
    if (empty) {
      empty.classList.toggle("hidden", summary.recent.length > 0);
    }
  } catch (error) {
    showError(
      error instanceof Error ? error.message : "Could not load ShortFence status.",
    );
  }
}

navToggle?.addEventListener("change", () => {
  void sendMessage({
    type: "UPDATE_SETTINGS",
    settings: { disableFeedNavigation: navToggle.checked },
  }).catch((error) => {
    showError(error instanceof Error ? error.message : "Failed to update setting.");
    void load();
  });
});

openOptions?.addEventListener("click", () => {
  void browser.runtime.openOptionsPage();
});

void load();
