# TOYTHON_JG217 - 현대 판타지 미로 생존 게임

> 프로젝트 요구사항, 현재 상태와 작업 규칙의 단일 원본이다.

현대 도시가 초자연적인 미로로 접힌 재난 속에서 `돌파 / 회피 / 분석 / 직감` 중 하나를
선택해 체력이 0이 될 때까지 살아남는 텍스트 게임이다. NU40 DK 보드는 선택 입력과 체력
LED를 담당하고 스마트폰은 사건과 결과를 표시한다. 웹 버튼만으로도 전체 흐름을 테스트할 수 있다.

MBTI 심문실은 생존 모드와 상태 및 규칙을 공유하지 않는 별도 모드다.

## 1. 확정된 생존 규칙

- [x] 턴 제한과 탈출 엔딩 없이 체력이 0이 될 때까지 진행한다.
- [x] 플레이어는 특별한 영웅이 아니라 갑자기 미로에 갇힌 평범한 당사자다.
- [x] 익숙한 현대 도시 공간에 초자연적 규칙이 침투한 현대 판타지를 사용한다.
- [x] 미로는 의지를 가진 적대자로서 플레이어를 관찰하고 죽이려 한다.
- [x] 미로의 위협은 규칙을 지키며, 판단할 수 있는 단서를 사건에 미리 노출한다.
- [x] 선택지는 `1. 돌파 / 2. 회피 / 3. 분석 / 4. 직감`으로 고정한다.
- [x] 어떤 선택도 항상 정답이나 오답이 아니다.
- [x] 인벤토리와 보유 아이템 시스템은 사용하지 않는다.
- [x] 음식·약·도구는 발견한 장면에서 즉시 사용하거나 환경 요소로만 취급한다.

## 2. 사건 판정 구조

AI는 플레이어가 다음 버튼을 누르기 전에 아래 내용을 한 번에 생성한다.

1. 다음 사건과 화면에 보여 줄 단서
2. 사건의 숨은 작동 규칙
3. 네 대응 각각의 구체 행동과 결과

서버는 사건 문장만 스마트폰에 공개하고 숨은 규칙과 결과표는 메모리에 보관한다. 버튼이
눌리면 이미 준비된 결과를 적용한 뒤, 그 판정 이력을 전달해 AI가 그다음 사건을 준비한다.
따라서 AI는 현재 선택을 확인하고 성공·실패를 사후에 바꿀 수 없다.

```text
다음 사건과 4개 결과 사전 생성
           ↓
사건 문장만 화면에 공개
           ↓
플레이어가 버튼 선택
           ↓
준비된 결과 적용 + 체력/플래그 변경
           ↓
판정 이력을 기반으로 다음 사건 생성
```

다음 사건 생성에 실패하면 현재 선택도 적용하지 않아 같은 상태에서 다시 시도할 수 있다.
현재 판정으로 체력이 0이 되면 API를 호출하지 않고 즉시 게임을 끝낸다.

## 3. 구현 상태

| 영역 | 파일 | 상태 |
|---|---|---|
| NU40 버튼 notify 및 체력 LED 펌웨어 | `firmware/NU40_BLE_Controller/NU40_BLE_Controller.ino` | 완료·보드 적용 |
| 고정 대응과 첫 사전 확정 사건 | `game/constants.js` | 완료 |
| 숨은 결과표 판정·체력·전체 이력 엔진 | `game/engine.js` | 완료 |
| 현대 판타지 사건 생성 프롬프트와 응답 검증 | `game/story-service.js` | 완료 |
| 중복 사건 차단과 최대 3회 재생성 | `game/engine.js` | 완료 |
| API 미설정 시 로컬 사건 생성기 | `game/story-service.js` | 완료 |
| 비동기 입력 직렬화와 HTTP API | `server.js` | 완료 |
| 스마트폰 표시·효과·중복 클릭 방지 | `web/*` | 완료 |
| MBTI 20~30문항 별도 모드 | `server.js`, `mbtiQuestions.js` | 완료 |
| 자동 테스트 | `test/game-engine.test.js` | 13개 통과 |
| OpenAI Responses API 설정 | `.env` | 로컬 설정·Git 제외 |
| 새 구조 실제 API 플레이테스트 | - | 진행 필요 |
| 30턴 장기 난이도·반복도 테스트 | - | 진행 필요 |

## 4. 공개 상태와 이력

숨은 사건 규칙과 네 결과표는 `state`에 넣지 않는다. `/api/state` 응답과 브라우저에서는
현재 사건 문장만 확인할 수 있다.

```js
state = {
  turn: 0,
  health: 4,
  maxHealth: 4,
  gameOver: false,
  scene: "플레이어에게 공개된 현재 사건",
  lastChoice: null,
  lastAction: null,
  lastResult: null,
  flags: {},
  traits: {
    breakthrough: 0,
    evade: 0,
    analyze: 0,
    instinct: 0
  },
  history: [],
  log: []
};
```

```js
historyEntry = {
  turn: 1,
  eventId: "station_first_warning",
  eventType: "pursuit",
  story: "선택 전에 공개된 사건",
  availableChoices: [
    { id: "breakthrough", label: "돌파" },
    { id: "evade", label: "회피" },
    { id: "analyze", label: "분석" },
    { id: "instinct", label: "직감" }
  ],
  selectedChoice: { id: "analyze", label: "분석" },
  interpretedAction: "미리 준비되어 있던 구체 행동",
  result: "미리 준비되어 있던 직접 결과",
  outcomeKey: "warning_reveals_motion_rule",
  effects: { healthDelta: 0, setFlags: {} },
  healthAfter: 4,
  source: "web"
};
```

## 5. 스토리 API 계약

서버는 다음 사건을 요청할 때 현재 체력·플래그·대응 통계, 전체 판정 이력, 최근 사건 유형,
중복으로 거부된 사건과 재시도 번호를 전달한다. 현재 눌린 버튼을 별도 입력으로 보내 현재
결과를 생성하게 하지 않는다. 선택 내용은 이미 확정된 판정 이력에만 존재한다.

API는 다음 사건 전체를 반환한다.

```json
{
  "eventId": "hospital_monitor_echo",
  "eventType": "anomaly",
  "hiddenRule": "심전도 화면과 반대 박자로 움직일 때만 감지되지 않는다.",
  "scene": "응급실의 심전도 모니터가 당신보다 먼저 움직임을 표시한다.",
  "resolutions": [
    {
      "choiceId": "breakthrough",
      "interpretedAction": "구체 행동",
      "result": "직접 결과",
      "outcomeKey": "monitor_catches_runner",
      "healthDelta": -1,
      "setFlags": [{ "key": "monitorMarked", "value": "심전도가 움직임을 기억했다" }]
    }
  ]
}
```

`resolutions`에는 `breakthrough`, `evade`, `analyze`, `instinct`가 정확히 한 번씩 있어야 한다.
OpenAI Responses API의 엄격한 구조화 출력을 위해 `setFlags`는 key/value 배열로 받고,
서버 내부에서 객체로 변환한다.

검증 규칙:

- 사건 ID, 유형, 숨은 규칙, 장면과 네 결과는 모두 필수다.
- 지원 유형은 `trap`, `pursuit`, `survivor`, `anomaly`, `resource`, `maze_intervention`이다.
- 한 사건에는 피해 결과가 최소 하나, 무피해 또는 회복 결과가 최소 하나 있어야 한다.
- 네 `choiceId`, `outcomeKey`, 결과 문장은 서로 중복될 수 없다.
- `healthDelta`는 -2~1 사이의 정수다.
- 기존 `eventId` 또는 동일한 장면은 거부하고 최대 3회 다시 생성한다.

## 6. 실행과 설정

```bash
npm run dev
# http://localhost:3000
```

`.env`는 로컬에만 두며 커밋하지 않는다.

```dotenv
OPENAI_API_KEY=발급받은_키
STORY_API_URL=https://api.openai.com/v1/responses
STORY_API_MODEL=gpt-5.6-luna
STORY_API_STYLE=openai-responses
STORY_API_SERVICE_TIER=default
STORY_API_REASONING_EFFORT=medium
STORY_API_TEXT_VERBOSITY=medium
STORY_API_MAX_OUTPUT_TOKENS=2400
```

API 없이 로컬 사건 생성기를 사용하려면 `STORY_API_URL`을 비운다.

```bash
npm run check
npm test
```

## 7. 다음 작업

- [ ] 실제 API로 첫 사건부터 10턴 이상 플레이하며 인과와 재미를 확인한다.
- [ ] 각 버튼의 안전·피해 비율이 장기적으로 한쪽에 치우치지 않는지 측정한다.
- [ ] 미로가 반복 대응을 역이용하되 억지 판정처럼 느껴지지 않는지 확인한다.
- [ ] 장기 이력이 모델 입력 한계를 만들 때만 오래된 이력 요약을 추가한다.
- [ ] 필요 시 `@abandonware/noble`을 설치해 물리 버튼 통합을 다시 검증한다.

## 8. 작업 규칙

- AI는 다음 사건과 결과표를 생성하지만 현재 선택의 결과를 사후 변경하지 않는다.
- 서버는 숨은 규칙과 미선택 결과를 클라이언트에 노출하지 않는다.
- API 응답은 항상 스키마와 체력 범위를 검증한다.
- 선택지 이름과 순서는 `돌파 / 회피 / 분석 / 직감`으로 유지한다.
- 현대 판타지 배경과 적대적 미로의 중심 갈등을 유지한다.
- 플레이어의 과거·감정·대사나 특별한 능력을 임의로 만들지 않는다.
- `.env`와 API 키는 커밋하지 않는다.
