function stateFrom(context) {
  return context?.state ?? context ?? {};
}

function hasItem(context, item) {
  return Array.isArray(stateFrom(context).items) && stateFrom(context).items.includes(item);
}

function hasAnyItem(context, items) {
  return items.some((item) => hasItem(context, item));
}

const mutationEvents = [
  {
    id: "mutation_shifting_gallery",
    arcId: "mutation",
    phase: "setup",
    scene:
      "통로 양쪽 벽이 바닥의 마력 홈을 따라 한 칸씩 어긋나기 시작한다. 파손된 동력관이 재배열 장치에 불규칙한 마력을 흘려보내고 있으며, 이동 벽 사이에는 다른 생존자인 장치공 한 명이 고정봉과 함께 끼어 있다.",
    choices: {
      positive: {
        action: "끼인 장치공에게 이동 주기를 알리고 고정봉을 함께 당겨 구조한다.",
        outcomes: [
          {
            id: "mutation_setup_positive_mapped_rescue",
            weight: 4,
            when: (context) =>
              hasAnyItem(context, ["미궁 임시 지도", "갱신된 미궁 지도", "장치 구역 도면"]),
            result:
              "확보한 지도에서 하중이 걸리지 않는 벽 칸을 찾아 장치공에게 알려 줬다. 둘이 같은 박자로 고정봉을 당겨 다치지 않고 빠져나왔고, 장치공에게서 변이 구역 배선도를 받았다.",
            healthDelta: 0,
            addItems: ["변이 구역 배선도"],
            removeItems: [],
            setFlags: { mutationEngineerRescued: true },
            nextEventId: "mutation_overflow_regulator"
          },
          {
            id: "mutation_setup_positive_crushed_anchor",
            weight: 2,
            result:
              "벽이 다시 움직이기 전에 장치공을 밀어냈지만 고정봉이 손등을 짓눌렀다. 부상을 입은 대신 구동축 하나를 비틀어 벽의 이동 속도를 늦췄다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { shiftingWallSlowed: true },
            nextEventId: "mutation_overflow_regulator"
          }
        ]
      },
      negative: {
        action: "이동 벽의 구동축에 부러진 레일을 박아 재배열을 강제로 멈춘다.",
        outcomes: [
          {
            id: "mutation_setup_negative_pin_recovered",
            weight: 3,
            result:
              "부러진 레일을 구동축의 역회전 방향으로 밀어 넣자 벽 두 장이 맞물려 멈췄다. 축에서 빠져나온 마력 차단용 안정화 핀도 함께 회수했다.",
            healthDelta: 0,
            addItems: ["안정화 핀"],
            removeItems: [],
            setFlags: { wallDriveJammed: true },
            nextEventId: "mutation_overflow_regulator"
          },
          {
            id: "mutation_setup_negative_rail_kickback",
            weight: 2,
            result:
              "구동축이 레일을 튕겨 내며 어깨를 강하게 때렸다. 축은 완전히 멈추지 않았지만 충격으로 톱니가 깨져 재배열 간격이 길어졌다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { wallGearDamaged: true },
            nextEventId: "mutation_overflow_regulator"
          }
        ]
      },
      observe: {
        action: "안전 구역에 서서 벽의 이동 순서와 동력관의 마력 맥동을 기록한다.",
        outcomes: [
          {
            id: "mutation_setup_observe_map_correlation",
            weight: 4,
            when: (context) =>
              hasAnyItem(context, ["미궁 임시 지도", "갱신된 미궁 지도", "장치 구역 도면"]),
            result:
              "지도에 표시된 고정점과 벽의 정지 위치가 세 번마다 겹친다는 사실을 확인했다. 좌표와 맥동 간격을 대조해 변이 기록을 완성했다.",
            healthDelta: 0,
            addItems: ["변이 기록"],
            removeItems: [],
            setFlags: { mappedMutationSequence: true },
            nextEventId: "mutation_overflow_regulator"
          },
          {
            id: "mutation_setup_observe_pulse_notation",
            weight: 2,
            result:
              "벽이 움직이기 직전 파손된 동력관의 빛이 짧게 두 번 꺼지는 패턴을 발견했다. 정지 시점과 이동 방향을 변이 기록에 적었다.",
            healthDelta: 0,
            addItems: ["변이 기록"],
            removeItems: [],
            setFlags: { learnedWallPulseSignal: true },
            nextEventId: "mutation_overflow_regulator"
          }
        ]
      },
      instinct: {
        action: "마력이 약해지는 순간을 감각으로 짚어 이동 벽 사이의 장치 홈으로 파고든다.",
        outcomes: [
          {
            id: "mutation_setup_instinct_crystal_alignment",
            weight: 4,
            when: (context) => hasAnyItem(context, ["균열 마력 결정", "고출력 마력 결정"]),
            result:
              "보유한 마력 결정의 떨림이 멎는 순간 장치 홈으로 들어갔다. 홈 안쪽에서 동력관의 역류를 잠시 끊을 수 있는 보정된 안정화 핀을 찾아냈다.",
            healthDelta: 0,
            addItems: ["안정화 핀"],
            removeItems: [],
            setFlags: { crystalLocatedDeadZone: true },
            nextEventId: "mutation_overflow_regulator"
          },
          {
            id: "mutation_setup_instinct_wall_scrape",
            weight: 2,
            result:
              "장치 홈에 몸을 밀어 넣는 순간 벽이 예상보다 빨리 닫혀 옆구리가 긁혔다. 대신 홈 안에서 역류 조절기로 이어지는 청색 동력관을 확인했다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { foundBlueManaConduit: true },
            nextEventId: "mutation_overflow_regulator"
          }
        ]
      }
    }
  },
  {
    id: "mutation_overflow_regulator",
    arcId: "mutation",
    phase: "development",
    scene:
      "이동 벽 뒤에서 재배열 장치의 역류 조절실이 드러난다. 금이 간 환류관이 미처 빠져나가지 못한 마력을 방 안에 쌓고 있고, 압력계가 오를 때마다 벽 구동축이 반대 방향으로 흔들린다.",
    choices: {
      positive: {
        action: "장치공과 신호를 맞춰 환류 밸브를 양쪽에서 동시에 연다.",
        outcomes: [
          {
            id: "mutation_development_positive_engineer_vent",
            weight: 4,
            when: (context) => Boolean(stateFrom(context).flags?.mutationEngineerRescued),
            result:
              "구조한 장치공이 배선도의 번호를 읽고 당신이 해당 밸브를 열었다. 쌓인 마력이 예비 저장구로 빠졌고, 장치공이 남은 구역에서도 쓸 수 있는 압력 조절 열쇠를 건넸다.",
            healthDelta: 0,
            addItems: ["압력 조절 열쇠"],
            removeItems: [],
            setFlags: { regulatorVentedTogether: true },
            nextEventId: "mutation_resonance_cascade"
          },
          {
            id: "mutation_development_positive_shared_burn",
            weight: 2,
            result:
              "서로의 구호에 맞춰 밸브를 열었지만 한쪽 환류관이 먼저 터졌다. 마력 화상으로 팔을 다쳤으나 남은 생존자들과 힘을 합쳐 압력을 절반까지 낮췄다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { regulatorPressureHalved: true },
            nextEventId: "mutation_resonance_cascade"
          }
        ]
      },
      negative: {
        action: "흔들리는 주 환류관을 차단해 폭주 마력이 다른 벽으로 번지는 것을 막는다.",
        outcomes: [
          {
            id: "mutation_development_negative_pin_clamp",
            weight: 4,
            when: (context) => hasItem(context, "안정화 핀"),
            result:
              "안정화 핀을 환류관 차단 홈에 박자 내부 마력 흐름이 즉시 끊겼다. 핀은 녹아 붙었지만 폭주 구역을 조절실 하나로 고립시켰다.",
            healthDelta: 0,
            addItems: [],
            removeItems: ["안정화 핀"],
            setFlags: { overflowSectorIsolated: true },
            nextEventId: "mutation_resonance_cascade"
          },
          {
            id: "mutation_development_negative_manual_clamp",
            weight: 2,
            result:
              "보호 덮개째 환류관을 꺾어 막는 동안 새어 나온 마력이 손을 태웠다. 통로로 번지는 흐름은 차단했지만 조절실 내부 압력이 더 빨리 오르기 시작했다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { overflowTrappedInside: true },
            nextEventId: "mutation_resonance_cascade"
          }
        ]
      },
      observe: {
        action: "압력계와 벽 진동을 대조하며 폭주가 시작되는 회로 순서를 찾는다.",
        outcomes: [
          {
            id: "mutation_development_observe_record_decode",
            weight: 4,
            when: (context) => hasItem(context, "변이 기록"),
            result:
              "변이 기록의 맥동 간격을 압력계에 맞추자 세 번째 환류 회로가 항상 먼저 과부하된다는 사실이 드러났다. 회로 번호를 기록에 추가했다.",
            healthDelta: 0,
            addItems: [],
            removeItems: [],
            setFlags: { identifiedFirstOverloadCircuit: true },
            nextEventId: "mutation_resonance_cascade"
          },
          {
            id: "mutation_development_observe_glass_fragment",
            weight: 2,
            result:
              "압력계 바늘이 튀는 순간 몸을 숙였지만 깨진 계기판 조각에 뺨을 베였다. 파손 직전의 수치를 읽어 위험 압력 기준을 확인했다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { learnedCriticalMutationPressure: true },
            nextEventId: "mutation_resonance_cascade"
          }
        ]
      },
      instinct: {
        action: "가장 약하게 떨리는 청색 동력관을 골라 비상 배출 레버를 당긴다.",
        outcomes: [
          {
            id: "mutation_development_instinct_plan_bypass",
            weight: 4,
            when: (context) =>
              hasAnyItem(context, ["장치 구역 도면", "변이 구역 배선도"]),
            result:
              "도면에서 본 보조 배출관의 위치와 청색 동력관이 일치했다. 레버를 당기자 마력이 빈 저장조로 빠졌고, 저장조의 비상 안정화 핀을 회수했다.",
            healthDelta: 0,
            addItems: ["안정화 핀"],
            removeItems: [],
            setFlags: { auxiliaryTankOpened: true },
            nextEventId: "mutation_resonance_cascade"
          },
          {
            id: "mutation_development_instinct_wrong_vent",
            weight: 2,
            result:
              "레버가 낡은 배출구를 열면서 압축 마력이 정면으로 쏟아졌다. 벽에 부딪혀 다쳤지만 배출 압력으로 조절실 문이 열려 퇴로가 생겼다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { pressureOpenedEscapeDoor: true },
            nextEventId: "mutation_resonance_cascade"
          }
        ]
      }
    }
  },
  {
    id: "mutation_resonance_cascade",
    arcId: "mutation",
    phase: "crisis",
    scene:
      "역류 조절실의 금 간 환류관이 끝내 파열되고, 축적된 마력이 벽 구동부를 차례로 과충전한다. 벽들이 서로 다른 방향으로 밀려들며 천장 지지대까지 비틀리고, 중앙 안정화 코어의 압력 표시가 한계선을 넘는다.",
    choices: {
      positive: {
        action: "넘어진 장치공을 부축해 벽이 닫히기 전 중앙 코어까지 함께 이동한다.",
        outcomes: [
          {
            id: "mutation_crisis_positive_planned_route",
            weight: 4,
            when: (context) =>
              hasAnyItem(context, ["미궁 임시 지도", "갱신된 미궁 지도", "장치 구역 도면", "변이 구역 배선도"]),
            result:
              "확보한 경로에서 고정 지지대가 남은 구간을 골라 장치공을 이끌었다. 둘 다 다치지 않고 중앙 코어에 도착했고, 장치공이 응급 안정화 절차를 시작했다.",
            healthDelta: 0,
            addItems: [],
            removeItems: [],
            setFlags: { engineerReachedMutationCore: true },
            nextEventId: "mutation_stabilization_console"
          },
          {
            id: "mutation_crisis_positive_falling_support",
            weight: 2,
            result:
              "장치공을 밀어 지지대 아래에서 빼냈지만 떨어진 금속 보강재가 등을 때렸다. 상처를 입은 채 둘이 중앙 코어 옆 점검구까지 기어갔다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { shieldedMutationEngineer: true },
            nextEventId: "mutation_stabilization_console"
          }
        ]
      },
      negative: {
        action: "폭주하는 중앙 코어에 마력을 역주입해 연쇄 과충전을 끊는다.",
        outcomes: [
          {
            id: "mutation_crisis_negative_crystal_sink",
            weight: 4,
            when: (context) => hasItem(context, "균열 마력 결정"),
            result:
              "균열 마력 결정을 코어의 배출 홈에 꽂자 넘친 마력이 갈라진 결정 안으로 빨려 들어갔다. 연쇄 과충전이 멎었고, 한계까지 충전된 포화 마력 결정을 회수했다.",
            healthDelta: 0,
            addItems: ["포화 마력 결정"],
            removeItems: ["균열 마력 결정"],
            setFlags: { mutationCascadeInterrupted: true },
            nextEventId: "mutation_stabilization_console"
          },
          {
            id: "mutation_crisis_negative_core_backlash",
            weight: 2,
            result:
              "코어 덮개를 뜯고 흐름을 밀어냈지만 역류한 마력이 전신을 강타했다. 크게 다친 대신 배출 회로 하나가 끊겨 벽의 연쇄 작동이 잠시 느려졌다.",
            healthDelta: -2,
            addItems: [],
            removeItems: [],
            setFlags: { mutationDischargeCircuitBroken: true },
            nextEventId: "mutation_stabilization_console"
          }
        ]
      },
      observe: {
        action: "안전 프레임에 몸을 고정하고 코어 압력과 벽 충돌의 시간차를 측정한다.",
        outcomes: [
          {
            id: "mutation_crisis_observe_waveform_record",
            weight: 4,
            when: (context) => hasItem(context, "변이 기록"),
            result:
              "기존 변이 기록 위에 압력과 충돌 시점을 겹쳐 폭주 파형의 완전한 주기를 찾아냈다. 다음 충돌 직전의 안전 구간까지 기록했다.",
            healthDelta: 0,
            addItems: ["폭주 파형 기록"],
            removeItems: [],
            setFlags: { decodedMutationCascade: true },
            nextEventId: "mutation_stabilization_console"
          },
          {
            id: "mutation_crisis_observe_frame_failure",
            weight: 2,
            result:
              "진동을 재는 동안 안전 프레임의 볼트가 빠져 바닥으로 내동댕이쳐졌다. 부상을 입었지만 코어가 두 번 점멸한 뒤 벽이 충돌한다는 순서를 확인했다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { countedCascadeWarningFlashes: true },
            nextEventId: "mutation_stabilization_console"
          }
        ]
      },
      instinct: {
        action: "벽이 맞물리기 직전 중앙의 좁은 고정 홈을 붙잡아 충돌을 막는다.",
        outcomes: [
          {
            id: "mutation_crisis_instinct_pin_lock",
            weight: 4,
            when: (context) => hasItem(context, "안정화 핀"),
            result:
              "고정 홈을 붙잡자 소지한 안정화 핀이 홈에 정확히 맞물리며 두 벽의 마력 회로를 끊었다. 핀은 휘어졌지만 중앙 통로가 열린 상태로 고정됐다.",
            healthDelta: 0,
            addItems: [],
            removeItems: ["안정화 핀"],
            setFlags: { centralWallLockedOpen: true },
            nextEventId: "mutation_stabilization_console"
          },
          {
            id: "mutation_crisis_instinct_hand_crush",
            weight: 2,
            result:
              "빈 고정 홈을 맨손으로 눌렀다가 닫히는 덮개에 손가락이 끼었다. 손을 빼내며 다쳤지만 덮개 안의 정지 룬을 작동시켰다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { manualMutationStopEngaged: true },
            nextEventId: "mutation_stabilization_console"
          }
        ]
      }
    }
  },
  {
    id: "mutation_stabilization_console",
    arcId: "mutation",
    phase: "payoff",
    scene:
      "중앙 코어 옆 안정화 장치에 비상 마력이 흐른다. 벽 충돌은 멈췄지만 남은 마력을 배출하지 않으면 구동 장치가 다시 폭주한다. 룬 제어판에는 통로를 기준 위치로 되돌리는 순차 고정 절차가 표시된다.",
    choices: {
      positive: {
        action: "생존자들과 룬 제어판 역할을 나눠 순차 고정 절차를 함께 실행한다.",
        outcomes: [
          {
            id: "mutation_payoff_positive_engineer_repair",
            weight: 4,
            when: (context) => Boolean(stateFrom(context).flags?.engineerReachedMutationCore),
            result:
              "장치공이 압력을 낮추는 동안 당신이 벽 고정 번호를 입력했다. 모든 구동부가 안전 범위로 돌아왔고, 응급 치료와 함께 예비 안정화 핀을 받았다.",
            healthDelta: 1,
            addItems: ["안정화 핀"],
            removeItems: [],
            setFlags: { mutationSectorStabilizedTogether: true },
            nextEventId: "mutation_shifting_gallery"
          },
          {
            id: "mutation_payoff_positive_group_sequence",
            weight: 2,
            result:
              "남은 생존자들이 각 구동부의 표시를 외치고 당신이 룬 제어판을 조작했다. 벽이 차례로 기준 위치에 고정되어 다음 구역으로 이어지는 통로가 열렸다.",
            healthDelta: 0,
            addItems: [],
            removeItems: [],
            setFlags: { survivorsLearnedStabilizationOrder: true },
            nextEventId: "mutation_shifting_gallery"
          }
        ]
      },
      negative: {
        action: "폭주 파형의 재발 구간을 차단하고 변이 장치의 자동 운전을 봉쇄한다.",
        outcomes: [
          {
            id: "mutation_payoff_negative_waveform_cutoff",
            weight: 4,
            when: (context) => hasItem(context, "폭주 파형 기록"),
            result:
              "폭주 파형 기록에서 가장 큰 진폭이 생기는 회로를 찾아 차단했다. 자동 운전이 멈추고 해당 구역은 수동 고정 상태로 전환됐다.",
            healthDelta: 0,
            addItems: [],
            removeItems: [],
            setFlags: { mutationAutomaticDriveDisabled: true },
            nextEventId: "mutation_shifting_gallery"
          },
          {
            id: "mutation_payoff_negative_breaker_burn",
            weight: 2,
            result:
              "주 차단 룬을 억지로 누르자 남은 마력이 표면을 달궈 손바닥을 데었다. 장치의 마력 흐름은 끊겼고 벽은 현재 위치에서 멈췄다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { mutationMainBreakerCut: true },
            nextEventId: "mutation_shifting_gallery"
          }
        ]
      },
      observe: {
        action: "룬 제어판의 기록과 확보한 변이 기록을 대조해 다음 재배열의 안전 지점을 계산한다.",
        outcomes: [
          {
            id: "mutation_payoff_observe_refined_record",
            weight: 4,
            when: (context) => hasItem(context, "변이 기록"),
            result:
              "룬 제어판의 실제 구동 좌표로 변이 기록의 오차를 바로잡았다. 기존 기록을 다음 구역에서도 사용할 수 있는 정제된 변이 기록으로 교체했다.",
            healthDelta: 0,
            addItems: ["정제된 변이 기록"],
            removeItems: ["변이 기록"],
            setFlags: { predictedStableMutationNodes: true },
            nextEventId: "mutation_shifting_gallery"
          },
          {
            id: "mutation_payoff_observe_console_archive",
            weight: 2,
            result:
              "룬 제어판에서 기준 위치 복귀 뒤 12초 동안 모든 벽이 멈춘다는 기록을 찾았다. 정지 시간과 안전 지점을 새 변이 기록에 저장했다.",
            healthDelta: 0,
            addItems: ["변이 기록"],
            removeItems: [],
            setFlags: { learnedPostResetWindow: true },
            nextEventId: "mutation_shifting_gallery"
          }
        ]
      },
      instinct: {
        action: "룬 제어판이 꺼지기 전에 가장 강하게 빛나는 예비 회로를 눌러 잔여 마력을 배출한다.",
        outcomes: [
          {
            id: "mutation_payoff_instinct_saturated_crystal",
            weight: 4,
            when: (context) => hasItem(context, "포화 마력 결정"),
            result:
              "포화 마력 결정을 예비 회로의 흡수 홈에 꽂자 내부 마력이 바닥의 마력망으로 천천히 빠져나갔다. 결정은 부서졌지만 장치가 안정되며 예비 안정화 핀이 나왔다.",
            healthDelta: 0,
            addItems: ["안정화 핀"],
            removeItems: ["포화 마력 결정"],
            setFlags: { residualManaSafelyGrounded: true },
            nextEventId: "mutation_shifting_gallery"
          },
          {
            id: "mutation_payoff_instinct_emergency_purge",
            weight: 2,
            result:
              "예비 회로가 비상 배출구를 열어 뜨거운 마력 바람이 방을 휩쓸었다. 팔에 화상을 입었지만 잔여 압력이 사라져 벽이 기준 위치로 복귀했다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { residualManaPurged: true },
            nextEventId: "mutation_shifting_gallery"
          }
        ]
      }
    }
  }
];

module.exports = { mutationEvents };
