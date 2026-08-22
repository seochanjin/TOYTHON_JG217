const { choices } = require("./constants");
const { createSeededRandom, weightedPick } = require("./random");

const PHASES = Object.freeze(["setup", "development", "crisis", "payoff"]);

function createRuleDirector(options = {}) {
  const events = options.events ?? [];
  const randomFactory = options.randomFactory ?? createSeededRandom;
  const eventById = validateEventCatalog(events);
  const openingEvent = events.find((event) => event.phase === "setup") ?? events[0];

  function getOpeningEvent() {
    return openingEvent;
  }

  function resolve(context) {
    const currentEvent = findCurrentEvent(context, events, eventById, openingEvent);
    const choiceId = context.selectedChoice?.id;
    const choiceRule = currentEvent.choices[choiceId];
    if (!choiceRule) {
      throw new Error(`Rule event ${currentEvent.id} does not support choice ${choiceId}.`);
    }

    const ruleContext = {
      ...context,
      currentEvent,
      choiceRule,
      state: context.state ?? {},
      history: Array.isArray(context.history) ? context.history : []
    };
    const eligible = choiceRule.outcomes.filter((outcome) => {
      return typeof outcome.when !== "function" || outcome.when(ruleContext);
    });
    if (eligible.length === 0) {
      throw new Error(`Rule event ${currentEvent.id}/${choiceId} has no eligible outcome.`);
    }

    const previousForChoice = ruleContext.history.filter((entry) => {
      const eventId = entry.eventId ?? entry.eventKey;
      return eventId === currentEvent.id && entry.selectedChoice?.id === choiceId;
    });
    const usedKeys = new Set(previousForChoice.map((entry) => entry.outcomeKey));
    let candidates = eligible.filter((outcome) => !usedKeys.has(outcome.id));
    if (candidates.length === 0) {
      const lastKey = previousForChoice.at(-1)?.outcomeKey;
      candidates = eligible.filter((outcome) => outcome.id !== lastKey);
    }
    if (candidates.length === 0) candidates = eligible;

    const random = randomFactory(createTurnSeed(ruleContext, currentEvent.id, choiceId));
    const selectedOutcome = weightedPick(candidates, random, (outcome) => outcome.weight ?? 1);
    if (!selectedOutcome) {
      throw new Error(`Rule event ${currentEvent.id}/${choiceId} could not select an outcome.`);
    }

    const outcomeContext = { ...ruleContext, selectedOutcome };
    const nextEventId = resolveValue(selectedOutcome.nextEventId, outcomeContext);
    const requestedNextEvent = eventById.get(nextEventId) ?? fallbackNextEvent(events, currentEvent);
    const nextEvent = currentEvent.phase === "payoff" && requestedNextEvent?.phase === "setup"
      ? selectNextSetupEvent(events, ruleContext.history, currentEvent, random)
      : requestedNextEvent;
    if (!nextEvent) throw new Error(`Rule event ${currentEvent.id} has no next event.`);
    const eventVisitKey = `eventVisits.${currentEvent.id}`;
    const eventVisitCount = Number(ruleContext.state.flags?.[eventVisitKey] ?? 0) + 1;

    return {
      result: resolveText(selectedOutcome.result, outcomeContext, "result"),
      nextStory: resolveText(nextEvent.scene, outcomeContext, "nextStory"),
      nextChoices: choicesObject(nextEvent),
      outcomeKey: selectedOutcome.id,
      healthDelta: resolveNumber(selectedOutcome.healthDelta, outcomeContext, 0),
      addItems: resolveArray(selectedOutcome.addItems, outcomeContext),
      removeItems: resolveArray(selectedOutcome.removeItems, outcomeContext),
      setFlags: {
        ...resolveObject(selectedOutcome.setFlags, outcomeContext),
        [eventVisitKey]: eventVisitCount
      },
      nextEventId: nextEvent.id,
      nextArcPhase: nextEvent.phase
    };
  }

  return { getOpeningEvent, resolve };
}

function validateEventCatalog(events) {
  if (!Array.isArray(events) || events.length === 0) {
    throw new Error("Rule event catalog must contain at least one event.");
  }

  const eventById = new Map();
  events.forEach((event) => {
    if (!event || typeof event !== "object" || !event.id || eventById.has(event.id)) {
      throw new Error(`Rule event has an invalid or duplicate id: ${event?.id ?? "missing"}.`);
    }
    if (!PHASES.includes(event.phase)) {
      throw new Error(`Rule event ${event.id} has an invalid phase.`);
    }
    if (typeof event.scene !== "string" || !event.scene.trim()) {
      throw new Error(`Rule event ${event.id} has no scene.`);
    }

    choices.forEach(({ id }) => {
      const choiceRule = event.choices?.[id];
      if (typeof choiceRule?.action !== "string" || !choiceRule.action.trim()) {
        throw new Error(`Rule event ${event.id} has no ${id} action.`);
      }
      if (!Array.isArray(choiceRule.outcomes) || choiceRule.outcomes.length < 2) {
        throw new Error(`Rule event ${event.id}/${id} needs at least two outcomes.`);
      }
      const outcomeIds = new Set();
      choiceRule.outcomes.forEach((outcome) => {
        if (!outcome?.id || outcomeIds.has(outcome.id)) {
          throw new Error(`Rule event ${event.id}/${id} has an invalid outcome id.`);
        }
        outcomeIds.add(outcome.id);
      });
    });

    eventById.set(event.id, event);
  });

  events.forEach((event) => {
    Object.values(event.choices).forEach((choiceRule) => {
      choiceRule.outcomes.forEach((outcome) => {
        if (typeof outcome.nextEventId === "string" && !eventById.has(outcome.nextEventId)) {
          throw new Error(`Rule outcome ${outcome.id} points to unknown event ${outcome.nextEventId}.`);
        }
      });
    });
  });

  return eventById;
}

function findCurrentEvent(context, events, eventById, openingEvent) {
  const eventId = context.currentEventId ?? context.state?.currentEventId;
  if (eventId && eventById.has(eventId)) return eventById.get(eventId);
  const sceneMatch = events.find((event) => event.scene === context.currentStory);
  return sceneMatch ?? openingEvent;
}

function fallbackNextEvent(events, currentEvent) {
  const phaseIndex = PHASES.indexOf(currentEvent.phase);
  const nextPhase = PHASES[(phaseIndex + 1) % PHASES.length];
  return events.find((event) => event.phase === nextPhase) ?? events[0];
}

function selectNextSetupEvent(events, history, currentEvent, random) {
  const setupEvents = events.filter((event) => event.phase === "setup");
  if (setupEvents.length <= 1) return setupEvents[0];

  const setupIds = new Set(setupEvents.map((event) => event.id));
  const recentSetupIds = [];
  for (let index = history.length - 1; index >= 0 && recentSetupIds.length < 2; index -= 1) {
    const eventId = history[index].eventId ?? history[index].eventKey;
    if (setupIds.has(eventId) && !recentSetupIds.includes(eventId)) recentSetupIds.push(eventId);
  }

  let candidates = setupEvents.filter((event) => {
    return event.arcId !== currentEvent.arcId && !recentSetupIds.includes(event.id);
  });
  if (candidates.length === 0) {
    candidates = setupEvents.filter((event) => event.arcId !== currentEvent.arcId);
  }
  if (candidates.length === 0) candidates = setupEvents;
  return weightedPick(candidates, random, (event) => event.weight ?? 1) ?? candidates[0];
}

function choicesObject(event) {
  return Object.fromEntries(choices.map(({ id }) => [id, event.choices[id].action]));
}

function createTurnSeed(context, eventId, choiceId) {
  const seed = context.state?.seed ?? "toython-rule-engine";
  const turn = Number(context.state?.turn ?? context.history?.length ?? 0);
  const attempt = Number(context.attempt ?? 1);
  return `${seed}:${turn}:${eventId}:${choiceId}:${attempt}`;
}

function resolveValue(value, context) {
  return typeof value === "function" ? value(context) : value;
}

function resolveText(value, context, field) {
  const resolved = resolveValue(value, context);
  if (typeof resolved !== "string" || !resolved.trim()) {
    throw new Error(`Rule outcome is missing ${field}.`);
  }
  return resolved.trim();
}

function resolveNumber(value, context, fallback) {
  const resolved = resolveValue(value, context);
  return Number.isFinite(Number(resolved)) ? Number(resolved) : fallback;
}

function resolveArray(value, context) {
  const resolved = resolveValue(value, context);
  return Array.isArray(resolved) ? [...resolved] : [];
}

function resolveObject(value, context) {
  const resolved = resolveValue(value, context);
  return resolved && typeof resolved === "object" && !Array.isArray(resolved) ? { ...resolved } : {};
}

module.exports = { PHASES, createRuleDirector, validateEventCatalog };
