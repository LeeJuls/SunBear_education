import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }), {
    ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
  }, { waitUntil() {}, passThroughOnException() {} });
}

test("server-renders the SunBear learning game", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<html lang="ko">/);
  assert.match(html, /<title>선베어의 수성 탐험 \| 2단 배우기<\/title>/);
  assert.match(html, /선베어의 수성 탐험/);
  assert.match(html, /수성으로 가는 궤도/);
  assert.match(html, /2개씩 묶인 별을 세며 2단을 만나 봐요/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Building your site/i);
});

test("keeps landing mastery, safe progress, content packs, and 48px controls guarded", async () => {
  const [page, css] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
  ]);
  assert.match(page, /type ContentPack[\s\S]*missions: MissionId\[\]/);
  assert.match(page, /packId: "table-2"/);
  assert.match(page, /multiplicationPacks\[mission\.packId\]/);
  assert.doesNotMatch(page, /multiplicationPacks\[2\]/);
  assert.match(page, /LANDING_EVALUATED_COUNT = 10/);
  assert.match(page, /LANDING_MINIMUM_CORRECT = 8/);
  assert.match(page, /evaluatedCorrect >= LANDING_MINIMUM_CORRECT \|\| pack\.factors\.every/);
  assert.match(page, /evaluated: false/);
  assert.match(page, /Object\.hasOwn\(data, "version"\)/);
  assert.match(page, /Number\.isFinite\(data\.fuel\).*Number\.isInteger\(data\.fuel\)/);
  assert.match(page, /new Set\(data\.completed\)\.size === data\.completed\.length/);
  assert.match(css, /\.icon-button \{ width: 48px; height: 48px/);
  assert.match(css, /\.primary-button, \.secondary-button \{ min-height: 48px/);
  assert.match(css, /\.text-button \{ min-height: 48px/);
  assert.match(css, /\.mission-node \{[^}]*min-height: 48px/);
});
