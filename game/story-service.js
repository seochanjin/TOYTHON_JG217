const { choices } = require("./constants");

const STORY_INSTRUCTIONS = `
당신은 고대 판타지 미로에 갇힌 모험가의 한국어 생존 이야기를 이어 쓰는 게임 마스터다.
모든 사건은 하나로 이어진 거대한 석조 미로 안에서 벌어진다. 마법, 룬, 괴물, 함정, 유물, 다른 모험가는 허용하지만 카메라, 배터리, 무전기, 열차, 총기, 연구소, 격실 코드 같은 현대·산업·SF 소재는 만들지 않는다.
꿈, 환각, 기억 왜곡, 순간이동은 이전 이력이나 플래그에 명시적인 복선이 있을 때만 사용한다.
플레이어는 매 턴 긍정, 부정, 관찰, 직감 중 하나만 선택한다. 긍정은 접근·협력, 부정은 거부·대항, 관찰은 보류·정보 수집, 직감은 근거보다 감각을 따른 행동이다.
선택은 태도일 뿐 성공이나 실패를 뜻하지 않는다. 같은 선택에서도 보상, 위험, 반전, 발견, 오해 등 서로 다른 결과가 나올 수 있다.
이번 선택이 현재 상황의 직접적인 원인이 되게 쓰고, 현재 장소를 유지한다. 이동이 필요하면 지나간 통로나 문과 이동 이유를 결과에 명시한다.
현재 상황 또는 전체 이력의 장소·위협·인물·아이템·플래그 중 하나 이상을 반드시 다시 활용한다. 한 턴에 새 장소·인물·아이템·핵심 단서는 합쳐서 최대 하나만 도입한다.
요청의 storyFrame.arcPhase에 맞춰 4턴 단위의 작은 사건을 발단→전개→위기→회수로 진행한다. 회수에서는 기존 위협이나 단서를 해결하고 다음 사건의 실마리 하나만 남긴다.
반복을 피하려고 맥락과 무관한 소재를 추가하지 않는다. 같은 상황과 같은 선택에서 이미 나온 outcomeKey, 사건, 결과를 문장만 바꾸어 재사용하지 않는다.
결과는 1~2문장, 다음 상황은 즉시 대응할 문제 하나를 담은 1문장으로 간결하게 작성한다. 다음 상황에서 특정 문·경로·물건 중 하나를 직접 고르라고 요구하지 말고, 긍정·부정·관찰·직감 어느 태도로도 대응할 수 있게 쓴다. 전체 게임의 탈출·성공 엔딩은 만들지 않는다.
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

const ARC_PHASES = Object.freeze([
  Object.freeze({ id: "setup", label: "발단", goal: "현재 장소에서 해결할 위협이나 목표 하나를 분명히 세운다." }),
  Object.freeze({ id: "development", label: "전개", goal: "직전 사건의 단서나 위협을 발전시키고 원인과 결과를 연결한다." }),
  Object.freeze({ id: "crisis", label: "위기", goal: "누적된 위협을 피할 수 없는 문제로 만들되 새 설정을 늘리지 않는다." }),
  Object.freeze({ id: "payoff", label: "회수", goal: "기존 위협이나 단서 하나를 해결하고 다음 사건의 실마리 하나만 남긴다." })
]);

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
    options.reasoningEffort ?? process.env.STORY_API_REASONING_EFFORT ?? "low";
  const textVerbosity = options.textVerbosity ?? process.env.STORY_API_TEXT_VERBOSITY ?? "low";
  const maxOutputTokens = toPositiveInteger(
    options.maxOutputTokens ?? process.env.STORY_API_MAX_OUTPUT_TOKENS,
    900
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
      const outcome = apiUrl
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
        : createLocalOutcome(context, random);

      lastError = null;
      lastGeneratedAt = new Date().toISOString();
      lastLatencyMs = Date.now() - startedAt;
      return validateOutcome(outcome);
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
    storyFrame: storyFrameForTurn(context.state?.turn),
    fixedChoices: choices.map(({ id, label, tone }) => ({ id, label, meaning: tone })),
    currentStory: context.currentStory,
    selectedChoice: context.selectedChoice,
    state: context.state,
    history: compactHistory(context.history),
    previousResultsForSameSituation: context.previousResults,
    variationNonce: context.variationNonce,
    attempt: context.attempt
  };
}

function storyFrameForTurn(turn) {
  const numericTurn = Number.isInteger(Number(turn)) && Number(turn) >= 0 ? Number(turn) : 0;
  const phase = ARC_PHASES[numericTurn % ARC_PHASES.length];
  return {
    genre: "고대 판타지 미로 생존",
    worldRule: "현실적인 인과와 장소의 연속성을 유지하며 모든 사건은 같은 미로 안에서 벌어진다.",
    arcPhase: phase.label,
    phaseGoal: phase.goal
  };
}

function compactHistory(history) {
  if (!Array.isArray(history)) return [];
  return history.map((entry) => ({
    turn: entry.turn,
    story: entry.story,
    selectedChoice: entry.selectedChoice,
    result: entry.result,
    nextStory: entry.nextStory,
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
  const candidates = localOutcomes[selectedId] ?? localOutcomes.instinct;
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
      result: "도움을 청하던 모험가는 이미 숨이 끊어져 있었다. 목소리는 그의 손에 쥔 메아리 룬에서 반복되고 있었다.",
      nextStory: "메아리 룬이 방금 지나온 석문 너머에서 같은 목소리가 살아 있다고 속삭인다.",
      outcomeKey: "corpse_hides_echo_rune",
      healthDelta: 0,
      addItems: ["메아리 룬"],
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
  observe: [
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
  instinct: [
    {
      result: "눈을 감고 손이 닿는 레버를 당기자 바닥이 회전했다. 중심에서 작은 유리병 하나가 굴러 나왔다.",
      nextStory: "유리병 속 액체가 심장 박동에 맞춰 다른 색으로 변한다.",
      outcomeKey: "instinct_lever_reveals_vial",
      healthDelta: 0,
      addItems: ["색이 변하는 유리병"],
      removeItems: [],
      setFlags: { spunFloor: true }
    },
    {
      result: "직감대로 옆 통로에 뛰어들자 보이지 않던 마력 실이 끊어졌다. 벽의 경계 룬이 붉게 타오르기 시작했다.",
      nextStory: "붉은 룬 아래에서 벽에 새겨진 석상들이 하나씩 몸을 떼어 낸다.",
      outcomeKey: "instinct_dash_triggers_ward",
      healthDelta: -1,
      addItems: [],
      removeItems: [],
      setFlags: { redWard: true }
    },
    {
      result: "바닥의 돌을 직감대로 뒤집자 오래된 요정 식량이 나타났다. 한입 먹자 기운이 돌아오고 포장 안쪽의 룬 순서가 드러났다.",
      nextStory: "앞의 석문 네 개에는 방금 본 룬이 서로 다른 순서로 새겨져 있다.",
      outcomeKey: "instinct_stone_hides_ration",
      healthDelta: 1,
      addItems: ["석문의 룬 순서"],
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
  ARC_PHASES,
  OPENAI_STORY_INSTRUCTIONS,
  STORY_INSTRUCTIONS,
  STORY_OUTCOME_SCHEMA,
  buildStoryRequest,
  compactHistory,
  createStoryService,
  parseJsonContent,
  parseOpenAIResponse,
  storyFrameForTurn,
  validateOutcome
};
