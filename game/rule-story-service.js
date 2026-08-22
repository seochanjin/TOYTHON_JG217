const { choices } = require("./constants");
const { allEvents } = require("./events");
const { createRuleDirector } = require("./rule-director");

function createRuleStoryService(options = {}) {
  const director = createRuleDirector({
    events: options.events ?? allEvents,
    randomFactory: options.randomFactory
  });
  let lastError = null;
  let lastGeneratedAt = null;
  let lastLatencyMs = null;

  async function generate(context) {
    const startedAt = Date.now();
    try {
      const outcome = director.resolve(context);
      lastError = null;
      lastGeneratedAt = new Date().toISOString();
      lastLatencyMs = Date.now() - startedAt;
      return outcome;
    } catch (error) {
      lastError = error.message;
      lastLatencyMs = Date.now() - startedAt;
      throw error;
    }
  }

  function getInitialEvent() {
    const event = director.getOpeningEvent();
    return {
      id: event.id,
      phase: event.phase,
      scene: event.scene,
      choices: choices.map(({ id, label, tone }) => ({
        id,
        label,
        tone,
        action: event.choices[id].action
      }))
    };
  }

  function getStatus() {
    return {
      mode: "rule",
      configured: true,
      model: null,
      serviceTier: null,
      reasoningEffort: null,
      textVerbosity: null,
      status: lastError ? `error: ${lastError}` : "ready",
      lastGeneratedAt,
      lastLatencyMs
    };
  }

  return { kind: "rule", generate, getInitialEvent, getStatus };
}

module.exports = { createRuleStoryService };
