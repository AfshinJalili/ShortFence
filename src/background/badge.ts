import { PRODUCT_NAME } from "@shared/brand";
import { hasSiteAccess } from "@shared/site-access";
import type { TodaySummary } from "@shared/types";

export async function updateBadge(summary: TodaySummary): Promise<void> {
  if (!(await hasSiteAccess())) {
    await browser.action.setBadgeText({ text: "!" });
    await browser.action.setBadgeBackgroundColor({ color: "#FFB020" });
    await browser.action.setBadgeTextColor?.({ color: "#0F0F0F" });
    await browser.action.setTitle({
      title: `${PRODUCT_NAME} needs access to YouTube. Click to allow.`,
    });
    return;
  }
  const text = String(summary.remaining);
  const color =
    summary.remaining <= 0 ? "#FF0033" : summary.remaining === 1 ? "#FFB020" : "#3F3F3F";
  await browser.action.setBadgeText({ text });
  await browser.action.setBadgeBackgroundColor({ color });
  await browser.action.setBadgeTextColor?.({
    color: summary.remaining === 1 ? "#0F0F0F" : "#FFFFFF",
  });
  await browser.action.setTitle({
    title: `${PRODUCT_NAME}: ${summary.count}/${summary.limit} today · ${summary.remaining} left`,
  });
}
