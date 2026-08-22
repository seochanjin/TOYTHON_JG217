const { choices } = require("./constants");

function validateOutcome(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Story outcome must be a JSON object.");
  }

  const result = cleanRequiredText(input.result, "result", 700);
  const nextStory = cleanRequiredText(input.nextStory, "nextStory", 500);
  const nextChoices = cleanNextChoices(input.nextChoices);
  const outcomeKey = cleanRequiredText(input.outcomeKey, "outcomeKey", 100);
  const rawHealthDelta = Number(input.healthDelta ?? 0);
  if (!Number.isFinite(rawHealthDelta)) throw new Error("Story outcome healthDelta must be a number.");
  const healthDelta = clamp(Math.trunc(rawHealthDelta), -2, 1);
  const addItems = cleanStringArray(input.addItems);
  const removeItems = cleanStringArray(input.removeItems);
  const setFlags = cleanFlags(input.setFlags);
  const nextEventId = cleanOptionalText(input.nextEventId, 100);
  const nextArcPhase = cleanOptionalText(input.nextArcPhase, 40);

  if (
    healthDelta === 0 &&
    addItems.length === 0 &&
    removeItems.length === 0 &&
    Object.keys(setFlags).length === 0
  ) {
    throw new Error("Story outcome must change health, items, or flags.");
  }

  return {
    result,
    nextStory,
    nextChoices,
    outcomeKey,
    healthDelta,
    addItems,
    removeItems,
    setFlags,
    ...(nextEventId ? { nextEventId } : {}),
    ...(nextArcPhase ? { nextArcPhase } : {})
  };
}

function cleanRequiredText(value, field, maxLength) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`Story outcome is missing ${field}.`);
  return value.trim().slice(0, maxLength);
}

function cleanOptionalText(value, maxLength) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, maxLength) : "";
}

function cleanNextChoices(value) {
  if (!value || typeof value !== "object") {
    throw new Error("Story outcome is missing nextChoices.");
  }
  const source = Array.isArray(value)
    ? Object.fromEntries(
        value
          .filter((entry) => entry && typeof entry === "object")
          .map((entry) => [entry.id, entry.action])
      )
    : value;

  const normalized = choices.map(({ id, label, tone }) => ({
    id,
    label,
    tone,
    action: cleanRequiredText(source[id], `nextChoices.${id}`, 180)
  }));
  const uniqueActions = new Set(
    normalized.map((choice) => choice.action.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""))
  );
  if (uniqueActions.size !== choices.length) {
    throw new Error("Story outcome nextChoices must contain four distinct actions.");
  }
  return normalized;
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

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

module.exports = { validateOutcome };
