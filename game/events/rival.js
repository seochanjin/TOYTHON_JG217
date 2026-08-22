function stateFrom(context) {
  return context?.state ?? context ?? {};
}

function hasItem(context, item) {
  return Array.isArray(stateFrom(context).items) && stateFrom(context).items.includes(item);
}

function hasAnyItem(context, items) {
  return items.some((item) => hasItem(context, item));
}

const rivalEvents = [
  {
    id: "rival_checkpoint_encounter",
    arcId: "rival",
    phase: "setup",
    scene:
      "무너진 보급 통로 앞에서 붉은 망토단이 철제 방벽을 세우고 길을 막고 있다. 그들의 부상자는 방벽 안쪽에 쓰러져 있고, 뒤편 어둠에서는 포식자 무리의 울음이 가까워진다. 단장은 벽면 기록판에 표시된 보급품과 통행권이 자신들 것이라며 이름을 밝히라고 요구한다.",
    choices: {
      positive: {
        action: "붉은 망토단에 이름을 밝히고 부상자 치료와 공동 방어를 제안한다.",
        outcomes: [
          {
            id: "rival_setup_positive_terminal_truce",
            weight: 4,
            when: (context) => hasItem(context, "메아리 수정"),
            result:
              "메아리 수정으로 정찰자의 구조 기록을 보여 주자 단장이 경계를 낮췄다. 부상자를 안전한 위치로 옮긴 뒤 임시 동행자용 집단 통행패를 받았다.",
            healthDelta: 0,
            addItems: ["집단 통행패"],
            removeItems: [],
            setFlags: { rivalTemporaryTruce: true },
            nextEventId: "rival_supply_vault"
          },
          {
            id: "rival_setup_positive_field_treatment",
            weight: 2,
            result:
              "망토단이 무기를 겨눈 채 지켜보는 가운데 부상자의 출혈을 멎게 했다. 단장은 치료를 인정해 휴대용 응급 약품과 보급 창고까지의 제한 통행을 허락했다.",
            healthDelta: 0,
            addItems: ["휴대용 응급 약품"],
            removeItems: [],
            setFlags: { treatedRivalSurvivor: true },
            nextEventId: "rival_supply_vault"
          }
        ]
      },
      negative: {
        action: "통행권 주장을 거부하고 방벽을 치우지 않으면 정면으로 돌파하겠다고 맞선다.",
        outcomes: [
          {
            id: "rival_setup_negative_card_override",
            weight: 4,
            when: (context) => hasItem(context, "룬 출입패"),
            result:
              "룬 출입패로 옆 장치문을 열어 방벽의 뒤를 잡았다. 포위당했다고 판단한 망토단이 물러났고, 그들이 떨어뜨린 집단 통행패를 확보했다.",
            healthDelta: 0,
            addItems: ["집단 통행패"],
            removeItems: [],
            setFlags: { outflankedRivalCheckpoint: true },
            nextEventId: "rival_supply_vault"
          },
          {
            id: "rival_setup_negative_barricade_clash",
            weight: 2,
            result:
              "방벽을 밀어내려는 순간 붉은 망토단의 방패수가 어깨로 들이받았다. 팔을 다쳤지만 방벽 한쪽을 무너뜨려 보급 통로로 들어갈 틈을 만들었다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { rivalCheckpointHostile: true },
            nextEventId: "rival_supply_vault"
          }
        ]
      },
      observe: {
        action: "개입하지 않고 방벽 배치와 붉은 망토단의 교대 신호를 숨어서 확인한다.",
        outcomes: [
          {
            id: "rival_setup_observe_map_route",
            weight: 4,
            when: (context) => hasAnyItem(context, ["미궁 임시 지도", "갱신된 미궁 지도"]),
            result:
              "지도와 보초의 이동을 대조해 망토단이 보급 창고와 방벽 사이를 오가는 고정 경로를 찾아냈다. 교대 때 비는 사각지대를 지도에 표시했다.",
            healthDelta: 0,
            addItems: ["붉은 망토단 이동 경로"],
            removeItems: [],
            setFlags: { mappedRivalPatrol: true },
            nextEventId: "rival_supply_vault"
          },
          {
            id: "rival_setup_observe_radio_pattern",
            weight: 2,
            result:
              "보초들이 손짓 뒤 짧은 전음 세 번으로 교대한다는 사실을 확인했다. 신호 간격과 사용 파장을 붉은 망토단 신호 정보로 기록했다.",
            healthDelta: 0,
            addItems: ["붉은 망토단 신호 정보"],
            removeItems: [],
            setFlags: { learnedRivalShiftSignal: true },
            nextEventId: "rival_supply_vault"
          }
        ]
      },
      instinct: {
        action: "포식자 울음이 끊긴 순간을 믿고 방벽 아래의 좁은 틈으로 즉시 미끄러져 들어간다.",
        outcomes: [
          {
            id: "rival_setup_instinct_beacon_feint",
            weight: 4,
            when: (context) => hasItem(context, "인도 등불"),
            result:
              "인도 등불을 반대편 통로로 굴리자 망토단이 동료의 접근으로 오인해 방벽을 열었다. 등불은 포식자에게 밟혀 망가졌지만 열린 틈에서 집단 통행패를 챙겼다.",
            healthDelta: 0,
            addItems: ["집단 통행패"],
            removeItems: ["인도 등불"],
            setFlags: { deceivedRivalCheckpoint: true },
            nextEventId: "rival_supply_vault"
          },
          {
            id: "rival_setup_instinct_barrier_slide",
            weight: 2,
            result:
              "방벽 아래를 통과하는 동안 돌출된 철판에 등을 긁혔다. 경비가 반응하기 전에 보급 통로 안쪽으로 숨는 데는 성공했다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { infiltratedRivalLine: true },
            nextEventId: "rival_supply_vault"
          }
        ]
      }
    }
  },
  {
    id: "rival_supply_vault",
    arcId: "rival",
    phase: "development",
    scene:
      "보급 통로 끝에는 이전 생존자들이 남긴 창고가 절반만 열린 채 봉인되어 있다. 붉은 망토단은 내부의 치료약과 마력 촉매를 먼저 가져가려 하지만, 창고 문은 집단 통행패와 별도의 보급 열쇠를 동시에 요구한다. 포식자가 방벽을 부수기 전에 분배 방식과 봉인 해제 방법을 정해야 한다.",
    choices: {
      positive: {
        action: "붉은 망토단에 보급품을 나누는 조건으로 보급 창고 잠금을 함께 해제하자고 제안한다.",
        outcomes: [
          {
            id: "rival_development_positive_badge_access",
            weight: 4,
            when: (context) => hasItem(context, "집단 통행패"),
            result:
              "집단 통행패로 첫 번째 잠금을 풀고 망토단의 기술자가 두 번째 회로를 해제했다. 보급품을 나눈 뒤 다음 보급함에도 쓸 수 있는 보급 열쇠를 받았다.",
            healthDelta: 0,
            addItems: ["보급 열쇠"],
            removeItems: [],
            setFlags: { sharedRivalSupplies: true },
            nextEventId: "rival_signal_lockdown"
          },
          {
            id: "rival_development_positive_manual_lift",
            weight: 2,
            result:
              "양쪽에서 비상 손잡이를 당겨 보급 창고 문을 사람 한 명이 지날 만큼 들어 올렸다. 약품을 공평하게 나누며 휴대용 치료제를 확보했다.",
            healthDelta: 0,
            addItems: ["휴대용 치료제"],
            removeItems: [],
            setFlags: { negotiatedSupplyShare: true },
            nextEventId: "rival_signal_lockdown"
          }
        ]
      },
      negative: {
        action: "붉은 망토단의 접근을 막고 비상 잠금 장치를 강제로 뜯어 보급 창고를 선점한다.",
        outcomes: [
          {
            id: "rival_development_negative_known_route",
            weight: 4,
            when: (context) => hasItem(context, "붉은 망토단 이동 경로"),
            result:
              "기록한 이동 경로를 이용해 경비가 비운 제어반을 먼저 점거했다. 잠금 장치를 해제하고 안쪽 고리에 걸려 있던 보급 열쇠를 빼냈다.",
            healthDelta: 0,
            addItems: ["보급 열쇠"],
            removeItems: [],
            setFlags: { seizedRivalSupplyVault: true },
            nextEventId: "rival_signal_lockdown"
          },
          {
            id: "rival_development_negative_lock_discharge",
            weight: 2,
            result:
              "잠금 덮개를 뜯자 방호 마력이 팔을 타고 흘렀다. 손을 다쳤지만 비상 걸쇠를 부숴 붉은 망토단보다 먼저 보급 창고 안으로 들어갔다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { forcedRivalVaultOpen: true },
            nextEventId: "rival_signal_lockdown"
          }
        ]
      },
      observe: {
        action: "보급 창고에 손대지 않고 잠금 룬과 붉은 망토단 전음을 끝까지 듣는다.",
        outcomes: [
          {
            id: "rival_development_observe_terminal_decode",
            weight: 4,
            when: (context) => hasItem(context, "메아리 수정"),
            result:
              "메아리 수정으로 전음의 신호 순서를 비교해 붉은 망토단의 철수 암호와 수신 채널을 분리했다. 해독 결과를 붉은 망토단 신호 정보에 저장했다.",
            healthDelta: 0,
            addItems: ["붉은 망토단 신호 정보"],
            removeItems: [],
            setFlags: { decodedRivalComms: true },
            nextEventId: "rival_signal_lockdown"
          },
          {
            id: "rival_development_observe_key_slot",
            weight: 2,
            result:
              "잠금 룬의 흔적을 살펴 보급 열쇠가 마지막으로 튕겨 나온 위치를 알아냈다. 보급 창고 옆 배수 홈에서 열쇠를 회수했다.",
            healthDelta: 0,
            addItems: ["보급 열쇠"],
            removeItems: [],
            setFlags: { foundEjectedSupplyKey: true },
            nextEventId: "rival_signal_lockdown"
          }
        ]
      },
      instinct: {
        action: "마력음이 가장 약한 잠금 회로를 골라 망설이지 않고 손바닥으로 누른다.",
        outcomes: [
          {
            id: "rival_development_instinct_crystal_unlock",
            weight: 4,
            when: (context) => hasItem(context, "균열 마력 결정"),
            result:
              "균열 마력 결정을 약한 회로에 대자 불규칙한 파장이 잠금 장치를 잠시 멈췄다. 마력 결정은 부서졌지만 열린 투입구에서 보급 열쇠를 꺼냈다.",
            healthDelta: 0,
            addItems: ["보급 열쇠"],
            removeItems: ["균열 마력 결정"],
            setFlags: { pulseUnlockedRivalVault: true },
            nextEventId: "rival_signal_lockdown"
          },
          {
            id: "rival_development_instinct_alarm_pulse",
            weight: 2,
            result:
              "회로를 누르자 잠금 장치가 풀리는 대신 전 구역 경보가 울렸다. 마력 충격에 손을 데었고 멀리 있던 수문장이 보급 창고 신호를 향해 움직이기 시작했다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { rivalVaultAlarmRaised: true },
            nextEventId: "rival_signal_lockdown"
          }
        ]
      }
    }
  },
  {
    id: "rival_signal_lockdown",
    arcId: "rival",
    phase: "crisis",
    scene:
      "붉은 망토단의 지원 신호와 보급 창고 경보가 겹치자 미궁 수문장이 통로 양쪽을 봉쇄한다. 수문장은 가장 강한 신호원을 향해 돌진하고, 붉은 망토단은 퇴로를 차지하려고 무기를 겨눈다. 천장 격벽이 완전히 닫히기 전에 신호와 수문장 중 하나를 통제해야 한다.",
    choices: {
      positive: {
        action: "붉은 망토단에 무기를 내리고 공동 철수 신호에 맞춰 함께 수문장을 유인하자고 요청한다.",
        outcomes: [
          {
            id: "rival_crisis_positive_signal_coordination",
            weight: 4,
            when: (context) => hasItem(context, "붉은 망토단 신호 정보"),
            result:
              "해독한 철수 암호를 보내자 붉은 망토단이 즉시 대형을 바꿨다. 양쪽이 번갈아 신호를 내 수문장을 빈 통로로 유인하고 공동 철수 신호기를 확보했다.",
            healthDelta: 0,
            addItems: ["공동 철수 신호기"],
            removeItems: [],
            setFlags: { coordinatedRivalEvacuation: true },
            nextEventId: "rival_ceasefire_settlement"
          },
          {
            id: "rival_crisis_positive_rescue_rival",
            weight: 2,
            result:
              "수문장에게 넘어진 붉은 망토단원을 부축해 격벽 아래로 함께 빠져나왔다. 등 뒤의 파편에 맞았지만 구조받은 집단원이 망토단의 공격 명령을 중지시켰다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { savedRivalDuringLockdown: true },
            nextEventId: "rival_ceasefire_settlement"
          }
        ]
      },
      negative: {
        action: "퇴로를 독점하려는 붉은 망토단을 밀어내고 수문장 제어 장치를 강제로 점거한다.",
        outcomes: [
          {
            id: "rival_crisis_negative_supply_key_turret",
            weight: 4,
            when: (context) => hasItem(context, "보급 열쇠"),
            result:
              "보급 열쇠를 제어 장치의 비상 홈에 꽂아 보급 창고의 수호 석궁을 기동했다. 열쇠는 잠금 장치에 남았지만 석궁이 수문장을 밀어내 퇴로를 확보했다.",
            healthDelta: 0,
            addItems: [],
            removeItems: ["보급 열쇠"],
            setFlags: { activatedSupplyTurret: true },
            nextEventId: "rival_ceasefire_settlement"
          },
          {
            id: "rival_crisis_negative_control_fight",
            weight: 2,
            result:
              "붉은 망토단의 제어 담당자와 몸싸움을 벌이는 동안 수문장이 측면을 강타했다. 크게 다쳤지만 제어반의 마력 공급을 끊어 지원 신호와 봉쇄 장치를 함께 멈췄다.",
            healthDelta: -2,
            addItems: [],
            removeItems: [],
            setFlags: { severedRivalControlPower: true },
            nextEventId: "rival_ceasefire_settlement"
          }
        ]
      },
      observe: {
        action: "잔해 뒤에서 수문장이 반응하는 신호 세기와 격벽의 폐쇄 순서를 확인한다.",
        outcomes: [
          {
            id: "rival_crisis_observe_mapped_dead_zone",
            weight: 4,
            when: (context) => hasAnyItem(context, ["미궁 임시 지도", "갱신된 미궁 지도"]),
            result:
              "지도 위에 수문장의 반응 범위를 겹쳐 신호가 닿지 않는 점검 통로를 찾아냈다. 무음 통로 좌표를 기록해 봉쇄를 피할 경로를 확보했다.",
            healthDelta: 0,
            addItems: ["무음 통로 좌표"],
            removeItems: [],
            setFlags: { mappedGuardianSignalDeadZone: true },
            nextEventId: "rival_ceasefire_settlement"
          },
          {
            id: "rival_crisis_observe_call_interval",
            weight: 2,
            result:
              "수문장이 세 번째 신호 뒤 방향을 바꾼다는 사실을 확인했다. 닫히는 격벽에 팔을 긁혔지만 수문장 호출 간격을 끝까지 기록했다.",
            healthDelta: -1,
            addItems: ["수문장 호출 간격"],
            removeItems: [],
            setFlags: { measuredSignalLockdown: true },
            nextEventId: "rival_ceasefire_settlement"
          }
        ]
      },
      instinct: {
        action: "붉은 망토단 문양이 켜진 비상 수정판을 즉시 누른다.",
        outcomes: [
          {
            id: "rival_crisis_instinct_badge_shutdown",
            weight: 4,
            when: (context) => hasItem(context, "집단 통행패"),
            result:
              "비상 수정판을 누르자 소지한 집단 통행패가 단장의 비상 권한으로 인식되어 지원 신호를 강제로 종료했다. 통행패는 수정판 안으로 들어갔고 표면에 긴급 차단 문양이 남았다.",
            healthDelta: 0,
            addItems: ["긴급 차단 문양"],
            removeItems: ["집단 통행패"],
            setFlags: { shutDownRivalBeacon: true },
            nextEventId: "rival_ceasefire_settlement"
          },
          {
            id: "rival_crisis_instinct_antenna_room",
            weight: 2,
            result:
              "비상 수정판을 누르자 옆 벽이 열려 신호실이 드러났다. 수문장의 충격파에 등을 다쳤지만 주 신호선을 뽑아 지원 신호를 약화시켰다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { rippedRivalAntennaLine: true },
            nextEventId: "rival_ceasefire_settlement"
          }
        ]
      }
    }
  },
  {
    id: "rival_ceasefire_settlement",
    arcId: "rival",
    phase: "payoff",
    scene:
      "수문장은 끊긴 신호를 따라 다른 구역으로 물러났고 봉쇄 격벽도 멈췄다. 파손된 보급 창고 앞에는 붉은 망토단의 생존자와 남은 물자가 흩어져 있다. 통로가 다시 배열되기 전에 이번 충돌의 관계와 확보 정보를 정리해야 한다.",
    choices: {
      positive: {
        action: "붉은 망토단과 남은 물자를 나누고 다음 순환에서도 서로 공격하지 않는 휴전을 제안한다.",
        outcomes: [
          {
            id: "rival_payoff_positive_coordinated_truce",
            weight: 4,
            when: (context) => hasItem(context, "공동 철수 신호기"),
            result:
              "공동 철수 신호기의 기록으로 양쪽이 위기에서 협력했다는 사실을 확인했다. 부상 치료와 물자 분배를 마친 뒤 다음 조우에 쓸 공동 보급 표식을 받았다.",
            healthDelta: 1,
            addItems: ["공동 보급 표식"],
            removeItems: [],
            setFlags: { rivalCeasefireEstablished: true },
            nextEventId: "rival_checkpoint_encounter"
          },
          {
            id: "rival_payoff_positive_neutral_passage",
            weight: 2,
            result:
              "남은 치료제를 나눠 쓰는 조건으로 서로의 퇴로를 방해하지 않기로 합의했다. 단장은 다음 검문에서 보여 줄 중립 통행 표식을 건넸다.",
            healthDelta: 0,
            addItems: ["중립 통행 표식"],
            removeItems: [],
            setFlags: { rivalNonaggressionPact: true },
            nextEventId: "rival_checkpoint_encounter"
          }
        ]
      },
      negative: {
        action: "붉은 망토단의 신호 권한을 폐기하고 보급 통로를 단독 통제하겠다고 선언한다.",
        outcomes: [
          {
            id: "rival_payoff_negative_emergency_revocation",
            weight: 4,
            when: (context) => hasItem(context, "긴급 차단 문양"),
            result:
              "긴급 차단 문양으로 붉은 망토단의 현장 통행권을 모두 폐기했다. 문양은 사라졌지만 보급 통로를 통제하는 독점 인장을 얻었다.",
            healthDelta: 0,
            addItems: ["독점 통제 인장"],
            removeItems: ["긴급 차단 문양"],
            setFlags: { revokedRivalAccess: true },
            nextEventId: "rival_checkpoint_encounter"
          },
          {
            id: "rival_payoff_negative_destroy_relay",
            weight: 2,
            result:
              "붉은 망토단이 항의하는 사이 신호석을 부숴 신호 권한을 끊었다. 날아온 수정 조각에 손을 베였지만 이 구역에서 그들의 지원 요청을 막았다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { destroyedRivalRelay: true },
            nextEventId: "rival_checkpoint_encounter"
          }
        ]
      },
      observe: {
        action: "분배에 개입하지 않고 붉은 망토단의 작전 기록과 철수 방향을 확인한다.",
        outcomes: [
          {
            id: "rival_payoff_observe_signal_archive",
            weight: 4,
            when: (context) => hasItem(context, "붉은 망토단 신호 정보"),
            result:
              "확보한 신호 정보와 버려진 신호 기록을 대조해 붉은 망토단이 찾던 다음 보급 거점을 알아냈다. 좌표와 호출 부호를 작전 기록으로 정리했다.",
            healthDelta: 0,
            addItems: ["붉은 망토단 작전 기록"],
            removeItems: [],
            setFlags: { learnedRivalObjective: true },
            nextEventId: "rival_checkpoint_encounter"
          },
          {
            id: "rival_payoff_observe_ambush_warning",
            weight: 2,
            result:
              "망토단이 떠난 뒤 부러진 화살촉과 발자국의 방향을 비교했다. 일부가 다음 갈림길에 남아 매복을 준비한다는 징후를 찾아 경고 메모를 만들었다.",
            healthDelta: 0,
            addItems: ["다음 순환 매복 경고"],
            removeItems: [],
            setFlags: { predictedRivalAmbush: true },
            nextEventId: "rival_checkpoint_encounter"
          }
        ]
      },
      instinct: {
        action: "보급 창고 벽에 잠깐 나타난 숨겨진 홈을 즉시 누른다.",
        outcomes: [
          {
            id: "rival_payoff_instinct_hidden_cache",
            weight: 4,
            when: (context) => hasItem(context, "보급 열쇠"),
            result:
              "숨겨진 홈을 누르자 소지한 보급 열쇠가 저절로 맞물리며 다음 변이 구역의 비상 물자 좌표가 떠올랐다. 열쇠는 장치 안에서 부러졌지만 좌표 기록은 온전히 회수했다.",
            healthDelta: 0,
            addItems: ["변이 구역 보급 좌표"],
            removeItems: ["보급 열쇠"],
            setFlags: { foundNextCycleSupplyCache: true },
            nextEventId: "rival_checkpoint_encounter"
          },
          {
            id: "rival_payoff_instinct_unknown_slot",
            weight: 2,
            result:
              "빈손으로 숨겨진 홈을 누르자 보급 창고 바닥이 갑자기 기울었다. 벽에 부딪혀 다쳤지만 붉은 망토단과 다른 통로로 떨어져 충돌에서 벗어났다.",
            healthDelta: -1,
            addItems: [],
            removeItems: [],
            setFlags: { droppedBeyondRivalSector: true },
            nextEventId: "rival_checkpoint_encounter"
          }
        ]
      }
    }
  }
];

module.exports = { rivalEvents };
