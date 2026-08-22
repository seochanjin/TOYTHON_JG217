# TOYTHON_JG217 — 판타지 미로 API 스토리 서바이벌

> **프로젝트 지침의 단일 원본(Single Source of Truth)**  
> 프로젝트 요구사항, 현재 상태, 작업 규칙은 이 파일에서만 관리한다.
> Codex용 `AGENTS.md`는 이 문서를 읽도록 안내하며 같은 내용을 복사하지 않는다.

플레이어가 `긍정 / 부정 / 관찰 / 직감` 중 하나를 선택하면 스토리 API가 선택 결과와
다음 상황을 생성하는 고대 판타지 미로 배경의 무한 생존형 텍스트 게임이다. NU40 DK 보드는 선택 입력과 체력 LED
표시에 사용할 수 있지만, 웹 버튼만으로도 전체 게임을 개발하고 테스트할 수 있다.

## 1. 확정된 게임 규칙

- [x] 턴 제한이 없는 생존형으로 진행한다.
- [x] 별도의 탈출·성공·분기 엔딩을 만들지 않는다.
- [x] 체력이 0이 될 때만 게임이 종료된다.
- [x] 선택지는 항상 `1. 긍정 / 2. 부정 / 3. 관찰 / 4. 직감`으로 고정한다.
- [x] 선택은 행동 성향일 뿐 성공과 실패를 뜻하지 않는다.
- [x] 모든 사건은 현대·SF 소재가 없는 하나의 고대 판타지 미로 안에서 진행한다.
- [x] 전체 엔딩은 없지만 4턴 단위 사건은 `발단 → 전개 → 위기 → 회수`로 이어진다.
- [x] 장소 이동과 새 소재 도입을 제한하고 이전 장소·위협·아이템·플래그를 재사용한다.
- [x] API가 고정 선택지와 맞지 않는 별도 경로·물건 선택을 요구하지 않는다.
- [x] 같은 상황에서 같은 선택을 해도 보상, 위험, 반전, 발견 등 다른 결과가 나올 수 있다.
- [x] 결과와 다음 상황은 API가 생성하고 서버는 상태 적용과 검증만 담당한다.
- [x] 첫 턴부터 상황·선택지·선택·결과·체력을 전체 이력으로 저장해 매 API 요청에 전달한다.
- [x] API가 만든 결과는 체력, 아이템 또는 플래그 중 하나 이상에 영향을 줘야 한다.

## 2. 현재 구현 상태

| 영역 | 파일 | 상태 |
|---|---|---|
| NU40 버튼 notify 및 체력 LED 펌웨어 | `firmware/NU40_BLE_Controller/NU40_BLE_Controller.ino` | ✅ 완료·보드 적용 |
| 고정 선택지 정의 | `game/constants.js` | ✅ 완료 |
| 무한 생존 상태·전체 이력 엔진 | `game/engine.js` | ✅ 완료 |
| 체력·아이템·플래그 효과 적용 | `game/engine.js` | ✅ 완료 |
| 체력 0 종료 및 새 게임 처리 | `game/engine.js` | ✅ 완료 |
| 동일 이벤트·동일 선택 결과 중복 검사 및 재생성 | `game/engine.js` | ✅ 완료 |
| 외부 스토리 API 클라이언트와 응답 검증 | `game/story-service.js` | ✅ 완료 |
| 판타지 미로 세계관·인과 연속성·4턴 사건 프롬프트 | `game/story-service.js` | ✅ 완료 |
| 전체 이력의 중복 필드 제거 및 간결한 API 전달 | `game/story-service.js` | ✅ 완료 |
| API 미설정 시 웹 개발용 로컬 생성기 | `game/story-service.js` | ✅ 완료 |
| 비동기 입력 직렬화 및 HTTP API | `server.js` | ✅ 완료 |
| 생성 중 중복 클릭 방지·결과·아이템·오류 UI | `web/*` | ✅ 완료 |
| 자동 테스트 | `test/game-engine.test.js` | ✅ 13개 통과 |
| OpenAI Responses API·Luna·Standard 설정 | `.env` | ✅ 완료 |
| Luna 저지연 설정(`reasoning=low`, `verbosity=low`) | `.env` | ✅ 완료 |
| 실제 OpenAI API 키 입력 | `.env` | ✅ 로컬 설정 확인·Git 제외 |
| 외부 API 실응답 플레이테스트 | - | ✅ 2턴 스모크 테스트 통과 |
| 30턴 장기 플레이 및 프롬프트 튜닝 | - | ⏳ 추가 진행 |
| BLE 네이티브 라이브러리 설치 및 보드 입력 검증 | `@abandonware/noble` | ⏳ 선택 작업 |

## 3. 상태와 이력 계약

```js
state = {
  turn: 0,
  health: 4,
  maxHealth: 4,
  gameOver: false,
  scene: "현재 상황",
  lastChoice: null,
  lastResult: null,
  items: [],
  flags: {},
  traits: {
    positive: 0,
    negative: 0,
    observe: 0,
    instinct: 0
  },
  history: [],
  log: []
};
```

각 턴의 `history` 항목에는 다음 데이터가 들어간다.

```js
{
  turn: 1,
  eventKey: "현재 상황 해시",
  story: "선택 전 상황",
  availableChoices: [
    { id: "positive", label: "긍정" },
    { id: "negative", label: "부정" },
    { id: "observe", label: "관찰" },
    { id: "instinct", label: "직감" }
  ],
  selectedChoice: { id: "positive", label: "긍정" },
  result: "API가 생성한 결과",
  nextStory: "API가 생성한 다음 상황",
  outcomeKey: "결과의 의미를 나타내는 키",
  effects: {
    healthDelta: 0,
    addItems: [],
    removeItems: [],
    setFlags: {}
  },
  healthAfter: 4,
  source: "web"
}
```

## 4. 스토리 API 계약

서버는 매 턴 다음 정보를 API에 전달한다.

- 고정 선택지 네 개와 각 선택의 의미
- 고대 판타지 미로 세계 규칙과 현재 4턴 사건 단계
- 현재 상황과 이번에 누른 선택
- 현재 체력, 아이템, 플래그, 선택 성향
- 첫 턴부터 지금까지의 전체 `history`
- 같은 이벤트·같은 선택에서 이전에 나온 결과
- 반복 생성을 줄이기 위한 매 요청 고유 nonce와 재시도 횟수
- JSON 응답 규격과 스토리 생성 지침

API는 다음 객체를 반환해야 한다.

```json
{
  "result": "이번 선택으로 벌어진 결과",
  "nextStory": "다음 턴에 마주한 상황",
  "outcomeKey": "corpse_hides_echo_rune",
  "healthDelta": 0,
  "addItems": ["메아리 룬"],
  "removeItems": [],
  "setFlags": {
    "foundCorpse": true
  }
}
```

OpenAI Responses API의 엄격한 구조화 출력에서는 동적 객체 키를 피하기 위해
`setFlags`를 아래 배열로 받은 뒤 서버가 위 객체 형태로 변환한다.

```json
"setFlags": [{ "key": "foundCorpse", "value": "true" }]
```

검증 규칙:

- `result`, `nextStory`, `outcomeKey`는 비어 있을 수 없다.
- `healthDelta`는 서버에서 -2~1로 제한한다.
- 체력·아이템·플래그 변화가 하나도 없는 응답은 거부한다.
- 현재 상태에 적용했을 때 실질적인 변화가 없는 응답도 거부한다.
- 같은 이벤트와 같은 선택의 기존 `outcomeKey`, 결과 문장 또는 동일한 효과·다음 상황은 거부한다.
- 중복이나 잘못된 JSON은 기본 3회까지 다시 생성한다.
- 모든 시도가 실패하면 해당 턴을 적용하지 않고 웹에 오류를 표시한다.

## 5. 실행 방법

### 로컬 테스트 생성기

외부 API 없이 현재 구현을 바로 테스트할 수 있다.

```bash
npm run dev
# http://localhost:3000
```

화면에 `스토리: 로컬 테스트 생성기`가 표시된다.

### OpenAI API

`.env`는 생성되어 있다. 발급받은 키만 직접 입력한다.

```dotenv
OPENAI_API_KEY=발급받은_키
STORY_API_URL=https://api.openai.com/v1/responses
STORY_API_MODEL=gpt-5.6-luna
STORY_API_STYLE=openai-responses
STORY_API_SERVICE_TIER=default
STORY_API_REASONING_EFFORT=low
STORY_API_TEXT_VERBOSITY=low
STORY_API_MAX_OUTPUT_TOKENS=900
```

- `openai-responses`: OpenAI Responses API의 엄격한 JSON 스키마 출력
- `direct`: 4장의 요청/응답 JSON 계약을 그대로 지원하는 전용 API
- `openai-compatible`: Chat Completions 형식의 호환 API
- Standard는 `default`, Fast는 `fast`다. 변경 후 서버를 재시작한다.
- Luna는 5.6 계열의 고용량·비용 효율 모델이며 이전 계열의 nano급에 해당하므로 더 낮은 모델로 바꾸지 않는다.
- 지연 시간은 먼저 `reasoning=low`, 짧은 출력, 간결한 전체 이력으로 줄이고 부족할 때 Fast를 비교한다.

`.env`와 API 키는 커밋하지 않는다.

### 검사

```bash
npm run check
npm test
```

## 6. 작업 체크리스트

### 완료

- [x] 기존 랜덤 정답·성공 확률·랜덤 장면 로직 제거
- [x] 모호했던 `중도 / 랜덤`을 행동이 분명한 `관찰 / 직감`으로 변경
- [x] 전체 선택 이력 저장 및 API 전달
- [x] API 결과로 다음 상황 연결
- [x] 체력·아이템·플래그 누적
- [x] 체력 0 이외의 엔딩 제거
- [x] 동일 이벤트·동일 선택 결과 중복 방지
- [x] 외부 API 오류 시 상태 롤백
- [x] 웹 버튼만으로 개발 가능한 로컬 모드 제공
- [x] OpenAI와 `gpt-5.6-luna`를 스토리 모델로 결정
- [x] Responses API 구조화 출력 연결 구현
- [x] Standard 모드(`service_tier=default`) 선택
- [x] 키 입력용 `.env` 생성 및 Git 제외
- [x] 동료가 병합한 `origin/main`의 MBTI·UI·펌웨어 변경을 현재 브랜치에 반영
- [x] 생존 모드의 주제를 고대 판타지 미로로 고정
- [x] 4턴 단위 사건 구조와 장소·인과 연속성 규칙 적용
- [x] Luna Standard를 유지하고 추론·출력 설정을 저지연 방향으로 조정
- [x] 실제 Luna API로 관찰→부정 2턴의 판타지 연속성·상태 적용 확인
- [x] Standard/low 실응답 지연 시간 3.49초·4.22초 측정
- [x] 동료의 MBTI 모드 시작·첫 선택·다음 문항 HTTP 스모크 테스트 통과

### 다음 작업

- [ ] 체감 속도가 더 필요하면 같은 장면으로 Standard와 Fast를 비교
- [ ] 30턴 이상 연속 플레이로 반복도·난이도·토큰 사용량 측정
- [ ] 필요할 때만 오래된 이력 요약 정책 추가
- [ ] 필요 시 `@abandonware/noble`을 설치해 물리 버튼 통합 테스트

## 7. 작업 규칙

- API가 스토리와 결과를 창작한다. 코드에 고정 장면 그래프나 엔딩을 추가하지 않는다.
- 서버는 API 응답을 신뢰하지 않고 항상 스키마와 상태 변화 범위를 검증한다.
- 전체 이력을 임의로 삭제하거나 요약하지 않는다. 실제 입력량 문제가 확인된 뒤 정책을 바꾼다.
- 선택지 이름과 순서는 `긍정 / 부정 / 관찰 / 직감`으로 유지한다.
- 생존 스토리에 현대·산업·SF 소재나 복선 없는 꿈·환각·순간이동을 추가하지 않는다.
- 완료한 항목은 이 문서에서 `[x]`, 남은 항목은 `[ ]`로 관리한다.
