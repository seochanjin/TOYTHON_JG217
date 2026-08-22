# TOYTHON_JG217

`긍정 / 부정 / 관찰 / 직감` 네 가지 선택으로 체력이 0이 될 때까지 진행하는
고대 판타지 미로 API 스토리 서바이벌 게임입니다. 보드 없이 웹 버튼만으로 개발할 수 있습니다.

```bash
npm run dev
# http://localhost:3000
```

현재 기본 설정은 OpenAI Responses API의 `gpt-5.6-luna` Standard 모드입니다.
Luna는 그대로 유지하고 `reasoning=low`, `verbosity=low`로 지연 시간을 줄였습니다.
프로젝트 루트의 `.env`에서 아래 빈 값에 발급받은 키만 입력하세요.

```bash
OPENAI_API_KEY=발급받은_키
npm run dev
```

키가 없는 로컬 생성기로 개발하려면 `.env`의 `STORY_API_URL`을 비우거나 `.env`를 잠시
다른 이름으로 바꿉니다. `.env`는 Git에서 제외되어 있습니다.

지원하는 API 연결 방식:

- `openai-responses`: OpenAI Responses API와 엄격한 구조화 출력(기본값)
- `direct`: 프로젝트의 스토리 JSON 계약을 직접 구현한 API
- `openai-compatible`: Chat Completions 호환 API

Standard/Fast 전환은 `.env`의 `STORY_API_SERVICE_TIER`를 각각 `default`/`fast`로
변경하고 서버를 재시작하면 됩니다.

검사:

```bash
npm run check
npm test
```

상세한 게임 규칙, API 계약과 작업 체크리스트는 [`CLAUDE.md`](./CLAUDE.md)를 참고하세요.
