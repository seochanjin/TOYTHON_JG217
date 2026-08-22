const choices = Object.freeze([
  Object.freeze({ id: "breakthrough", label: "돌파", tone: "위험을 감수하고 정면으로 움직인다" }),
  Object.freeze({ id: "evade", label: "회피", tone: "대상과 거리를 벌리며 안전한 틈을 찾는다" }),
  Object.freeze({ id: "analyze", label: "분석", tone: "시간을 들여 규칙과 단서를 확인한다" }),
  Object.freeze({ id: "instinct", label: "직감", tone: "첫 감각을 믿고 즉시 행동한다" })
]);

const openingEncounter = Object.freeze({
  eventId: "station_first_warning",
  eventType: "pursuit",
  hiddenRule: "계단을 내려오는 것은 빠른 움직임에 반응하며, 광고판의 경고는 사실이다.",
  scene:
    "휴대폰에 재난문자가 뜬 순간, 퇴근길 지하철역의 모든 출구 표지판이 '미로 1구역'으로 바뀌었다. 방금 지나온 개찰구는 콘크리트 벽이 되었고, 비상계단 위에서 젖은 운동화 소리가 한 칸씩 내려온다. 꺼진 광고판에는 '뛰는 사람부터 처리한다'는 문장만 붉게 깜빡인다.",
  resolutions: Object.freeze({
    breakthrough: Object.freeze({
      choiceId: "breakthrough",
      interpretedAction: "당신은 광고판의 경고를 무시하고 반대편 비상문을 향해 전력으로 달렸다.",
      result: "운동화 소리가 계단 열 칸을 한 번에 건너뛰었다. 비상문에 닿기 직전, 보이지 않는 무언가가 등을 긁고 지나갔다.",
      outcomeKey: "runner_is_marked",
      healthDelta: -1,
      setFlags: { movingThreat: "빠른 움직임을 감지하는 추격자가 따라붙었다" }
    }),
    evade: Object.freeze({
      choiceId: "evade",
      interpretedAction: "당신은 계단에서 멀어지되 뛰지 않고, 개찰구 옆 기둥 뒤로 천천히 몸을 숨겼다.",
      result: "젖은 운동화 한 켤레가 사람 없이 계단을 내려와 플랫폼을 훑었다. 그것은 뛰는 사람을 찾지 못하자 닫힌 비상문 너머로 사라졌다.",
      outcomeKey: "slow_retreat_avoids_hunter",
      healthDelta: 0,
      setFlags: { learnedMovementRule: "미로의 추격자는 빠른 움직임에 먼저 반응한다" }
    }),
    analyze: Object.freeze({
      choiceId: "analyze",
      interpretedAction: "당신은 움직임을 멈추고 광고판의 점멸과 운동화 소리의 간격을 비교했다.",
      result: "당신이 멈춘 동안 운동화 소리도 멎었다. 광고판 아래 노선도에서 유일하게 지워지지 않은 비상 통로 하나가 푸르게 빛났다.",
      outcomeKey: "warning_reveals_motion_rule",
      healthDelta: 0,
      setFlags: { foundEmergencyRoute: "푸른색으로 남은 지하 비상 통로를 확인했다" }
    }),
    instinct: Object.freeze({
      choiceId: "instinct",
      interpretedAction: "당신은 이유를 따질 틈 없이 가장 가까운 승강장 아래로 몸을 굴렸다.",
      result: "운동화 소리가 머리 위를 스쳐 지나갔지만, 선로 벽의 검은 틈이 손목을 얕게 베었다. 어둠 속에는 역에 없던 철제 통로가 이어진다.",
      outcomeKey: "platform_gap_escape",
      healthDelta: -1,
      setFlags: { enteredTrackPassage: "승강장 아래의 철제 통로로 들어왔다" }
    })
  })
});

const openingStory = openingEncounter.scene;

module.exports = { choices, openingEncounter, openingStory };
