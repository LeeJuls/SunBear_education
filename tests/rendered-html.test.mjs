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
  assert.match(html, /<title>선베어의 태양계 탐험 \| 2단 배우기<\/title>/);
  assert.match(html, /선베어의 태양계 탐험/);
  assert.match(html, /행성 탐험 도감/);
  assert.match(html, /태양에 가장 가깝고, 태양계에서 가장 작은 행성이에요/);
  assert.match(html, /social-preview\.png/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Building your site/i);
});

test("keeps landing mastery, safe progress, content packs, and 48px controls guarded", async () => {
  const [page, css, engine] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../app/game-engine.mjs", import.meta.url), "utf8"),
  ]);
  assert.match(page, /type ContentPack[\s\S]*missions: MissionId\[\]/);
  assert.match(page, /packId: `table-\$\{planet\.table\}`/);
  assert.match(page, /multiplicationPacks\[mission\.packId\]/);
  assert.doesNotMatch(page, /multiplicationPacks\[2\]/);
  assert.match(page, /LANDING_EVALUATED_COUNT = 10/);
  assert.match(page, /LANDING_MINIMUM_CORRECT = 8/);
  assert.match(page, /evaluatedCorrect >= LANDING_MINIMUM_CORRECT \|\| pack\.factors\.every/);
  assert.match(page, /evaluated: false/);
  assert.match(page, /Object\.hasOwn\(data, "version"\)/);
  assert.match(page, /Number\.isFinite\(data\.fuel\).*Number\.isInteger\(data\.fuel\)/);
  assert.match(page, /migrateCompletionKeys\(data\.schemaVersion, data\.completed\)/);
  assert.match(engine, /new Set\(completed\)\.size !== completed\.length/);
  assert.match(css, /\.icon-button \{ width: 48px; height: 48px/);
  assert.match(css, /\.primary-button, \.secondary-button \{ min-height: 48px/);
  assert.match(css, /\.text-button \{ min-height: 48px/);
  assert.match(css, /\.mission-node \{[^}]*min-height: 48px/);
});

test("keeps the eight-planet hub and stable question options wired", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /type Planet[\s\S]*image: string/);
  assert.doesNotMatch(page, /status: "active" \| "next"/);
  assert.equal((page.match(/\/assets\/planets\//g) ?? []).length, 8);
  const order = ["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"];
  assert.deepEqual([...order].sort((a, b) => page.indexOf(`id: "${a}"`) - page.indexOf(`id: "${b}"`)), order);
  assert.match(page, /isPlanetUnlocked\(planetIds, progress\.completed, planetIndex\)/);
  assert.match(page, /completionKey\(selectedPlanet\.id, "landing"\)/);
  assert.match(page, /question\.options\.map/);
  assert.doesNotMatch(page, /answerOptions\(/);
  assert.match(page, /createAnswerOptions\(pack\.table, factor, rng\)/);
  assert.match(page, /previewStatus: "미리보기 · 이전 행성부터 완료"/);
  assert.match(page, /type ProblemPattern = "cargo" \| "trips" \| "fleet" \| "emergency" \| "signal" \| "missingGroups"/);
  assert.match(page, /mars: \{ item: "붉은 돌"/);
  assert.match(page, /createMixedFactorSequence\(/);
  assert.match(page, /createNearbyAnswerOptions\(/);
  assert.match(page, /question\.prompt/);
  assert.match(page, /t\[observationKey\]/);
  assert.match(page, /loading="lazy" decoding="async"/);
});
