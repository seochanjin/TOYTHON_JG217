const choices = Object.freeze([
  Object.freeze({ id: "positive", label: "긍정", tone: "상황을 받아들이고 앞으로 나아간다" }),
  Object.freeze({ id: "negative", label: "부정", tone: "거부하거나 위험을 먼저 경계한다" }),
  Object.freeze({ id: "neutral", label: "중도", tone: "어느 한쪽도 택하지 않고 지켜본다" }),
  Object.freeze({ id: "random", label: "랜덤", tone: "예측할 수 없는 행동을 운에 맡긴다" })
]);

const openingStory =
  "트럭에 치인 뒤 눈을 뜨자 낡은 미로 입구였다. 안쪽에서는 정체를 알 수 없는 발소리가 가까워지고 있다.";

module.exports = { choices, openingStory };
