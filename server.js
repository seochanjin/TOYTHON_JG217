const http = require("http");
const fs = require("fs");
const path = require("path");
const { mbtiQuestions } = require("./mbtiQuestions");

const PORT = Number(process.env.PORT || 3000);
const HOST = "0.0.0.0";

const choices = [
  { id: "positive", label: "호의", tone: "이 흐름은 나에게 유리하다" },
  { id: "negative", label: "위협", tone: "피해를 줄 가능성이 높다" },
  { id: "ambiguous", label: "함정", tone: "겉보기와 다른 반전이 있다" },
  { id: "unknown", label: "미지", tone: "판단할 수 없는 변수다" }
];

const scenes = [
  "눈을 떠보니 낡은 미로 입구다. 바닥에는 칼과 금 간 방패가 놓여 있다.",
  "복도 끝에서 작은 종소리가 들린다. 벽에는 젖은 손자국이 이어져 있다.",
  "낮은 문틈 아래로 푸른 빛이 새어 나온다. 안쪽에서는 누군가 숨을 고른다.",
  "천장에 매달린 표식 네 개가 차례로 흔들린다. 하나는 방금 멈춘 것 같다.",
  "낡은 안내판에는 '틀린 답보다 늦은 답이 더 비싸다'라고 적혀 있다.",
  "둥근 방 한가운데에 잔이 놓여 있다. 물인지 약인지 알 수 없다."
];

const goodEvents = [
  "판단이 맞았다. 길이 짧아지고 숨을 돌릴 시간이 생겼다.",
  "미로가 잠깐 조용해졌다. 다음 선택을 준비할 여유가 생겼다.",
  "당신의 태도가 상황과 맞아떨어졌다. 체력 소모를 피했다."
];

const badEvents = [
  "미로가 선택을 비웃듯 닫힌다. 체력이 깎였다.",
  "잘못 짚었다. 어둠 속에서 날카로운 것이 팔을 스쳤다.",
  "상황과 어긋난 반응이었다. 발밑의 함정이 늦게 보였다."
];

let state = newHome();
let bleBridge = null;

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
    scene: "미로는 당신의 선택을 기억한다. 보드를 콘솔처럼 쥐고, 어떤 방식으로 미로에 들어갈지 고른다.",
    sceneTone: "relic",
    lastChoice: null,
    lastOutcome: null,
    log: ["생존 모드 또는 미로 심문실을 선택한다."],
    traits: {
      positive: 0,
      negative: 0,
      ambiguous: 0,
      unknown: 0
    }
  };
}

function newGame() {
  return {
    mode: "survival",
    turn: 0,
    health: 4,
    maxHealth: 4,
    gameOver: false,
    scene: scenes[0],
    sceneTone: toneForScene(scenes[0]),
    lastChoice: null,
    lastOutcome: null,
    log: ["트럭에 치인 뒤, 당신은 미로 앞에서 깨어났다. 이곳에서는 행동보다 판정이 먼저다."],
    traits: {
      positive: 0,
      negative: 0,
      ambiguous: 0,
      unknown: 0
    }
  };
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
    maxQuestionCount: 25,
    questionIndex: 0,
    scores: { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 },
    result: null,
    scene: firstSet[0].text,
    sceneTone: firstSet[0].tone,
    lastChoice: null,
    lastOutcome: null,
    log: ["미로의 심문실이 열렸다. 정답은 없다. 당신이 무엇을 선택하는지만 남는다."],
    traits: { positive: 0, negative: 0, ambiguous: 0, unknown: 0 }
  };
}

function applyChoice(choiceId, source = "web") {
  if (state.mode === "home") return applyHomeChoice(choiceId);
  if (state.mode === "mbti") return applyMbtiChoice(choiceId, source);

  const choice = choices.find((item) => item.id === choiceId);
  if (!choice) return state;

  if (state.gameOver) {
    state = newGame();
  }

  state.turn += 1;
  state.lastChoice = { ...choice, source };
  state.traits[choice.id] += 1;

  const target = choices[(state.turn + state.scene.length) % choices.length];
  const successChance = choice.id === target.id ? 0.72 : 0.38;
  const success = Math.random() < successChance;
  const eventText = sample(success ? goodEvents : badEvents);

  const previousHealth = state.health;
  if (!success) state.health = Math.max(0, state.health - 1);
  if (success && Math.random() < 0.18) state.health = Math.min(state.maxHealth, state.health + 1);
  const healed = state.health > previousHealth;
  const damaged = state.health < previousHealth;
  const addedHealthIndex = healed ? state.maxHealth - state.health : null;
  state.lastOutcome = { success, healed, damaged, result: eventText };

  const nextScene = sample(scenes);
  state.scene = nextScene;
  state.sceneTone = toneForScene(nextScene);
  state.log = [
    `${state.turn}턴: ${choice.label} 선택 - ${eventText}`,
    ...state.log
  ].slice(0, 8);

  if (state.health <= 0) {
    state.gameOver = true;
    state.scene = `미로가 조용해졌다. 당신은 ${state.turn}턴을 버텼다. 다음 입력으로 새 게임을 시작한다.`;
    state.sceneTone = "dark";
    state.log = [`게임 종료: 총 ${state.turn}턴 생존`, ...state.log].slice(0, 8);
  }

  writeBoardHealth();
  if (healed) writeBoardEffect(16 + addedHealthIndex);
  return state;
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

function applyMbtiChoice(choiceId, source = "web") {
  if (state.gameOver) {
    state = newMbtiGame();
  }

  const question = currentMbtiQuestion();
  const optionIndex = Number(choiceId.replace("option", ""));
  const option = question.options[optionIndex];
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
      { id: "mbti", label: "미로 심문실", tone: "20개의 장면으로 성향을 해석한다" }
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
  const type = [
    scores.E >= scores.I ? "E" : "I",
    scores.S >= scores.N ? "S" : "N",
    scores.T >= scores.F ? "T" : "F",
    scores.J >= scores.P ? "J" : "P"
  ].join("");
  const [title, description] = mbtiResults[type];
  return { type, title, description, scores };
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

function sample(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

function toneForScene(scene) {
  if (scene.includes("푸른") || scene.includes("물") || scene.includes("샘")) return "blue";
  if (scene.includes("손자국") || scene.includes("피") || scene.includes("날카로운")) return "danger";
  if (scene.includes("어두운") || scene.includes("조용") || scene.includes("숨")) return "dark";
  if (scene.includes("안내판") || scene.includes("표식") || scene.includes("종소리")) return "relic";
  return "neutral";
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
  const urlPath = req.url === "/" ? "/index.html" : req.url;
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

    res.writeHead(200, { "content-type": type });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/api/state") {
    json(res, 200, { state, choices: currentChoices(), ble: bleStatus() });
    return;
  }

  if (req.method === "POST" && req.url === "/api/reset") {
    if (state.mode === "mbti") state = newMbtiGame();
    else if (state.mode === "survival") state = newGame();
    else state = newHome();
    writeBoardHealth(state.mode === "mbti" ? mbtiProgressLedCount() : state.health);
    json(res, 200, { state, choices: currentChoices(), ble: bleStatus() });
    return;
  }

  if (req.method === "POST" && req.url === "/api/mode") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      try {
        const payload = body ? JSON.parse(body) : {};
        if (payload.mode === "mbti") state = newMbtiGame();
        else if (payload.mode === "survival") state = newGame();
        else state = newHome();
        writeBoardHealth(state.mode === "mbti" ? mbtiProgressLedCount() : state.health);
        json(res, 200, { state, choices: currentChoices(), ble: bleStatus() });
      } catch (err) {
        json(res, 400, { error: "Invalid JSON" });
      }
    });
    return;
  }

  if (req.method === "POST" && req.url === "/api/input") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      try {
        const payload = body ? JSON.parse(body) : {};
        json(res, 200, { state: applyChoice(payload.choice, payload.source || "web"), choices: currentChoices(), ble: bleStatus() });
      } catch (err) {
        json(res, 400, { error: "Invalid JSON" });
      }
    });
    return;
  }

  serveStatic(req, res);
});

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
          const index = [1, 2, 4, 8].findIndex((bit) => pressed & bit);
          const activeChoices = currentChoices();
          if (index >= 0 && activeChoices[index]) applyChoice(activeChoices[index].id, "board");
        });
        await buttonChar.subscribeAsync();
      }

      writeBoardHealth();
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

bleBridge = startBleBridge();

server.listen(PORT, HOST, () => {
  console.log(`TOYTHON server listening on http://${HOST}:${PORT}`);
});
