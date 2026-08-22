const { choices } = require("./constants");
const { validateOutcome } = require("./outcome");

const STORY_INSTRUCTIONS = `
당신은 평범하게 잠들었다가 정체불명의 판타지 미궁에서 깨어난 사람의 한국어 생존 이야기를 이어 쓰는 게임 마스터다.
플레이어는 미궁에 관한 사전 지식이 없으며, 자신이 왜 이곳에 왔는지도 모른다. 다른 생존자들도 서로 다른 장소와 시간에 같은 방식으로 끌려왔다.
2015~2025년 한국 웹소설 판타지의 빠른 사건 전개와 게임 시스템 문법을 활용하되, 특정 작품의 고유 명칭·인물·설정·문장을 복제하지 않는 독자 세계를 만든다.
모든 사건은 석조 통로, 마법 장치, 괴물, 유물과 생존자 집단이 존재하는 하나의 미궁 안에서 벌어진다. 장치가 오작동하면 마력 역류나 파손처럼 확인 가능한 원인을 제시한다.
소설이 현실이 된 설정, 원작 지식, 회귀, 빙의, 성좌, 아카데미, 시스템 관리자 같은 하위 장르의 핵심 설정을 추가하지 않는다.
미궁 기록창은 체력, 아이템, 획득한 상태, 확인된 정보와 눈앞의 시련만 간결하게 보여 준다. 기록창의 임의 명령 한 번으로 위험이나 갈등을 해결하지 않는다.
첫 장면 이후의 꿈, 환각, 기억 왜곡, 순간이동은 이전 이력이나 플래그에 명시적인 복선이 있을 때만 사용한다.
선택의 네 범주는 긍정, 부정, 관찰, 직감이다. 긍정은 접근·협력, 부정은 거부·대항, 관찰은 보류·정보 수집, 직감은 근거보다 감각을 따른 행동이다.
각 범주는 성공이나 실패를 뜻하지 않는다. 같은 범주에서도 보상, 위험, 반전, 발견, 오해 등 서로 다른 결과가 나올 수 있다.
currentChoices에는 이번 장면에서 실제로 고를 수 있었던 구체 행동 네 개가 있다. 결과에는 selectedChoice.action에 적힌 행동만 플레이어가 한 것으로 써야 한다. 선택하지 않은 행동, 대사, 접촉, 이동을 임의로 추가하지 않는다.
선택한 구체 행동이 현재 상황의 직접적인 원인이 되게 쓰고, 현재 장소를 유지한다. 이동이 필요하면 지나간 통로나 문과 이동 이유를 결과에 명시한다.
서술은 현대 한국어의 평이한 문장으로 쓴다. 한 문장에는 핵심 행동이나 변화 하나만 담고, 주어와 행동 대상을 분명히 하며 필요한 조사를 생략하지 않는다. 장엄한 말투, 의미가 모호한 시적 비유, 물건이 사람처럼 행동하는 표현을 남용하지 않는다.
플레이어에게 낙인·저주·영구 부상이나 피·기억·수명을 대가로 요구하는 전개는 현재 상황에 미리 제시되었고 선택한 행동이 그 위험을 감수했을 때만 허용한다.
현재 상황 또는 전체 이력의 장소·위협·인물·아이템·플래그 중 하나 이상을 반드시 다시 활용한다. 한 턴에 새 장소·인물·아이템·핵심 단서는 합쳐서 최대 하나만 도입한다.
요청의 storyFrame.arcPhase에 맞춰 4턴 단위의 작은 사건을 발단→전개→위기→회수로 진행한다. 회수에서는 기존 위협이나 단서를 해결하고 다음 사건의 실마리 하나만 남긴다.
반복을 피하려고 맥락과 무관한 소재를 추가하지 않는다. 같은 상황과 같은 선택에서 이미 나온 outcomeKey, 사건, 결과를 문장만 바꾸어 재사용하지 않는다.
결과는 자연스러운 과거형 1~2문장, 다음 상황은 현재형 1문장으로 간결하게 작성한다. selectedChoice.action을 그대로 복사하지 말고 실제로 수행한 행동을 과거형으로 자연스럽게 요약한 뒤 결과를 잇는다. 원인→행동→결과 순서를 지키고, 과장된 은유·수수께끼 같은 표현·불필요한 신체 훼손이나 낙인은 피한다. 마법이 작동하면 눈에 보이는 규칙과 효과를 자연스러운 한국어로 설명한다.
nextChoices에는 nextStory에서 실제로 수행할 수 있는 구체 행동 네 개를 작성한다. 각 행동은 대상과 방법이 분명한 한 문장이고, 결과를 미리 확정하거나 서로 같은 행동을 말만 바꾸어 반복하지 않는다. 전체 게임의 탈출·성공 엔딩은 만들지 않는다.
positive 행동은 반드시 다가가기·신뢰하기·돕기·대화나 협력 요청 중 하나이며 명령·거절·위협을 포함하지 않는다. negative 행동은 반드시 거부하기·차단하기·거리 두기·맞서기 중 하나다. observe 행동은 직접 개입하거나 상태를 바꾸지 않고 보기·듣기·기다리기로 정보만 모은다. instinct 행동은 확인되지 않은 감각을 따라 즉시 실행하는 모험적 행동이며 관찰이나 분석으로 바꾸지 않는다.
반환 전 result의 첫 행동이 selectedChoice.action과 일치하는지, nextChoices 네 개만 읽어도 플레이어가 실제 행동 차이를 이해할 수 있는지 확인한다.
매 결과는 healthDelta, 아이템 추가/제거, 플래그 변경 중 하나 이상으로 게임 상태에 실질적인 영향을 줘야 한다.
healthDelta는 -2부터 1 사이의 정수다. 체력 0 및 게임 종료 판정은 서버가 담당한다.
반드시 다음 JSON 객체만 반환한다.
{
  "result": "이번 선택으로 벌어진 결과",
  "nextStory": "다음 턴에 마주한 상황",
  "nextChoices": {
    "positive": "상대에게 다가가 대화를 시도한다.",
    "negative": "거리를 벌리고 무기를 들어 맞선다.",
    "observe": "숨어서 상대의 움직임과 주변 단서를 살핀다.",
    "instinct": "직감이 이끄는 통로로 즉시 몸을 던진다."
  },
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
    nextChoices: {
      type: "object",
      properties: {
        positive: { type: "string" },
        negative: { type: "string" },
        observe: { type: "string" },
        instinct: { type: "string" }
      },
      required: ["positive", "negative", "observe", "instinct"],
      additionalProperties: false
    },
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
    "nextChoices",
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
    currentChoices: cleanChoiceContext(context.currentChoices),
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
    genre: "잠에서 깨어난 판타지 미궁 생존",
    worldRule: "미궁에 관한 사전 지식 없이 눈앞의 기록창과 직접 확인한 단서만 사용하며, 장소와 사건의 인과를 연속적으로 유지한다.",
    arcPhase: phase.label,
    phaseGoal: phase.goal
  };
}

function compactHistory(history) {
  if (!Array.isArray(history)) return [];
  return history.map((entry) => ({
    turn: entry.turn,
    story: entry.story,
    availableChoices: cleanChoiceContext(entry.availableChoices),
    selectedChoice: entry.selectedChoice,
    result: entry.result,
    nextStory: entry.nextStory,
    outcomeKey: entry.outcomeKey,
    effects: entry.effects,
    healthAfter: entry.healthAfter
  }));
}

function cleanChoiceContext(value) {
  if (!Array.isArray(value)) return [];
  return value.map(({ id, label, action }) => ({ id, label, action }));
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

function createLocalOutcome(context, random) {
  const selectedId = context.selectedChoice.id;
  const candidates = localOutcomes[selectedId] ?? localOutcomes.instinct;
  const forbiddenKeys = new Set(context.previousResults.map((item) => item.outcomeKey));
  const available = candidates.filter((item) => {
    return !forbiddenKeys.has(item.outcomeKey) && localOutcomeChangesState(item, context.state);
  });
  const pool = available.length > 0 ? available : candidates;
  const picked = pool[Math.floor(random() * pool.length)] ?? pool[0];
  const outcome = typeof picked === "function" ? picked(context) : { ...picked };
  return {
    ...outcome,
    nextChoices: outcome.nextChoices ?? createLocalNextChoices()
  };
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
      result: "먼저 구조 요청에 응답하자 부상당한 생존자가 경계를 풀었다. 그는 답례로 벽의 표식을 베껴 만든 미궁 임시 지도를 공유했다.",
      nextStory: "임시 지도에 표시되지 않은 갈림길 양쪽으로 최근 전투 흔적이 이어진다.",
      outcomeKey: "survivor_shares_labyrinth_map",
      healthDelta: 0,
      addItems: ["미궁 임시 지도"],
      removeItems: [],
      setFlags: { trustedSurvivor: true }
    },
    {
      result: "구조 신호를 따라 다가간 순간 천장에 숨은 몬스터가 옆구리를 긁고 달아났다. 상처는 깊지 않지만 피 냄새가 통로에 번진다.",
      nextStory: "어둠 속에서 여러 몬스터의 발소리가 피 냄새를 따라 가까워진다.",
      outcomeKey: "approach_triggers_ambush",
      healthDelta: -1,
      addItems: [],
      removeItems: [],
      setFlags: { bleedingScent: true }
    },
    {
      result: "구조 요청의 주인은 이미 숨진 생존자였다. 반복되던 목소리는 손에 쥔 메아리 수정에 남은 마지막 음성이었다.",
      nextStory: "메아리 수정에서 방금 지나온 통로 너머의 새로운 구조 요청이 들린다.",
      outcomeKey: "corpse_hides_rescue_terminal",
      healthDelta: 0,
      addItems: ["메아리 수정"],
      removeItems: [],
      setFlags: { foundContradictorySignal: true }
    }
  ],
  negative: [
    {
      result: "접근을 거부하고 멈춰 서자 바로 앞 바닥이 무너졌다. 함정은 피했지만 미궁 기록창에 처음 보는 경고가 나타났다.",
      nextStory: "미궁 경고는 방금 전까지 벽이었던 곳에 생긴 숨은 문을 가리킨다.",
      outcomeKey: "suspicion_reveals_floor_trap",
      healthDelta: 0,
      addItems: [],
      removeItems: [],
      setFlags: { foundFloorTrap: true }
    },
    {
      result: "합류 제안을 단호히 거절하자 상대 생존자는 붉은 신호탄을 터뜨렸다. 멀리서 같은 색의 신호가 연달아 돌아온다.",
      nextStory: "막혀 있던 석문들이 하나씩 열리며 붉은 망토단이 포위망을 좁힌다.",
      outcomeKey: "rejection_signals_rival_party",
      healthDelta: -1,
      addItems: [],
      removeItems: [],
      setFlags: { rivalPartyAlerted: true }
    },
    {
      result: "상대에게 물러나라고 경고하자 그는 달아나며 집단 통행패를 떨어뜨렸다. 패에는 현재 구역과 같은 룬이 새겨져 있다.",
      nextStory: "주변의 잠긴 석문 세 개에서 통행패에 반응한 빛이 동시에 켜진다.",
      outcomeKey: "confrontation_drops_access_card",
      healthDelta: 0,
      addItems: ["집단 통행패"],
      removeItems: [],
      setFlags: { frightenedWitness: true }
    }
  ],
  observe: [
    {
      result: "개입하지 않고 살피자 벽면의 마력 흐름이 일정한 간격으로 끊긴다는 사실을 알아챘다. 미궁 기록창에 숨겨진 통로의 윤곽이 표시되었다.",
      nextStory: "숨겨진 통로 안에는 최근까지 다른 생존자들이 머문 흔적이 남아 있다.",
      outcomeKey: "observation_maps_hidden_passage",
      healthDelta: 0,
      addItems: ["숨겨진 통로 좌표"],
      removeItems: [],
      setFlags: { foundHiddenGap: true }
    },
    {
      result: "전투 흔적을 확인하는 동안 천장의 균열이 더 크게 벌어졌다. 떨어진 잔해에 어깨를 맞았지만 그 안에서 괴물의 마력 결정 파편을 발견했다.",
      nextStory: "마력 결정 파편이 닫힌 석문의 마력 인식 장치와 같은 파장을 낸다.",
      outcomeKey: "delay_causes_collapse",
      healthDelta: -1,
      addItems: ["마력 결정 파편"],
      removeItems: [],
      setFlags: { ceilingCollapsed: true }
    },
    {
      result: "숨어서 두 생존자의 대화를 끝까지 듣자 서로 다른 증언에서 같은 집단 암호가 반복되었다. 두 사람은 그 암호를 말한 뒤 자리를 떠났다.",
      nextStory: "복도 끝의 낡은 룬 표지판에 바로 그 암호가 깜박인다.",
      outcomeKey: "observation_reveals_guild_callsign",
      healthDelta: 0,
      addItems: [],
      removeItems: [],
      setFlags: { learnedGuildCallsign: true }
    }
  ],
  instinct: [
    {
      result: "직감대로 낡은 레버를 당기자 바닥이 회전했다. 중심에서 봉인된 보상 상자 하나가 나왔다.",
      nextStory: "보상 상자의 룬 등급이 심장 박동에 맞춰 계속 바뀐다.",
      outcomeKey: "instinct_lever_reveals_reward_capsule",
      healthDelta: 0,
      addItems: ["등급 불명 보상 상자"],
      removeItems: [],
      setFlags: { spunFloor: true }
    },
    {
      result: "직감대로 옆 통로에 뛰어들자 감지되지 않던 마력 경보선이 끊어졌다. 미궁 기록창에 수호자의 기동 경고가 나타났다.",
      nextStory: "통로 양쪽의 석벽이 열리며 미궁 수호자들이 모습을 드러낸다.",
      outcomeKey: "instinct_dash_triggers_guardians",
      healthDelta: -1,
      addItems: [],
      removeItems: [],
      setFlags: { guardianAlarm: true }
    },
    {
      result: "직감대로 들뜬 바닥 판을 열자 오래된 비상 식량이 나타났다. 식량을 먹자 기운이 돌아왔고 포장 안쪽에서 미궁 좌표를 발견했다.",
      nextStory: "앞의 석문 네 개에는 방금 확인한 좌표가 서로 다른 순서로 표시되어 있다.",
      outcomeKey: "instinct_panel_hides_ration",
      healthDelta: 1,
      addItems: ["미궁 좌표 메모"],
      removeItems: [],
      setFlags: { ateOldRation: true }
    }
  ]
};

function createLocalNextChoices() {
  return {
    positive: "눈앞의 대상에 다가가 말을 걸거나 협력을 시도한다.",
    negative: "대상과 거리를 벌리고 공격에 대비해 맞선다.",
    observe: "안전한 곳에 몸을 숨기고 움직임과 주변 단서를 살핀다.",
    instinct: "가장 강하게 끌리는 방향으로 망설이지 않고 움직인다."
  };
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
