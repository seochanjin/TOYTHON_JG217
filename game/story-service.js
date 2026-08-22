const { choices } = require("./constants");

const STORY_INSTRUCTIONS = `
당신은 끝이 정해지지 않은 한국어 텍스트 생존 게임의 스토리 생성기다.
플레이어는 매 턴 긍정, 부정, 중도, 랜덤 중 하나만 선택한다.
선택은 태도일 뿐 성공이나 실패를 뜻하지 않는다. 같은 선택에서도 보상, 위험, 반전, 발견, 오해 등 전혀 다른 결과가 나올 수 있다.
현재 상황, 체력, 아이템, 플래그, 성향, 첫 턴부터의 전체 이력을 모두 반영한다.
같은 상황과 같은 선택에서 이미 나온 outcomeKey, 사건, 결과를 반복하거나 문장만 바꾸어 재사용하지 않는다.
결과는 2~3문장, 다음 상황은 1~2문장으로 작성한다. 별도 엔딩이나 최종 탈출을 만들지 않는다.
매 결과는 healthDelta, 아이템 추가/제거, 플래그 변경 중 하나 이상으로 게임 상태에 실질적인 영향을 줘야 한다.
healthDelta는 -2부터 1 사이의 정수다. 체력 0 및 게임 종료 판정은 서버가 담당한다.
반드시 다음 JSON 객체만 반환한다.
{
  "result": "이번 선택으로 벌어진 결과",
  "nextStory": "다음 턴에 마주한 상황",
  "outcomeKey": "결과의 의미를 나타내는 짧고 고유한 키",
  "healthDelta": 0,
  "addItems": [],
  "removeItems": [],
  "setFlags": {}
}`.trim();

const OPENAI_STORY_INSTRUCTIONS = `${STORY_INSTRUCTIONS.replace(
  '"setFlags": {}',
  '"setFlags": [{"key": "foundCorpse", "value": "true"}]'
)}
OpenAI 구조화 출력에서는 setFlags를 객체가 아니라 key/value 문자열 객체의 배열로 반환한다.
플래그 값은 이후 스토리에서 의미를 분명히 해석할 수 있는 짧은 문자열로 작성한다.`;

const STORY_OUTCOME_SCHEMA = {
  type: "object",
  properties: {
    result: { type: "string" },
    nextStory: { type: "string" },
    outcomeKey: { type: "string" },
    healthDelta: { type: "integer", minimum: -2, maximum: 1 },
    addItems: { type: "array", items: { type: "string" } },
    removeItems: { type: "array", items: { type: "string" } },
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
    "result",
    "nextStory",
    "outcomeKey",
    "healthDelta",
    "addItems",
    "removeItems",
    "setFlags"
  ],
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
  const maxOutputTokens = toPositiveInteger(
    options.maxOutputTokens ?? process.env.STORY_API_MAX_OUTPUT_TOKENS,
    1_200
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

  async function generate(context) {
    try {
      if (configurationError) throw new Error(configurationError);
      const outcome = apiUrl
        ? await requestRemoteStory({
            apiUrl,
            apiKey,
            apiModel,
            apiStyle,
            serviceTier,
            reasoningEffort,
            maxOutputTokens,
            timeoutMs,
            temperature,
            fetchImpl,
            context
          })
        : createLocalOutcome(context, random);

      lastError = null;
      lastGeneratedAt = new Date().toISOString();
      return validateOutcome(outcome);
    } catch (error) {
      lastError = error.message;
      throw error;
    }
  }

  function getStatus() {
    return {
      mode: apiUrl ? "remote" : "local",
      configured: Boolean(apiUrl) && !configurationError,
      model: apiModel || null,
      serviceTier: apiUrl ? serviceTier : null,
      status: lastError
        ? `error: ${lastError}`
        : configurationError
          ? `configuration error: ${configurationError}`
          : apiUrl
            ? "ready"
            : "local test generator",
      lastGeneratedAt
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
    const { instruction, ...storyContext } = payload;
    body = {
      model: apiModel,
      service_tier: serviceTier,
      reasoning: { effort: reasoningEffort },
      input: [
        { role: "system", content: OPENAI_STORY_INSTRUCTIONS },
        { role: "user", content: JSON.stringify(storyContext) }
      ],
      text: {
        format: {
          type: "json_schema",
          name: "story_outcome",
          strict: true,
          schema: STORY_OUTCOME_SCHEMA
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

  if (apiStyle === "openai-responses") {
    return parseOpenAIResponse(data);
  }

  if (apiStyle === "openai-compatible") {
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string") throw new Error("Story API response did not contain message content.");
    return parseJsonContent(content);
  }

  return data.outcome ?? data;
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
    fixedChoices: choices.map(({ id, label, tone }) => ({ id, label, meaning: tone })),
    currentStory: context.currentStory,
    selectedChoice: context.selectedChoice,
    state: context.state,
    history: context.history,
    previousResultsForSameSituation: context.previousResults,
    variationNonce: context.variationNonce,
    attempt: context.attempt
  };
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

function validateOutcome(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Story outcome must be a JSON object.");
  }

  const result = cleanRequiredText(input.result, "result", 700);
  const nextStory = cleanRequiredText(input.nextStory, "nextStory", 500);
  const outcomeKey = cleanRequiredText(input.outcomeKey, "outcomeKey", 100);
  const rawHealthDelta = Number(input.healthDelta ?? 0);
  if (!Number.isFinite(rawHealthDelta)) throw new Error("Story outcome healthDelta must be a number.");
  const healthDelta = clamp(Math.trunc(rawHealthDelta), -2, 1);
  const addItems = cleanStringArray(input.addItems);
  const removeItems = cleanStringArray(input.removeItems);
  const setFlags = cleanFlags(input.setFlags);

  if (
    healthDelta === 0 &&
    addItems.length === 0 &&
    removeItems.length === 0 &&
    Object.keys(setFlags).length === 0
  ) {
    throw new Error("Story outcome must change health, items, or flags.");
  }

  return { result, nextStory, outcomeKey, healthDelta, addItems, removeItems, setFlags };
}

function createLocalOutcome(context, random) {
  const selectedId = context.selectedChoice.id;
  const candidates = localOutcomes[selectedId] ?? localOutcomes.random;
  const forbiddenKeys = new Set(context.previousResults.map((item) => item.outcomeKey));
  const available = candidates.filter((item) => {
    return !forbiddenKeys.has(item.outcomeKey) && localOutcomeChangesState(item, context.state);
  });
  const pool = available.length > 0 ? available : candidates;
  const picked = pool[Math.floor(random() * pool.length)] ?? pool[0];
  return typeof picked === "function" ? picked(context) : { ...picked };
}

function localOutcomeChangesState(outcome, state) {
  if (typeof outcome === "function") return true;
  const nextHealth = clamp(state.health + outcome.healthDelta, 0, state.maxHealth);
  if (nextHealth !== state.health) return true;
  const items = new Set(state.items);
  if (outcome.addItems.some((item) => !items.has(item))) return true;
  if (outcome.removeItems.some((item) => items.has(item))) return true;
  return Object.entries(outcome.setFlags).some(([key, value]) => {
    return !Object.prototype.hasOwnProperty.call(state.flags, key) || !Object.is(state.flags[key], value);
  });
}

const localOutcomes = {
  positive: [
    {
      result: "먼저 손을 내밀자 낯선 생존자가 경계를 풀었다. 그는 답례로 벽 틈에서 발견한 낡은 지도를 건넸다.",
      nextStory: "지도에 없던 갈림길에서 두 방향 모두 사람의 발자국이 이어진다.",
      outcomeKey: "stranger_gives_old_map",
      healthDelta: 0,
      addItems: ["낡은 지도"],
      removeItems: [],
      setFlags: { trustedStranger: true }
    },
    {
      result: "망설임 없이 다가간 순간 숨어 있던 존재가 옆구리를 긁고 달아났다. 상처는 깊지 않지만 피 냄새가 복도에 번진다.",
      nextStory: "어둠 속 여러 발소리가 피 냄새를 따라 가까워진다.",
      outcomeKey: "approach_triggers_ambush",
      healthDelta: -1,
      addItems: [],
      removeItems: [],
      setFlags: { bleedingScent: true }
    },
    {
      result: "도움을 청하던 사람은 이미 차갑게 굳어 있었다. 목소리는 시체 아래 켜진 무전기에서 반복되고 있었다.",
      nextStory: "무전기 너머의 누군가가 이쪽의 위치와 이름을 묻는다.",
      outcomeKey: "corpse_hides_radio",
      healthDelta: 0,
      addItems: ["무전기"],
      removeItems: [],
      setFlags: { heardRecordedPlea: true }
    }
  ],
  negative: [
    {
      result: "위험을 의심해 멈춰 서자 바로 앞 바닥이 무너졌다. 함정을 피했지만 돌아가는 길에 낯선 표시가 남아 있다.",
      nextStory: "표시는 방금 전에는 없던 좁은 철문을 가리키고 있다.",
      outcomeKey: "suspicion_reveals_floor_trap",
      healthDelta: 0,
      addItems: [],
      removeItems: [],
      setFlags: { foundFloorTrap: true }
    },
    {
      result: "제안을 단호히 거절하자 상대는 미소를 거두고 호루라기를 불었다. 멀리서 같은 신호가 연달아 돌아온다.",
      nextStory: "막혀 있던 문들이 하나씩 열리며 누군가 포위망을 좁힌다.",
      outcomeKey: "rejection_signals_hunters",
      healthDelta: -1,
      addItems: [],
      removeItems: [],
      setFlags: { huntersAlerted: true }
    },
    {
      result: "상대를 몰아붙이자 그는 달아나며 작은 열쇠를 떨어뜨렸다. 열쇠에는 현재 방과 같은 문양이 새겨져 있다.",
      nextStory: "주변의 잠긴 문 세 개가 동시에 덜컥거리기 시작한다.",
      outcomeKey: "intimidation_drops_key",
      healthDelta: 0,
      addItems: ["문양 열쇠"],
      removeItems: [],
      setFlags: { frightenedWitness: true }
    }
  ],
  neutral: [
    {
      result: "어느 쪽도 고르지 않고 관찰하자 벽의 그림자가 일정한 간격으로 끊긴다는 사실을 알아챘다. 손을 대자 숨겨진 틈이 열렸다.",
      nextStory: "비밀 통로 안에는 최근까지 사용된 야영 흔적이 남아 있다.",
      outcomeKey: "observation_finds_hidden_gap",
      healthDelta: 0,
      addItems: ["통로의 단서"],
      removeItems: [],
      setFlags: { foundHiddenGap: true }
    },
    {
      result: "결정을 미루는 동안 천장의 균열이 더 크게 벌어졌다. 떨어진 돌조각에 어깨를 맞았지만 잔해 속에서 금속 조각을 발견했다.",
      nextStory: "금속 조각과 꼭 맞을 듯한 홈이 닫힌 문 중앙에 보인다.",
      outcomeKey: "delay_causes_collapse",
      healthDelta: -1,
      addItems: ["금속 조각"],
      removeItems: [],
      setFlags: { ceilingCollapsed: true }
    },
    {
      result: "양쪽의 말을 끝까지 듣자 서로 다른 증언에서 같은 이름이 반복된다는 점이 드러났다. 두 사람은 그 이름을 말한 뒤 입을 다물었다.",
      nextStory: "복도 끝 벽에 바로 그 이름이 피로 적혀 있다.",
      outcomeKey: "mediation_reveals_shared_name",
      healthDelta: 0,
      addItems: [],
      removeItems: [],
      setFlags: { learnedForbiddenName: true }
    }
  ],
  random: [
    {
      result: "눈을 감고 손이 닿는 레버를 당기자 바닥이 회전했다. 중심에서 작은 유리병 하나가 굴러 나왔다.",
      nextStory: "유리병 속 액체가 심장 박동에 맞춰 다른 색으로 변한다.",
      outcomeKey: "random_lever_reveals_vial",
      healthDelta: 0,
      addItems: ["색이 변하는 유리병"],
      removeItems: [],
      setFlags: { spunFloor: true }
    },
    {
      result: "아무 방향이나 뛰어들자 보이지 않던 철사에 발이 걸렸다. 경보음과 함께 통로의 불빛이 붉게 변했다.",
      nextStory: "붉은 불빛 아래에서 벽에 붙어 있던 형체들이 하나씩 움직인다.",
      outcomeKey: "random_dash_triggers_alarm",
      healthDelta: -1,
      addItems: [],
      removeItems: [],
      setFlags: { redAlarm: true }
    },
    {
      result: "바닥의 돌을 무작정 뒤집자 오래된 식량 꾸러미가 나타났다. 냄새는 수상하지만 한입 먹자 기운이 조금 돌아왔다.",
      nextStory: "빈 포장지 안쪽에서 누군가 남긴 좌표가 발견된다.",
      outcomeKey: "random_stone_hides_ration",
      healthDelta: 1,
      addItems: ["수상한 좌표"],
      removeItems: [],
      setFlags: { ateOldRation: true }
    }
  ]
};

function cleanRequiredText(value, field, maxLength) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`Story outcome is missing ${field}.`);
  return value.trim().slice(0, maxLength);
}

function cleanStringArray(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item) => typeof item === "string").map((item) => item.trim()).filter(Boolean))]
    .slice(0, 8)
    .map((item) => item.slice(0, 80));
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
      .map(([key, flagValue]) => [key.slice(0, 80), typeof flagValue === "string" ? flagValue.slice(0, 160) : flagValue])
  );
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
  OPENAI_STORY_INSTRUCTIONS,
  STORY_INSTRUCTIONS,
  STORY_OUTCOME_SCHEMA,
  buildStoryRequest,
  createStoryService,
  parseJsonContent,
  parseOpenAIResponse,
  validateOutcome
};
