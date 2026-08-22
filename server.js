const http = require("http");
const fs = require("fs");
const path = require("path");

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

let state = newGame();
let bleBridge = null;

function newGame() {
  return {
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

function applyChoice(choiceId, source = "web") {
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
  if (damaged) writeBoardEffect(2);
  if (healed) writeBoardEffect(16 + addedHealthIndex);
  return state;
}

function sample(items) {
  return items[Math.floor(Math.random() * items.length)];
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
    json(res, 200, { state, choices, ble: bleStatus() });
    return;
  }

  if (req.method === "POST" && req.url === "/api/reset") {
    state = newGame();
    writeBoardHealth();
    json(res, 200, { state, choices, ble: bleStatus() });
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
        json(res, 200, { state: applyChoice(payload.choice, payload.source || "web"), choices, ble: bleStatus() });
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

function writeBoardHealth() {
  if (bleBridge) bleBridge.writeHealth(state.health);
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
          if (index >= 0) applyChoice(choices[index].id, "board");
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
