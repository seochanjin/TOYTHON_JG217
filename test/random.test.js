"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createSeededRandom, shuffle, weightedPick } = require("../game/random");

function take(random, count) {
  return Array.from({ length: count }, () => random());
}

test("문자열 seed는 재현 가능한 난수 수열을 만든다", () => {
  const first = take(createSeededRandom("gate-run-17"), 8);
  const second = take(createSeededRandom("gate-run-17"), 8);
  const different = take(createSeededRandom("gate-run-18"), 8);

  assert.deepEqual(first, second);
  assert.notDeepEqual(first, different);
  assert.ok(first.every((value) => value >= 0 && value < 1));
});

test("숫자 seed를 지원하고 문자열 seed와 구분한다", () => {
  const numberSequence = take(createSeededRandom(2025), 5);

  assert.deepEqual(numberSequence, take(createSeededRandom(2025), 5));
  assert.notDeepEqual(numberSequence, take(createSeededRandom("2025"), 5));
  assert.throws(() => createSeededRandom(Number.NaN), TypeError);
  assert.throws(() => createSeededRandom({ seed: 2025 }), TypeError);
});

test("shuffle은 같은 난수 수열에서 결정적이며 입력 배열을 변경하지 않는다", () => {
  const input = ["setup", "development", "crisis", "payoff", "fallback"];
  const snapshot = input.slice();
  const first = shuffle(input, createSeededRandom("arc-order"));
  const second = shuffle(input, createSeededRandom("arc-order"));

  assert.deepEqual(first, second);
  assert.deepEqual(input, snapshot);
  assert.notStrictEqual(first, input);
  assert.deepEqual([...first].sort(), [...input].sort());
});

test("weightedPick은 양의 가중치 구간에 맞는 후보를 선택한다", () => {
  const candidates = [
    { id: "ignored-zero", weight: 0 },
    { id: "common", weight: 1 },
    { id: "rare", weight: 3 },
    { id: "ignored-negative", weight: -10 }
  ];
  const snapshot = structuredClone(candidates);

  assert.equal(weightedPick(candidates, () => 0).id, "common");
  assert.equal(weightedPick(candidates, () => 0.249999).id, "common");
  assert.equal(weightedPick(candidates, () => 0.25).id, "rare");
  assert.equal(weightedPick(candidates, () => 0.999999).id, "rare");
  assert.deepEqual(candidates, snapshot);
});

test("weightedPick은 사용자 가중치 함수와 시드 난수를 지원한다", () => {
  const candidates = [
    { id: "safe", score: 2 },
    { id: "risk", score: 5 },
    { id: "clue", score: 3 }
  ];
  const getWeight = (candidate) => candidate.score;
  const firstRandom = createSeededRandom("weighted-event");
  const secondRandom = createSeededRandom("weighted-event");
  const first = Array.from({ length: 12 }, () => weightedPick(candidates, firstRandom, getWeight).id);
  const second = Array.from({ length: 12 }, () => weightedPick(candidates, secondRandom, getWeight).id);

  assert.deepEqual(first, second);
});

test("weightedPick은 빈 입력이나 유효한 양의 가중치가 없으면 undefined를 반환한다", () => {
  const neverCalled = () => {
    throw new Error("빈 후보에서는 난수를 소비하면 안 된다.");
  };
  const invalidCandidates = [
    { id: "zero", weight: 0 },
    { id: "negative", weight: -1 },
    { id: "nan", weight: Number.NaN },
    { id: "infinity", weight: Number.POSITIVE_INFINITY },
    { id: "string", weight: "2" }
  ];

  assert.equal(weightedPick([], neverCalled), undefined);
  assert.equal(weightedPick(invalidCandidates, neverCalled), undefined);
});

test("난수 함수가 [0, 1) 밖의 값을 반환하면 안전하게 거부한다", () => {
  assert.throws(() => shuffle([1, 2], () => 1), RangeError);
  assert.throws(() => weightedPick([{ weight: 1 }], () => -0.1), RangeError);
  assert.throws(() => weightedPick([{ weight: 1 }], () => Number.NaN), RangeError);
});
