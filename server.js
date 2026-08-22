const http = require("http");
const fs = require("fs");
const path = require("path");
const { choices } = require("./game/constants");
const { createGameEngine } = require("./game/engine");
const { createStoryService } = require("./game/story-service");

const PORT = Number(process.env.PORT || 3000);
const HOST = "0.0.0.0";
const WEB_ROOT = path.join(__dirname, "web");

function startApp() {
  const storyService = createStoryService();
  let bleBridge = null;
  const game = createGameEngine({
    storyGenerator: storyService,
    maxGenerationAttempts: Number(process.env.STORY_API_MAX_ATTEMPTS || 3),
    onHealthChange(value) {
      if (bleBridge) bleBridge.writeHealth(value);
    }
  });
  const enqueue = createTaskQueue();

  function responsePayload(state = game.getState()) {
    return {
      state,
      choices,
      ble: bleStatus(bleBridge),
      story: storyService.getStatus()
    };
  }

  const server = http.createServer(async (req, res) => {
    const requestUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);

    if (req.method === "GET" && requestUrl.pathname === "/api/state") {
      json(res, 200, responsePayload());
      return;
    }

    if (req.method === "POST" && requestUrl.pathname === "/api/reset") {
      try {
        const nextState = await enqueue(() => game.reset());
        json(res, 200, responsePayload(nextState));
      } catch (error) {
        handleApiError(res, error, responsePayload());
      }
      return;
    }

    if (req.method === "POST" && requestUrl.pathname === "/api/input") {
      try {
        const payload = await readJsonBody(req);
        const nextState = await enqueue(() =>
          game.applyChoice(payload.choice, payload.source || "web")
        );
        json(res, 200, responsePayload(nextState));
      } catch (error) {
        handleApiError(res, error, responsePayload());
      }
      return;
    }

    serveStatic(requestUrl.pathname, res);
  });

  bleBridge = startBleBridge({
    onChoice(choiceId) {
      enqueue(() => game.applyChoice(choiceId, "board")).catch((error) => {
        if (error.code !== "GAME_OVER") console.error(`[ble] choice failed: ${error.message}`);
      });
    },
    getHealth() {
      return game.getState().health;
    }
  });

  server.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
      console.error(`[server] Port ${PORT} is already in use. Stop the existing process or set PORT.`);
    } else {
      console.error(`[server] Failed to listen on ${HOST}:${PORT}: ${error.message}`);
    }
    process.exitCode = 1;
  });

  server.listen(PORT, HOST, () => {
    const storyMode = storyService.getStatus().mode;
    console.log(`TOYTHON server listening on http://${HOST}:${PORT}`);
    console.log(`[story] ${storyMode === "remote" ? "remote API" : "local test generator"}`);
  });

  return server;
}

function createTaskQueue() {
  let tail = Promise.resolve();
  return function enqueue(task) {
    const next = tail.then(task, task);
    tail = next.catch(() => {});
    return next;
  };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      body += chunk;
      if (Buffer.byteLength(body) > 32_768) {
        reject(apiError("PAYLOAD_TOO_LARGE", "요청 본문이 너무 큽니다.", 413));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(apiError("INVALID_JSON", "올바른 JSON 요청이 아닙니다.", 400));
      }
    });
    req.on("error", reject);
  });
}

function json(res, status, body) {
  if (res.headersSent || res.destroyed) return;
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(text),
    "cache-control": "no-store"
  });
  res.end(text);
}

function handleApiError(res, error, payload) {
  const status = error.statusCode || 500;
  if (status >= 500) console.error(`[api] ${error.stack || error.message}`);
  json(res, status, {
    error: error.message || "서버 오류가 발생했습니다.",
    code: error.code || "INTERNAL_ERROR",
    ...payload
  });
}

function apiError(code, message, statusCode) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

function serveStatic(urlPath, res) {
  const relativePath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const filePath = path.resolve(WEB_ROOT, relativePath);
  if (filePath !== WEB_ROOT && !filePath.startsWith(`${WEB_ROOT}${path.sep}`)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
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
      "cache-control": "no-cache"
    });
    res.end(data);
  });
}

function bleStatus(bleBridge) {
  if (!bleBridge) return { enabled: false, status: "BLE library not installed" };
  return bleBridge.getStatus();
}

function startBleBridge({ onChoice, getHealth }) {
  let noble;
  try {
    noble = require("@abandonware/noble");
  } catch (error) {
    console.log("[ble] @abandonware/noble is not installed. Web controls are still available.");
    return null;
  }

  const SERVICE_UUID = "7a4a00012d2d4d5a9c7a217000000001";
  const BUTTON_UUID = "7a4a00022d2d4d5a9c7a217000000001";
  const HEALTH_UUID = "7a4a00032d2d4d5a9c7a217000000001";
  const boardName = "TOYTHON-NU40";
  let status = "waiting for Bluetooth";
  let healthChar = null;
  let lastMask = 0;

  function scan() {
    status = "scanning";
    noble.startScanning([], false);
  }

  function writeHealth(value) {
    if (!healthChar) return;
    healthChar.write(Buffer.from([clamp(value, 0, 4)]), false, () => {});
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
        setTimeout(scan, 1000);
      });

      const result = await peripheral.discoverSomeServicesAndCharacteristicsAsync(
        [SERVICE_UUID],
        [BUTTON_UUID, HEALTH_UUID]
      );

      const buttonChar = result.characteristics.find((char) => char.uuid === BUTTON_UUID);
      healthChar = result.characteristics.find((char) => char.uuid === HEALTH_UUID);

      if (buttonChar) {
        buttonChar.on("data", (data) => {
          const mask = data[0] || 0;
          const pressed = mask & ~lastMask;
          lastMask = mask;
          const index = [1, 2, 4, 8].findIndex((bit) => pressed & bit);
          if (index >= 0) onChoice(choices[index].id);
        });
        await buttonChar.subscribeAsync();
      }

      writeHealth(getHealth());
    } catch (error) {
      status = `error: ${error.message}`;
      try {
        await peripheral.disconnectAsync();
      } catch (disconnectError) {
        // Ignore disconnect cleanup errors.
      }
      setTimeout(scan, 1000);
    }
  });

  return {
    getStatus() {
      return { enabled: true, status };
    },
    writeHealth
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

if (require.main === module) startApp();

module.exports = {
  createTaskQueue,
  startApp
};
