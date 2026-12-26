const test = require("node:test");
const assert = require("node:assert/strict");
const os = require("node:os");
const phone = require("../services/io.byoplayer.tv.service/phone");

async function pair(t, mode = "source") {
  const nets = os.networkInterfaces;
  os.networkInterfaces = () => ({ local: [{ family: "IPv4", internal: false, address: "127.0.0.1" }] });
  t.after(() => phone.stop());
  try {
    const response = await new Promise(resolve => phone.start(resolve, mode, "Text", "ar"));
    assert.ok(response.url, response.error);
    return response;
  } finally { os.networkInterfaces = nets; }
}
async function send(session, fields) {
  return fetch(new URL("/submit", session.url), {
    method: "POST", body: new URLSearchParams({ t: session.token, ...fields })
  });
}

test("Phone form accepts links without putting them in the pairing URL", async t => {
  const session = await pair(t);
  const page = await fetch(session.url);
  assert.match(await page.text(), /dir="rtl"/);
  assert.equal((await send(session, { kind: "m3u", url: "not a URL" })).status, 400);
  assert.equal(phone.poll(session.token).done, false);
  const url = "https://example.invalid/demo.m3u";
  assert.equal((await send(session, { kind: "m3u", url, name: "قائمة" })).status, 200);
  assert.deepEqual(phone.poll(session.token).data, { kind: "m3u", url, name: "قائمة" });
  phone.stop(session.token);
  assert.equal(phone.poll(session.token).expired, true);
});

test("The existing text form still works when a previous pairing closes late", async t => {
  const old = await pair(t);
  const session = await pair(t, "key");
  phone.stop(old.token);
  const response = await send(session, { key: " Sample " });
  assert.equal(response.status, 200);
  assert.equal(phone.poll(session.token).data.key, "Sample");
});

test("UTF-8 playlist files survive multiple service messages", async t => {
  const session = await pair(t);
  const file = body => fetch(new URL("/file", session.url), {
    method: "POST", headers: { "X-Pair": session.token, "X-File": encodeURIComponent("اختبار.m3u") }, body
  });
  assert.equal((await file("#EXTM3U\n#EXT-X-TARGETDURATION:6")).status, 400);
  const text = "#EXTM3U\n" + "#EXTINF:-1,قناة\nhttps://example.invalid/demo\n".repeat(4000);
  assert.equal((await file(text)).status, 200);
  const first = phone.poll(session.token);
  assert.equal(first.data.fileName, "اختبار.m3u");
  assert.ok(first.text.length < text.length);
  let result = first.text;
  while (result.length < first.data.length) {
    const part = phone.poll(session.token, result.length).text;
    assert.ok(part.length > 0);
    result += part;
  }
  assert.equal(result, text);
});
