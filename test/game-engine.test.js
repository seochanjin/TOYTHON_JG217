const test = require("node:test");
const assert = require("node:assert/strict");
const { choices, openingChoices, openingStory } = require("../game/constants");
const { createGameEngine, hasMaterialStateChange } = require("../game/engine");
const { validateOutcome } = require("../game/outcome");
const {
  STORY_OUTCOME_SCHEMA,
  buildStoryRequest,
  createStoryService
} = require("../game/story-service");
const { createTaskQueue } = require("../server");

function outcome(overrides = {}) {
  return {
    result: "선택 결과로 새로운 흔적을 발견했다.",
    nextStory: "앞쪽의 닫힌 문에서 규칙적인 두드림이 들린다.",
    nextChoices: choiceActions(),
    outcomeKey: "found_new_trace",
    healthDelta: 0,
    addItems: [],
    removeItems: [],
    setFlags: { foundTrace: true },
    ...overrides
  };
}

function choiceActions(overrides = {}) {
  return {
    positive: "문 가까이 다가가 안쪽의 존재에게 말을 건다.",
    negative: "문에서 물러나 돌조각을 들고 공격에 대비한다.",
    observe: "문 옆에 몸을 숨기고 두드리는 간격과 주변 흔적을 살핀다.",
    instinct: "직감이 가리키는 벽돌을 망설이지 않고 눌러 본다.",
    ...overrides
  };
}

function sequenceGenerator(sequence) {
  const calls = [];
  return {
    calls,
    async generate(context) {
      calls.push(structuredClone(context));
      const next = sequence.shift();
      if (next instanceof Error) throw next;
      if (!next) throw new Error("No test outcome left.");
      return structuredClone(next);
    }
  };
}

test("선택지는 긍정, 부정, 관찰, 직감으로 고정된다", () => {
  assert.deepEqual(
    choices.map(({ id, label }) => ({ id, label })),
    [
      { id: "positive", label: "긍정" },
      { id: "negative", label: "부정" },
      { id: "observe", label: "관찰" },
      { id: "instinct", label: "직감" }
    ]
  );
  assert.equal(openingChoices.length, 4);
  assert.equal(new Set(openingChoices.map((choice) => choice.action)).size, 4);
});

test("API 결과를 상태와 전체 턴 이력에 적용한다", async () => {
  const generator = sequenceGenerator([
    outcome({
      result: "구조 요청을 따라가 보니 쓰러진 생존자였고 그 아래에서 메아리 수정을 발견했다.",
      nextStory: "메아리 수정에서 방금 지나온 통로 너머의 구조 요청이 들린다.",
      outcomeKey: "corpse_hides_rescue_terminal",
      addItems: ["메아리 수정"],
      setFlags: { foundCorpse: true }
    })
  ]);
  const engine = createGameEngine({ storyGenerator: generator });

  const state = await engine.applyChoice("positive", "web");

  assert.equal(state.turn, 1);
  assert.equal(state.scene, "메아리 수정에서 방금 지나온 통로 너머의 구조 요청이 들린다.");
  assert.deepEqual(state.items, ["메아리 수정"]);
  assert.equal(state.flags.foundCorpse, true);
  assert.equal(state.traits.positive, 1);
  assert.equal(state.history.length, 1);
  assert.equal(state.history[0].story, openingStory);
  assert.deepEqual(
    state.history[0].availableChoices.map((choice) => choice.label),
    ["긍정", "부정", "관찰", "직감"]
  );
  assert.equal(state.history[0].selectedChoice.label, "긍정");
  assert.equal(state.history[0].selectedChoice.action, openingChoices[0].action);
  assert.equal(generator.calls[0].selectedChoice.action, openingChoices[0].action);
  assert.equal(state.currentChoices[0].action, choiceActions().positive);
  assert.equal(generator.calls[0].history.length, 0);
});

test("두 번째 턴 API 요청에는 첫 턴부터의 전체 이력이 들어간다", async () => {
  const generator = sequenceGenerator([
    outcome(),
    outcome({
      result: "문을 두드리자 안쪽에서 열쇠가 밀려 나왔다.",
      nextStory: "열쇠를 집는 순간 뒤쪽 통로가 닫힌다.",
      outcomeKey: "knock_returns_key",
      addItems: ["작은 열쇠"],
      setFlags: {}
    })
  ]);
  const engine = createGameEngine({ storyGenerator: generator });

  await engine.applyChoice("observe");
  await engine.applyChoice("negative");

  assert.equal(generator.calls[1].history.length, 1);
  assert.equal(generator.calls[1].history[0].turn, 1);
  assert.equal(generator.calls[1].history[0].selectedChoice.label, "관찰");
  assert.equal(generator.calls[1].state.turn, 1);
});

test("동일 이벤트와 동일 선택의 중복 결과는 거부하고 다시 생성한다", async () => {
  const first = outcome({
    nextStory: openingStory,
    outcomeKey: "received_map",
    result: "낯선 사람에게서 지도를 받았다.",
    addItems: ["지도"],
    setFlags: {}
  });
  const different = outcome({
    nextStory: "피 냄새를 맡은 짐승들이 복도로 몰려온다.",
    outcomeKey: "hidden_ambush",
    result: "도움을 주려 다가가자 숨어 있던 적이 기습했다.",
    healthDelta: -1,
    addItems: [],
    setFlags: { ambushed: true }
  });
  const generator = sequenceGenerator([first, first, different]);
  const engine = createGameEngine({ storyGenerator: generator, maxGenerationAttempts: 3 });

  await engine.applyChoice("positive");
  const state = await engine.applyChoice("positive");

  assert.equal(generator.calls.length, 3);
  assert.equal(generator.calls[1].previousResults[0].outcomeKey, "received_map");
  assert.equal(generator.calls[2].previousResults.length, 2);
  assert.equal(state.history[1].outcomeKey, "hidden_ambush");
  assert.equal(state.health, 3);
});

test("체력이 0이 되면 종료되고 추가 선택은 처리하지 않는다", async () => {
  const generator = sequenceGenerator([
    outcome({ outcomeKey: "first_hit", healthDelta: -2, setFlags: {} }),
    outcome({ outcomeKey: "second_hit", healthDelta: -2, setFlags: {} })
  ]);
  const engine = createGameEngine({ storyGenerator: generator });

  await engine.applyChoice("instinct");
  const ended = await engine.applyChoice("negative");

  assert.equal(ended.health, 0);
  assert.equal(ended.gameOver, true);
  assert.equal(ended.turn, 2);
  await assert.rejects(() => engine.applyChoice("positive"), { code: "GAME_OVER" });
  assert.equal(generator.calls.length, 2);
});

test("스토리 생성이 실패하면 턴과 상태를 변경하지 않는다", async () => {
  const generator = sequenceGenerator([new Error("API unavailable")]);
  const engine = createGameEngine({ storyGenerator: generator, maxGenerationAttempts: 1 });

  await assert.rejects(() => engine.applyChoice("observe"), { code: "STORY_GENERATION_FAILED" });
  const state = engine.getState();
  assert.equal(state.turn, 0);
  assert.equal(state.health, 4);
  assert.equal(state.history.length, 0);
});

test("현재 상태에 실질적인 변화가 없는 결과는 거부한다", () => {
  const state = {
    health: 4,
    maxHealth: 4,
    items: ["지도"],
    flags: { foundMap: true }
  };
  assert.equal(
    hasMaterialStateChange(
      outcome({ addItems: ["지도"], setFlags: { foundMap: true } }),
      state
    ),
    false
  );
});

test("잘못된 healthDelta와 상태 변화 없는 API 응답을 검증 단계에서 거부한다", () => {
  assert.throws(() => validateOutcome(outcome({ healthDelta: "invalid" })), /must be a number/);
  assert.throws(
    () => validateOutcome(outcome({ healthDelta: 0, addItems: [], removeItems: [], setFlags: {} })),
    /must change health, items, or flags/
  );
  assert.throws(() => validateOutcome(outcome({ nextChoices: {} })), /nextChoices.positive/);
  assert.throws(
    () => validateOutcome(outcome({
      nextChoices: choiceActions({ negative: choiceActions().positive })
    })),
    /four distinct actions/
  );
});

test("direct API 요청은 전체 스토리 계약을 전송하고 결과를 검증한다", async () => {
  let sentBody;
  const service = createStoryService({
    apiUrl: "https://story.invalid/generate",
    apiKey: "test-key",
    apiModel: "story-model",
    fetchImpl: async (_url, options) => {
      sentBody = JSON.parse(options.body);
      return {
        ok: true,
        status: 200,
        async text() {
          return JSON.stringify(outcome());
        }
      };
    }
  });
  const context = {
    currentStory: openingStory,
    selectedChoice: { id: "positive", label: "긍정" },
    currentChoices: openingChoices,
    state: { turn: 0, health: 4, items: [], flags: {}, traits: {} },
    history: [],
    previousResults: [],
    variationNonce: "nonce",
    attempt: 1
  };

  const generated = await service.generate(context);

  assert.equal(generated.outcomeKey, "found_new_trace");
  assert.equal(sentBody.currentStory, openingStory);
  assert.equal(sentBody.selectedChoice.label, "긍정");
  assert.equal(sentBody.currentChoices[0].action, openingChoices[0].action);
  assert.deepEqual(sentBody.fixedChoices.map((choice) => choice.label), ["긍정", "부정", "관찰", "직감"]);
  assert.match(sentBody.instruction, /전체 이력/);
  assert.match(sentBody.instruction, /판타지 미궁/);
  assert.match(sentBody.instruction, /특정 작품/);
  assert.match(sentBody.instruction, /selectedChoice\.action/);
  assert.match(sentBody.instruction, /nextChoices/);
  assert.match(sentBody.instruction, /명령·거절·위협/);
  assert.equal(sentBody.storyFrame.arcPhase, "발단");
});

test("OpenAI Responses API는 Luna 스탠다드의 저지연 설정과 엄격한 출력 스키마를 사용한다", async () => {
  let sentHeaders;
  let sentBody;
  const service = createStoryService({
    apiUrl: "https://api.openai.com/v1/responses",
    apiKey: "test-key",
    apiModel: "gpt-5.6-luna",
    apiStyle: "openai-responses",
    serviceTier: "default",
    reasoningEffort: "low",
    textVerbosity: "low",
    fetchImpl: async (_url, options) => {
      sentHeaders = options.headers;
      sentBody = JSON.parse(options.body);
      return {
        ok: true,
        status: 200,
        async text() {
          return JSON.stringify({
            status: "completed",
            service_tier: "default",
            output: [
              {
                type: "message",
                content: [
                  {
                    type: "output_text",
                    text: JSON.stringify(
                      outcome({ setFlags: [{ key: "foundTrace", value: "true" }] })
                    )
                  }
                ]
              }
            ]
          });
        }
      };
    }
  });
  const context = {
    currentStory: openingStory,
    selectedChoice: { id: "positive", label: "긍정" },
    currentChoices: openingChoices,
    state: { turn: 0, health: 4, items: [], flags: {}, traits: {} },
    history: [],
    previousResults: [],
    variationNonce: "nonce",
    attempt: 1
  };

  const generated = await service.generate(context);

  assert.equal(sentHeaders.authorization, "Bearer test-key");
  assert.equal(sentBody.model, "gpt-5.6-luna");
  assert.equal(sentBody.service_tier, "default");
  assert.deepEqual(sentBody.reasoning, { effort: "low" });
  assert.equal(sentBody.text.verbosity, "low");
  assert.equal(sentBody.text.format.type, "json_schema");
  assert.equal(sentBody.text.format.strict, true);
  assert.deepEqual(sentBody.text.format.schema, STORY_OUTCOME_SCHEMA);
  assert.equal(sentBody.input[1].role, "user");
  assert.deepEqual(generated.setFlags, { foundTrace: "true" });
  assert.equal(generated.nextChoices[2].action, choiceActions().observe);
});

test("OpenAI Responses API는 키가 없으면 설정 오류를 명확히 표시한다", async () => {
  const service = createStoryService({
    apiUrl: "https://api.openai.com/v1/responses",
    apiKey: "",
    apiModel: "gpt-5.6-luna",
    apiStyle: "openai-responses"
  });

  assert.equal(service.getStatus().configured, false);
  assert.match(service.getStatus().status, /OPENAI_API_KEY is missing/);
  await assert.rejects(() => service.generate({}), /OPENAI_API_KEY is missing/);
});

test("입력 작업 큐는 동시에 들어온 턴을 순서대로 처리한다", async () => {
  const enqueue = createTaskQueue();
  const order = [];
  let releaseFirst;
  const gate = new Promise((resolve) => {
    releaseFirst = resolve;
  });

  const first = enqueue(async () => {
    order.push("first-start");
    await gate;
    order.push("first-end");
  });
  const second = enqueue(async () => {
    order.push("second");
  });

  await Promise.resolve();
  assert.deepEqual(order, ["first-start"]);
  releaseFirst();
  await Promise.all([first, second]);
  assert.deepEqual(order, ["first-start", "first-end", "second"]);
});

test("buildStoryRequest는 전체 이력을 간결하게 유지하고 사건 단계를 지정한다", () => {
  const request = buildStoryRequest({
    currentStory: "상황",
    selectedChoice: { id: "instinct", label: "직감" },
    currentChoices: openingChoices,
    state: { turn: 3 },
    history: [
      {
        turn: 1,
        story: "잠긴 석문 앞에 도착했다.",
        availableChoices: openingChoices,
        selectedChoice: { id: "observe", label: "관찰", action: openingChoices[2].action },
        result: "마력 결정 파편을 발견했다.",
        nextStory: "마력 결정 파편이 빛난다.",
        outcomeKey: "found_magic_stone",
        effects: { healthDelta: 0, addItems: ["마력 결정 파편"], removeItems: [], setFlags: {} },
        healthAfter: 4,
        source: "web"
      }
    ],
    previousResults: [],
    variationNonce: "x",
    attempt: 1
  });
  assert.equal(request.currentStory, "상황");
  assert.equal(request.fixedChoices.length, 4);
  assert.equal(request.storyFrame.arcPhase, "회수");
  assert.equal(request.history.length, 1);
  assert.equal(request.history[0].selectedChoice.label, "관찰");
  assert.equal(request.currentChoices[3].action, openingChoices[3].action);
  assert.equal(request.history[0].availableChoices.length, 4);
  assert.equal(request.history[0].availableChoices[2].action, openingChoices[2].action);
  assert.equal(Object.hasOwn(request.history[0], "source"), false);
});
