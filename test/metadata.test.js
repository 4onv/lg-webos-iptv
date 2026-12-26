const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const source = fs.readFileSync(require.resolve("../js/meta.js"), "utf8");

function metadata(respond) {
  const db = new Map();
  class XHR {
    open(method, url) { this.url = new URL(url); }
    send() {
      const answer = respond(this.url);
      queueMicrotask(() => {
        this.status = answer ? 200 : 503;
        this.responseText = JSON.stringify(answer);
        this.onload();
      });
    }
  }
  const w = { Store: { prefs: () => ({}) }, XMLHttpRequest: XHR, setTimeout, clearTimeout,
    localStorage: { getItem: k => db.get(k), setItem: (k, v) => db.set(k, v) } };
  w.window = w;
  vm.runInNewContext(source, w);
  return { api: w.Meta, db, warm: (title, type) => new Promise(resolve => w.Meta.warm(title, type, resolve)) };
}

test("Arabic movies and series retain Arabic details and provider duration", async () => {
  const { api, warm } = metadata(url => {
    if (url.hostname.includes("omdb")) return { Plot: "English plot", imdbRating: "8.3" };
    if (url.pathname.includes("/search/")) return {
      results: [{ id: 7, title: "English", original_title: "العنوان", original_language: "ar", overview: "English" }]
    };
    assert.equal(url.searchParams.get("language"), "ar");
    return { overview: "قصة عربية", genres: [{ name: "كوميديا" }] };
  });
  for (const type of ["movie", "series"]) {
    const m = await warm("العنوان", type);
    const details = api.detail({ name: "Provider" }, m, { plot: "Other", genre: "Comedy", duration: "90 min" });
    assert.equal(details.title, "العنوان");
    assert.equal(details.plot, "قصة عربية");
    assert.equal(details.genre, "كوميديا");
    assert.equal(details.duration, "90 min");
    assert.equal(details.rating, 8.3);
  }
});

test("Foreign productions use English even with an old Arabic synopsis in the cache", async () => {
  const { api, warm, db } = metadata(url => {
    if (!url.pathname.includes("/search/")) return null;
    assert.equal(url.searchParams.get("language"), "en");
    return { results: [{ id: 3, name: "The Valley", original_name: "El Valle", original_language: "es", overview: "English synopsis" }] };
  });
  db.set("meta2:series:valley", JSON.stringify({ at: Date.now(), m: { plot: "ترجمة قديمة", rating: 7 } }));
  assert.equal(api.cached("Valley", "series").plot, undefined);
  assert.equal(api.cached("Valley", "series").rating, 7);
  const m = await warm("Valley", "series");
  assert.equal(api.detail({ name: "الوادي" }, m, { description: "بيانات المزوّد" }).plot, "English synopsis");
  assert.equal(m.titleAr, "The Valley");
  assert.equal(api.cached("Valley", "series").plot, "English synopsis");
});

test("Provider fills missing translations and metadata outages", () => {
  const { api } = metadata(() => null);
  assert.equal(api.detail({ name: "Title" }, null, { description: "Only plot" }).plot, "Only plot");
  assert.equal(api.detail({ name: "Title" }, { ol: "ar", plot: "English fallback" }, { plot: "القصة" }).plot, "القصة");
});

test("Simultaneous requests share work without mixing remakes or formats", async () => {
  let searches = 0;
  const { warm } = metadata(url => {
    if (!url.pathname.includes("/search/")) return null;
    searches++;
    const year = url.searchParams.get("year") || url.searchParams.get("first_air_date_year");
    return { results: [{ title: "Example", original_language: "en", overview: year + url.pathname.split("/").pop() }] };
  });
  const answers = await Promise.all(["2000", "2000", "2001", "2002"].map(x => warm("Example (" + x + ")", "movie"))
    .concat(warm("Example (2002)", "series")));
  assert.deepEqual(answers.map(x => x.plot), ["2000movie", "2000movie", "2001movie", "2002movie", "2002tv"]);
  assert.equal(searches, 4);
});
