const turnEl = document.querySelector("#turn");
const healthEl = document.querySelector("#health");
const sceneTextEl = document.querySelector("#sceneText");
const controlsEl = document.querySelector("#controls");
const logEl = document.querySelector("#log");
const traitsEl = document.querySelector("#traits");
const bleStatusEl = document.querySelector("#bleStatus");
const resetButton = document.querySelector("#resetButton");

let knownChoices = [];
let isSending = false;

async function loadState() {
  const res = await fetch("/api/state");
  const payload = await res.json();
  knownChoices = payload.choices;
  render(payload);
}

async function sendChoice(choice) {
  if (isSending) return;
  isSending = true;
  try {
    const res = await fetch("/api/input", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ choice, source: "phone" })
    });
    render(await res.json());
  } finally {
    isSending = false;
  }
}

async function resetGame() {
  const res = await fetch("/api/reset", { method: "POST" });
  render(await res.json());
}

function render(payload) {
  const { state, choices, ble } = payload;
  turnEl.textContent = state.turn;
  sceneTextEl.textContent = state.scene;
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
    button.innerHTML = `<strong>${index + 1}. ${choice.label}</strong><span>${choice.tone}</span>`;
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

resetButton.addEventListener("click", resetGame);
loadState();
setInterval(loadState, 600);
