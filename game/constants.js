const choices = Object.freeze([
  Object.freeze({ id: "positive", label: "긍정", tone: "상황을 받아들이고 대상에 접근하거나 협력한다" }),
  Object.freeze({ id: "negative", label: "부정", tone: "상황을 거부하고 대상과 거리를 두거나 맞선다" }),
  Object.freeze({ id: "observe", label: "관찰", tone: "즉시 개입하지 않고 단서와 변화를 살핀다" }),
  Object.freeze({ id: "instinct", label: "직감", tone: "충분한 정보 없이 감각을 믿고 행동한다" })
]);

const openingChoices = Object.freeze([
  Object.freeze({ ...choices[0], action: "왼쪽 통로의 구조 요청에 대답하며 생존자를 찾는다." }),
  Object.freeze({ ...choices[1], action: "오른쪽 통로 입구를 잔해로 막아 포식자의 접근을 차단한다." }),
  Object.freeze({ ...choices[2], action: "바닥 표식과 미궁 기록창의 경고를 대조한다." }),
  Object.freeze({ ...choices[3], action: "푸른 마력등 아래의 좁은 장치 통로로 뛰어든다." })
]);

const openingStory =
  "분명 자기 방에서 잠들었는데, 눈을 뜨니 차가운 석조 갈림길 한가운데다. 반투명한 미궁 기록창에는 ‘첫 시련: 종이 세 번 울릴 때까지 생존하라’는 문장만 떠 있다. 왼쪽에서는 사람의 구조 요청이, 오른쪽에서는 미궁 포식자의 발톱 소리가 가까워진다.";

module.exports = { choices, openingChoices, openingStory };
