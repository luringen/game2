// Also read by heroes.py. Keep this object valid JSON. Times in seconds.
// Period is measured from the start of one windup to the next.
export const campaign = {
  "levels": [0,35,85,145,215,295,390,495,615,750,895,1055,1230,1420,1630],
  "damagePerLevel": 0.012,
  "recovery":{"combat":4,"pvpScale":0.2,"window":2,"budget":0.22,"pvpBudget":0.04},
  "economy":{"lost":0.55,"away":1.3,"huntXP":65,"comeback":0.08,"cap":0.48,"repeat":22},
  "leaders":{"elite":{"hp":96,"damage":12,"gold":11,"xp":25,"heal":0.09,"respawn":27},
             "boss":{"hp":176,"damage":13,"gold":24,"xp":52,"heal":0.14,"respawn":36}},
  "spawnShield":1.6,
  "satchel": {"fullGold":1000, "moveFactor":0.8},
  "rift": {
    "goal":10000, "gate":20, "respawn":3, "killGold":160, "mobGoldScale":8,
    "huntInterval":75, "huntRadius":169, "huntHold":8, "huntGold":1000,
    "awakening":120, "lift":5, "extract":4, "fade":2, "rise":4, "speech":10,
    "scatter":1.1, "battle":60, "last":30, "sudden":12, "prize":6,
    "bonus":2000, "return":4, "protection":2.5, "loadTimeout":120
  },
  "roles": {
    "swabbie": {"hp":55,"heal":0.055,"gold":5, "xp":10, "gems":0, "attack":"cutlass", "damage":8},
    "raider": {"gold":7, "xp":14, "gems":0, "attack":"cutlass", "damage":8},
    "gunner": {"hp":64,"heal":0.06,"gold":6, "xp":12, "gems":0, "attack":"seeker", "damage":8},
    "captain": {"gold":17, "xp":32, "gems":0, "attack":"cutlass", "damage":17},
    "warden": {"gold":45, "xp":90, "gems":1, "attack":"salvo", "damage":16}
  },
  "attacks": {
    "cutlass": {"windup":0.4, "period":1.42, "recovery":0.24, "reach":78, "halfAngle":1},
    "seeker": {"windup":0.4, "period":2.05, "recovery":0.22, "speed":325, "radius":10, "maxFlight":0.95},
    "salvo": {"windup":0.72, "period":2.6, "recovery":0.32, "speed":325, "radius":10, "range":490}
  },
  "effects": {
    "heavyDamage":25, "hitStop":0.042, "flash":0.085, "healthTrail":0.38,
    "recoil":5, "sparks":6, "death":0.54, "xpFill":0.38, "bagPulse":0.36,
    "volume":0.85, "voices":6, "pitchVariation":0.045
  }
};
