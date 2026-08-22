const crypto = require("crypto");
const { choices, openingStory } = require("./constants");
const { validateOutcome } = require("./story-service");

function createGameEngine(options) {
  if (!options || typeof options.storyGenerator?.generate !== "function") {
    throw new Error("createGameEngine requires a storyGenerator.");
  }

  const storyGenerator = options.storyGenerator;
  const maxGenerationAttempts = positiveInteger(options.maxGenerationAttempts, 3);
  const onHealthChange = options.onHealthChange ?? (() => {});
  let state = createInitialState();

  function getState() {
    return structuredClone(state);
  }

  function reset() {
    state = createInitialState();
    onHealthChange(state.health);
    return getState();
  }

  async function applyChoice(choiceId, source = "web") {
    const choice = choices.find((item) => item.id === choiceId);
    if (!choice) throw gameError("INVALID_CHOICE", `Unknown choice: ${choiceId}`, 400);
    if (state.gameOver) {
      throw gameError("GAME_OVER", "체력이 0입니다. 새 게임을 시작해 주세요.", 409);
    }

    const currentStory = state.scene;
    const eventKey = createEventKey(currentStory);
    const previousResults = state.history
      .filter((entry) => entry.eventKey === eventKey && entry.selectedChoice.id === choice.id)
      .map((entry) => ({
        outcomeKey: entry.outcomeKey,
        result: entry.result,
        nextStory: entry.nextStory,
        effects: entry.effects
      }));

    let outcome = null;
    let lastError = null;
    const rejectedResults = [...previousResults];

    for (let attempt = 1; attempt <= maxGenerationAttempts; attempt += 1) {
      try {
        const candidate = validateOutcome(
          await storyGenerator.generate({
            currentStory,
            selectedChoice: { id: choice.id, label: choice.label, meaning: choice.tone },
            state: stateForStoryApi(state),
            history: state.history,
            previousResults: rejectedResults,
            variationNonce: crypto.randomUUID(),
            attempt
          })
        );

        if (isDuplicateOutcome(candidate, previousResults)) {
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

    applyOutcome({ choice, source, currentStory, eventKey, outcome });
    return getState();
  }

  function applyOutcome({ choice, source, currentStory, eventKey, outcome }) {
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
    state.lastChoice = { id: choice.id, label: choice.label, source };
    state.lastResult = outcome.result;

    const historyEntry = {
      turn: state.turn,
      eventKey,
      story: currentStory,
      availableChoices: choices.map(({ id, label }) => ({ id, label })),
      selectedChoice: { id: choice.id, label: choice.label },
      result: outcome.result,
      nextStory: outcome.nextStory,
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
      .map((entry) => `${entry.turn}턴 · ${entry.selectedChoice.label}: ${entry.result}`);

    if (state.health <= 0) {
      state.gameOver = true;
      state.scene = `체력이 모두 소진되었다. ${state.turn}턴 동안 살아남았다. 새 게임 버튼을 눌러 다시 시작할 수 있다.`;
      state.log = [`게임 종료 · ${state.turn}턴 생존`, ...state.log].slice(0, 8);
    } else {
      state.scene = outcome.nextStory;
    }

    onHealthChange(state.health);
  }

  return { applyChoice, getState, reset };
}

function createInitialState() {
  return {
    turn: 0,
    health: 4,
    maxHealth: 4,
    gameOver: false,
    scene: openingStory,
    lastChoice: null,
    lastResult: null,
    items: [],
    flags: {},
    history: [],
    log: ["게임 시작 · 고대 판타지 미로에서 살아남아야 한다."],
    traits: {
      positive: 0,
      negative: 0,
      observe: 0,
      instinct: 0
    }
  };
}

function stateForStoryApi(state) {
  return {
    turn: state.turn,
    health: state.health,
    maxHealth: state.maxHealth,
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
  stateForStoryApi
};
