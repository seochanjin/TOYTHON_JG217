const scorePatterns = [
  [
    { intent: "approach", scores: { E: 1, F: 1 } },
    { intent: "observe", scores: { I: 1, S: 1 } },
    { intent: "analyze", scores: { T: 1, J: 1 } },
    { intent: "improvise", scores: { N: 1, P: 1 } }
  ],
  [
    { intent: "approach", scores: { E: 1, F: 1 } },
    { intent: "observe", scores: { I: 1, S: 1 } },
    { intent: "analyze", scores: { T: 1, N: 1 } },
    { intent: "improvise", scores: { P: 1, N: 1 } }
  ],
  [
    { intent: "approach", scores: { F: 1, E: 1 } },
    { intent: "observe", scores: { T: 1, S: 1 } },
    { intent: "analyze", scores: { J: 1, S: 1 } },
    { intent: "improvise", scores: { P: 1, N: 1 } }
  ],
  [
    { intent: "approach", scores: { F: 1, N: 1 } },
    { intent: "observe", scores: { T: 1, S: 1 } },
    { intent: "analyze", scores: { J: 1, T: 1 } },
    { intent: "improvise", scores: { P: 1, N: 1 } }
  ]
];

const focusById = {
  letter_room: "편지",
  crying_gate: "세 사람",
  blue_well: "푸른 샘",
  broken_clock: "멈춘 시계",
  silent_child: "아이",
  mirror_table: "거울 식탁",
  wet_footprints: "발자국",
  singing_door: "노래하는 문",
  white_mask: "흰 가면",
  ash_library: "타지 않은 책",
  warm_window: "따뜻한 창문",
  sleeping_beast: "잠든 짐승",
  silver_bridge: "은빛 다리",
  red_thread: "붉은 실",
  empty_throne: "빈 왕좌",
  glass_forest: "유리 숲",
  locked_diary: "잠긴 일기장",
  laughing_shadow: "웃는 그림자",
  market_noon: "시장 사람들",
  black_lantern: "검은 등불",
  frozen_river: "얼어붙은 강",
  old_contract: "찢어진 계약서",
  stair_breath: "계단 아래 숨소리",
  flower_wound: "벽의 꽃",
  nameless_room: "이름 없는 방",
  golden_bell: "금빛 종",
  blue_letter: "젖은 편지",
  red_door: "붉은 문",
  sleeping_city: "잠든 도시",
  paper_boat: "종이배",
  ivory_key: "상아빛 열쇠",
  four_chairs: "네 의자",
  cracked_sky: "갈라진 하늘",
  soft_voice: "어둠 속 목소리",
  moon_pool: "달빛 웅덩이",
  bone_compass: "뼈 나침반",
  quiet_banquet: "빈 식탁",
  green_door: "초록 문",
  rusted_sword: "녹슨 검",
  white_stairs: "하얀 계단",
  sealed_box: "봉인된 상자",
  rain_hall: "비 내리는 복도",
  smiling_portrait: "웃는 초상화",
  iron_scale: "철 저울",
  warm_hand: "보이지 않는 손",
  quiet_station: "빈 역",
  blue_fire: "푸른 불꽃",
  bloodless_knife: "젖은 칼",
  sealed_mouth: "봉인된 석상",
  empty_cradle: "빈 요람",
  silver_coin: "은화",
  deep_aquarium: "벽 속 수조",
  warning_wall: "경고문",
  amber_eye: "호박색 눈",
  cold_bed: "차가운 침대",
  blue_thread: "푸른 실",
  red_stage: "붉은 무대",
  stone_garden: "돌 정원",
  last_window: "마지막 창문",
  black_water: "검은 물"
};

const labelsByIntent = {
  approach: (focus) => `${focus}에 먼저 반응한다`,
  observe: (focus) => `${focus}의 흔적을 살핀다`,
  analyze: (focus) => `${focus}의 규칙을 찾는다`,
  improvise: (focus) => `${focus}에 몸을 맡긴다`
};

const scenes = [
  ["letter_room", "낡은 여관 방에 촛불이 켜져 있고, 침대 위에는 당신의 이름이 적힌 편지가 놓여 있다.", "relic"],
  ["crying_gate", "문 앞에 세 사람이 서 있다. 한 명은 울고, 한 명은 웃고, 한 명은 아무 말도 하지 않는다.", "danger"],
  ["blue_well", "푸른 물이 고인 샘 위로 당신이 아직 하지 않은 말들이 떠오른다.", "blue"],
  ["broken_clock", "멈춘 시계가 갑자기 움직인다. 바늘은 현재가 아니라 기억 속 시간을 가리킨다.", "relic"],
  ["silent_child", "어두운 복도 끝에 아이가 앉아 있다. 아이는 당신을 본 적 있다는 듯 고개를 든다.", "dark"],
  ["mirror_table", "거울이 놓인 식탁 위에 네 개의 잔이 있다. 잔마다 다른 표정의 당신이 비친다.", "relic"],
  ["wet_footprints", "젖은 발자국이 벽을 타고 천장까지 이어진다. 발자국은 방금 생긴 것 같다.", "danger"],
  ["singing_door", "닫힌 문 너머에서 익숙한 노래가 들린다. 가사는 당신만 아는 문장으로 바뀌어 있다.", "dark"],
  ["white_mask", "흰 가면을 쓴 사람이 아무 말 없이 손을 내민다. 손바닥에는 작은 열쇠가 있다.", "neutral"],
  ["ash_library", "재로 뒤덮인 도서관에서 한 권의 책만 타지 않았다. 제목은 아직 정해지지 않았다.", "relic"],
  ["warm_window", "창문 밖에는 따뜻한 마을이 보인다. 하지만 창문 안쪽에는 손톱자국이 가득하다.", "danger"],
  ["sleeping_beast", "거대한 짐승이 길 한가운데 잠들어 있다. 숨소리마다 바닥의 먼지가 움직인다.", "dark"],
  ["silver_bridge", "은빛 다리가 안개 속으로 이어진다. 다리 아래에서는 누군가 당신의 이름을 부른다.", "blue"],
  ["red_thread", "붉은 실이 네 갈래로 갈라진다. 한 가닥은 손목에, 한 가닥은 목에 닿아 있다.", "danger"],
  ["empty_throne", "비어 있는 왕좌 앞에 네 개의 왕관이 놓여 있다. 하나는 이미 따뜻하다.", "relic"],
  ["glass_forest", "유리로 된 숲에서 나무들이 서로 다른 미래를 속삭인다.", "blue"],
  ["locked_diary", "잠긴 일기장이 바닥에 떨어져 있다. 표지에는 당신의 필체가 남아 있다.", "relic"],
  ["laughing_shadow", "당신의 그림자가 먼저 웃는다. 웃음소리는 복도 끝으로 도망간다.", "dark"],
  ["market_noon", "햇빛이 드는 시장에 사람들이 모여 있다. 모두 당신이 결정을 내리길 기다린다.", "neutral"],
  ["black_lantern", "검은 등불이 스스로 켜진다. 불빛은 주변을 밝히지 않고 기억만 비춘다.", "dark"],
  ["frozen_river", "얼어붙은 강 아래에서 누군가 손을 흔든다. 얼음은 생각보다 얇다.", "blue"],
  ["old_contract", "찢어진 계약서에 네 명의 서명이 있다. 마지막 칸은 비어 있다.", "relic"],
  ["stair_breath", "계단 아래에서 숨소리가 올라온다. 숨소리는 당신이 멈추면 함께 멈춘다.", "dark"],
  ["flower_wound", "벽의 상처에서 꽃이 피어난다. 향기는 편안하지만 색은 불길하다.", "danger"],
  ["nameless_room", "이름 없는 방에 도착했다. 방 안의 물건들은 당신을 오래 기다린 듯 놓여 있다.", "neutral"],
  ["golden_bell", "금빛 종이 천장에 매달려 있다. 울리면 누군가 깨어날 것 같다.", "relic"],
  ["blue_letter", "물에 젖은 편지가 손 안에서 마르지 않는다. 글자는 읽을수록 바뀐다.", "blue"],
  ["red_door", "붉은 문이 조금 열려 있다. 안쪽에서는 축하와 경고가 동시에 들린다.", "danger"],
  ["sleeping_city", "잠든 도시 한복판에서 당신만 깨어 있다. 모든 시계가 다른 시간을 가리킨다.", "dark"],
  ["paper_boat", "작은 종이배가 검은 물 위를 떠간다. 배 안에는 아주 작은 지도 하나가 있다.", "blue"],
  ["ivory_key", "상아빛 열쇠가 공중에 떠 있다. 손을 뻗으면 열쇠가 한 걸음 물러난다.", "relic"],
  ["four_chairs", "네 개의 의자가 원형으로 놓여 있다. 하나는 젖어 있고, 하나는 아직 따뜻하다.", "neutral"],
  ["cracked_sky", "천장에 금이 가며 하늘이 보인다. 하늘에서는 비가 아니라 작은 유리 조각이 떨어진다.", "danger"],
  ["soft_voice", "어둠 속의 목소리가 당신이 듣고 싶던 말을 정확히 들려준다.", "dark"],
  ["moon_pool", "달빛이 고인 웅덩이에 얼굴을 비추자, 다른 나이가 된 당신이 보인다.", "blue"],
  ["bone_compass", "뼈로 만든 나침반이 바닥에서 돈다. 바늘은 북쪽이 아니라 한 사람을 가리킨다.", "relic"],
  ["quiet_banquet", "긴 식탁에 음식이 차려져 있다. 아무도 없지만 의자는 방금 밀려난 듯하다.", "dark"],
  ["green_door", "초록 문 아래로 풀잎이 자란다. 문고리는 맥박처럼 따뜻하다.", "blue"],
  ["rusted_sword", "녹슨 검이 벽에 기대어 있다. 칼날에는 싸우지 않은 전투의 흔적이 있다.", "danger"],
  ["white_stairs", "하얀 계단이 위로 이어진다. 올라갈수록 아래의 기억이 하나씩 사라질 것 같다.", "neutral"],
  ["sealed_box", "봉인된 상자가 놓여 있다. 상자 안에서는 당신의 목소리가 대답을 요구한다.", "relic"],
  ["rain_hall", "비가 내리는 복도에 들어섰다. 천장은 멀쩡한데 바닥만 젖어 있다.", "blue"],
  ["smiling_portrait", "벽의 초상화가 당신을 따라 웃는다. 웃는 얼굴은 조금씩 낯설어진다.", "dark"],
  ["iron_scale", "철로 된 저울 위에 심장 모양의 돌과 새털이 놓여 있다.", "relic"],
  ["warm_hand", "보이지 않는 손이 등을 밀어준다. 온기는 다정하지만 방향은 낭떠러지 쪽이다.", "danger"],
  ["quiet_station", "아무도 없는 역에 열차가 도착한다. 행선지는 당신이 잊은 장소다.", "neutral"],
  ["blue_fire", "푸른 불꽃이 물 위에서 타오른다. 가까이 가도 열기는 느껴지지 않는다.", "blue"],
  ["bloodless_knife", "피 묻지 않은 칼이 바닥에 놓여 있다. 하지만 손잡이는 젖어 있다.", "danger"],
  ["sealed_mouth", "입이 봉인된 석상이 손가락으로 한 방향을 가리킨다.", "relic"],
  ["empty_cradle", "빈 요람이 천천히 흔들린다. 방 안에는 갓 꺼진 촛불 냄새가 남아 있다.", "dark"],
  ["silver_coin", "은화 하나가 바닥에서 돈다. 앞면과 뒷면이 계속 바뀌지 않는다.", "neutral"],
  ["deep_aquarium", "벽 전체가 수조처럼 변한다. 물속의 누군가가 당신보다 먼저 숨을 쉰다.", "blue"],
  ["warning_wall", "벽에 적힌 경고문이 당신이 읽을 때마다 더 친절해진다.", "danger"],
  ["amber_eye", "호박색 눈동자가 문틈에서 깜빡인다. 눈동자는 도망가지 않고 기다린다.", "relic"],
  ["cold_bed", "차가운 침대 위에 누군가의 체온만 남아 있다. 베개 아래에는 작은 쪽지가 있다.", "dark"],
  ["blue_thread", "푸른 실이 손가락에 감긴다. 당기면 멀리서 종소리가 난다.", "blue"],
  ["red_stage", "붉은 막이 오른다. 무대 위에는 당신이 아직 하지 않은 선택들이 서 있다.", "danger"],
  ["stone_garden", "돌로 된 정원에서 꽃들이 움직이지 않은 채 당신을 바라본다.", "relic"],
  ["last_window", "마지막 창문 너머로 처음 들어왔던 입구가 보인다. 입구는 당신을 알아보지 못한다.", "neutral"],
  ["black_water", "검은 물 위에 네 개의 달이 떠 있다. 하나는 당신이 눈을 깜빡일 때마다 사라진다.", "dark"]
];

const mbtiQuestions = scenes.map(([id, text, tone], index) => {
  const focus = focusById[id] || "장면";
  return {
    id,
    text,
    tone,
    options: scorePatterns[index % scorePatterns.length].map(({ intent, scores }) => ({
      label: labelsByIntent[intent](focus),
      scores
    }))
  };
});

module.exports = { mbtiQuestions };
