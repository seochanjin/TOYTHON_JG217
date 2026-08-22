const test = require("node:test");
const assert = require("node:assert/strict");
const { choices } = require("../game/constants");
const { createGameEngine } = require("../game/engine");
const { allEvents, coreEvents } = require("../game/events");
const { createRuleDirector, validateEventCatalog } = require("../game/rule-director");
const { createRuleStoryService } = require("../game/rule-story-service");

const SAFE_SEQUENCE = ["observe", "observe", "positive", "positive"];

test("핵심 카탈로그는 4단계 장면과 32개 결과를 제공한다", () => {
  assert.doesNotThrow(() => validateEventCatalog(coreEvents));
  assert.deepEqual(coreEvents.map((event) => event.phase), ["setup", "development", "crisis", "payoff"]);

  const outcomes = coreEvents.flatMap((event) => {
    assert.deepEqual(Object.keys(event.choices), choices.map((choice) => choice.id));
    return choices.flatMap((choice) => {
      const rule = event.choices[choice.id];
      assert.ok(rule.action);
      assert.equal(rule.outcomes.length, 2);
      return rule.outcomes;
    });
  });

  assert.equal(outcomes.length, 32);
  assert.equal(new Set(outcomes.map((outcome) => outcome.id)).size, 32);
});

test("규칙 서비스는 API 설정 없이 시작 장면과 상태를 제공한다", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = () => {
    throw new Error("규칙 엔진은 fetch를 호출하면 안 된다.");
  };

  try {
    const service = createRuleStoryService();
    const initial = service.getInitialEvent();
    const engine = createGameEngine({ storyGenerator: service, seedFactory: () => "offline-seed" });
    const before = engine.getState();

    assert.equal(service.kind, "rule");
    assert.equal(service.getStatus().mode, "rule");
    assert.equal(service.getStatus().configured, true);
    assert.equal(service.getStatus().model, null);
    assert.equal(before.currentEventId, initial.id);
    assert.equal(before.seed, "offline-seed");
    assert.equal(before.currentChoices.length, 4);

    const after = await engine.applyChoice("observe");
    assert.equal(after.turn, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("아이템은 이후 사건의 조건부 결과를 연다", () => {
  const director = createRuleDirector({
    events: coreEvents,
    randomFactory: () => () => 0
  });
  const baseContext = {
    currentEventId: "sealed_supply_chamber",
    selectedChoice: { id: "positive", label: "긍정" },
    state: { turn: 1, seed: "item-test", health: 4, items: [], flags: {}, traits: {} },
    history: [],
    attempt: 1
  };

  const fallback = director.resolve(baseContext);
  const unlocked = director.resolve({
    ...baseContext,
    state: { ...baseContext.state, items: ["메아리 수정"] }
  });

  assert.equal(fallback.outcomeKey, "development_positive_unknown_survivor");
  assert.equal(unlocked.outcomeKey, "development_positive_authenticated_team");
  assert.equal(unlocked.setFlags.alliedChannelOpen, true);
});

test("4턴 사건 단계가 순서대로 진행되고 같은 선택의 결과 덱이 순환한다", async () => {
  const service = createRuleStoryService({ events: coreEvents, randomFactory: () => () => 0 });
  const engine = createGameEngine({ storyGenerator: service, seedFactory: () => "phase-seed" });

  for (const choiceId of [...SAFE_SEQUENCE, "observe"]) {
    await engine.applyChoice(choiceId);
  }

  const state = engine.getState();
  assert.deepEqual(state.history.slice(0, 4).map((entry) => entry.arcPhase), [
    "setup",
    "development",
    "crisis",
    "payoff"
  ]);
  assert.equal(state.currentEventId, "sealed_supply_chamber");
  assert.equal(state.history[0].eventId, "awakening_crossroads");
  assert.equal(state.history[4].eventId, "awakening_crossroads");
  assert.notEqual(state.history[0].outcomeKey, state.history[4].outcomeKey);
});

test("같은 시드와 선택 이력은 같은 결과를 재현한다", async () => {
  async function play() {
    const service = createRuleStoryService();
    const engine = createGameEngine({ storyGenerator: service, seedFactory: () => "repeatable-seed" });
    for (const choiceId of SAFE_SEQUENCE) await engine.applyChoice(choiceId);
    return engine.getState().history.map(({ eventId, outcomeKey, effects }) => ({ eventId, outcomeKey, effects }));
  }

  assert.deepEqual(await play(), await play());
});

test("한 게임에서 30턴을 API 없이 진행하며 최근 결과를 반복하지 않는다", async () => {
  const service = createRuleStoryService();
  const engine = createGameEngine({ storyGenerator: service, seedFactory: () => "thirty-turn-seed-1" });

  for (let turn = 0; turn < 30; turn += 1) {
    await engine.applyChoice(SAFE_SEQUENCE[turn % SAFE_SEQUENCE.length]);
  }

  const state = engine.getState();
  assert.equal(state.turn, 30);
  assert.equal(state.gameOver, false);
  assert.equal(new Set(state.history.map((entry) => entry.eventId)).size, allEvents.length);
  assert.deepEqual(state.history.slice(0, 8).map((entry) => entry.arcPhase), [
    "setup", "development", "crisis", "payoff",
    "setup", "development", "crisis", "payoff"
  ]);

  state.history.forEach((entry, index) => {
    let priorMatchIndex = -1;
    for (let priorIndex = index - 1; priorIndex >= 0; priorIndex -= 1) {
      const prior = state.history[priorIndex];
      if (prior.eventId === entry.eventId && prior.outcomeKey === entry.outcomeKey) {
        priorMatchIndex = priorIndex;
        break;
      }
    }
    if (priorMatchIndex >= 0) assert.ok(index - priorMatchIndex > 6);
  });
});
