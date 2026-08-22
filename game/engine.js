const crypto = require("crypto");
const { openingChoices, openingStory } = require("./constants");
const { validateOutcome } = require("./outcome");

function createGameEngine(options) {
  if (!options || typeof options.storyGenerator?.generate !== "function") {
    throw new Error("createGameEngine requires a storyGenerator.");
  }

  const storyGenerator = options.storyGenerator;
  const maxGenerationAttempts = positiveInteger(options.maxGenerationAttempts, 3);
  const duplicateHistoryLimit = options.duplicateHistoryLimit ??
    (storyGenerator.kind === "rule" ? 0 : Number.POSITIVE_INFINITY);
  const onHealthChange = options.onHealthChange ?? (() => {});
  const seedFactory = options.seedFactory ?? crypto.randomUUID;
  let state = createInitialState(storyGenerator.getInitialEvent?.(), seedFactory());

  function getState() {
    return structuredClone(state);
  }

  function reset() {
    state = createInitialState(storyGenerator.getInitialEvent?.(), seedFactory());
    onHealthChange(state.health);
    return getState();
  }

  async function applyChoice(choiceId, source = "web") {
    const choice = state.currentChoices.find((item) => item.id === choiceId);
    if (!choice) throw gameError("INVALID_CHOICE", `Unknown choice: ${choiceId}`, 400);
    if (state.gameOver) {
      throw gameError("GAME_OVER", "체력이 0입니다. 새 게임을 시작해 주세요.", 409);
    }

    const currentStory = state.scene;
    const currentEventId = state.currentEventId;
    const eventKey = currentEventId ?? createEventKey(currentStory);
    const previousResults = state.history
      .filter((entry) => {
        return (entry.eventId ?? entry.eventKey) === eventKey && entry.selectedChoice.id === choice.id;
      })
      .map((entry) => ({
        outcomeKey: entry.outcomeKey,
        result: entry.result,
        nextStory: entry.nextStory,
        effects: entry.effects
      }));

    let outcome = null;
    let lastError = null;
    const rejectedResults = [...previousResults];
    const normalizedDuplicateLimit = Math.max(0, Math.trunc(duplicateHistoryLimit));
    const duplicateComparisonResults = Number.isFinite(duplicateHistoryLimit)
      ? normalizedDuplicateLimit === 0
        ? []
        : previousResults.slice(-normalizedDuplicateLimit)
      : previousResults;

    for (let attempt = 1; attempt <= maxGenerationAttempts; attempt += 1) {
      try {
        const candidate = validateOutcome(
          await storyGenerator.generate({
            currentStory,
            currentEventId,
            currentChoices: state.currentChoices,
            selectedChoice: {
              id: choice.id,
              label: choice.label,
              meaning: choice.tone,
              action: choice.action
            },
            state: stateForStoryGenerator(state),
            history: state.history,
            previousResults: rejectedResults,
            variationNonce: crypto.randomUUID(),
            attempt
          })
        );

        if (isDuplicateOutcome(candidate, duplicateComparisonResults)) {
          rejectedResults.push(candidate);
          lastError = new Error(`Duplicate story outcome: ${candidate.outcomeKey}`);
          continue;
        }

        if (!hasMaterialStateChange(candidate, state)) {
          throw new Error("Story outcome does not actually change the current state.");
        }

        outcome = candidate;
        break;
      } catch (error) {
        lastError = error;
      }
    }

    if (!outcome) {
      const reason = lastError?.message ?? "unknown story generation error";
      throw gameError("STORY_GENERATION_FAILED", `스토리를 생성하지 못했습니다: ${reason}`, 502);
    }

    applyOutcome({ choice, source, currentStory, currentEventId, eventKey, outcome });
    return getState();
  }

  function applyOutcome({ choice, source, currentStory, currentEventId, eventKey, outcome }) {
    const availableChoices = state.currentChoices.map((item) => ({ ...item }));
    const healthBefore = state.health;
    const healthAfter = clamp(healthBefore + outcome.healthDelta, 0, state.maxHealth);
    const itemSet = new Set(state.items);
    outcome.removeItems.forEach((item) => itemSet.delete(item));
    outcome.addItems.forEach((item) => itemSet.add(item));

    state.turn += 1;
    state.health = healthAfter;
    state.items = [...itemSet];
    state.flags = { ...state.flags, ...outcome.setFlags };
    state.traits[choice.id] += 1;
    state.lastChoice = { id: choice.id, label: choice.label, action: choice.action, source };
    state.lastResult = outcome.result;

    const historyEntry = {
      turn: state.turn,
      eventId: currentEventId ?? eventKey,
      eventKey,
      arcPhase: state.arcPhase,
      story: currentStory,
      availableChoices: availableChoices.map(({ id, label, action }) => ({ id, label, action })),
      selectedChoice: { id: choice.id, label: choice.label, action: choice.action },
      result: outcome.result,
      nextStory: outcome.nextStory,
      nextEventId: outcome.nextEventId ?? null,
      outcomeKey: outcome.outcomeKey,
      effects: {
        healthDelta: healthAfter - healthBefore,
        addItems: outcome.addItems,
        removeItems: outcome.removeItems,
        setFlags: outcome.setFlags
      },
      healthAfter,
      source
    };

    state.history.push(historyEntry);
    state.log = state.history
      .slice(-8)
      .reverse()
      .map((entry) => {
        return `${entry.turn}턴 · ${entry.selectedChoice.label} (${entry.selectedChoice.action}): ${entry.result}`;
      });

    if (state.health <= 0) {
      state.gameOver = true;
      state.scene = `체력이 모두 소진되었다. ${state.turn}턴 동안 살아남았다. 새 게임 버튼을 눌러 다시 시작할 수 있다.`;
      state.log = [`게임 종료 · ${state.turn}턴 생존`, ...state.log].slice(0, 8);
    } else {
      state.scene = outcome.nextStory;
      state.currentChoices = outcome.nextChoices;
      if (outcome.nextEventId) state.currentEventId = outcome.nextEventId;
      if (outcome.nextArcPhase) state.arcPhase = outcome.nextArcPhase;
    }

    onHealthChange(state.health);
  }

  return { applyChoice, getState, reset };
}

function createInitialState(initialEvent, seed) {
  const initialChoices = Array.isArray(initialEvent?.choices)
    ? initialEvent.choices.map((choice) => ({ ...choice }))
    : openingChoices.map((choice) => ({ ...choice }));
  return {
    turn: 0,
    health: 4,
    maxHealth: 4,
    gameOver: false,
    scene: initialEvent?.scene ?? openingStory,
    currentEventId: initialEvent?.id ?? null,
    arcPhase: initialEvent?.phase ?? "setup",
    seed: String(seed ?? "toython-rule-engine"),
    currentChoices: initialChoices,
    lastChoice: null,
    lastResult: null,
    items: [],
    flags: {},
    history: [],
    log: ["게임 시작 · 눈을 뜬 정체불명의 판타지 미궁에서 살아남아야 한다."],
    traits: {
      positive: 0,
      negative: 0,
      observe: 0,
      instinct: 0
    }
  };
}

function stateForStoryGenerator(state) {
  return {
    turn: state.turn,
    health: state.health,
    maxHealth: state.maxHealth,
    currentEventId: state.currentEventId,
    arcPhase: state.arcPhase,
    seed: state.seed,
    items: [...state.items],
    flags: { ...state.flags },
    traits: { ...state.traits }
  };
}

function createEventKey(story) {
  return crypto.createHash("sha256").update(normalizeText(story)).digest("hex").slice(0, 16);
}

function isDuplicateOutcome(candidate, previousResults) {
  const candidateKey = normalizeText(candidate.outcomeKey);
  const candidateResult = normalizeText(candidate.result);
  const candidateMechanical = mechanicalSignature(candidate);

  return previousResults.some((previous) => {
    return (
      normalizeText(previous.outcomeKey) === candidateKey ||
      normalizeText(previous.result) === candidateResult ||
      mechanicalSignature(previous) === candidateMechanical
    );
  });
}

function hasMaterialStateChange(outcome, currentState) {
  const nextHealth = clamp(currentState.health + outcome.healthDelta, 0, currentState.maxHealth);
  if (nextHealth !== currentState.health) return true;

  const items = new Set(currentState.items);
  if (outcome.addItems.some((item) => !items.has(item))) return true;
  if (outcome.removeItems.some((item) => items.has(item))) return true;

  return Object.entries(outcome.setFlags).some(([key, value]) => {
    return !Object.prototype.hasOwnProperty.call(currentState.flags, key) || !Object.is(currentState.flags[key], value);
  });
}

function mechanicalSignature(outcome) {
  const effects = outcome.effects ?? outcome;
  return JSON.stringify({
    nextStory: normalizeText(outcome.nextStory),
    healthDelta: effects.healthDelta ?? 0,
    addItems: [...(effects.addItems ?? [])].sort(),
    removeItems: [...(effects.removeItems ?? [])].sort(),
    setFlags: Object.fromEntries(Object.entries(effects.setFlags ?? {}).sort(([a], [b]) => a.localeCompare(b)))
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
  createEventKey,
  createGameEngine,
  createInitialState,
  hasMaterialStateChange,
  isDuplicateOutcome,
  normalizeText,
  stateForStoryGenerator,
  stateForStoryApi: stateForStoryGenerator
};
