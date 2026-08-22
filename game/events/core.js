function stateFrom(context) {
  return context?.state ?? context ?? {};
}

function hasItem(context, item) {
  return Array.isArray(stateFrom(context).items) && stateFrom(context).items.includes(item);
}

const coreEvents = [
  {
    id: "awakening_crossroads",
    arcId: "core",
    phase: "setup",
    scene:
      "분명 자기 방에서 잠들었는데, 눈을 뜨니 차가운 석조 갈림길 한가운데다. 반투명한 미궁 기록창에는 ‘첫 시련: 종이 세 번 울릴 때까지 생존하라’는 문장만 떠 있다. 왼쪽에서는 사람의 구조 요청이, 오른쪽에서는 미궁 포식자의 발톱 소리가 가까워진다.",
    choices: {
      positive: {
        action: "구조 요청에 대답하며 왼쪽 통로의 생존자를 찾는다.",
        outcomes: [
          {
            id: "setup_positive_rescue_terminal",
            weight: 3,
            result:
              "목소리를 따라가 쓰러진 정찰자를 발견했다. 응급 처치를 도운 대가로 멀리 있는 소리를 전하는 메아리 수정을 넘겨받았다.",
            healthDelta: 0,
            addItems: ["메아리 수정"],
            removeItems: [],
            setFlags: { rescuedScout: true },
            nextEventId: "sealed_supply_chamber"
          },
          {
            id: "setup_positive_signal_mimic",
            weight: 2,
            result:
              "구조 요청에 대답하자 천장에 붙어 있던 포식자가 사람 목소리를 흉내 내며 덮쳤다. 팔을 긁혔지만 놈의 발성 기관을 부숴 더는 다른 포식자를 부르지 못하게 했다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { destroyedSignalMimic: true },
            nextEventId: "sealed_supply_chamber"
          }
        ]
      },
      negative: {
        action: "오른쪽 통로 입구를 잔해로 막아 포식자의 접근을 차단한다.",
        outcomes: [
          {
            id: "setup_negative_barricade_holds",
            weight: 3,
            result:
              "무너진 철문과 돌기둥을 통로에 비스듬히 끼워 넣었다. 포식자가 들이받아도 버틸 임시 방벽이 완성되어 추격로가 하나 줄었다.",
            healthDelta: 0,
            addItems: [],
            removeItems: [],
            setFlags: { junctionBarricaded: true },
            nextEventId: "sealed_supply_chamber"
          },
          {
            id: "setup_negative_wall_collapse",
            weight: 2,
            result:
              "잔해를 밀어 넣는 순간 약해진 벽체까지 함께 내려앉았다. 파편에 어깨를 다쳤지만 붕괴 구간이 포식자의 직선 추격을 막았다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { unstableJunctionCollapsed: true },
            nextEventId: "sealed_supply_chamber"
          }
        ]
      },
      observe: {
        action: "바닥의 생존자 표식과 미궁 기록창의 경고를 대조해 안전한 흔적을 찾는다.",
        outcomes: [
          {
            id: "setup_observe_field_map",
            weight: 3,
            result:
              "표식의 간격이 벽 이동 주기와 일치한다는 사실을 알아냈다. 사라지기 전의 통로를 기록해 미궁 임시 지도를 만들었다.",
            healthDelta: 0,
            addItems: ["미궁 임시 지도"],
            removeItems: [],
            setFlags: { decodedRaidMarks: true },
            nextEventId: "sealed_supply_chamber"
          },
          {
            id: "setup_observe_rift_crystal",
            weight: 2,
            result:
              "경고가 강해지는 지점을 살피자 바닥 균열 속에서 불규칙하게 뛰는 마력 반응을 찾았다. 옷소매로 손을 감싼 뒤 균열 마력 결정을 분리해 챙겼다.",
            healthDelta: 0,
            addItems: ["균열 마력 결정"],
            removeItems: [],
            setFlags: { measuredManaPulse: true },
            nextEventId: "sealed_supply_chamber"
          }
        ]
      },
      instinct: {
        action: "희미하게 깜박이는 푸른 마력등 아래의 좁은 장치 통로로 뛰어든다.",
        outcomes: [
          {
            id: "setup_instinct_access_card",
            weight: 3,
            result:
              "장치 통로의 끝에서 급히 버려진 보관함을 발견했다. 잠금 장치는 망가졌지만 룬 출입패는 온전했다.",
            healthDelta: 0,
            addItems: ["룬 출입패"],
            removeItems: [],
            setFlags: { enteredMaintenanceRoute: true },
            nextEventId: "sealed_supply_chamber"
          },
          {
            id: "setup_instinct_predator_nest",
            weight: 2,
            result:
              "통로는 포식자의 사냥감을 모아 둔 둥지로 이어졌다. 황급히 빠져나오며 옆구리를 베였지만 놈들이 피하는 소독제 냄새를 알아냈다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { knowsPredatorRepellent: true },
            nextEventId: "sealed_supply_chamber"
          }
        ]
      }
    }
  },
  {
    id: "sealed_supply_chamber",
    arcId: "core",
    phase: "development",
    scene:
      "갈림길 너머에는 이전 생존자들이 사용한 봉인 보급실이 나타난다. 철문은 절반쯤 내려왔고 내부 보급함은 룬 봉인에 묶여 있다. 벽의 기록에는 미궁이 깨어난 사람들을 안쪽으로 몰아넣는다는 경고가 남아 있다.",
    choices: {
      positive: {
        action: "철문을 두드려 주변 생존자에게 함께 들어 올리자고 제안한다.",
        outcomes: [
          {
            id: "development_positive_authenticated_team",
            weight: 4,
            when: (context) => hasItem(context, "메아리 수정"),
            result:
              "철문을 두드리자 메아리 수정이 정찰자의 저장된 목소리를 멀리 퍼뜨렸다. 흩어진 생존자들이 응답해 철문을 들어 올렸고, 공동 신호 문양과 남은 보급품 위치를 공유했다.",
            healthDelta: 0,
            addItems: ["공동 신호 문양"],
            removeItems: [],
            setFlags: { alliedChannelOpen: true },
            nextEventId: "labyrinth_warden_trial"
          },
          {
            id: "development_positive_unknown_survivor",
            weight: 2,
            result:
              "응답한 떠돌이 생존자와 양쪽에서 철문을 밀어 올렸다. 서로의 정체는 확인하지 못했지만 보급실의 응급 붕대를 한 개씩 나눴다.",
            healthDelta: 0,
            addItems: ["응급 압박 붕대"],
            removeItems: [],
            setFlags: { cooperatedWithWanderer: true },
            nextEventId: "labyrinth_warden_trial"
          }
        ]
      },
      negative: {
        action: "외부의 응답을 무시하고 봉인 패널을 강제로 열어 보급실을 독점한다.",
        outcomes: [
          {
            id: "development_negative_card_override",
            weight: 4,
            when: (context) => hasItem(context, "룬 출입패"),
            result:
              "룬 출입패를 패널에 밀어 넣어 봉인을 우회했다. 보급실을 단독으로 확보하고 수문장 통제 회로의 위치를 확인했다.",
            healthDelta: 0,
            addItems: [],
            removeItems: ["룬 출입패"],
            setFlags: { locatedGuardianCircuit: true, serviceStationSecured: true },
            nextEventId: "labyrinth_warden_trial"
          },
          {
            id: "development_negative_security_discharge",
            weight: 2,
            result:
              "패널 덮개를 뜯자 축적된 마력이 손목으로 방출되었다. 손을 다쳤지만 마력 공급을 끊어 철문을 완전히 고정했다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { stationPowerCut: true },
            nextEventId: "labyrinth_warden_trial"
          }
        ]
      },
      observe: {
        action: "철문에 손대지 않고 보급실 기록과 미궁의 벽 이동 주기를 비교한다.",
        outcomes: [
          {
            id: "development_observe_map_overlay",
            weight: 4,
            when: (context) => hasItem(context, "미궁 임시 지도"),
            result:
              "미궁 임시 지도에 보급실 기록의 좌표를 겹치자 이동 벽이 만들지 못하는 고정 통로가 드러났다. 수문장 구역을 우회할 경로를 표시했다.",
            healthDelta: 0,
            addItems: [],
            removeItems: [],
            setFlags: { guardianBypassMapped: true },
            nextEventId: "labyrinth_warden_trial"
          },
          {
            id: "development_observe_maintenance_plan",
            weight: 2,
            result:
              "벽이 움직이기 직전마다 보급실의 감응석 하나가 먼저 꺼지는 것을 확인했다. 마력선을 따라가 비상 통로가 표시된 장치 구역 도면을 찾았다.",
            healthDelta: 0,
            addItems: ["장치 구역 도면"],
            removeItems: [],
            setFlags: { learnedWallWarning: true },
            nextEventId: "labyrinth_warden_trial"
          }
        ]
      },
      instinct: {
        action: "봉인 패널에서 가장 약하게 깜박이는 마력 회로를 즉시 누른다.",
        outcomes: [
          {
            id: "development_instinct_crystal_sync",
            weight: 4,
            when: (context) => hasItem(context, "균열 마력 결정"),
            result:
              "균열 마력 결정이 회로의 불규칙한 파장과 동조하며 숨겨진 충전 슬롯을 열었다. 마력 결정은 소모됐지만 안정된 고출력 마력 결정을 회수했다.",
            healthDelta: 0,
            addItems: ["고출력 마력 결정"],
            removeItems: ["균열 마력 결정"],
            setFlags: { syncedStationCircuit: true },
            nextEventId: "labyrinth_warden_trial"
          },
          {
            id: "development_instinct_alarm_trigger",
            weight: 2,
            result:
              "회로를 누르자 보급함 대신 침입 경보 룬이 켜졌다. 철문이 급히 닫히며 팔을 눌렀고, 보급실 아래에서 대형 개체의 기동음이 울렸다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { guardianAwakenedEarly: true },
            nextEventId: "labyrinth_warden_trial"
          }
        ]
      }
    }
  },
  {
    id: "labyrinth_warden_trial",
    arcId: "core",
    phase: "crisis",
    scene:
      "보급실 바닥이 갈라지며 금속 외피를 두른 미궁 수문장이 솟아오른다. 수문장이 통로를 봉쇄할 때마다 천장도 한 칸씩 내려온다. 흩어진 생존자들과 포식자까지 좁아지는 구역으로 몰려들고 있다.",
    choices: {
      positive: {
        action: "뒤처진 생존자를 부축하고 모두가 함께 빠져나갈 퇴로를 확보한다.",
        outcomes: [
          {
            id: "crisis_positive_mapped_evacuation",
            weight: 4,
            when: (context) =>
              hasItem(context, "미궁 임시 지도") || hasItem(context, "장치 구역 도면"),
            result:
              "확보한 지도를 따라 생존자들을 고정 통로로 유도했다. 마지막 사람까지 통과한 뒤 비상 구조 로프로 수문장의 사정권을 벗어났다.",
            healthDelta: 0,
            addItems: ["비상 구조 로프"],
            removeItems: [],
            setFlags: { alliedSurvivorsEvacuated: true },
            nextEventId: "archive_chamber_cycle"
          },
          {
            id: "crisis_positive_body_block",
            weight: 2,
            result:
              "뒤처진 생존자를 밀어내고 대신 수문장의 충격파를 맞았다. 갈비뼈가 욱신거렸지만 쓰러진 생존자와 함께 기록실 입구까지 후퇴했다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { shieldedInjuredSurvivor: true },
            nextEventId: "archive_chamber_cycle"
          }
        ]
      },
      negative: {
        action: "수문장의 정면으로 파고들어 동력핵과 통제 회로를 끊는다.",
        outcomes: [
          {
            id: "crisis_negative_powered_core_break",
            weight: 4,
            when: (context) => hasItem(context, "고출력 마력 결정"),
            result:
              "고출력 마력 결정을 수문장의 동력 파장에 맞춰 과부하시켰다. 마력 결정은 타 버렸지만 수문장의 외피가 열려 제어핵을 뜯어낼 수 있었다.",
            healthDelta: 0,
            addItems: ["수문장 제어핵"],
            removeItems: ["고출력 마력 결정"],
            setFlags: { guardianCoreSevered: true },
            nextEventId: "archive_chamber_cycle"
          },
          {
            id: "crisis_negative_guardian_counter",
            weight: 2,
            result:
              "수문장의 가슴 장갑을 노렸지만 회전하는 팔에 연속으로 얻어맞았다. 크게 다친 채 기록실로 밀려났고, 놈의 공격 범위만 확인했다.",
            healthDelta: -2,
            addItems: [],
            removeItems: [],
            setFlags: { learnedGuardianReach: true },
            nextEventId: "archive_chamber_cycle"
          }
        ]
      },
      observe: {
        action: "잔해 뒤에서 수문장의 공격 주기와 천장 하강 순서를 끝까지 읽는다.",
        outcomes: [
          {
            id: "crisis_observe_terminal_telemetry",
            weight: 4,
            when: (context) => hasItem(context, "메아리 수정"),
            result:
              "메아리 수정에 남은 감응석 소리를 모으자 수문장이 세 번째 공격 뒤 잠시 멈춘다는 사실이 드러났다. 공격 패턴을 기록했다.",
            healthDelta: 0,
            addItems: ["수문장 패턴 기록"],
            removeItems: [],
            setFlags: { guardianPatternDecoded: true },
            nextEventId: "archive_chamber_cycle"
          },
          {
            id: "crisis_observe_sensor_lens",
            weight: 2,
            result:
              "공격 주기를 세는 동안 내려온 천장 파편에 이마를 맞았다. 대신 수문장이 반응하지 못하는 각도에서 떨어진 감응 렌즈를 회수했다.",
            healthDelta: -1,
            addItems: ["수문장 감응 렌즈"],
            removeItems: [],
            setFlags: { foundGuardianBlindAngle: true },
            nextEventId: "archive_chamber_cycle"
          }
        ]
      },
      instinct: {
        action: "천장이 닫히기 직전, 수문장 뒤의 비상문 틈으로 몸을 던진다.",
        outcomes: [
          {
            id: "crisis_instinct_card_escape",
            weight: 4,
            when: (context) => hasItem(context, "룬 출입패"),
            result:
              "비상문 틈에 룬 출입패를 밀어 넣자 잠금쇠가 한 번 더 벌어졌다. 출입패는 부러졌지만 다치지 않고 기록실로 미끄러져 들어갔다.",
            healthDelta: 0,
            addItems: [],
            removeItems: ["룬 출입패"],
            setFlags: { emergencyDoorBypassed: true },
            nextEventId: "archive_chamber_cycle"
          },
          {
            id: "crisis_instinct_narrow_escape",
            weight: 2,
            result:
              "비상문 틈으로 몸을 던졌지만 닫히는 문에 다리를 깊게 긁혔다. 수문장과는 분리됐으나 다른 생존자들은 반대편에 남았다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { separatedByEmergencyDoor: true },
            nextEventId: "archive_chamber_cycle"
          }
        ]
      }
    }
  },
  {
    id: "archive_chamber_cycle",
    arcId: "core",
    phase: "payoff",
    scene:
      "수문장 뒤의 기록실에는 현재 구역과 다음 변이 예정지가 마법 지도 위에 표시되어 있다. 첫 시련은 끝나 가지만 미궁은 곧 통로를 다시 배열한다. 남은 마력으로 한 가지 조치를 마쳐야 다음 순환을 버틸 수 있다.",
    choices: {
      positive: {
        action: "통제 권한과 남은 보급품을 생존자들에게 공개해 다음 이동을 함께 준비한다.",
        outcomes: [
          {
            id: "payoff_positive_allied_recovery",
            weight: 4,
            when: (context) => Boolean(stateFrom(context).flags?.alliedSurvivorsEvacuated),
            result:
              "구조한 생존자들이 기록실을 지키는 동안 응급 처치를 맡았다. 보급품을 함께 정리해 체력을 회복하고 다음 순환용 인도 등불을 확보했다.",
            healthDelta: 1,
            addItems: ["인도 등불"],
            removeItems: [],
            setFlags: { nextCycleTeamFormed: true },
            nextEventId: "awakening_crossroads"
          },
          {
            id: "payoff_positive_open_broadcast",
            weight: 2,
            result:
              "기록실의 신호 룬으로 전 구역에 구조 요청을 보냈다. 응답은 없었지만 미궁이 바뀐 뒤에도 위치를 알릴 인도 등불을 챙겼다.",
            healthDelta: 0,
            addItems: ["인도 등불"],
            removeItems: [],
            setFlags: { openRescueBroadcast: true },
            nextEventId: "awakening_crossroads"
          }
        ]
      },
      negative: {
        action: "외부 봉인문을 닫고 수문장 구역을 다음 순환에서 완전히 제외한다.",
        outcomes: [
          {
            id: "payoff_negative_core_seal",
            weight: 4,
            when: (context) => hasItem(context, "수문장 제어핵"),
            result:
              "수문장 제어핵을 통제 장치에 연결해 봉쇄 명령을 고정했다. 제어핵은 잠금 장치에 남았고, 수문장 구역은 다음 배열에서 제거됐다.",
            healthDelta: 0,
            addItems: [],
            removeItems: ["수문장 제어핵"],
            setFlags: { guardianSectorSealed: true },
            nextEventId: "awakening_crossroads"
          },
          {
            id: "payoff_negative_manual_seal",
            weight: 2,
            result:
              "수동 레버로 봉인문을 내리다가 손가락을 찧었다. 통로 하나를 영구히 포기한 대신 수문장과 포식자의 접근을 함께 막았다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { guardianRouteAbandoned: true },
            nextEventId: "awakening_crossroads"
          }
        ]
      },
      observe: {
        action: "통제 기록과 확보한 경로 정보를 대조해 미궁의 다음 배열을 계산한다.",
        outcomes: [
          {
            id: "payoff_observe_updated_map",
            weight: 4,
            when: (context) => hasItem(context, "미궁 임시 지도"),
            result:
              "통제 기록의 변이 좌표를 미궁 임시 지도에 반영했다. 낡은 표시는 지우고 다음 순환의 고정 지점이 담긴 갱신 지도로 교체했다.",
            healthDelta: 0,
            addItems: ["갱신된 미궁 지도"],
            removeItems: ["미궁 임시 지도"],
            setFlags: { predictedNextLayout: true },
            nextEventId: "awakening_crossroads"
          },
          {
            id: "payoff_observe_mutation_log",
            weight: 2,
            result:
              "기록판의 시간 기록을 비교해 통로 배열이 정확히 같은 순서로 반복되지 않는다는 사실을 확인했다. 다음 변화 직전의 진동 주기를 따로 기록했다.",
            healthDelta: 0,
            addItems: ["변이 주기 기록"],
            removeItems: [],
            setFlags: { learnedMutationTiming: true },
            nextEventId: "awakening_crossroads"
          }
        ]
      },
      instinct: {
        action: "기록판에 잠깐 나타난 숨겨진 좌표를 믿고 통로가 바뀌기 전에 이동 제단을 가동한다.",
        outcomes: [
          {
            id: "payoff_instinct_crystal_jump",
            weight: 4,
            when: (context) => hasItem(context, "고출력 마력 결정"),
            result:
              "고출력 마력 결정을 이동 제단에 꽂자 숨겨진 좌표로 이어지는 짧은 통로가 열렸다. 마력 결정은 소모됐지만 다음 구역의 좌표 조각을 확보했다.",
            healthDelta: 0,
            addItems: ["미궁 좌표 조각"],
            removeItems: ["고출력 마력 결정"],
            setFlags: { reachedUnregisteredSector: true },
            nextEventId: "awakening_crossroads"
          },
          {
            id: "payoff_instinct_blind_transfer",
            weight: 2,
            result:
              "이동 제단이 불완전한 좌표를 붙잡아 몸을 옆 구역으로 튕겨 냈다. 착지 충격을 입었지만 재배열 전에 새로운 갈림길에 도착했다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { enteredUnknownNextSector: true },
            nextEventId: "awakening_crossroads"
          }
        ]
      }
    }
  }
];

module.exports = { coreEvents };
