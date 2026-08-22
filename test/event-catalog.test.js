const test = require("node:test");
const assert = require("node:assert/strict");
const {
  allEvents,
  coreEvents,
  rivalEvents,
  mutationEvents
} = require("../game/events");

const choiceIds = ["positive", "negative", "observe", "instinct"];
const phases = ["setup", "development", "crisis", "payoff"];

test("event catalog has three complete four-phase arcs", () => {
  assert.equal(coreEvents.length, 4);
  assert.equal(rivalEvents.length, 4);
  assert.equal(mutationEvents.length, 4);
  assert.equal(allEvents.length, 12);

  for (const phase of phases) {
    assert.equal(
      allEvents.filter((event) => event.phase === phase).length,
      3,
      `${phase} phase must have exactly three events.`
    );
  }
});

test("every event has four choices and every choice has two outcomes", () => {
  let outcomeCount = 0;

  for (const event of allEvents) {
    assert.deepEqual(
      Object.keys(event.choices).sort(),
      [...choiceIds].sort(),
      `${event.id} must expose exactly the four fixed choices.`
    );

    for (const choiceId of choiceIds) {
      const choice = event.choices[choiceId];
      assert.equal(typeof choice.action, "string");
      assert.notEqual(choice.action.trim(), "");
      assert.equal(
        choice.outcomes.length,
        2,
        `${event.id}/${choiceId} must have exactly two outcomes.`
      );
      outcomeCount += choice.outcomes.length;
    }
  }

  assert.equal(outcomeCount, 96);
});

test("event and outcome ids are globally unique and all links resolve", () => {
  const eventIds = new Set();
  const globalIds = new Set();

  for (const event of allEvents) {
    assert.equal(typeof event.id, "string");
    assert.notEqual(event.id.trim(), "");
    assert.equal(eventIds.has(event.id), false, `Duplicate event id: ${event.id}`);
    assert.equal(globalIds.has(event.id), false, `Duplicate global id: ${event.id}`);
    eventIds.add(event.id);
    globalIds.add(event.id);
  }

  for (const event of allEvents) {
    for (const choiceId of choiceIds) {
      for (const outcome of event.choices[choiceId].outcomes) {
        assert.equal(typeof outcome.id, "string");
        assert.notEqual(outcome.id.trim(), "");
        assert.equal(globalIds.has(outcome.id), false, `Duplicate global id: ${outcome.id}`);
        globalIds.add(outcome.id);

        assert.equal(typeof outcome.nextEventId, "string");
        assert.notEqual(outcome.nextEventId.trim(), "");
        assert.equal(
          eventIds.has(outcome.nextEventId),
          true,
          `Unknown nextEventId ${outcome.nextEventId} from ${outcome.id}`
        );
      }
    }
  }
});
