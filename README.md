# TOYTHON_JG217

`돌파 / 회피 / 분석 / 직감` 네 가지 대응으로 체력이 0이 될 때까지 진행하는 현대 판타지
미로 생존 게임입니다. NU40 DK 보드를 콘솔로, 스마트폰을 화면으로 사용하며 웹 버튼만으로도
개발하고 테스트할 수 있습니다.

미로는 플레이어가 버튼을 누르기 전에 사건의 숨은 규칙과 네 결과를 모두 확정합니다. 선택 후에는
준비된 결과를 적용하고, AI는 그 이력을 바탕으로 다음 사건만 생성합니다.

```bash
npm run dev
# http://localhost:3000
```

프로젝트 루트의 `.env`에 API 키를 넣으면 설정된 원격 스토리 API를 사용합니다. 키 없이 로컬
생성기로 개발하려면 `.env`의 `STORY_API_URL`을 비웁니다. `.env`는 Git에서 제외되어 있습니다.

지원하는 API 연결 방식:

- `openai-responses`: OpenAI Responses API와 엄격한 구조화 출력
- `direct`: 프로젝트의 사건 JSON 계약을 직접 구현한 API
- `openai-compatible`: Chat Completions 호환 API

검사:

```bash
npm run check
npm test
```

상세한 게임 규칙과 API 계약은 [`CLAUDE.md`](./CLAUDE.md)를 참고하세요.
