const chapterEl = document.querySelector("#chapter");
const sceneTextEl = document.querySelector("#sceneText");
const resultLineEl = document.querySelector("#resultLine");
const controlsEl = document.querySelector("#controls");
const summaryEl = document.querySelector("#summary");
const resetButton = document.querySelector("#resetButton");

let knownChoices = [];
let isSending = false;
let lastTurn = -1;
let lastScene = "";
let typeTimer = null;
let resultTimer = null;

async function loadState() {
  const res = await fetch("/api/state");
  const payload = await res.json();
  knownChoices = payload.choices;
  render(payload);
}

async function sendChoice(choice) {
  if (isSending) return;
  isSending = true;
  resultLineEl.textContent = "판정 중...";
  controlsEl.classList.add("locked");
  try {
    const res = await fetch("/api/input", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ choice, source: "phone" })
    });
    render(await res.json(), { forceDrama: true });
  } finally {
    window.setTimeout(() => {
      isSending = false;
      controlsEl.classList.remove("locked");
    }, 900);
  }
}

async function resetGame() {
  const res = await fetch("/api/reset", { method: "POST" });
  render(await res.json());
}

function render(payload) {
  const { state, choices } = payload;
  const shouldAnimate = state.turn !== lastTurn || state.scene !== lastScene;
  lastTurn = state.turn;
  lastScene = state.scene;

  chapterEl.textContent = `TURN ${state.turn}`;
  document.body.dataset.tone = state.sceneTone || "neutral";
  if (shouldAnimate) {
    sceneTextEl.textContent = "";
    typeResult(resultText(state), () => typeScene(state.scene));
    playOutcomeEffect(state);
  } else if (!typeTimer && !resultTimer) {
    sceneTextEl.textContent = state.scene;
    resultLineEl.textContent = resultText(state);
  }

  controlsEl.replaceChildren();
  choices.forEach((choice, index) => {
    const button = document.createElement("button");
    button.className = "choice";
    button.type = "button";
    button.innerHTML = `<em>${index + 1}</em><strong>${choice.label}</strong><span>${choice.tone}</span>`;
    button.addEventListener("click", () => sendChoice(choice.id));
    controlsEl.append(button);
  });

  renderSummary(state, choices);
}

function resultText(state) {
  return state.turn > 0
    ? formatResult(state.log[0] || "")
    : "아직 이전 선택이 없다. 첫 사건의 성격을 판정한다.";
}

function formatResult(logLine) {
  return logLine.replace(/^\d+턴:\s*.+?\s*-\s*/, "");
}

function playOutcomeEffect(state) {
  if (state.turn <= 0 || !state.lastOutcome) return;

  const effectClass = state.lastOutcome.healed
    ? "outcome-heal"
    : state.lastOutcome.damaged
      ? "outcome-damage"
      : null;
  if (!effectClass) return;

  document.body.classList.remove("outcome-heal", "outcome-damage");
  window.requestAnimationFrame(() => {
    document.body.classList.add(effectClass);
    window.setTimeout(() => document.body.classList.remove(effectClass), 1360);
  });
}

function renderSummary(state, choices) {
  summaryEl.replaceChildren();
  summaryEl.classList.toggle("visible", state.gameOver);
  if (!state.gameOver) return;

  const title = document.createElement("h2");
  title.textContent = `${state.turn}턴 생존`;
  summaryEl.append(title);

  const grid = document.createElement("div");
  grid.className = "summaryGrid";
  choices.forEach((choice) => {
    const item = document.createElement("div");
    item.className = "summaryItem";
    item.innerHTML = `<span>${choice.label}</span><strong>${state.traits[choice.id]}</strong>`;
    grid.append(item);
  });
  summaryEl.append(grid);
}

function typeScene(text) {
  window.clearInterval(typeTimer);
  sceneTextEl.textContent = "";
  let index = 0;
  typeTimer = window.setInterval(() => {
    sceneTextEl.textContent = text.slice(0, index);
    index += 1;
    if (index > text.length) {
      window.clearInterval(typeTimer);
      typeTimer = null;
    }
  }, 22);
}

function typeResult(text, onDone) {
  window.clearInterval(resultTimer);
  resultLineEl.textContent = "";
  let index = 0;
  resultTimer = window.setInterval(() => {
    resultLineEl.textContent = text.slice(0, index);
    index += 1;
    if (index > text.length) {
      window.clearInterval(resultTimer);
      resultTimer = null;
      if (onDone) onDone();
    }
  }, 22);
}

resetButton.addEventListener("click", resetGame);
loadState();
setInterval(loadState, 600);
