const turnEl = document.querySelector("#turn");
const chapterEl = document.querySelector("#chapter");
const healthEl = document.querySelector("#health");
const sceneTextEl = document.querySelector("#sceneText");
const resultLineEl = document.querySelector("#resultLine");
const controlsEl = document.querySelector("#controls");
const logEl = document.querySelector("#log");
const traitsEl = document.querySelector("#traits");
const bleStatusEl = document.querySelector("#bleStatus");
const resetButton = document.querySelector("#resetButton");

let knownChoices = [];
let isSending = false;
let lastTurn = -1;
let lastScene = "";
let typeTimer = null;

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
  const { state, choices, ble } = payload;
  const shouldAnimate = state.turn !== lastTurn || state.scene !== lastScene;
  lastTurn = state.turn;
  lastScene = state.scene;

  turnEl.textContent = state.turn;
  chapterEl.textContent = `TURN ${state.turn}`;
  if (shouldAnimate) {
    typeScene(state.scene);
  } else if (!typeTimer) {
    sceneTextEl.textContent = state.scene;
  }

  const result = state.log[0] || "";
  resultLineEl.textContent = state.turn > 0 ? result : "텍스트를 읽고 이 사건의 성격을 판정한다.";
  bleStatusEl.textContent = ble.enabled ? `보드 연결: ${ble.status}` : "보드 연결: 웹 버튼 테스트 모드";

  healthEl.replaceChildren();
  for (let i = 0; i < state.maxHealth; i += 1) {
    const bar = document.createElement("div");
    bar.className = "healthBar";
    if (i < state.health) bar.classList.add("active");
    if (state.health <= 1) bar.classList.add("low");
    healthEl.append(bar);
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

  traitsEl.replaceChildren();
  choices.forEach((choice) => {
    const item = document.createElement("div");
    item.className = "trait";
    item.innerHTML = `${choice.label}<strong>${state.traits[choice.id]}</strong>`;
    traitsEl.append(item);
  });

  logEl.replaceChildren();
  state.log.forEach((line) => {
    const p = document.createElement("p");
    p.textContent = line;
    logEl.append(p);
  });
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

resetButton.addEventListener("click", resetGame);
loadState();
setInterval(loadState, 600);
