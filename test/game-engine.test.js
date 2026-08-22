const test = require("node:test");
const assert = require("node:assert/strict");
const { choices, openingEncounter, openingStory } = require("../game/constants");
const { createGameEngine, isDuplicateEncounter } = require("../game/engine");
const {
  STORY_ENCOUNTER_SCHEMA,
  buildStoryRequest,
  createStoryService,
  validateEncounter,
  validateResolution
} = require("../game/story-service");
const { createTaskQueue } = require("../server");

const resolutionText = {
  breakthrough: ["정면으로 문을 밀어붙였다.", "문 너머의 가시에 팔을 베였다."],
  evade: ["벽을 따라 위험에서 멀어졌다.", "가시가 닿지 않는 틈으로 빠져나왔다."],
  analyze: ["문과 가시의 움직임을 비교했다.", "가시가 멈추는 주기를 확인했다."],
  instinct: ["첫 느낌을 따라 바닥의 홈을 밟았다.", "바닥이 내려가며 다른 통로가 열렸다."]
};

function resolution(choiceId, overrides = {}) {
  const [interpretedAction, result] = resolutionText[choiceId];
  return {
    choiceId,
    interpretedAction,
    result,
    outcomeKey: `${choiceId}_outcome`,
    healthDelta: choiceId === "breakthrough" ? -1 : 0,
    setFlags: {},
    ...overrides
  };
}

function encounter(overrides = {}) {
  const base = {
    eventId: "office_spike_door",
    eventType: "trap",
    hiddenRule: "문을 빠르게 밀면 가시가 튀어나온다.",
    scene: "정전된 사무실 복도에서 비상문이 떨린다. 손잡이 아래의 가시는 빠른 진동에만 반응한다.",
    resolutions: choices.map((choice) => resolution(choice.id))
  };
  return { ...base, ...overrides };
}

function sequenceGenerator(sequence) {
  const calls = [];
  return {
    calls,
    async generate(context) {
      calls.push(structuredClone(context));
      const next = sequence.shift();
      if (next instanceof Error) throw next;
      if (!next) throw new Error("No test encounter left.");
      return structuredClone(next);
    }
  };
}

test("생존 대응은 돌파, 회피, 분석, 직감으로 고정된다", () => {
  assert.deepEqual(
    choices.map(({ id, label }) => ({ id, label })),
    [
      { id: "breakthrough", label: "돌파" },
      { id: "evade", label: "회피" },
      { id: "analyze", label: "분석" },
      { id: "instinct", label: "직감" }
    ]
  );
});

test("현재 선택은 미리 준비된 결과로 판정하고 API는 다음 사건만 만든다", async () => {
  const nextEncounter = encounter({
    eventId: "subway_shadow_gate",
    eventType: "pursuit",
    scene: "지하 통로의 방화문 아래로 사람 그림자가 거꾸로 다가온다. 그림자는 비상등이 꺼질 때만 움직인다."
  });
  const generator = sequenceGenerator([nextEncounter]);
  const engine = createGameEngine({ storyGenerator: generator });

  const prepared = openingEncounter.resolutions.analyze;
  const state = await engine.applyChoice("analyze", "web");

  assert.equal(state.turn, 1);
  assert.equal(state.scene, nextEncounter.scene);
  assert.equal(state.lastAction, prepared.interpretedAction);
  assert.equal(state.lastResult, prepared.result);
  assert.equal(state.traits.analyze, 1);
  assert.equal(state.history[0].story, openingStory);
  assert.equal(state.history[0].eventId, openingEncounter.eventId);
  assert.equal(state.history[0].selectedChoice.label, "분석");
  assert.equal(generator.calls[0].history[0].result, prepared.result);
  assert.equal(Object.hasOwn(state, "activeEncounter"), false);
  assert.equal(JSON.stringify(state).includes(nextEncounter.hiddenRule), false);
});

test("두 번째 사건 생성에는 첫 턴부터의 전체 판정 이력이 들어간다", async () => {
  const second = encounter({ eventId: "second_event", scene: "두 번째 현대 미로 사건이다." });
  const third = encounter({ eventId: "third_event", scene: "세 번째 현대 미로 사건이다." });
  const generator = sequenceGenerator([second, third]);
  const engine = createGameEngine({ storyGenerator: generator });

  await engine.applyChoice("evade");
  await engine.applyChoice("instinct");

  assert.equal(generator.calls[1].history.length, 2);
  assert.equal(generator.calls[1].history[0].turn, 1);
  assert.equal(generator.calls[1].history[0].selectedChoice.label, "회피");
  assert.equal(generator.calls[1].state.turn, 2);
});

test("이미 등장한 사건을 다시 생성하면 거부하고 재시도한다", async () => {
  const duplicate = encounter({
    eventId: openingEncounter.eventId,
    scene: "문장만 바꾼 첫 사건이다."
  });
  const fresh = encounter({
    eventId: "fresh_hospital_event",
    eventType: "anomaly",
    scene: "응급실의 심전도 모니터가 당신이 움직이기 전에 먼저 반응한다."
  });
  const generator = sequenceGenerator([duplicate, fresh]);
  const engine = createGameEngine({ storyGenerator: generator, maxGenerationAttempts: 2 });

  const state = await engine.applyChoice("evade");

  assert.equal(generator.calls.length, 2);
  assert.equal(generator.calls[1].rejectedEncounters[0].eventId, openingEncounter.eventId);
  assert.equal(state.scene, fresh.scene);
});

test("현재 사건의 결과로 체력이 0이 되면 다음 사건을 생성하지 않고 종료한다", async () => {
  const lethalOpening = encounter({
    eventId: "lethal_opening",
    scene: "첫 번째 치명적인 현대 미로 사건이다.",
    resolutions: choices.map((choice) => resolution(choice.id, {
      healthDelta: choice.id === "breakthrough" ? -2 : 0
    }))
  });
  lethalOpening.resolutions[0].healthDelta = -2;
  const generator = sequenceGenerator([]);
  const engine = createGameEngine({ storyGenerator: generator, initialEncounter: lethalOpening });
  engine.getState().health = 2;

  // 두 번의 동일한 치명 판정을 위해 첫 판정 뒤 생성될 사건을 준비한다.
  const lethalNext = encounter({
    eventId: "lethal_next",
    scene: "두 번째 치명적인 현대 미로 사건이다.",
    resolutions: choices.map((choice) => resolution(choice.id, {
      healthDelta: choice.id === "breakthrough" ? -2 : 0
    }))
  });
  generator.calls.length = 0;
  generator.generate = async (context) => {
    generator.calls.push(structuredClone(context));
    return structuredClone(lethalNext);
  };

  await engine.applyChoice("breakthrough");
  const ended = await engine.applyChoice("breakthrough");

  assert.equal(ended.health, 0);
  assert.equal(ended.gameOver, true);
  assert.equal(ended.turn, 2);
  await assert.rejects(() => engine.applyChoice("evade"), { code: "GAME_OVER" });
  assert.equal(generator.calls.length, 1);
});

test("다음 사건 생성이 실패하면 현재 선택도 확정하지 않는다", async () => {
  const generator = sequenceGenerator([new Error("API unavailable")]);
  const engine = createGameEngine({ storyGenerator: generator, maxGenerationAttempts: 1 });

  await assert.rejects(() => engine.applyChoice("analyze"), { code: "STORY_GENERATION_FAILED" });
  const state = engine.getState();
  assert.equal(state.turn, 0);
  assert.equal(state.health, 4);
  assert.equal(state.history.length, 0);
});

test("사건 검증은 네 대응과 위험·생존 결과를 모두 요구한다", () => {
  assert.throws(
    () => validateEncounter(encounter({ resolutions: [resolution("breakthrough")] })),
    /exactly four/
  );
  assert.throws(
    () => validateEncounter(encounter({
      resolutions: choices.map((choice) => resolution(choice.id, { healthDelta: 0 }))
    })),
    /damaging resolution/
  );
  assert.throws(
    () => validateEncounter(encounter({
      resolutions: choices.map((choice) => resolution(choice.id, { healthDelta: -1 }))
    })),
    /non-damaging resolution/
  );
  assert.throws(
    () => validateResolution(resolution("analyze", { healthDelta: "invalid" })),
    /must be a number/
  );
});

test("direct API 요청은 선택값 없이 다음 현대 판타지 사건 계약을 전송한다", async () => {
  let sentBody;
  const generatedEncounter = encounter();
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
          return JSON.stringify(generatedEncounter);
        }
      };
    }
  });
  const context = {
    state: { turn: 1, health: 4, flags: {}, traits: {} },
    history: [],
    rejectedEncounters: [],
    variationNonce: "nonce",
    attempt: 1
  };

  const generated = await service.generate(context);

  assert.equal(generated.eventId, generatedEncounter.eventId);
  assert.deepEqual(sentBody.fixedChoices.map((choice) => choice.label), ["돌파", "회피", "분석", "직감"]);
  assert.equal(Object.hasOwn(sentBody, "selectedChoice"), false);
  assert.equal(Object.hasOwn(sentBody, "currentStory"), false);
  assert.match(sentBody.instruction, /현대 도시/);
  assert.match(sentBody.instruction, /미리 확정/);
  assert.equal(sentBody.storyFrame.pressure, "침입");
  assert.equal(Object.hasOwn(STORY_ENCOUNTER_SCHEMA.properties, "hiddenRule"), true);
});

test("OpenAI Responses API는 다음 사건 전체를 엄격한 출력 스키마로 요청한다", async () => {
  let sentHeaders;
  let sentBody;
  const generatedEncounter = encounter();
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
            output: [{
              type: "message",
              content: [{
                type: "output_text",
                text: JSON.stringify(generatedEncounter)
              }]
            }]
          });
        }
      };
    }
  });

  const generated = await service.generate({
    state: { turn: 1, health: 4, flags: {}, traits: {} },
    history: [],
    variationNonce: "nonce",
    attempt: 1
  });

  assert.equal(sentHeaders.authorization, "Bearer test-key");
  assert.equal(sentBody.model, "gpt-5.6-luna");
  assert.deepEqual(sentBody.reasoning, { effort: "low" });
  assert.equal(sentBody.text.verbosity, "low");
  assert.equal(sentBody.text.format.type, "json_schema");
  assert.equal(sentBody.text.format.strict, true);
  assert.deepEqual(sentBody.text.format.schema, STORY_ENCOUNTER_SCHEMA);
  assert.equal(sentBody.input[1].role, "user");
  assert.equal(generated.resolutions.breakthrough.healthDelta, -1);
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

test("buildStoryRequest는 판정 이력과 현재 압박 단계를 전달한다", () => {
  const request = buildStoryRequest({
    state: { turn: 8, health: 2, traits: { analyze: 4 } },
    history: [
      {
        turn: 1,
        eventId: "station_event",
        eventType: "pursuit",
        story: "지하철역에서 무언가가 쫓아왔다.",
        availableChoices: choices,
        selectedChoice: { id: "analyze", label: "분석" },
        interpretedAction: "광고판의 점멸을 살폈다.",
        result: "추격자의 이동 규칙을 알아냈다.",
        outcomeKey: "found_motion_rule",
        effects: { healthDelta: 0, setFlags: { foundRule: true } },
        healthAfter: 4,
        source: "web"
      }
    ],
    rejectedEncounters: [{ eventId: "duplicate" }],
    variationNonce: "x",
    attempt: 2
  });

  assert.equal(request.fixedChoices.length, 4);
  assert.equal(request.storyFrame.pressure, "적응 사냥");
  assert.deepEqual(request.recentEventTypes, ["pursuit"]);
  assert.equal(request.history[0].selectedChoice.label, "분석");
  assert.equal(request.history[0].eventId, "station_event");
  assert.equal(Object.hasOwn(request.history[0], "availableChoices"), false);
  assert.equal(Object.hasOwn(request.history[0], "source"), false);
  assert.equal(request.rejectedEncounters[0].eventId, "duplicate");
});

test("중복 사건 판정은 eventId와 장면을 비교한다", () => {
  const history = [{ eventId: "same_event", story: "같은 장면" }];
  assert.equal(isDuplicateEncounter(encounter({ eventId: "same_event" }), history), true);
  assert.equal(isDuplicateEncounter(encounter({ eventId: "new", scene: "같은 장면" }), history), true);
  assert.equal(isDuplicateEncounter(encounter({ eventId: "new", scene: "새 장면" }), history), false);
});
