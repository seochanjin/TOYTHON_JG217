"use strict";

const UINT32_RANGE = 0x100000000;

function hashSeed(seed) {
  if (typeof seed !== "string" && typeof seed !== "number") {
    throw new TypeError("seed must be a string or a finite number.");
  }
  if (typeof seed === "number" && !Number.isFinite(seed)) {
    throw new TypeError("seed must be a string or a finite number.");
  }

  const value = `${typeof seed}:${String(seed)}`;
  let hash = 0x811c9dc5;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }

  return hash >>> 0;
}

/**
 * Creates a deterministic PRNG whose values are in the same [0, 1) range as
 * Math.random(). String and number seeds use separate namespaces.
 */
function createSeededRandom(seed) {
  let state = hashSeed(seed);

  return function seededRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / UINT32_RANGE;
  };
}

function assertRandom(random) {
  if (typeof random !== "function") {
    throw new TypeError("random must be a function.");
  }
}

function nextRandom(random) {
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError("random must return a finite number in the range [0, 1).");
  }
  return value;
}

/**
 * Returns a Fisher-Yates shuffled copy without modifying the input array.
 */
function shuffle(items, random = Math.random) {
  if (!Array.isArray(items)) {
    throw new TypeError("items must be an array.");
  }
  assertRandom(random);

  const shuffled = items.slice();
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(nextRandom(random) * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

/**
 * Picks one item using finite positive weights. Invalid and non-positive
 * weights are ignored. Returns undefined when there is no eligible item.
 */
function weightedPick(items, random = Math.random, getWeight = (item) => item?.weight) {
  if (!Array.isArray(items)) {
    throw new TypeError("items must be an array.");
  }
  assertRandom(random);
  if (typeof getWeight !== "function") {
    throw new TypeError("getWeight must be a function.");
  }

  const eligible = [];
  let maxWeight = 0;

  for (const item of items) {
    const weight = getWeight(item);
    if (typeof weight !== "number" || !Number.isFinite(weight) || weight <= 0) continue;
    eligible.push({ item, weight });
    maxWeight = Math.max(maxWeight, weight);
  }

  if (eligible.length === 0) return undefined;

  // Normalizing prevents otherwise valid large weights from overflowing.
  const totalWeight = eligible.reduce((total, candidate) => total + candidate.weight / maxWeight, 0);
  const target = nextRandom(random) * totalWeight;
  let cumulativeWeight = 0;

  for (const candidate of eligible) {
    cumulativeWeight += candidate.weight / maxWeight;
    if (target < cumulativeWeight) return candidate.item;
  }

  // Floating-point rounding can only reach this branch at the upper boundary.
  return eligible[eligible.length - 1].item;
}

module.exports = { createSeededRandom, shuffle, weightedPick };
