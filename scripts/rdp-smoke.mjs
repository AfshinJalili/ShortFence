import { connectToFirefox } from "../node_modules/web-ext/lib/firefox/rdp-client.js";

const port = Number(process.argv[2] || 43171);
const shortsUrl =
  process.argv[3] || "https://www.youtube.com/shorts/aqz-KE-bpKQ";

const client = await connectToFirefox(port);
const list = await client.request("listTabs");
console.log(
  JSON.stringify(
    {
      selected: list.selected,
      tabs: (list.tabs || []).map((t) => ({
        actor: t.actor,
        url: t.url,
        title: t.title,
      })),
    },
    null,
    2,
  ),
);

const tab =
  (list.tabs || []).find((t) => (t.url || "").includes("youtube.com")) ||
  (list.tabs || [])[list.selected] ||
  (list.tabs || [])[0];

if (!tab?.actor) {
  throw new Error("No tab actor found");
}

try {
  const res = await client.request({
    to: tab.actor,
    type: "navigateTo",
    url: shortsUrl,
  });
  console.log("navigateTo response keys:", Object.keys(res || {}));
} catch (error) {
  console.log("navigateTo failed:", error?.message || String(error));
}

await new Promise((r) => setTimeout(r, 5000));
const again = await client.request("listTabs");
const current =
  (again.tabs || []).find((t) => t.actor === tab.actor) ||
  (again.tabs || [])[again.selected];
console.log("after nav:", current?.url, "|", current?.title);

client.disconnect();
process.exit(0);
