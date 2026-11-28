// The app's own client for the bar, tried with a made-up bar: what it sends, and what it makes of the answers.
// Run with `npm test`.

import assert from "node:assert/strict";
import { test } from "node:test";
import { createDevice, type Send } from "./device.ts";

type Sent = { method: string; url: string; version: string | undefined; type: string | undefined; body: string | undefined };

/** A bar that keeps what it was sent and answers as the test says: by default as a bar of API 27.15.0 does. */
function madeUpBar(answer: (sent: Sent, n: number) => { status: number; text: string } | null = () => null) {
  const sent: Sent[] = [];
  const send: Send = async (url, init) => {
    const one: Sent = { method: init.method, url, version: init.headers["X-API-Sem-Ver"], type: init.headers["Content-Type"], body: init.body };
    sent.push(one);
    const said = answer(one, sent.length) ?? (url.endsWith("/version") ? { status: 200, text: '{"api_semver":"27.15.0"}' } : { status: 200, text: '{"result":"OK"}' });
    return { ok: said.status >= 200 && said.status < 300, status: said.status, text: async () => said.text };
  };
  return { sent, send };
}

const told = (sent: Sent[]): string[] => sent.map((s) => `${s.method} ${s.url}`);

test("the four calls: the bar's own address, the method and path of each, and a body as JSON", async () => {
  const bar = madeUpBar();
  const device = createDevice(bar.send, "localhost");
  const drawing = { application_name: "app", priority: 50, elements: [{ id: "a", type: "text", text: "12m" }] };
  await device.draw(drawing);
  await device.clear({ application_name: "app" });
  await device.play({ application_name: "app", path: "sounds/ding.snd" });
  await device.settings("io.github.somebody.app");
  assert.deepEqual(told(bar.sent), [
    "GET http://localhost/api/version",
    "POST http://localhost/api/display/draw",
    "DELETE http://localhost/api/display/draw",
    "POST http://localhost/api/audio/play",
    "GET http://localhost/api/apps/settings?app_id=io.github.somebody.app",
  ]);
  assert.deepEqual(JSON.parse(bar.sent[1]!.body!), drawing);
  assert.deepEqual([bar.sent[2]!.body, bar.sent[3]!.body], ['{"application_name":"app"}', '{"application_name":"app","path":"sounds/ding.snd"}']);
  // A body is JSON and says so. A request without one has neither.
  assert.deepEqual(bar.sent.map((s) => s.type), [undefined, "application/json", "application/json", "application/json", undefined]);
  assert.deepEqual([bar.sent[0]!.body, bar.sent[4]!.body], [undefined, undefined]);
  // Another bar is reached by its address, and a full one is taken as it is.
  const other = madeUpBar();
  await createDevice(other.send, "10.0.4.20").clear({ application_name: "app" });
  await createDevice(other.send, "http://bar.local").clear({ application_name: "app" });
  assert.deepEqual([told(other.sent)[1], told(other.sent)[3]], ["DELETE http://10.0.4.20/api/display/draw", "DELETE http://bar.local/api/display/draw"]);
});

test("the API's version is asked once, and named in every request after", async () => {
  const bar = madeUpBar();
  const device = createDevice(bar.send, "localhost");
  for (let i = 0; i < 3; i++) await device.clear({ application_name: "app" });
  assert.deepEqual(bar.sent.map((s) => [s.url.endsWith("/version"), s.version]), [[true, undefined], [false, "27.15.0"], [false, "27.15.0"], [false, "27.15.0"]]);
});

test("what the bar answers is given back: the settings as the person saved them", async () => {
  const bar = madeUpBar((sent) => (sent.url.includes("/apps/settings") ? { status: 200, text: '{"values":{"sound":false,"start_over":true}}' } : null));
  assert.deepEqual(await createDevice(bar.send, "localhost").settings("app"), { values: { sound: false, start_over: true } });
});

test("where the bar says the version is not its own, it is asked again and the request is sent once more", async () => {
  // The bar has another firmware since the app asked: the first drawing after it is answered 405.
  let firmware = "27.14.0";
  const bar = madeUpBar((sent) => {
    if (sent.url.endsWith("/version")) return { status: 200, text: `{"api_semver":"${firmware}"}` };
    return sent.version === firmware ? null : { status: 405, text: '{"error":"API version mismatch"}' };
  });
  const device = createDevice(bar.send, "localhost");
  await device.clear({ application_name: "app" });
  firmware = "27.15.0";
  assert.deepEqual(await device.draw({ application_name: "app", priority: 50, elements: [] }), { result: "OK" });
  assert.deepEqual(bar.sent.slice(2).map((s) => [s.method, s.url.slice(21), s.version]), [
    ["POST", "display/draw", "27.14.0"],
    ["GET", "version", undefined],
    ["POST", "display/draw", "27.15.0"],
  ]);
  // Once more, and no more than that: a bar that goes on saying so is an error.
  const stubborn = madeUpBar((sent) => (sent.url.endsWith("/version") ? null : { status: 405, text: '{"error":"API version mismatch"}' }));
  await assert.rejects(createDevice(stubborn.send, "localhost").clear({ application_name: "app" }), /API version mismatch/);
  assert.equal(stubborn.sent.length, 4, "the version, the request, the version again, the request again");
});

test("a request the bar refuses is an error with the bar's own reason", async () => {
  const refusing = (text: string, status = 400) => createDevice(madeUpBar((sent) => (sent.url.endsWith("/version") ? null : { status, text })).send, "localhost");
  const drawing = { application_name: "app", priority: 50, elements: [] };
  await assert.rejects(refusing('{"error":"element a: cannot change type"}').draw(drawing), { message: "element a: cannot change type" });
  await assert.rejects(refusing('{"message":"no such file"}', 404).play({ application_name: "app", path: "sounds/none.snd" }), { message: "no such file" });
  // Not JSON: the text. Nothing at all: the status.
  await assert.rejects(refusing("busy", 503).draw(drawing), { message: "busy" });
  await assert.rejects(refusing("", 500).draw(drawing), { message: "HTTP 500" });
});

test("a bar that does not say its version is an error, and the next call asks again", async () => {
  let answers = false;
  const bar = madeUpBar((sent) => (sent.url.endsWith("/version") && !answers ? { status: 200, text: "{}" } : null));
  const device = createDevice(bar.send, "localhost");
  await assert.rejects(device.clear({ application_name: "app" }), /no API version/);
  assert.equal(bar.sent.length, 1, "nothing was sent without it");
  answers = true;
  await device.clear({ application_name: "app" });
  assert.deepEqual(told(bar.sent).slice(1), ["GET http://localhost/api/version", "DELETE http://localhost/api/display/draw"]);
  // A bar that cannot be reached: the error is the bar's `fetch`'s own.
  const gone = createDevice(async () => Promise.reject(new TypeError("socket error")), "localhost");
  await assert.rejects(gone.clear({ application_name: "app" }), /socket error/);
});
