// Shared by the browser and locomotion.py. World units, seconds and radians.
// Keep the object literal valid JSON. Spell speeds belong to the combat rules.
export const movement = {
  "tick": 0.05,
  "frameLimit": 0.10,
  "player": {
    "speed": 322.575, "validationMargin": 10, "acceleration": 58, "braking": 92,
    "initialDrive": 0.64, "reversal": 93, "aimRate": 39, "turnLimit": 26,
    "gaitRate": 22, "walkStride": 83, "runStride": 114, "hipRate": 11,
    "remoteTurn": 34, "remoteFollow": 21, "remoteDash": 32, "strideLimit": 790
  },
  "camera": {
    "follow": 25, "lead": 9, "dash": 34, "revive": 9, "lookAhead": 0.08, "maxLag": 42,
    "campaignFollow": 60, "campaignMaxLag": 8, "elevation": 0.023
  },
  "campaignPose": {
    "walkStride": 99, "runStride": 142, "stepRate": 26, "weightRate": 18,
    "turnLimit": 20, "aimRate": 31, "footRate": 26, "bodyRate": 16,
    "crewBlend": 0.105, "maxBend": 1.25
  },
  "bot": {
    "speed": 265, "offline": 175, "dodge": 740, "acceleration": 16, "turnLimit": 16,
    "chaseBaseSpeed": 379.5, "chaseScale": 1.12
  },
  "crew": {
    "speed": {"swabbie": 204.6, "raider": 136.4, "gunner": 136.4, "captain": 136.4, "warden": 124},
    "stride": {"swabbie": 85, "raider": 92, "gunner": 116, "captain": 106, "warden": 144},
    "idle": {"swabbie": 0.98, "raider": 0.82, "gunner": 0.7, "captain": 0.76, "warden": 0.57},
    "acceleration": 19, "braking": 27, "turnLimit": 12, "turnRate": 24, "patrolRate": 0.65,
    "spacing": 52, "avoidance": 80, "replan": 0.32, "returnRadius": 9, "arrival": 3,
    "meleeStop": 57, "rangedStop": 340, "targetBias": 36, "pursuitScale": 3,
    "animationBlend": 0.074, "gaitRate": 15, "renderTurn": 19
  }
};
