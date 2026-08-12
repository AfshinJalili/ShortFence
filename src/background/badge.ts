import { PRODUCT_NAME } from "@shared/brand";
import type { TodaySummary } from "@shared/types";

export async function updateBadge(summary: TodaySummary): Promise<void> {
  const text = String(summary.remaining);
  const color = summary.exhausted ? "#8B2E2E" : "#1F6B4A";
  await browser.action.setBadgeText({ text });
  await browser.action.setBadgeBackgroundColor({ color });
  await browser.action.setTitle({
    title: `${PRODUCT_NAME}: ${summary.count}/${summary.limit} today · ${summary.remaining} left`,
  });
}
