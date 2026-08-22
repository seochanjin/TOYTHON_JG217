const turnEl = document.querySelector("#turn");
const healthEl = document.querySelector("#health");
const sceneTextEl = document.querySelector("#sceneText");
const resultPanelEl = document.querySelector("#resultPanel");
const resultTextEl = document.querySelector("#resultText");
const controlsEl = document.querySelector("#controls");
const logEl = document.querySelector("#log");
const traitsEl = document.querySelector("#traits");
const inventoryEl = document.querySelector("#inventory");
const storyStatusEl = document.querySelector("#storyStatus");
const bleStatusEl = document.querySelector("#bleStatus");
const errorMessageEl = document.querySelector("#errorMessage");
const resetButton = document.querySelector("#resetButton");

let isSending = false;
let mutationVersion = 0;
let lastPayload = null;

async function loadState() {
  if (isSending) return;
  const requestedAtVersion = mutationVersion;
  try {
    const payload = await requestJson("/api/state");
    if (isSending || requestedAtVersion !== mutationVersion) return;
    render(payload);
  } catch (error) {
    showError(error.message);
  }
}

async function sendChoice(choice) {
  if (isSending || lastPayload?.state?.gameOver) return;
  isSending = true;
  mutationVersion += 1;
  showError("");
  updateInteractionState();
  storyStatusEl.textContent = "스토리: 다음 전개 생성 중…";

  try {
    const payload = await requestJson("/api/input", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ choice, source: "web" })
    });
    render(payload);
  } catch (error) {
    if (error.payload) render(error.payload);
    showError(error.message);
  } finally {
    isSending = false;
    updateInteractionState();
  }
}

async function resetGame() {
  if (isSending) return;
  isSending = true;
  mutationVersion += 1;
  showError("");
  updateInteractionState();
  try {
    render(await requestJson("/api/reset", { method: "POST" }));
  } catch (error) {
    if (error.payload) render(error.payload);
    showError(error.message);
  } finally {
    isSending = false;
    updateInteractionState();
  }
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload.error || `요청 실패 (${response.status})`);
    error.payload = payload;
    throw error;
  }
  return payload;
}

function render(payload) {
  const { state, choices, ble, story } = payload;
  lastPayload = payload;
  turnEl.textContent = state.turn;
  sceneTextEl.textContent = state.scene;

  resultPanelEl.hidden = !state.lastResult;
  resultTextEl.textContent = state.lastResult || "";

  storyStatusEl.textContent = story.mode === "remote"
    ? `스토리 API · ${story.model || "모델 미설정"} · ${translateServiceTier(story.serviceTier)}: ${translateStoryStatus(story.status)}`
    : "스토리: 로컬 테스트 생성기";
  bleStatusEl.textContent = ble.enabled
    ? `보드 연결: ${ble.status}`
    : "보드 연결: 웹 버튼 테스트 모드";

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
    const title = document.createElement("strong");
    const tone = document.createElement("span");
    button.className = "choice";
    button.type = "button";
    title.textContent = `${index + 1}. ${choice.label}`;
    tone.textContent = choice.tone;
    button.append(title, tone);
    button.addEventListener("click", () => sendChoice(choice.id));
    controlsEl.append(button);
  });

  inventoryEl.replaceChildren();
  const inventoryLabel = document.createElement("span");
  inventoryLabel.className = "inventoryLabel";
  inventoryLabel.textContent = "아이템";
  inventoryEl.append(inventoryLabel);
  if (state.items.length === 0) {
    const empty = document.createElement("span");
    empty.className = "inventoryEmpty";
    empty.textContent = "없음";
    inventoryEl.append(empty);
  } else {
    state.items.forEach((item) => {
      const badge = document.createElement("span");
      badge.className = "itemBadge";
      badge.textContent = item;
      inventoryEl.append(badge);
    });
  }

  traitsEl.replaceChildren();
  choices.forEach((choice) => {
    const item = document.createElement("div");
    const label = document.createTextNode(choice.label);
    const count = document.createElement("strong");
    item.className = "trait";
    count.textContent = state.traits[choice.id];
    item.append(label, count);
    traitsEl.append(item);
  });

  logEl.replaceChildren();
  state.log.forEach((line) => {
    const paragraph = document.createElement("p");
    paragraph.textContent = line;
    logEl.append(paragraph);
  });

  document.body.classList.toggle("gameOver", state.gameOver);
  updateInteractionState();
}

function updateInteractionState() {
  const disabled = isSending || Boolean(lastPayload?.state?.gameOver);
  controlsEl.querySelectorAll("button").forEach((button) => {
    button.disabled = disabled;
  });
  controlsEl.classList.toggle("loading", isSending);
  resetButton.disabled = isSending;
}

function translateStoryStatus(status) {
  if (status === "ready") return "준비됨";
  if (status.startsWith("error:")) return "오류";
  if (status.startsWith("configuration error:")) return "API 키 입력 필요";
  return status;
}

function translateServiceTier(serviceTier) {
  if (serviceTier === "fast") return "Fast";
  if (serviceTier === "default") return "Standard";
  return serviceTier || "서비스 모드 미설정";
}

function showError(message) {
  errorMessageEl.hidden = !message;
  errorMessageEl.textContent = message;
}

resetButton.addEventListener("click", resetGame);
loadState();
setInterval(loadState, 600);
