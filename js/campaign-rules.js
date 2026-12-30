// Also read by heroes.py. Keep this object valid JSON. Times in seconds.
// Period is measured from the start of one windup to the next.
export const campaign = {
  "levels": [0,170,356,558,776,1010,1260,1526,1808,2106,2420,2750,3096,3458,3836],
  "maelstrom": {"maxLevel":15,"speedLevel":6,"speed":1.05},
  "damagePerLevel": 0.009,
  "packRespawn":60,
  "healingPotion":{"dropOdds":13,"hp":50,"lifetime":7},
  "recovery":{"combat":4,"pvpScale":0.2,"window":2,"budget":0.22,"pvpBudget":0.04},
  "economy":{"lost":0.45,"away":1.2,"huntXP":100,"comeback":0.11,"cap":0.44,"repeat":35},
  "spawnShield":1.6,
  "satchel": {"fullGold":1000},
  "rift": {
    "goal":10000, "bankRate":500, "bankDelay":2, "gate":20, "respawn":0.5, "potionFraction":0.30, "killGold":140, "mobGoldScale":8,
    "huntWarning":30, "huntInterval":600, "huntRadius":169, "huntHold":8, "huntGold":1000,
    "firstHunt":180, "trialGold":5000, "lastHuntGold":8000, "lastWarning":15,
    "awakening":300, "dusk":4, "lift":2.65, "stun":6.56, "seal":0.46,
    "slam":5.37, "extract":3.04, "muster":3.05, "standaloneMuster":0.45, "hush":2.95, "ritual":2.4, "scatter":0.55,
    "battle":60, "last":30, "sudden":12, "prize":3, "bonus":2000,
    "recall":0.78, "return":0.52, "protection":2.5, "loadTimeout":120
  },
  "roles": {
    "swabbie": {"hp":55,"heal":0.055,"gold":5, "xp":10, "gems":0, "attack":"cutlass", "damage":6},
    "raider": {"gold":7, "xp":14, "gems":0, "attack":"cutlass", "damage":6},
    "gunner": {"hp":64,"heal":0.06,"gold":6, "xp":12, "gems":0, "attack":"seeker", "damage":6},
    "captain": {"gold":17, "xp":32, "gems":0, "attack":"cutlass", "damage":17},
    "warden": {"gold":45, "xp":90, "gems":1, "attack":"salvo", "damage":16}
  },
  "attacks": {
    "cutlass": {"windup":0.5, "period":1.6, "recovery":0.24, "reach":78, "halfAngle":1},
    "seeker": {"windup":0.5, "period":2.2, "recovery":0.22, "speed":325, "radius":10, "maxFlight":0.95},
    "salvo": {"windup":0.72, "period":2.6, "recovery":0.32, "speed":325, "radius":10, "range":490}
  },
  "effects": {
    "heavyDamage":25, "hitStop":0.042, "flash":0.085, "healthTrail":0.38,
    "recoil":5, "sparks":6, "death":0.54, "xpFill":0.38, "bagPulse":0.36,
    "volume":0.85, "voices":6, "pitchVariation":0.045
  }
};
