/* Optional desktop check. Provide playwright-core on NODE_PATH and set
   BROWSER_CHANNEL to chrome or msedge. All app requests stay in this fixture. */
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright-core");

async function check(browser, lang) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, timezoneId: "UTC" });
  const errors = [];
  page.on("pageerror", error => errors.push(error));
  await page.clock.setFixedTime(new Date("2026-01-01T00:20:00Z"));
  const categories = Array.from({ length: 22 }, (_, id) =>
    ({ category_id: id, category_name: "Section " + id }));
  const titles = Array.from({ length: 60 }, (_, id) =>
    ({ stream_id: id + 1, name: "Title " + id, category_id: Math.max(0, id - 38), rating: 8 }));
  let incomplete = false, requests = 0;
  const provider = { get_live_categories: categories, get_live_streams: titles,
    get_vod_categories: categories, get_vod_streams: titles,
    get_series_categories: categories, get_series: titles.slice(0, 59).map(it => ({ ...it, series_id: it.stream_id })) };
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.hostname === "localhost" && /^\/(index\.html|(assets|js|css|fonts)\/[\w.-]+)$/.test(url.pathname)) {
      return route.fulfill({ path: path.join(__dirname, "..", url.pathname) });
    }
    if (url.hostname === "example.invalid" && url.pathname === "/list") {
      requests++;
      return route.fulfill({ body: "#EXTM3U\n#EXTINF:-1,Sample\nhttps://example.invalid/demo.ts" });
    }
    if (url.hostname === "example.invalid" && url.pathname === "/player_api.php") {
      const action = url.searchParams.get("action");
      if (incomplete && action === "get_vod_streams") return route.fulfill({ status: 503 });
      return route.fulfill({ json: provider[action] || { user_info: { auth: 1, status: "Active" } } });
    }
    return route.abort();
  });
  await page.addInitScript(language => {
    localStorage.setItem("prefs", JSON.stringify({ lang: language }));
    localStorage.setItem("active", JSON.stringify("demo"));
    localStorage.setItem("sources", JSON.stringify([
      { id: "demo", kind: "xtream", name: "Test", server: "https://example.invalid" },
      { id: "link", kind: "m3u", name: "Link", url: "https://example.invalid/list" }
    ]));
  }, lang);
  await page.goto("http://localhost/index.html");
  await page.waitForSelector(".hc-movies", { timeout: 6000 });
  await page.waitForSelector("#splash", { state: "hidden" });
  const forward = lang === "ar" ? "ArrowLeft" : "ArrowRight";
  const back = lang === "ar" ? "ArrowRight" : "ArrowLeft";
  async function press(...keys) { for (const key of keys) await page.keyboard.press(key); }
  async function focused(selector) {
    assert.ok(await page.evaluate(s => document.activeElement.matches(s), selector), selector);
  }
  async function poster(index, first, count) {
    const result = await page.evaluate(() => {
      const current = document.activeElement;
      const nodes = current.parentNode.children;
      return [current._index, nodes[0]._index, nodes.length, document.querySelector("#content").scrollTop];
    });
    assert.deepEqual(result, [index, first, count, 0]);
  }
  async function wheel(deltaY) {
    await page.evaluate(dy => document.activeElement.dispatchEvent(
      new WheelEvent("wheel", { deltaY: dy, bubbles: true, cancelable: true })), deltaY);
  }
  async function noFooter() {
    assert.equal(await page.locator(".selection-title,.litem.edit").count(), 0);
  }
  await focused(".hc-movies");
  await press("Enter");
  await noFooter();
  await press(...Array(6).fill(forward), "ArrowDown", "ArrowDown");
  await poster(17, 6, 12);
  await wheel(120);
  await poster(23, 12, 12);
  await wheel(-120);
  await wheel(-120);
  await poster(11, 6, 12);
  await press("Escape", forward);
  await poster(11, 6, 12);
  await press("Escape", "ArrowDown", "ArrowDown", "ArrowDown", back);
  await focused(".litem.on");
  const section = await page.evaluate(() => document.activeElement._title);
  await page.locator('[data-tab="sources"]').click();
  await press(...Array(5).fill("ArrowDown"), "Enter", "ArrowDown");
  await focused(".spane .ddb");
  await press("ArrowUp", "Enter");
  await focused(".mgrow");
  assert.equal(await page.locator(".picked .mgnm").textContent(), section);
  await press("Enter", forward, "ArrowDown", "Escape");
  assert.equal(await page.evaluate(() => Store.prefs().rowPref_movies_demo), undefined);
  await press("Enter", "PageDown", "Enter");
  assert.equal(await page.evaluate(() => Store.prefs().rowPref_movies_demo.o[11]), section);
  await press(forward, "ArrowDown", "ArrowDown", "Enter", "Escape");
  await focused(".spane .btn");
  assert.equal(await page.evaluate(() => Store.prefs().rowPref_movies_demo.o[0]), section);
  await press(forward, "Enter");
  await focused(".mgrow");
  await press("Escape", "Escape", "Enter");
  await focused(".litem.on");
  assert.equal(await page.evaluate(() => document.activeElement._title), section);
  await press("ArrowDown", "Enter", ...Array(7).fill(forward), ...Array(3).fill("ArrowDown"));
  await poster(31, 8, 24);
  await wheel(120);
  await poster(39, 16, 24);
  await press("ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown");
  await poster(59, 40, 20);
  await press("ArrowUp");
  await poster(55, 40, 20);
  await press("Enter");
  await page.waitForSelector("#dialog:not(.hidden)");
  await wheel(120);
  await press("Escape");
  await poster(55, 40, 20);
  await press("PageUp", "PageUp", "PageDown", "ArrowDown", "ArrowDown");
  await focused(".gridin .card");
  await poster(40, 24, 24);
  const id = await page.evaluate(() => document.activeElement._item.id);
  const reload = () => page.evaluate(() => __app.loadSource(Store.sources()[0], true, true));
  incomplete = true;
  await reload();
  assert.equal(await page.evaluate(() => __app.st.data.movies.length), 60);
  incomplete = false;
  await reload();
  assert.equal(await page.evaluate(() => document.activeElement._item.id), id);
  await press("Escape", "Escape");
  await focused(".hc-movies");
  await press(forward, "Enter");
  await focused(".litem.on");
  await noFooter();
  await press(...Array(6).fill(forward), ...Array(9).fill("ArrowDown"));
  await poster(58, 48, 11);
  await wheel(-120);
  await poster(53, 48, 11);
  await press("Escape", "ArrowDown", "Enter");
  await poster(0, 0, 24);
  await press("ArrowDown", "ArrowDown");
  await wheel(120);
  await poster(24, 8, 24);
  await press("ArrowUp", "ArrowUp", "ArrowUp");
  await poster(0, 0, 24);
  await press("Escape", "Escape");
  await page.locator('[data-tab="sources"]').click();
  await press(...Array(4).fill("ArrowUp"), "Enter", "ArrowDown", "Enter", "ArrowDown", "Enter");
  assert.equal(await page.evaluate(() => Store.prefs().textSize), "large");
  await press("ArrowDown", "Enter", "ArrowUp", "ArrowUp", "Enter");
  assert.equal(await page.evaluate(() => Store.prefs().clockOffset), -60);
  assert.match(await page.locator(".ct").textContent(), /11:20/);
  assert.match(await page.locator(".cd").textContent(), /31/);
  await page.evaluate(async () => {
    const link = Store.sources()[1];
    Store.setActive(link.id);
    await __app.loadSource(link, true);
    await Promise.all([__app.loadSource(link, true, true), __app.loadSource(link, true, true)]);
  });
  assert.equal(requests, 2);
  assert.deepEqual(await page.evaluate(() => [__app.st.data.live.length, __app.st.data.movies.length]), [1, 0]);
  assert.deepEqual(errors, []);
  await page.close();
  console.log(lang + " navigation, list order, refresh and clock passed");
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "msedge" });
  try {
    await check(browser, "ar");
    await check(browser, "en");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
