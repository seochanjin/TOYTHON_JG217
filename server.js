const http = require("http");
const fs = require("fs");
const path = require("path");
const { choices } = require("./game/constants");
const { createGameEngine } = require("./game/engine");
const { createStoryService } = require("./game/story-service");
const { mbtiQuestions } = require("./mbtiQuestions");

const PORT = Number(process.env.PORT || 3000);
const HOST = "0.0.0.0";

const storyService = createStoryService();
const game = createGameEngine({
  storyGenerator: storyService,
  onHealthChange: (health) => {
    if (state.mode === "survival") writeBoardHealth(health);
  }
});

let state = newHome();
let bleBridge = null;
const enqueueInput = createTaskQueue();

const mbtiResults = {
  ISTJ: ["방패를 든 기록자", "당신은 미로를 감정이 아니라 증거와 순서로 읽는다."],
  ISFJ: ["촛불을 지키는 수호자", "당신은 위험 속에서도 누군가의 흔적과 온기를 먼저 붙든다."],
  INFJ: ["안개 속의 예언자", "당신은 장면 뒤에 숨은 의미와 침묵의 방향을 오래 바라본다."],
  INTJ: ["검은 문장의 설계자", "당신은 미로를 하나의 구조로 보고 출구보다 원리를 먼저 찾는다."],
  ISTP: ["잠긴 장치의 해체자", "당신은 말보다 구조를 믿고, 필요한 순간에만 손을 뻗는다."],
  ISFP: ["조용한 감각의 순례자", "당신은 논리보다 분위기와 온도를 따라 미로를 통과한다."],
  INFP: ["잊힌 이름의 해석자", "당신은 불확실한 장면 속에서도 감정과 가능성을 놓치지 않는다."],
  INTP: ["거울문 뒤의 사색가", "당신은 당장의 답보다 질문이 생긴 이유를 추적한다."],
  ESTP: ["틈새를 뛰어넘는 추격자", "당신은 망설임보다 반응을 택하고, 현장에서 답을 만든다."],
  ESFP: ["등불 아래의 즉흥가", "당신은 무거운 미로도 감각과 순간의 리듬으로 움직인다."],
  ENFP: ["네 갈래 길의 몽상가", "당신은 닫힌 문보다 열릴 가능성이 있는 문을 먼저 본다."],
  ENTP: ["규칙을 비트는 장난꾼", "당신은 미로의 말보다 미로가 숨긴 허점을 먼저 의심한다."],
  ESTJ: ["철문 앞의 지휘관", "당신은 혼란 속에서도 기준을 세우고 길을 정리한다."],
  ESFJ: ["온기를 나누는 안내자", "당신은 미로 속 관계와 신호를 읽어 함께 버틸 길을 찾는다."],
  ENFJ: ["목소리를 모으는 예언자", "당신은 타인의 감정과 흐름을 엮어 하나의 방향을 만든다."],
  ENTJ: ["왕좌 없는 전략가", "당신은 미로를 두려워하기보다 통제할 대상으로 본다."]
};

function newHome() {
  return {
    mode: "home",
    turn: 0,
    health: 0,
    maxHealth: 4,
    gameOver: false,
    scene: "재난문자가 울린 뒤, 익숙한 도시가 사람을 사냥하는 미로로 접혔다. 보드를 콘솔처럼 쥐고, 미로 안에서 살아남을 방식을 고른다.",
    sceneTone: "relic",
    lastChoice: null,
    lastOutcome: null,
    log: ["생존 모드 또는 미로 심문실을 선택한다."],
    traits: Object.fromEntries(choices.map((choice) => [choice.id, 0]))
  };
}

function survivalState(engineState, lastOutcome = null) {
  return {
    ...engineState,
    mode: "survival",
    sceneTone: engineState.gameOver ? "dark" : toneForScene(engineState.scene),
    lastOutcome
  };
}

function newGame() {
  return survivalState(game.reset());
}

function newMbtiGame() {
  const picked = shuffle(mbtiQuestions);
  const firstSet = picked.slice(0, 20);
  const reserveSet = picked.slice(20);
  return {
    mode: "mbti",
    turn: 0,
    health: 4,
    maxHealth: 4,
    gameOver: false,
    questionIds: firstSet.map((question) => question.id),
    reserveQuestionIds: reserveSet.map((question) => question.id),
    baseQuestionCount: 20,
    maxQuestionCount: 30,
    questionIndex: 0,
    scores: { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 },
    result: null,
    scene: firstSet[0].text,
    sceneTone: firstSet[0].tone,
    lastChoice: null,
    lastOutcome: null,
    log: ["미로의 심문실이 열렸다. 정답은 없다. 당신이 무엇을 선택하는지만 남는다."],
    traits: Object.fromEntries(choices.map((choice) => [choice.id, 0]))
  };
}

async function applyChoice(choiceId, source = "web") {
  if (state.mode === "home") return applyHomeChoice(choiceId);
  if (state.mode === "mbti") return applyMbtiChoice(choiceId, source);
  return applySurvivalChoice(choiceId, source);
}

function applyHomeChoice(choiceId) {
  if (choiceId === "survival") {
    state = newGame();
    writeBoardHealth(state.health);
  } else if (choiceId === "mbti") {
    state = newMbtiGame();
    writeBoardHealth(mbtiProgressLedCount());
  }
  return state;
}

async function applySurvivalChoice(choiceId, source = "web") {
  if (state.gameOver) {
    state = newGame();
    return state;
  }

  const before = game.getState();
  const engineState = await game.applyChoice(choiceId, source);
  const healthDelta = engineState.health - before.health;
  const healed = healthDelta > 0;
  const damaged = healthDelta < 0;
  const addedHealthIndex = healed ? engineState.maxHealth - engineState.health : null;

  state = survivalState(engineState, {
    success: !damaged,
    healed,
    damaged,
    action: engineState.lastAction || "",
    result: engineState.lastResult || "",
    healthDelta
  });

  if (healed) writeBoardEffect(16 + addedHealthIndex);
  return state;
}

function applyMbtiChoice(choiceId, source = "web") {
  if (state.gameOver) {
    state = newMbtiGame();
  }

  const question = currentMbtiQuestion();
  const optionIndex = Number(choiceId.replace("option", ""));
  const option = question?.options[optionIndex];
  if (!option) return state;

  Object.entries(option.scores).forEach(([axis, value]) => {
    state.scores[axis] += value;
  });

  state.turn += 1;
  state.lastChoice = { id: choiceId, label: option.label, source };
  state.lastOutcome = { success: true, healed: false, damaged: false, result: "미로가 당신의 선택을 기록했다." };
  state.log = [`${state.turn}문항: ${option.label}`, ...state.log].slice(0, 8);
  state.questionIndex += 1;

  if (shouldExtendMbti()) {
    const nextId = state.reserveQuestionIds.shift();
    state.questionIds.push(nextId);
    const nextQuestion = currentMbtiQuestion();
    state.scene = nextQuestion.text;
    state.sceneTone = nextQuestion.tone;
    state.log = [`추가 문항 개방: ${tiedAxes(state.scores).join(", ")}`, ...state.log].slice(0, 8);
    state.lastOutcome = { success: true, healed: false, damaged: false, result: "미로가 아직 침묵하지 않았다." };
  } else if (state.questionIndex >= state.questionIds.length) {
    state.gameOver = true;
    state.result = mbtiResult(state.scores);
    state.scene = `${state.result.type} - ${state.result.title}`;
    state.sceneTone = "relic";
    state.log = [`결과 도출: ${state.result.type} ${state.result.title}`, ...state.log].slice(0, 8);
  } else {
    const nextQuestion = currentMbtiQuestion();
    state.scene = nextQuestion.text;
    state.sceneTone = nextQuestion.tone;
  }

  writeBoardHealth(mbtiProgressLedCount());
  return state;
}

function currentMbtiQuestion() {
  const id = state.questionIds[state.questionIndex];
  return mbtiQuestions.find((question) => question.id === id);
}

function currentChoices() {
  if (state.mode === "home") {
    return [
      { id: "survival", label: "생존 모드", tone: "체력이 다하기 전까지 오래 버틴다" },
      { id: "mbti", label: "미로 심문실", tone: "장면 속 선택으로 성향을 해석한다" }
    ];
  }
  if (state.mode !== "mbti") return choices;
  if (state.gameOver) return [];
  return currentMbtiQuestion().options.map((option, index) => ({
    id: `option${index}`,
    label: option.label,
    tone: ""
  }));
}

function mbtiResult(scores) {
  const dimensions = [
    mbtiDimension(scores, "E", "I", "바깥의 단서에 반응", "안쪽의 확신을 우선"),
    mbtiDimension(scores, "S", "N", "눈앞의 사실을 수집", "숨은 가능성을 추적"),
    mbtiDimension(scores, "T", "F", "구조와 규칙으로 판단", "감정과 관계를 해석"),
    mbtiDimension(scores, "J", "P", "순서를 세워 통제", "흐름에 맞춰 전환")
  ];
  const type = dimensions.map((dimension) => dimension.winner).join("");
  const [title, description] = mbtiResults[type];
  const strongest = [...dimensions].sort((a, b) => b.margin - a.margin)[0];
  const close = dimensions.filter((dimension) => dimension.margin <= 1);
  const explanation = [
    `총 ${Object.values(scores).reduce((sum, value) => sum + value, 0)}개의 성향 신호 중 ${dimensions.map((dimension) => `${dimension.winner} ${dimension.winnerScore}`).join(", ")} 흐름이 더 강하게 쌓였다.`,
    `${strongest.winner}/${strongest.loser} 축에서 차이가 가장 컸고, 선택 패턴은 '${strongest.winnerMeaning}' 쪽으로 기울었다.`,
    close.length > 0
      ? `${close.map((dimension) => `${dimension.left}/${dimension.right}`).join(", ")} 축은 차이가 작아 상황에 따라 흔들리는 성향으로 기록됐다.`
      : "네 축 모두 한쪽으로 비교적 분명하게 기울어, 미로는 일관된 반응 패턴으로 판정했다."
  ];
  return { type, title, description, scores, dimensions, explanation };
}

function mbtiDimension(scores, left, right, leftMeaning, rightMeaning) {
  const leftScore = scores[left];
  const rightScore = scores[right];
  const winner = leftScore >= rightScore ? left : right;
  const loser = winner === left ? right : left;
  const winnerScore = Math.max(leftScore, rightScore);
  const loserScore = Math.min(leftScore, rightScore);
  return {
    left,
    right,
    leftScore,
    rightScore,
    winner,
    loser,
    winnerScore,
    loserScore,
    margin: winnerScore - loserScore,
    winnerMeaning: winner === left ? leftMeaning : rightMeaning
  };
}

function tiedAxes(scores) {
  return [
    scores.E === scores.I ? "E/I" : null,
    scores.S === scores.N ? "S/N" : null,
    scores.T === scores.F ? "T/F" : null,
    scores.J === scores.P ? "J/P" : null
  ].filter(Boolean);
}

function shouldExtendMbti() {
  return state.questionIndex >= state.baseQuestionCount
    && state.questionIndex >= state.questionIds.length
    && state.questionIds.length < state.maxQuestionCount
    && state.reserveQuestionIds.length > 0
    && tiedAxes(state.scores).length > 0;
}

function mbtiProgressLedCount() {
  return Math.min(4, Math.ceil((state.questionIndex / state.questionIds.length) * 4));
}

function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

function toneForScene(scene) {
  if (scene.includes("푸른") || scene.includes("물") || scene.includes("샘") || scene.includes("유리병")) return "blue";
  if (scene.includes("손자국") || scene.includes("피") || scene.includes("날카로운") || scene.includes("붉")) return "danger";
  if (scene.includes("어두운") || scene.includes("조용") || scene.includes("숨") || scene.includes("그림자")) return "dark";
  if (scene.includes("안내판") || scene.includes("표식") || scene.includes("종소리") || scene.includes("문양")) return "relic";
  return "neutral";
}

function storyStatus() {
  return typeof storyService.getStatus === "function" ? storyService.getStatus() : null;
}

function createTaskQueue() {
  let chain = Promise.resolve();
  return (task) => {
    const next = chain.then(task, task);
    chain = next.catch(() => {});
    return next;
  };
}

function responsePayload() {
  return {
    state,
    choices: currentChoices(),
    ble: bleStatus(),
    story: storyStatus()
  };
}

function json(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(text)
  });
  res.end(text);
}

function serveStatic(req, res) {
  const requestUrl = new URL(req.url, `http://${req.headers.host || HOST}`);
  const urlPath = requestUrl.pathname === "/" ? "/index.html" : requestUrl.pathname;
  const filePath = path.join(__dirname, "web", path.normalize(urlPath).replace(/^(\.\.[/\\])+/, ""));
  if (!filePath.startsWith(path.join(__dirname, "web"))) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath);
    const type = {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".js": "application/javascript; charset=utf-8"
    }[ext] || "application/octet-stream";

    res.writeHead(200, {
      "content-type": type,
      "cache-control": "no-store"
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/api/state") {
    json(res, 200, responsePayload());
    return;
  }

  if (req.method === "POST" && req.url === "/api/reset") {
    if (state.mode === "mbti") state = newMbtiGame();
    else if (state.mode === "survival") state = newGame();
    else state = newHome();
    writeBoardHealth(state.mode === "mbti" ? mbtiProgressLedCount() : state.health);
    json(res, 200, responsePayload());
    return;
  }

  if (req.method === "POST" && req.url === "/api/mode") {
    readJsonBody(req, res, (payload) => {
      if (payload.mode === "mbti") state = newMbtiGame();
      else if (payload.mode === "survival") state = newGame();
      else state = newHome();
      writeBoardHealth(state.mode === "mbti" ? mbtiProgressLedCount() : state.health);
      json(res, 200, responsePayload());
    });
    return;
  }

  if (req.method === "POST" && req.url === "/api/input") {
    readJsonBody(req, res, async (payload) => {
      try {
        await enqueueInput(() => applyChoice(payload.choice, payload.source || "web"));
        json(res, 200, responsePayload());
      } catch (err) {
        const status = Number.isInteger(err.status) ? err.status : 500;
        json(res, status, { error: err.message, code: err.code || "INPUT_FAILED", ...responsePayload() });
      }
    });
    return;
  }

  serveStatic(req, res);
});

function readJsonBody(req, res, onBody) {
  let body = "";
  req.on("data", (chunk) => {
    body += chunk;
  });
  req.on("end", () => {
    try {
      onBody(body ? JSON.parse(body) : {});
    } catch (err) {
      json(res, 400, { error: "Invalid JSON" });
    }
  });
}

function bleStatus() {
  if (!bleBridge) return { enabled: false, status: "BLE library not installed" };
  return bleBridge.getStatus();
}

function writeBoardHealth(value = state.health) {
  if (bleBridge) bleBridge.writeHealth(value);
}

function writeBoardEffect(value) {
  if (bleBridge) bleBridge.writeEffect(value);
}

function startBleBridge() {
  let noble;
  try {
    noble = require("@abandonware/noble");
  } catch (err) {
    console.log("[ble] @abandonware/noble is not installed. Web controls are still available.");
    return null;
  }

  const SERVICE_UUID = "7a4a00012d2d4d5a9c7a217000000001";
  const BUTTON_UUID = "7a4a00022d2d4d5a9c7a217000000001";
  const HEALTH_UUID = "7a4a00032d2d4d5a9c7a217000000001";
  const EFFECT_UUID = "7a4a00042d2d4d5a9c7a217000000001";
  const buttonBitsByScreenOrder = [8, 4, 2, 1];
  const boardName = "TOYTHON-NU40";
  let status = "waiting for Bluetooth";
  let healthChar = null;
  let effectChar = null;
  let lastMask = 0;

  function scan() {
    status = "scanning";
    noble.startScanning([], false);
  }

  noble.on("stateChange", (stateName) => {
    if (stateName === "poweredOn") scan();
    else {
      status = `bluetooth ${stateName}`;
      noble.stopScanning();
    }
  });

  noble.on("discover", async (peripheral) => {
    const name = peripheral.advertisement.localName || "";
    const serviceUuids = peripheral.advertisement.serviceUuids || [];
    const hasService = serviceUuids.map((uuid) => uuid.toLowerCase()).includes(SERVICE_UUID);
    if (name !== boardName && !hasService) return;

    noble.stopScanning();
    status = "connecting";

    try {
      await peripheral.connectAsync();
      status = "connected";
      peripheral.once("disconnect", () => {
        status = "disconnected";
        healthChar = null;
        effectChar = null;
        setTimeout(scan, 1000);
      });

      const result = await peripheral.discoverSomeServicesAndCharacteristicsAsync(
        [SERVICE_UUID],
        [BUTTON_UUID, HEALTH_UUID, EFFECT_UUID]
      );

      const buttonChar = result.characteristics.find((char) => char.uuid === BUTTON_UUID);
      healthChar = result.characteristics.find((char) => char.uuid === HEALTH_UUID);
      effectChar = result.characteristics.find((char) => char.uuid === EFFECT_UUID);

      if (buttonChar) {
        buttonChar.on("data", (data) => {
          const mask = data[0] || 0;
          const pressed = mask & ~lastMask;
          lastMask = mask;
          const index = buttonBitsByScreenOrder.findIndex((bit) => pressed & bit);
          if (index >= 0) {
            enqueueInput(() => {
              const activeChoices = currentChoices();
              if (!activeChoices[index]) return state;
              return applyChoice(activeChoices[index].id, "board");
            }).catch((err) => {
              console.error(`[ble] input failed: ${err.message}`);
            });
          }
        });
        await buttonChar.subscribeAsync();
      }

      writeBoardHealth(state.mode === "mbti" ? mbtiProgressLedCount() : state.health);
    } catch (err) {
      status = `error: ${err.message}`;
      try {
        await peripheral.disconnectAsync();
      } catch (disconnectErr) {
        // Ignore disconnect cleanup errors.
      }
      setTimeout(scan, 1000);
    }
  });

  return {
    getStatus() {
      return { enabled: true, status };
    },
    writeHealth(value) {
      if (!healthChar) return;
      healthChar.write(Buffer.from([Math.max(0, Math.min(4, value))]), false, () => {});
    },
    writeEffect(value) {
      if (!effectChar) return;
      effectChar.write(Buffer.from([Math.max(0, Math.min(255, value))]), false, () => {});
    }
  };
}

if (require.main === module) {
  bleBridge = startBleBridge();

  server.listen(PORT, HOST, () => {
    console.log(`TOYTHON server listening on http://${HOST}:${PORT}`);
  });
}

module.exports = {
  createTaskQueue,
  server
};
