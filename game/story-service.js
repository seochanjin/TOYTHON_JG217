const { choices } = require("./constants");

const EVENT_TYPES = Object.freeze([
  "trap",
  "pursuit",
  "survivor",
  "anomaly",
  "resource",
  "maze_intervention"
]);

const GAME_MASTER_INSTRUCTIONS = `
# 역할
당신은 현대 도시 위에 겹쳐진 초자연적 미로의 생존 게임 마스터다. 플레이어가 선택한 뒤 결과를 꾸며내는 소설가가 아니라, 다음 사건의 진실과 네 대응의 결과를 미리 확정하는 공정한 판정자다.

# 세계
- 배경은 재난 직후의 현대 도시다. 지하철역, 아파트, 편의점, 사무실, 병원, 학교, 지하 주차장, 육교 같은 익숙한 공간이 하나의 거대한 미로로 접혀 있다.
- 전광판, 재난문자, CCTV, 엘리베이터, 자동문 같은 현대 사물에 룬, 괴이, 저주, 마력 규칙이 침투한다. 특정 기존 작품의 인물·고유명사·설정을 가져오지 않는다.
- 미로는 의지를 가진 적대자다. 플레이어를 관찰하고 습관을 학습하며 죽이려 하지만, 자신이 만든 규칙과 장면에 드러낸 단서는 지킨다.
- 플레이어는 선택받은 영웅이나 소설 속 주인공이 아니다. 갑작스러운 재난에 휘말린 평범한 당사자이며 목적은 미로 안에서 한 턴이라도 더 살아남는 것이다.

# 사건 선행 확정
- 이번 응답에서 다음 scene, hiddenRule, 그리고 돌파·회피·분석·직감의 네 resolutions를 모두 만든다. 이 결과표는 플레이어가 다음 버튼을 누르기 전에 서버에 저장된다.
- hiddenRule은 이 사건에서 실제로 작동하는 위험의 원리다. 네 결과는 모두 같은 hiddenRule과 scene의 물리적 조건에서 파생되어야 한다.
- scene에는 플레이어가 hiddenRule을 추측할 수 있는 감각적 단서 하나 이상을 반드시 노출한다. 정답을 직접 말하거나 네 행동을 목록처럼 제시하지 않는다.
- 적어도 한 대응은 피해를 입고, 적어도 한 대응은 피해 없이 살아남아야 한다. 어떤 대응도 항상 정답이 아니며 최근 history에서 같은 버튼만 계속 안전하거나 계속 위험한 패턴을 반복하지 않는다.
- result는 선택 뒤 즉시 일어난 사실이다. 선택을 확인한 뒤 새로운 배후 설정을 붙여 판정을 뒤집지 않는다.

# 네 대응
- 돌파: 위험을 감수하고 위협이나 장애물을 향해 정면으로 움직인다.
- 회피: 대상과 거리를 벌리고 노출을 줄이며 안전한 틈을 찾는다.
- 분석: 당장 움직이지 않고 시간과 위험을 감수해 규칙·패턴·단서를 확인한다.
- 직감: 충분히 검증하지 않고 첫 감각이 가리키는 행동을 즉시 실행한다.
- interpretedAction은 각 대응이 scene에서 무엇을 했는지 구체적이고 관찰 가능한 한 문장으로 쓴다. 플레이어의 감정, 기억, 대사, 숨은 목적은 만들지 않는다.
- 네 행동은 서로 실질적으로 달라야 하며, scene에 없는 특별한 능력이나 소지품을 사용하지 않는다.

# 연속성과 압박
- history의 마지막 result에서 공간과 원인을 이어 다음 scene을 만든다. 이동했다면 통로와 도착 과정이 scene에서 이해되어야 한다.
- 한 사건에는 즉시 판단해야 할 위협 하나와 단서 하나에 집중한다. 새 장소·인물·괴이·핵심 규칙을 한꺼번에 늘어놓지 않는다.
- 미로는 플레이어의 반복된 대응 성향(state.traits)을 가끔 역이용할 수 있지만, 함정의 단서는 선택 전에 공정하게 보여준다.
- flags는 이미 일어난 사실이다. 해결된 위협을 설명 없이 되살리거나 기존 사실과 모순되는 장면을 만들지 않는다.
- 턴이 쌓일수록 미로가 더 직접적으로 플레이어를 추적하고 공간을 조작하게 하되, 매 턴 세계관 설명이나 거대한 반전을 추가하지 않는다.
- 인벤토리 시스템은 없다. 음식·약·도구는 발견한 장면에서 즉시 사용하거나 환경 요소로만 다룬다.

# 문체와 상태
- scene은 2~3문장으로 쓴다. 익숙한 현대 공간, 당장 닥친 위험, 판단에 필요한 이상 징후가 선명해야 한다.
- interpretedAction은 1문장, result는 1~2문장으로 짧고 물리적으로 쓴다. 모호한 예언, 장황한 독백, 메타 설명을 피한다.
- healthDelta는 -2부터 1 사이다. 피해나 즉시 회복이 result에 명시된 경우에만 사용한다.
- setFlags는 이후 사건에서 다시 쓸 가치가 있는 사실만 기록한다. 변화가 없다면 빈 배열로 둔다.
- 전체 미로 탈출이나 최종 승리 엔딩은 만들지 않는다. 체력 0과 게임 종료는 서버가 판정한다.
`.trim();

const STORY_INSTRUCTIONS = `${GAME_MASTER_INSTRUCTIONS}

반드시 아래 필드를 모두 가진 JSON 객체 하나만 반환하고 다른 텍스트는 쓰지 않는다.
- eventId: 사건을 구별하는 짧고 고유한 영문 키
- eventType: trap, pursuit, survivor, anomaly, resource, maze_intervention 중 하나
- hiddenRule: 네 결과를 결정하는 사건의 실제 규칙
- scene: 다음 버튼을 누르기 전에 플레이어에게 보여 줄 상황
- resolutions: 네 대응의 사전 확정 결과 배열
  - choiceId: breakthrough, evade, analyze, instinct 중 하나
  - interpretedAction: 해당 대응의 구체 행동
  - result: 그 행동 때문에 즉시 벌어진 결과
  - outcomeKey: 결과를 구별하는 짧고 고유한 영문 키
  - healthDelta: -2부터 1 사이의 정수
  - setFlags: 변경할 플래그 객체`;

const OPENAI_STORY_INSTRUCTIONS = `${GAME_MASTER_INSTRUCTIONS}

구조화 출력 스키마의 모든 필드를 의미에 맞게 채운다. resolutions에는 네 choiceId를 정확히 한 번씩 넣는다. setFlags의 key와 value는 이후 턴에서 의미를 분명히 해석할 수 있는 짧은 문자열로 작성한다.`;

const STORY_ENCOUNTER_SCHEMA = {
  type: "object",
  properties: {
    eventId: { type: "string" },
    eventType: { type: "string", enum: EVENT_TYPES },
    hiddenRule: { type: "string" },
    scene: { type: "string" },
    resolutions: {
      type: "array",
      minItems: 4,
      maxItems: 4,
      items: {
        type: "object",
        properties: {
          choiceId: { type: "string", enum: choices.map((choice) => choice.id) },
          interpretedAction: { type: "string" },
          result: { type: "string" },
          outcomeKey: { type: "string" },
          healthDelta: { type: "integer", minimum: -2, maximum: 1 },
          setFlags: {
            type: "array",
            items: {
              type: "object",
              properties: {
                key: { type: "string" },
                value: { type: "string" }
              },
              required: ["key", "value"],
              additionalProperties: false
            }
          }
        },
        required: [
          "choiceId",
          "interpretedAction",
          "result",
          "outcomeKey",
          "healthDelta",
          "setFlags"
        ],
        additionalProperties: false
      }
    }
  },
  required: ["eventId", "eventType", "hiddenRule", "scene", "resolutions"],
  additionalProperties: false
};

function createStoryService(options = {}) {
  const apiUrl = options.apiUrl ?? process.env.STORY_API_URL ?? "";
  const apiKey =
    options.apiKey ?? process.env.STORY_API_KEY ?? process.env.OPENAI_API_KEY ?? "";
  const apiModel = options.apiModel ?? process.env.STORY_API_MODEL ?? "";
  const apiStyle = options.apiStyle ?? process.env.STORY_API_STYLE ?? "direct";
  const serviceTier = options.serviceTier ?? process.env.STORY_API_SERVICE_TIER ?? "default";
  const reasoningEffort =
    options.reasoningEffort ?? process.env.STORY_API_REASONING_EFFORT ?? "medium";
  const textVerbosity = options.textVerbosity ?? process.env.STORY_API_TEXT_VERBOSITY ?? "medium";
  const maxOutputTokens = toPositiveInteger(
    options.maxOutputTokens ?? process.env.STORY_API_MAX_OUTPUT_TOKENS,
    2400
  );
  const timeoutMs = toPositiveInteger(
    options.timeoutMs ?? process.env.STORY_API_TIMEOUT_MS,
    20_000
  );
  const temperature = clamp(
    finiteNumber(options.temperature ?? process.env.STORY_API_TEMPERATURE, 1.1),
    0,
    2
  );
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const random = options.random ?? Math.random;
  const configurationError = getConfigurationError({ apiUrl, apiKey, apiModel, apiStyle });
  let lastError = null;
  let lastGeneratedAt = null;
  let lastLatencyMs = null;

  async function generate(context) {
    const startedAt = Date.now();
    try {
      if (configurationError) throw new Error(configurationError);
      const encounter = apiUrl
        ? await requestRemoteStory({
            apiUrl,
            apiKey,
            apiModel,
            apiStyle,
            serviceTier,
            reasoningEffort,
            textVerbosity,
            maxOutputTokens,
            timeoutMs,
            temperature,
            fetchImpl,
            context
          })
        : createLocalEncounter(context, random);

      lastError = null;
      lastGeneratedAt = new Date().toISOString();
      lastLatencyMs = Date.now() - startedAt;
      return validateEncounter(encounter);
    } catch (error) {
      lastError = error.message;
      lastLatencyMs = Date.now() - startedAt;
      throw error;
    }
  }

  function getStatus() {
    return {
      mode: apiUrl ? "remote" : "local",
      configured: Boolean(apiUrl) && !configurationError,
      model: apiModel || null,
      serviceTier: apiUrl ? serviceTier : null,
      reasoningEffort: apiUrl ? reasoningEffort : null,
      textVerbosity: apiUrl ? textVerbosity : null,
      status: lastError
        ? `error: ${lastError}`
        : configurationError
          ? `configuration error: ${configurationError}`
          : apiUrl
            ? "ready"
            : "local test generator",
      lastGeneratedAt,
      lastLatencyMs
    };
  }

  return { generate, getStatus };
}

async function requestRemoteStory({
  apiUrl,
  apiKey,
  apiModel,
  apiStyle,
  serviceTier,
  reasoningEffort,
  textVerbosity,
  maxOutputTokens,
  timeoutMs,
  temperature,
  fetchImpl,
  context
}) {
  if (typeof fetchImpl !== "function") {
    throw new Error("This Node runtime does not provide fetch().");
  }

  const payload = buildStoryRequest(context, apiModel);
  const headers = { "content-type": "application/json" };
  if (apiKey) headers.authorization = `Bearer ${apiKey}`;

  let body;
  if (apiStyle === "openai-responses") {
    if (!apiModel) throw new Error("STORY_API_MODEL is required for openai-responses mode.");
    const { instruction: _instruction, ...storyContext } = payload;
    body = {
      model: apiModel,
      service_tier: serviceTier,
      reasoning: { effort: reasoningEffort },
      input: [
        { role: "system", content: OPENAI_STORY_INSTRUCTIONS },
        { role: "user", content: JSON.stringify(storyContext) }
      ],
      text: {
        verbosity: textVerbosity,
        format: {
          type: "json_schema",
          name: "maze_encounter",
          strict: true,
          schema: STORY_ENCOUNTER_SCHEMA
        }
      },
      max_output_tokens: maxOutputTokens
    };
  } else if (apiStyle === "openai-compatible") {
    if (!apiModel) throw new Error("STORY_API_MODEL is required for openai-compatible mode.");
    body = {
      model: apiModel,
      temperature,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: STORY_INSTRUCTIONS },
        { role: "user", content: JSON.stringify(payload) }
      ]
    };
  } else if (apiStyle === "direct") {
    body = payload;
  } else {
    throw new Error(`Unsupported STORY_API_STYLE: ${apiStyle}`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetchImpl(apiUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal
    });
  } catch (error) {
    if (error.name === "AbortError") throw new Error(`Story API timed out after ${timeoutMs}ms.`);
    throw new Error(`Story API request failed: ${error.message}`);
  } finally {
    clearTimeout(timer);
  }

  const responseText = await response.text();
  if (!response.ok) {
    throw new Error(`Story API returned HTTP ${response.status}: ${responseText.slice(0, 200)}`);
  }

  let data;
  try {
    data = JSON.parse(responseText);
  } catch (error) {
    throw new Error("Story API response was not valid JSON.");
  }

  if (apiStyle === "openai-responses") return parseOpenAIResponse(data);

  if (apiStyle === "openai-compatible") {
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      throw new Error("Story API response did not contain message content.");
    }
    return parseJsonContent(content);
  }

  return data.encounter ?? data;
}

function parseOpenAIResponse(data) {
  if (data?.status === "incomplete") {
    const reason = data.incomplete_details?.reason || "unknown reason";
    throw new Error(`OpenAI response was incomplete: ${reason}`);
  }

  for (const output of data?.output ?? []) {
    if (output.type !== "message") continue;
    for (const content of output.content ?? []) {
      if (content.type === "refusal") {
        throw new Error(`OpenAI refused the story request: ${content.refusal || "unknown reason"}`);
      }
      if (content.type === "output_text" && typeof content.text === "string") {
        return parseJsonContent(content.text);
      }
    }
  }

  throw new Error("OpenAI response did not contain output_text.");
}

function buildStoryRequest(context, apiModel = "") {
  return {
    model: apiModel || undefined,
    instruction: STORY_INSTRUCTIONS,
    storyFrame: storyFrameForState(context.state, context.history),
    fixedChoices: choices.map(({ id, label, tone }) => ({ id, label, meaning: tone })),
    state: context.state,
    history: compactHistory(context.history),
    recentEventTypes: recentEventTypes(context.history),
    rejectedEncounters: context.rejectedEncounters ?? [],
    variationNonce: context.variationNonce,
    attempt: context.attempt
  };
}

function storyFrameForState(state = {}, history = []) {
  const turn = Number.isInteger(Number(state.turn)) ? Number(state.turn) : 0;
  const health = Number.isFinite(Number(state.health)) ? Number(state.health) : 4;
  let pressure = "침입";
  let direction = "현대 공간이 미로로 변했다는 사실을 행동 가능한 위협으로 보여준다.";

  if (health <= 1) {
    pressure = "처형";
    direction = "미로가 부상한 플레이어를 직접 사냥한다. 단서는 짧지만 살아남을 길은 남긴다.";
  } else if (turn >= 7) {
    pressure = "적응 사냥";
    direction = "미로가 누적된 선택 습관과 flags를 이용해 익숙한 대응을 흔든다.";
  } else if (turn >= 3) {
    pressure = "압박";
    direction = "이전 결과를 이용해 추격이나 공간 변형을 더 직접적으로 만든다.";
  }

  return {
    genre: "현대 도시 판타지 생존",
    worldRule: "도시 전체가 규칙을 가진 적대적 미로로 접혔고, 미로는 플레이어를 죽이려 한다.",
    pressure,
    direction,
    eventPalette: EVENT_TYPES,
    avoidRecentTypes: recentEventTypes(history)
  };
}

function recentEventTypes(history) {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-2)
    .map((entry) => entry.eventType)
    .filter(Boolean);
}

function compactHistory(history) {
  if (!Array.isArray(history)) return [];
  return history.map((entry) => ({
    turn: entry.turn,
    eventId: entry.eventId,
    eventType: entry.eventType,
    story: entry.story,
    selectedChoice: entry.selectedChoice,
    interpretedAction: entry.interpretedAction,
    result: entry.result,
    outcomeKey: entry.outcomeKey,
    effects: entry.effects,
    healthAfter: entry.healthAfter
  }));
}

function parseJsonContent(content) {
  const trimmed = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(trimmed);
  } catch (error) {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error("Story API message content was not valid JSON.");
  }
}

function validateEncounter(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Story encounter must be a JSON object.");
  }

  const eventId = cleanRequiredText(input.eventId, "eventId", 100);
  const eventType = cleanRequiredText(input.eventType, "eventType", 40);
  if (!EVENT_TYPES.includes(eventType)) {
    throw new Error(`Unsupported story eventType: ${eventType}`);
  }
  const hiddenRule = cleanRequiredText(input.hiddenRule, "hiddenRule", 500);
  const scene = cleanRequiredText(input.scene, "scene", 1000);
  const rawResolutions = Array.isArray(input.resolutions)
    ? input.resolutions
    : Object.values(input.resolutions ?? {});

  if (rawResolutions.length !== choices.length) {
    throw new Error("Story encounter must provide exactly four resolutions.");
  }

  const resolutions = {};
  const outcomeKeys = new Set();
  const results = new Set();
  rawResolutions.forEach((rawResolution) => {
    const resolution = validateResolution(rawResolution);
    if (!choices.some((choice) => choice.id === resolution.choiceId)) {
      throw new Error(`Unknown resolution choiceId: ${resolution.choiceId}`);
    }
    if (resolutions[resolution.choiceId]) {
      throw new Error(`Duplicate resolution choiceId: ${resolution.choiceId}`);
    }
    if (outcomeKeys.has(normalizeText(resolution.outcomeKey))) {
      throw new Error("Story encounter outcomeKey values must be unique.");
    }
    if (results.has(normalizeText(resolution.result))) {
      throw new Error("Story encounter results must be meaningfully different.");
    }
    resolutions[resolution.choiceId] = resolution;
    outcomeKeys.add(normalizeText(resolution.outcomeKey));
    results.add(normalizeText(resolution.result));
  });

  const missingChoice = choices.find((choice) => !resolutions[choice.id]);
  if (missingChoice) {
    throw new Error(`Story encounter is missing the ${missingChoice.id} resolution.`);
  }

  const healthDeltas = Object.values(resolutions).map((resolution) => resolution.healthDelta);
  if (!healthDeltas.some((delta) => delta < 0)) {
    throw new Error("Story encounter must include at least one damaging resolution.");
  }
  if (!healthDeltas.some((delta) => delta >= 0)) {
    throw new Error("Story encounter must include at least one non-damaging resolution.");
  }

  return { eventId, eventType, hiddenRule, scene, resolutions };
}

function validateResolution(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Story resolution must be a JSON object.");
  }

  const choiceId = cleanRequiredText(input.choiceId, "choiceId", 40);
  const interpretedAction = cleanRequiredText(input.interpretedAction, "interpretedAction", 300);
  const result = cleanRequiredText(input.result, "result", 700);
  const outcomeKey = cleanRequiredText(input.outcomeKey, "outcomeKey", 100);
  const rawHealthDelta = Number(input.healthDelta ?? 0);
  if (!Number.isFinite(rawHealthDelta)) {
    throw new Error("Story resolution healthDelta must be a number.");
  }
  const healthDelta = Math.trunc(rawHealthDelta);
  if (healthDelta < -2 || healthDelta > 1) {
    throw new Error("Story resolution healthDelta must be between -2 and 1.");
  }

  return {
    choiceId,
    interpretedAction,
    result,
    outcomeKey,
    healthDelta,
    setFlags: cleanFlags(input.setFlags)
  };
}

function createLocalEncounter(context, random) {
  const usedIds = new Set((context.history ?? []).map((entry) => entry.eventId));
  const available = localEncounters.filter((encounter) => !usedIds.has(encounter.eventId));
  const pool = available.length > 0 ? available : localEncounters;
  const picked = pool[Math.floor(random() * pool.length)] ?? pool[0];
  return structuredClone(picked);
}

const localEncounters = [
  {
    eventId: "convenience_store_checkout",
    eventType: "resource",
    hiddenRule: "무인 계산대의 스캐너 빛을 통과한 생물만 점원 마네킹의 표적이 된다.",
    scene: "철제 통로 끝은 불이 켜진 지하 편의점으로 이어진다. 계산대 뒤의 점원 마네킹은 고개를 숙인 채 있지만, 무인 계산대의 붉은 스캐너가 바닥을 좌우로 훑을 때마다 목이 조금씩 당신 쪽으로 돌아온다. 출입문에는 '결제되지 않은 생물은 나갈 수 없습니다'라는 안내가 붙어 있다.",
    resolutions: [
      {
        choiceId: "breakthrough",
        interpretedAction: "당신은 붉은 스캐너를 뛰어넘어 출입문을 어깨로 밀어붙였다.",
        result: "발끝이 스캐너 빛에 걸리자 마네킹이 계산대를 넘어 달려들었다. 출입문은 열렸지만 플라스틱 손가락이 옆구리를 깊게 긁었다.",
        outcomeKey: "scanner_marks_runner",
        healthDelta: -1,
        setFlags: { mannequinPursuit: "계산대 마네킹이 플레이어를 표적으로 인식했다" }
      },
      {
        choiceId: "evade",
        interpretedAction: "당신은 진열대 아래로 몸을 낮추고 스캐너 빛이 반대편을 향할 때 출입문까지 기어갔다.",
        result: "스캐너는 당신을 지나쳤고 마네킹의 목도 멈췄다. 출입문은 잠금음 없이 조용히 열렸다.",
        outcomeKey: "crawl_under_scanner",
        healthDelta: 0,
        setFlags: {}
      },
      {
        choiceId: "analyze",
        interpretedAction: "당신은 진열대의 생수병 하나를 스캐너 빛 안으로 굴려 반응을 확인했다.",
        result: "스캐너는 생수병에 가격을 띄웠지만 마네킹은 움직이지 않았다. 빛이 생물의 움직임에만 반응한다는 사실이 드러났다.",
        outcomeKey: "test_reveals_living_target",
        healthDelta: 0,
        setFlags: { scannerRuleKnown: "붉은 계산대 빛은 움직이는 생물을 표적으로 삼는다" }
      },
      {
        choiceId: "instinct",
        interpretedAction: "당신은 가장 밝게 깜빡이는 냉장고 문을 열고 그 안으로 몸을 밀어 넣었다.",
        result: "냉장고 뒤판이 엘리베이터처럼 내려가며 편의점을 벗어났다. 급강하 충격에 무릎을 부딪혔지만 마네킹의 시야에서는 사라졌다.",
        outcomeKey: "freezer_lift_drop",
        healthDelta: -1,
        setFlags: { descendedByFreezer: "편의점 냉장고 뒤의 승강 통로로 내려왔다" }
      }
    ]
  },
  {
    eventId: "apartment_elevator_countdown",
    eventType: "trap",
    hiddenRule: "엘리베이터는 표시층이 아니라 CCTV 화면 속 사람이 없는 층에서만 안전하게 열린다.",
    scene: "통로는 불 꺼진 아파트 복도와 연결되고, 양쪽 끝 엘리베이터가 동시에 도착음을 낸다. 층 표시기는 왼쪽이 44층, 오른쪽이 지하 9층을 가리키지만 벽의 CCTV 화면에는 왼쪽 문 앞에만 당신과 똑같이 생긴 사람이 서 있다. 천장 스피커가 10초 뒤 복도를 폐쇄한다고 알린다.",
    resolutions: [
      {
        choiceId: "breakthrough",
        interpretedAction: "당신은 더 가까운 왼쪽 엘리베이터로 달려가 닫히는 문 사이에 몸을 밀어 넣었다.",
        result: "CCTV 속의 가짜가 안쪽에서 먼저 팔을 뻗었다. 문은 닫혔지만 손톱이 팔뚝을 찢은 뒤 거울 벽 속으로 사라졌다.",
        outcomeKey: "double_waits_in_left_lift",
        healthDelta: -1,
        setFlags: { mirrorDouble: "CCTV와 거울을 오가는 가짜가 플레이어의 모습을 기억했다" }
      },
      {
        choiceId: "evade",
        interpretedAction: "당신은 두 엘리베이터를 포기하고 소화전함 안쪽의 빈 공간으로 몸을 숨겼다.",
        result: "복도 조명이 꺼진 뒤 벽이 한 차례 접혔다. 소화전함 문을 다시 열자 같은 복도가 한 층 아래로 이어져 있었다.",
        outcomeKey: "fire_box_survives_fold",
        healthDelta: 0,
        setFlags: { survivedCorridorFold: "벽 속 빈 공간은 복도 폐쇄를 피할 수 있다" }
      },
      {
        choiceId: "analyze",
        interpretedAction: "당신은 층 표시기 대신 CCTV 화면에서 두 문 앞의 차이를 확인했다.",
        result: "오른쪽 화면에는 당신의 모습이 비치지 않았다. 오른쪽 문이 열리자 내부는 비어 있었고 폐쇄 직전 복도를 벗어났다.",
        outcomeKey: "empty_camera_marks_safe_lift",
        healthDelta: 0,
        setFlags: { cameraAbsenceRule: "CCTV에 사람이 비치지 않는 문이 실제 출구다" }
      },
      {
        choiceId: "instinct",
        interpretedAction: "당신은 도착음이 더 불쾌하게 들린 왼쪽을 피해 오른쪽 엘리베이터에 올라탔다.",
        result: "문이 닫히자 지하 9층 표시는 사라지고 미로의 심장 박동 같은 파형이 떠올랐다. 엘리베이터는 다치지 않은 채 아래로 움직이기 시작했다.",
        outcomeKey: "instinct_chooses_empty_lift",
        healthDelta: 0,
        setFlags: { descendingTowardPulse: "엘리베이터가 미로의 박동이 강한 아래쪽으로 이동 중이다" }
      }
    ]
  }
];

function cleanRequiredText(value, field, maxLength) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Story encounter is missing ${field}.`);
  }
  return value.trim().slice(0, maxLength);
}

function cleanFlags(value) {
  if (Array.isArray(value)) {
    return Object.fromEntries(
      value
        .filter((entry) => {
          return entry && typeof entry === "object" && typeof entry.key === "string" &&
            typeof entry.value === "string";
        })
        .slice(0, 16)
        .map((entry) => [entry.key.trim().slice(0, 80), entry.value.trim().slice(0, 160)])
        .filter(([key]) => key)
    );
  }
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, flagValue]) => {
        return key && ["string", "number", "boolean"].includes(typeof flagValue);
      })
      .slice(0, 16)
      .map(([key, flagValue]) => [
        key.slice(0, 80),
        typeof flagValue === "string" ? flagValue.slice(0, 160) : flagValue
      ])
  );
}

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "")
    .trim();
}

function toPositiveInteger(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function finiteNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function getConfigurationError({ apiUrl, apiKey, apiModel, apiStyle }) {
  if (!apiUrl) return null;
  if (apiStyle === "openai-responses") {
    if (!apiKey) return "OPENAI_API_KEY is missing.";
    if (!apiModel) return "STORY_API_MODEL is missing.";
  }
  return null;
}

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

module.exports = {
  EVENT_TYPES,
  OPENAI_STORY_INSTRUCTIONS,
  STORY_ENCOUNTER_SCHEMA,
  STORY_INSTRUCTIONS,
  buildStoryRequest,
  compactHistory,
  createStoryService,
  parseJsonContent,
  parseOpenAIResponse,
  recentEventTypes,
  storyFrameForState,
  validateEncounter,
  validateResolution
};
