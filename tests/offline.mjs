import { chromium } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const server = createServer((req, res) => {
  const file = req.url === "/" ? "index.html" : req.url.slice(1);
  if (
    !/^[\w.-]+$/.test(file) ||
    ![
      "index.html",
      "app.mjs",
      "model.mjs",
      "pending.mjs",
      "sw.js",
      "manifest.webmanifest",
      "icon.svg",
      "v8.css",
    ].includes(file)
  ) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader(
    "Content-Type",
    file.endsWith("js")
      ? "text/javascript"
      : file.endsWith("css")
        ? "text/css"
        : file.endsWith("html")
          ? "text/html"
          : "application/octet-stream",
  );
  res.end(readFileSync(file));
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const ctx = await browser.newContext();
  const errors = [];
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  page.on("dialog", (d) => d.accept());
  const rows = [1, 2].map((id) => ({
    id,
    name: "Beans",
    q: 5,
    unit: "tin",
    revision: 0,
    pack: 2,
    loc: "S1",
    date: null,
    details: {},
  }));
  const requests = [];
  const receipts = new Set();
  await page.exposeFunction("readRows", () => rows);
  await page.exposeFunction("submitMock", (req) => {
    requests.push(req);
    if (receipts.has(req.p_operation)) return { data: "applied" };
    if (req.p_cancel) return { data: "cancelled" };
    if (req.changes.some((x) => rows[x.id - 1].revision !== x.revision))
      return { error: { message: "Stock changed" } };
    receipts.add(req.p_operation);
    for (const x of req.changes) {
      const r = rows[x.id - 1];
      r.q = x.to ? r.q - x.q : x.q;
      r.revision++;
    }
    return { error: { message: "Response lost" } };
  });
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === "127.0.0.1") return route.continue();
    if (u.hostname !== "cdn.jsdelivr.net") return route.abort();
    return route.fulfill({
      contentType: "text/javascript",
      body: `
 export function createClient(){return {
 auth:{onAuthStateChange(fn){fn("INITIAL_SESSION",{user:{id:"member"},access_token:"private-sentinel"})}},
 from(t){return {select(){return this},order(){return this},eq(){return this},
 maybeSingle(){return {data:{user_id:"member"}}},
 async single(){return {data:{revision:0,settings:{}}}},
 async range(i){return {data:t==="inventory"&&!i?await window.readRows():[]}}}},
 rpc(name,req){if(name!=="prep_submit")throw Error(name);return window.submitMock(req)}
 }}`,
    });
  });
  const wait = (text) =>
    page.locator("#sync").filter({ hasText: text }).waitFor();
  await page.goto("http://127.0.0.1:" + server.address().port + "/");
  await wait("Online");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.click("#offlineSave");
  await page.waitForFunction(() =>
    localStorage.getItem("prep-room-offline-v5:owner"),
  );
  await ctx.setOffline(true);
  await wait("Offline copy");
  await page.reload();
  await wait("Offline copy");
  await page.click("#count");
  const lines = page.locator("#list section");
  await lines.first().locator("input").fill("3");
  await lines.first().getByText("Stage count").click();
  await wait("Draft");
  await lines.last().getByText("Transfer").click();
  await page.selectOption("#moveLoc", "Kitchen");
  await page.click("#moveForm button:first-of-type");
  await page.getByText("Review basket (2)").waitFor();
  await page.reload();
  await page.click("#review");
  await page.getByText("Confirm all changes").click();
  await wait("Queued");
  assert.equal(requests.length, 0);
  assert.ok(
    !(await page.evaluate(() => JSON.stringify(localStorage))).includes(
      "private-sentinel",
    ),
  );
  await ctx.setOffline(false);
  await wait("Response lost");
  await page.click("#review");
  await page.getByText("Retry safely").click();
  await wait("Server confirmed");
  assert.deepEqual(requests[0], requests[1]);
  assert.deepEqual(
    rows.map((x) => x.q),
    [3, 4],
  );
  await ctx.setOffline(true);
  await wait("Offline copy");
  await page.click("#list summary");
  await lines.first().getByText("+1", { exact: true }).click();
  await wait("Draft");
  // Failure to store an edit must leave the saved quantity intact.
  await page.evaluate(() => {
    window.originalSet = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw Error("Storage quota exceeded");
    };
  });
  await lines.first().getByText("-1", { exact: true }).click();
  await wait("Storage quota exceeded");
  await page.evaluate(() => (Storage.prototype.setItem = window.originalSet));
  await page.reload();
  await wait("Draft");
  await page.click("#review");
  await page
    .locator("#panel")
    .getByText("Pending · 4 tin", { exact: false })
    .waitFor();
  await page.getByText("Confirm all changes").click();
  await wait("Queued");
  rows[0].revision++;
  rows[0].q = 1;
  await ctx.setOffline(false);
  await wait("Stock changed");
  await page.click("#review");
  await page.getByText("Revision changed", { exact: false }).waitFor();
  await page.getByText("Cancel submission and unlock draft").click();
  await wait("draft retained");
  await page.click("#review");
  await page.getByText("Reconcile with server").waitFor();
  await page.getByText("Remove", { exact: true }).click();
  await page.getByText("Review basket (0)").waitFor();
  assert.equal(rows[0].q, 1);
  assert.deepEqual(errors, []);
  console.log(
    "Offline reload, transfer, count, lost acknowledgement, duplicate retry, conflict and cancel passed",
  );
} finally {
  await browser.close();
  server.close();
}
