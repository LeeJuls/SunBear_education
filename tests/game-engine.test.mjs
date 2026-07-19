import assert from "node:assert/strict";
import test from "node:test";
import { createAnswerOptions, createMixedFactorSequence, createNearbyAnswerOptions, createSeededRng, isPlanetUnlocked, migrateCompletionKeys, shuffle } from "../app/game-engine.mjs";

test("Fisher–Yates shuffle uses its injected RNG without mutating input", () => {
  const values = [1, 2, 3];
  assert.deepEqual(shuffle(values, () => 0), [2, 3, 1]);
  assert.deepEqual(values, [1, 2, 3]);
});

test("five-answer multiplication options stay valid for tables 2 through 9", () => {
  for (let table = 2; table <= 9; table += 1) {
    for (let factor = 1; factor <= 9; factor += 1) {
      const options = createAnswerOptions(table, factor, createSeededRng(table * 100 + factor));
      const answer = table * factor;
      assert.equal(options.length, 5);
      assert.equal(options.filter((option) => option === answer).length, 1);
      assert.equal(new Set(options).size, 5);
      assert.ok(options.every((option) => Number.isInteger(option) && option > 0));
    }
  }
});

test("inverse questions receive five unique nearby answer choices", () => {
  for (let answer = 1; answer <= 9; answer += 1) {
    const options = createNearbyAnswerOptions(answer, createSeededRng(answer));
    assert.equal(options.length, 5);
    assert.equal(new Set(options).size, 5);
    assert.equal(options.filter((option) => option === answer).length, 1);
    assert.ok(options.every((option) => Number.isInteger(option) && option > 0));
  }
});

test("factor sessions keep their facts but never remain in rote order", () => {
  const original = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let seed = 1; seed <= 200; seed += 1) {
    const mixed = createMixedFactorSequence(original, createSeededRng(seed));
    assert.deepEqual([...mixed].sort((a, b) => a - b), original);
    assert.notDeepEqual(mixed, original);
    assert.notDeepEqual(mixed, [...original].reverse());
    assert.equal(mixed.some((value, index) => index >= 2 && Math.abs(value - mixed[index - 1]) === 1 && value - mixed[index - 1] === mixed[index - 1] - mixed[index - 2]), false);
  }
});

test("the repeated landing fact stays at least two questions away", () => {
  const landing = [1, 2, 3, 4, 5, 6, 7, 8, 9, 5];
  for (let seed = 1; seed <= 200; seed += 1) {
    const mixed = createMixedFactorSequence(landing, createSeededRng(seed));
    const positions = mixed.flatMap((factor, index) => factor === 5 ? [index] : []);
    assert.ok(positions[1] - positions[0] >= 3, `seed ${seed}: ${mixed.join(",")}`);
  }
});

test("seeded sessions can place the answer in every slot without severe bias", () => {
  const positions = [0, 0, 0, 0, 0];
  for (let seed = 1; seed <= 1000; seed += 1) {
    const options = createAnswerOptions(2, 7, createSeededRng(seed));
    positions[options.indexOf(14)] += 1;
  }
  assert.ok(positions.every((count) => count > 0));
  assert.ok(Math.max(...positions) - Math.min(...positions) < 100, `position counts: ${positions.join(", ")}`);
});

test("finishing a planet unlocks only the next planet in solar-system order", () => {
  const planetIds = ["mercury", "venus", "earth"];
  assert.equal(isPlanetUnlocked(planetIds, [], 0), true);
  assert.equal(isPlanetUnlocked(planetIds, [], 1), false);
  assert.equal(isPlanetUnlocked(planetIds, ["mercury:landing"], 1), true);
  assert.equal(isPlanetUnlocked(planetIds, ["mercury:landing"], 2), false);
  assert.equal(isPlanetUnlocked(planetIds, ["mercury:landing", "venus:landing"], 2), true);
});

test("v1 Mercury completion migrates without losing the Venus unlock", () => {
  assert.deepEqual(migrateCompletionKeys(1, ["fuel", "radar", "landing"]), ["mercury:fuel", "mercury:radar", "mercury:landing"]);
  assert.deepEqual(migrateCompletionKeys(2, ["mercury:landing"]), ["mercury:landing"]);
  assert.equal(migrateCompletionKeys(1, ["unknown"]), null);
  assert.equal(migrateCompletionKeys(3, ["mercury:landing"]), null);
});
