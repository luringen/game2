// Also read by heroes.py. Keep this object valid JSON. Times in seconds.
// Period is measured from the start of one windup to the next.
export const campaign = {
  "levels": [0,40,90,150,220,300,390,490,600,720,850,995,1155,1340,1550],
  "damagePerLevel": 0.015,
  "satchel": {"fullGold":1000, "moveFactor":0.8},
  "rift": {
    "goal":10000, "gate":20, "respawn":5, "killGold":120, "mobGoldScale":8,
    "huntInterval":75, "huntRadius":169, "huntHold":8, "huntGold":1000,
    "awakening":120, "lift":5, "extract":4, "fade":2, "rise":4, "speech":10,
    "scatter":1.1, "battle":60, "last":30, "sudden":12, "prize":6,
    "bonus":2000, "return":4, "protection":2.5, "loadTimeout":120
  },
  "roles": {
    "swabbie": {"gold":5, "xp":10, "gems":0, "attack":"cutlass", "damage":9},
    "raider": {"gold":7, "xp":14, "gems":0, "attack":"cutlass", "damage":9},
    "gunner": {"gold":6, "xp":12, "gems":0, "attack":"seeker", "damage":10},
    "captain": {"gold":17, "xp":32, "gems":0, "attack":"cutlass", "damage":17},
    "warden": {"gold":45, "xp":90, "gems":1, "attack":"salvo", "damage":16}
  },
  "attacks": {
    "cutlass": {"windup":0.4, "period":1.28, "recovery":0.24, "reach":78, "halfAngle":1},
    "seeker": {"windup":0.4, "period":1.9, "recovery":0.22, "speed":325, "radius":10, "maxFlight":0.95},
    "salvo": {"windup":0.72, "period":2.6, "recovery":0.32, "speed":325, "radius":10, "range":490}
  },
  "effects": {
    "heavyDamage":25, "hitStop":0.042, "flash":0.085, "healthTrail":0.38,
    "recoil":5, "sparks":6, "death":0.54, "xpFill":0.38, "bagPulse":0.36,
    "volume":0.85, "voices":6, "pitchVariation":0.045
  }
};
