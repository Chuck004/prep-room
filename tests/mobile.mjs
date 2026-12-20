import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(3000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "cdn.jsdelivr.net")
      return route.fulfill({
        contentType: "text/javascript",
        body: `
 export function createClient(){
 const rows=['2020-03','2031-01'].map((date,i)=>({date,id:i+1,q:2,revision:0,name:'Milk',unit:'carton',pack:2,loc:'S1',details:{}}))
 return {
 auth:{onAuthStateChange(fn){fn('INITIAL_SESSION',{user:{id:'test'}})}},
 from(table){return {select(){return this},eq(){return this},order(){return this},
 maybeSingle(){return {data:{user_id:'test'}}},
 async single(){return {data:{revision:0,settings:{}}}},
 range(i){return {data:i||table!=='inventory'?[]:rows}}}},
 rpc(fn,{changes}){window.sent=changes;return {data:"applied"}}
 }
 }`,
      });
    if (url.hostname !== "localhost") return route.abort();
    const file = url.pathname.slice(1) || "index.html";
    return route.fulfill({
      body: readFileSync(file),
      contentType: file.endsWith("mjs")
        ? "text/javascript"
        : file.endsWith("css")
          ? "text/css"
          : "text/html",
    });
  });
  await page.goto("http://localhost/");
  await page.waitForSelector(".metric");
  const cards = page.locator("#overview button.metric");
  assert.equal(await cards.count(), 8);
  for (const button of await cards.all()) {
    const title = await button.getAttribute("data-metric");
    const count = Number(await button.locator("strong").innerText());
    await button.click();
    const unit = /products|Low stock/.test(title) ? "article" : "section";
    assert.equal(await page.locator("#list " + unit).count(), count);
    assert.ok(await page.locator("#criteria").isVisible());
    await page.click("#backOverview");
    assert.equal(await page.locator("#resultsInfo").isVisible(), false);
  }
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  await page.getByText("Expired", { exact: true }).click();
  assert.equal(await page.locator("#list section").count(), 1);
  await page.click("#all");
  if (!(await page.locator("#list details").evaluate((d) => d.open)))
    await page.click("#list summary");
  page.once("dialog", (d) => d.accept());
  await page
    .locator("#list section")
    .first()
    .getByText("-1", { exact: true })
    .click();
  await page.click("#review");
  await page.getByText("Confirm all changes").click();
  await page.waitForFunction(() => window.sent);
  assert.deepEqual(await page.evaluate(() => window.sent), [
    { id: 1, revision: 0, q: 1 },
  ]);
  for (const [open, close] of [
    ["ready", "readyClose"],
    ["meals", "mealClose"],
    ["resilience", "resClose"],
    ["powerOpen", "powerClose"],
    ["familyOpen", "familyClose"],
  ]) {
    await page.click("#" + open);
    await page.click("#" + close);
  }
  await page.click("#house");
  await page.getByText("Add member").click();
  await page.getByText("Add power device").click();
  await page.click("#dismiss");
  await page.click("#add");
  await page.fill("#nm", "Milk");
  await page.focus("#qt");
  assert.equal(await page.inputValue("#pk"), "2");
  assert.equal(width, 375);
  assert.deepEqual(errors, []);
  console.log("Mobile dashboard, basket, household and restock passed");
} finally {
  await browser.close();
}

