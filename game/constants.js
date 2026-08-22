const choices = Object.freeze([
  Object.freeze({ id: "positive", label: "긍정", tone: "상황을 받아들이고 대상에 접근하거나 협력한다" }),
  Object.freeze({ id: "negative", label: "부정", tone: "상황을 거부하고 대상과 거리를 두거나 맞선다" }),
  Object.freeze({ id: "observe", label: "관찰", tone: "즉시 개입하지 않고 단서와 변화를 살핀다" }),
  Object.freeze({ id: "instinct", label: "직감", tone: "충분한 정보 없이 감각을 믿고 행동한다" })
]);

const openingStory =
  "정신을 차리자 별빛조차 닿지 않는 고대 판타지 미로 한가운데였다. 뒤의 소환진은 꺼졌고, 앞쪽의 두 석문 사이에서 갑옷 끌리는 소리가 가까워진다.";

module.exports = { choices, openingStory };
