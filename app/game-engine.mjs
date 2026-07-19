/** @typedef {() => number} Rng */

/**
 * Fisher–Yates shuffle. The injected RNG makes question sessions reproducible in tests.
 * @template T
 * @param {T[]} values
 * @param {Rng} rng
 * @returns {T[]}
 */
export function shuffle(values, rng) {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

/**
 * Five stable answer choices: the correct multiple plus four nearby multiples.
 * @param {number} table
 * @param {number} factor
 * @param {Rng} rng
 */
export function createAnswerOptions(table, factor, rng) {
  const answer = table * factor;
  const distractors = [];
  for (let distance = 1; distractors.length < 4; distance += 1) {
    const lowerFactor = factor - distance;
    const upperFactor = factor + distance;
    if (lowerFactor > 0) distractors.push(lowerFactor * table);
    if (distractors.length < 4) distractors.push(upperFactor * table);
  }
  return shuffle([answer, ...distractors.slice(0, 4)], rng);
}

/**
 * Five nearby positive integers for inverse questions such as "how many groups?".
 * @param {number} answer
 * @param {Rng} rng
 */
export function createNearbyAnswerOptions(answer, rng) {
  const distractors = [];
  for (let distance = 1; distractors.length < 4; distance += 1) {
    if (answer - distance > 0) distractors.push(answer - distance);
    if (distractors.length < 4) distractors.push(answer + distance);
  }
  return shuffle([answer, ...distractors.slice(0, 4)], rng);
}

/**
 * Shuffle a factor session and guarantee it is not left in ascending or descending order.
 * @param {number[]} factors
 * @param {Rng} rng
 */
export function createMixedFactorSequence(factors, rng) {
  if (factors.length < 3) return shuffle(factors, rng);
  const isMixed = (values) => {
    const hasThreeStepRun = values.some((value, index) => {
      if (index < 2) return false;
      const previousDifference = values[index - 1] - values[index - 2];
      const currentDifference = value - values[index - 1];
      return (previousDifference === 1 && currentDifference === 1) || (previousDifference === -1 && currentDifference === -1);
    });
    const duplicatePositions = new Map();
    const duplicateTooClose = values.some((value, index) => {
      const previousIndex = duplicatePositions.get(value);
      duplicatePositions.set(value, index);
      return previousIndex !== undefined && index - previousIndex < 3;
    });
    return !hasThreeStepRun && !duplicateTooClose;
  };
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate = shuffle(factors, rng);
    if (isMixed(candidate)) return candidate;
  }
  const sorted = [...factors].sort((a, b) => a - b);
  return [...sorted.filter((_, index) => index % 2 === 1), ...sorted.filter((_, index) => index % 2 === 0)];
}

/** @param {number} seed @returns {Rng} */
export function createSeededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Planets unlock in solar-system order after the previous planet's final mission.
 * @param {string[]} planetIds
 * @param {string[]} completedMissionKeys
 * @param {number} planetIndex
 */
export function isPlanetUnlocked(planetIds, completedMissionKeys, planetIndex) {
  if (planetIndex <= 0) return true;
  const previousPlanetId = planetIds[planetIndex - 1];
  return completedMissionKeys.includes(`${previousPlanetId}:landing`);
}

/**
 * Preserve v1 Mercury progress while moving to planet-scoped completion keys.
 * v2 keys are validated against the current content catalogue by the caller.
 * @param {unknown} schemaVersion
 * @param {unknown} completed
 * @returns {string[] | null}
 */
export function migrateCompletionKeys(schemaVersion, completed) {
  if (!Array.isArray(completed) || completed.some((id) => typeof id !== "string") || new Set(completed).size !== completed.length) return null;
  if (schemaVersion === 2) return [...completed];
  if (schemaVersion === 1) {
    const legacyMissionIds = ["fuel", "radar", "landing"];
    if (!completed.every((id) => legacyMissionIds.includes(id))) return null;
    return completed.map((id) => `mercury:${id}`);
  }
  return null;
}
