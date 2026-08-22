const crypto = require("crypto");
const { choices, openingEncounter } = require("./constants");
const { validateEncounter } = require("./story-service");

function createGameEngine(options) {
  if (!options || typeof options.storyGenerator?.generate !== "function") {
    throw new Error("createGameEngine requires a storyGenerator.");
  }

  const storyGenerator = options.storyGenerator;
  const maxGenerationAttempts = positiveInteger(options.maxGenerationAttempts, 3);
  const onHealthChange = options.onHealthChange ?? (() => {});
  const initialEncounter = validateEncounter(options.initialEncounter ?? openingEncounter);
  let activeEncounter = structuredClone(initialEncounter);
  let state = createInitialState(activeEncounter.scene);

  function getState() {
    return structuredClone(state);
  }

  function reset() {
    activeEncounter = structuredClone(initialEncounter);
    state = createInitialState(activeEncounter.scene);
    onHealthChange(state.health);
    return getState();
  }

  async function applyChoice(choiceId, source = "web") {
    const choice = choices.find((item) => item.id === choiceId);
    if (!choice) throw gameError("INVALID_CHOICE", `Unknown choice: ${choiceId}`, 400);
    if (state.gameOver) {
      throw gameError("GAME_OVER", "체력이 0입니다. 새 게임을 시작해 주세요.", 409);
    }

    const outcome = activeEncounter.resolutions[choice.id];
    if (!outcome) {
      throw gameError("MISSING_RESOLUTION", `No prepared resolution for: ${choiceId}`, 500);
    }

    const healthBefore = state.health;
    const healthAfter = clamp(healthBefore + outcome.healthDelta, 0, state.maxHealth);
    const turn = state.turn + 1;
    const nextFlags = { ...state.flags, ...outcome.setFlags };
    const nextTraits = { ...state.traits, [choice.id]: state.traits[choice.id] + 1 };
    const historyEntry = createHistoryEntry({
      turn,
      encounter: activeEncounter,
      choice,
      source,
      outcome,
      healthBefore,
      healthAfter
    });
    const projectedHistory = [...state.history, historyEntry];
    const projectedState = {
      ...state,
      turn,
      health: healthAfter,
      flags: nextFlags,
      traits: nextTraits
    };

    let nextEncounter = null;
    if (healthAfter > 0) {
      let lastError = null;
      const rejectedEncounters = [];

      for (let attempt = 1; attempt <= maxGenerationAttempts; attempt += 1) {
        try {
          const candidate = validateEncounter(
            await storyGenerator.generate({
              state: stateForStoryApi(projectedState),
              history: projectedHistory,
              rejectedEncounters,
              variationNonce: crypto.randomUUID(),
              attempt
            })
          );

          if (isDuplicateEncounter(candidate, projectedHistory)) {
            rejectedEncounters.push({
              eventId: candidate.eventId,
              eventType: candidate.eventType,
              scene: candidate.scene
            });
            lastError = new Error(`Duplicate story encounter: ${candidate.eventId}`);
            continue;
          }

          nextEncounter = candidate;
          break;
        } catch (error) {
          lastError = error;
        }
      }

      if (!nextEncounter) {
        const reason = lastError?.message ?? "unknown story generation error";
        throw gameError("STORY_GENERATION_FAILED", `다음 사건을 생성하지 못했습니다: ${reason}`, 502);
      }
    }

    applyPreparedTurn({
      turn,
      choice,
      source,
      outcome,
      healthAfter,
      nextFlags,
      nextTraits,
      historyEntry,
      nextEncounter
    });
    return getState();
  }

  function applyPreparedTurn({
    turn,
    choice,
    source,
    outcome,
    healthAfter,
    nextFlags,
    nextTraits,
    historyEntry,
    nextEncounter
  }) {
    state.turn = turn;
    state.health = healthAfter;
    state.flags = nextFlags;
    state.traits = nextTraits;
    state.lastChoice = { id: choice.id, label: choice.label, source };
    state.lastAction = outcome.interpretedAction;
    state.lastResult = outcome.result;
    state.history.push(historyEntry);
    state.log = state.history
      .slice(-8)
      .reverse()
      .map((entry) => {
        return `${entry.turn}턴 · ${entry.selectedChoice.label}: ${entry.interpretedAction} ${entry.result}`;
      });

    if (state.health <= 0) {
      state.gameOver = true;
      state.scene = `미로가 마지막 생명 신호를 삼켰다. ${state.turn}턴 동안 살아남았다. 새 게임 버튼을 눌러 다시 시작할 수 있다.`;
      state.log = [`게임 종료 · ${state.turn}턴 생존`, ...state.log].slice(0, 8);
    } else {
      activeEncounter = nextEncounter;
      state.scene = nextEncounter.scene;
    }

    onHealthChange(state.health);
  }

  return { applyChoice, getState, reset };
}

function createHistoryEntry({
  turn,
  encounter,
  choice,
  source,
  outcome,
  healthBefore,
  healthAfter
}) {
  return {
    turn,
    eventId: encounter.eventId,
    eventType: encounter.eventType,
    story: encounter.scene,
    availableChoices: choices.map(({ id, label }) => ({ id, label })),
    selectedChoice: { id: choice.id, label: choice.label },
    interpretedAction: outcome.interpretedAction,
    result: outcome.result,
    outcomeKey: outcome.outcomeKey,
    effects: {
      healthDelta: healthAfter - healthBefore,
      setFlags: outcome.setFlags
    },
    healthAfter,
    source
  };
}

function createInitialState(scene = openingEncounter.scene) {
  return {
    turn: 0,
    health: 4,
    maxHealth: 4,
    gameOver: false,
    scene,
    lastChoice: null,
    lastAction: null,
    lastResult: null,
    flags: {},
    history: [],
    log: ["게임 시작 · 도시를 집어삼킨 미로에서 살아남아야 한다."],
    traits: Object.fromEntries(choices.map((choice) => [choice.id, 0]))
  };
}

function stateForStoryApi(state) {
  return {
    turn: state.turn,
    health: state.health,
    maxHealth: state.maxHealth,
    flags: { ...state.flags },
    traits: { ...state.traits }
  };
}

function isDuplicateEncounter(candidate, history) {
  const candidateId = normalizeText(candidate.eventId);
  const candidateScene = normalizeText(candidate.scene);
  return history.some((entry) => {
    return normalizeText(entry.eventId) === candidateId || normalizeText(entry.story) === candidateScene;
  });
}

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "")
    .trim();
}

function gameError(code, message, statusCode) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

function positiveInteger(value, fallback) {
  return Number.isInteger(Number(value)) && Number(value) > 0 ? Number(value) : fallback;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

module.exports = {
  createGameEngine,
  createHistoryEntry,
  createInitialState,
  isDuplicateEncounter,
  normalizeText,
  stateForStoryApi
};
