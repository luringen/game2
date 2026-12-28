// Python and the browser read the same JSON. Slot = [power by rank, cooldown in seconds, reach].
// Power is per projectile, slash or tick.
export const combat = {
  "gates":{"a":[1,6,7,10],"s":[1,6,7,10],"q":[2,6,7,10],"e":[3,6,7,10],"r":[5,9,13]},
  "shiftLevel":4,
  "start":{"a":1,"s":1,"q":0,"e":0,"r":0},
  "order":{"jarl":"qersa","wick":"eqras","rift":"esaqr","rogue":"qaser","king":"qaesr","ember":"eqrsa"},
  "tempo":{"grace":1.25,"pressure":0.32,"recharge":0.075,"overflow":0.46,"focusWindow":1.25,
    "focusScale":0.58,"arena":1.15,"wind":0.20,"recovery":{"a":0.14,"s":0.38,"q":0.31,"e":0.30,"r":0.40},
    "dodge":7,"dodgeRefund":1.5,"chainWindow":3,"flight":1.35,"gold":1.05,
    "exitSpeed":0.8,"exitSlow":1.5,"shockSlow":0.75,"aura":3,"potion":30,"potionDelay":20,"buffer":0.24},
  "m2HealthPercent":[25,26,27,28],
  "profiles":{
    "jarl":{"speed":1,"fixedDamage":true,"monster":{}},
    "rift":{"speed":1.05,"fixedDamage":true,"monster":{}},
    "wick":{"speed":1.02,"fixedDamage":true,"monster":{}},
    "ember":{"speed":1,"fixedDamage":true,"monster":{}},
    "king":{"speed":1,"fixedDamage":true,"monster":{}},
    "rogue":{"speed":1.04,"player":{"a":0.27,"q":0.4,"e":0,"r":0.4},"monster":{"a":1.35,"s":1.26,"r":1.35},"boss":1.14,
      "chain":["s","r",7,"Death mark"]}
  },
  "shots":{"burst":[820,8],"precision":[1220,5],"tempest":[10,6],
    "scatter":[1050,9],"hook":[940,10],"gale":[930,46],"shockwave":[990,28],"bolt":[1440,7],"phantom":[1510,10]},
  "control":{"gale":0.68,"thunder":0.48,"reel":0.55,"hook":0.55,"wallStun":0.75,"breath":0.85,"vortex":0.48,"pull":0.3,
    "rush":0.36,"slam":0.58,"jump":0.42,"repulse":0.52,"knockback":300},
  "homing":["jarl","wick","ember"],
  "hammerSwings":[[0,0.15],[0.25,0.10],[0.5,0.35]],"shipbreaker":{"innerRadius":140,"outerDamage":40},
  "beamInterval":0.2,"tempestDelay":0.05,"echoPower":0.75,"boltWind":0.075,"phantomWind":0.18,"meteorBonus":5,
  "shade":{"duration":1.24,"volleys":[0.22,0.4,0.96],"spacing":32,"speed":1950,"recoil":22},
  "undertow":{"step":90,"interval":0.075,"width":200},
  "farm":{"bonus":[0,0.07,0.14,0.23],"splash":[0,0.3,0.44,0.56],
    "jarl":["Forked current",190,2],"wick":["Soul fragments",152,3],"king":["Void ripple",170,2],
    "rogue":["Piercing bolt",270,3],"ember":["Ember bloom",163,3],
    "rift":["Hammer reach",16,0]},
  "kits":{
    "jarl":{"hp":118,"a":[[3,3,3,3],[0.65,0.63,0.61,0.59],850],"s":[[25,25,25,25],[2,2,2,2],1150],
      "q":[[0,0,0,0],[7,6.7,6.4,6.1],710],"e":[[25,25,25,25],[6,5.7,5.4,5.1],670],"r":[[5,5,5],[34,31,28],960]},
    "wick":{"hp":118,"a":[[3,3,3,3],[0.65,0.63,0.61,0.59],850],"s":[[25,25,25,25],[2,2,2,2],1150],
      "q":[[25,25,25,25],[7,6.6,6.2,5.8],920],"e":[[0,0,0,0],[9,8.5,8,7.5],745],"r":[[25,25,25],[32,29,26],800]},
    "rift":{"hp":118,"a":[[3,3,3,3],[0.65,0.63,0.61,0.59],140],"s":[[25,25,25,25],[2,2,2,2],750],
      "q":[[25,25,25,25],[7.5,7,6.5,6],160],"e":[[0,0,0,0],[8,7.6,7.2,6.8],450],"r":[[65,65,65],[24,22,20],280]},
    "rogue":{"hp":118,"a":[[15,16,17,18],[0.38,0.37,0.36,0.35],880],"s":[[30,32,34,36],[2,2,2,2],1100],
      "q":[[16,17,18,19],[8,7.6,7.2,6.8],170],"e":[[0,0,0,0],[14,13,12,11],0],"r":[[39,43,47],[32,29,26],570]},
    "king":{"hp":118,"a":[[3,3,3,3],[0.65,0.63,0.61,0.59],850],"s":[[25,25,25,25],[2,2,2,2],1150],
      "q":[[25,25,25,25],[16,15,14,13],1080],"e":[[0,0,0,0],[9,8.5,8,7.5],720],"r":[[35,35,35],[36,33,30],1600]},
    "ember":{"hp":118,"a":[[3,3,3,3],[0.65,0.63,0.61,0.59],850],"s":[[25,25,25,25],[2,2,2,2],1150],
      "q":[[25,25,25,25],[5.5,5.2,4.9,4.6],670],"e":[[15,16,17,18],[9,8.6,8.2,7.8],350],"r":[[5,5,5],[38,35,32],960]}
  }
};
