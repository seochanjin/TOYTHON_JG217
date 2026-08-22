const titleEl = document.querySelector("#title");
const chapterEl = document.querySelector("#chapter");
const sceneTextEl = document.querySelector("#sceneText");
const resultLineEl = document.querySelector("#resultLine");
const controlsEl = document.querySelector("#controls");
const summaryEl = document.querySelector("#summary");
const resetButton = document.querySelector("#resetButton");
const survivalModeButton = document.querySelector("#survivalModeButton");
const mbtiModeButton = document.querySelector("#mbtiModeButton");

let isSending = false;
let lastTurn = -1;
let lastScene = "";
let typeTimer = null;
let resultTimer = null;
const TYPE_INTERVAL_MS = 12;

async function requestJson(url, options) {
  const res = await fetch(url, options);
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload.error || "요청을 처리하지 못했다.");
  }
  return payload;
}

async function loadState() {
  try {
    render(await requestJson("/api/state"));
  } catch (err) {
    resultLineEl.textContent = err.message;
  }
}

async function loadEntryScreen() {
  try {
    lastTurn = -1;
    lastScene = "";
    render(await requestJson("/api/mode", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "home" })
    }));
  } catch (err) {
    resultLineEl.textContent = err.message;
  }
}

async function sendChoice(choice) {
  if (isSending) return;
  isSending = true;
  resultLineEl.textContent = "판정 중...";
  controlsEl.classList.add("locked");
  try {
    render(await requestJson("/api/input", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ choice, source: "phone" })
    }), { forceDrama: true });
  } catch (err) {
    resultLineEl.textContent = err.message;
  } finally {
    window.setTimeout(() => {
      isSending = false;
      controlsEl.classList.remove("locked");
    }, 900);
  }
}

async function resetGame() {
  try {
    lastTurn = -1;
    lastScene = "";
    render(await requestJson("/api/reset", { method: "POST" }));
  } catch (err) {
    resultLineEl.textContent = err.message;
  }
}

async function setMode(mode) {
  try {
    lastTurn = -1;
    lastScene = "";
    render(await requestJson("/api/mode", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode })
    }));
  } catch (err) {
    resultLineEl.textContent = err.message;
  }
}

function render(payload) {
  const { state, choices } = payload;
  const shouldAnimate = state.turn !== lastTurn || state.scene !== lastScene;
  const isTyping = Boolean(typeTimer || resultTimer);
  const deferChoices = state.mode === "mbti" && shouldAnimate && !state.gameOver;
  lastTurn = state.turn;
  lastScene = state.scene;

  titleEl.textContent = state.mode === "home"
    ? "TOYTHON"
    : state.mode === "mbti"
      ? "미로 심문실"
      : "도시 미로 생존 기록";
  survivalModeButton.classList.toggle("active", state.mode === "survival");
  mbtiModeButton.classList.toggle("active", state.mode === "mbti");
  chapterEl.textContent = chapterText(state);
  document.body.dataset.tone = state.sceneTone || "neutral";
  document.body.classList.toggle("mbti-result", state.mode === "mbti" && state.gameOver && Boolean(state.result));

  if (shouldAnimate) {
    sceneTextEl.textContent = "";
    if (deferChoices) {
      controlsEl.replaceChildren();
      controlsEl.classList.add("locked");
    }
    typeResult(resultText(state), () => {
      typeScene(state.scene, () => {
        if (deferChoices) renderControls(choices);
      });
    });
    playOutcomeEffect(state);
  } else if (!typeTimer && !resultTimer && !isSending) {
    sceneTextEl.textContent = state.scene;
    resultLineEl.textContent = resultText(state);
  }

  if (deferChoices || (state.mode === "mbti" && isTyping)) return;
  renderControls(choices);
  renderSummary(state, choices);
}

function renderControls(choices) {
  controlsEl.classList.remove("locked");
  controlsEl.replaceChildren();
  choices.forEach((choice, index) => {
    const button = document.createElement("button");
    button.className = "choice";
    button.type = "button";
    button.innerHTML = `<em>${index + 1}</em><strong>${choice.label}</strong><span>${choice.tone}</span>`;
    button.addEventListener("click", () => sendChoice(choice.id));
    controlsEl.append(button);
  });
}

function resultText(state) {
  if (state.mode === "home") {
    return "보드 버튼 1은 생존 모드, 버튼 2는 미로 심문실을 시작한다.";
  }
  if (state.mode === "mbti") {
    if (state.gameOver && state.result) {
      return "";
    }
    return state.turn > 0
      ? state.lastOutcome?.result || formatResult(state.log[0] || "")
      : "각 장면에는 정답이 없다. 당신이 어떤 선택을 남기는지만 기록된다.";
  }
  if (state.turn <= 0) return "미로는 이미 네 대응의 결과를 정했다. 첫 사건에서 살아남을 방식을 고른다.";

  const action = state.lastOutcome?.action?.trim() || "";
  const result = state.lastOutcome?.result?.trim() || "";
  return [action, result].filter(Boolean).join("\n\n") || formatResult(state.log[0] || "");
}

function chapterText(state) {
  if (state.mode === "home") return "ENTRY";
  if (state.mode === "mbti") {
    return state.gameOver ? "RESULT" : "INTERROGATION";
  }
  return `TURN ${state.turn}`;
}

function formatResult(logLine) {
  return logLine
    .replace(/^\d+턴\s*·\s*.+?:\s*/, "")
    .replace(/^\d+턴:\s*.+?\s*-\s*/, "")
    .replace(/^\d+문항:\s*/, "방금 선택: ");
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
    window.setTimeout(() => document.body.classList.remove(effectClass), 2720);
  });
}

function renderSummary(state, choices) {
  summaryEl.replaceChildren();
  summaryEl.classList.toggle("visible", state.gameOver);
  if (!state.gameOver) return;

  if (state.mode === "mbti" && state.result) {
    renderMbtiSummary(state);
    return;
  }

  const title = document.createElement("h2");
  title.textContent = `${state.turn}턴 생존`;
  summaryEl.append(title);

  const grid = document.createElement("div");
  grid.className = "summaryGrid";
  choices.forEach((choice) => {
    const item = document.createElement("div");
    item.className = "summaryItem";
    item.innerHTML = `<span>${choice.label}</span><strong>${state.traits[choice.id] || 0}</strong>`;
    grid.append(item);
  });
  summaryEl.append(grid);
}

function renderMbtiSummary(state) {
  const title = document.createElement("h2");
  title.textContent = `${state.result.type} - ${state.result.title}`;
  summaryEl.append(title);

  const desc = document.createElement("p");
  desc.className = "summaryText";
  desc.textContent = state.result.description;
  summaryEl.append(desc);

  const reasonList = document.createElement("div");
  reasonList.className = "reasonList";
  state.result.explanation.forEach((line) => {
    const item = document.createElement("p");
    item.textContent = line;
    reasonList.append(item);
  });
  summaryEl.append(reasonList);

  const dimensions = document.createElement("div");
  dimensions.className = "dimensionList";
  state.result.dimensions.forEach((dimension) => {
    const leftTotal = dimension.leftScore + dimension.rightScore || 1;
    const leftPercent = Math.round((dimension.leftScore / leftTotal) * 100);
    const item = document.createElement("div");
    item.className = "dimensionItem";
    item.innerHTML = `
      <div class="dimensionHead">
        <strong>${dimension.left}/${dimension.right}</strong>
        <span>${dimension.winner} 우세 · ${dimension.margin}점 차</span>
      </div>
      <div class="dimensionBar" style="--left:${leftPercent}%">
        <span>${dimension.left} ${dimension.leftScore}</span>
        <span>${dimension.right} ${dimension.rightScore}</span>
      </div>
      <p>${dimension.winnerMeaning}</p>
    `;
    dimensions.append(item);
  });
  summaryEl.append(dimensions);

  const grid = document.createElement("div");
  grid.className = "summaryGrid";
  ["E", "I", "S", "N", "T", "F", "J", "P"].forEach((axis) => {
    const item = document.createElement("div");
    item.className = "summaryItem";
    item.innerHTML = `<span>${axis}</span><strong>${state.result.scores[axis]}</strong>`;
    grid.append(item);
  });
  summaryEl.append(grid);
}

function typeScene(text, onDone) {
  window.clearInterval(typeTimer);
  sceneTextEl.textContent = "";
  let index = 0;
  typeTimer = window.setInterval(() => {
    sceneTextEl.textContent = text.slice(0, index);
    index += 1;
    if (index > text.length) {
      window.clearInterval(typeTimer);
      typeTimer = null;
      if (onDone) onDone();
    }
  }, TYPE_INTERVAL_MS);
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
  }, TYPE_INTERVAL_MS);
}

resetButton.addEventListener("click", resetGame);
survivalModeButton.addEventListener("click", () => setMode("survival"));
mbtiModeButton.addEventListener("click", () => setMode("mbti"));
loadEntryScreen();
setInterval(loadState, 600);
