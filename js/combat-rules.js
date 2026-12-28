// Python and the browser read the same JSON. Slot = [power by rank, cooldown in seconds, reach].
// Power is per projectile, slash or tick.
export const combat = {
  "variants":{"siren":"aelthira","magma":"jarl","amora":"jarl"},
  "gates":{"a":[1,6,7,10],"s":[1,6,7,10],"q":[2,6,7,10],"e":[3,6,7,10],"r":[5,9,13]},
  "shiftLevel":4,
  "start":{"a":1,"s":1,"q":0,"e":0,"r":0},
  "order":{"samurai":"eqrs","kalestra":"eqrs","aelthira":"eqrs","drake":"qres","runeshell":"qers","shadowgem":"eqrs","lyra":"eqrs","jarl":"qers","wick":"eqrs","rift":"esqr","rogue":"qser","king":"qesr","ember":"eqrs"},
  "tempo":{"grace":1.25,"pressure":0.32,"recharge":0.075,"overflow":0.46,"focusWindow":1.25,
    "focusScale":0.58,"arena":1.15,"recovery":{"a":0.14,"s":0.38,"q":0.31,"e":0.30,"r":0.40},
    "dodge":4,"chainWindow":3,"stormflight":2,"gold":1.05,
    "exitSpeed":0.8,"exitSlow":1.5,"shockSlow":0.75,"potion":30,"potionDelay":20,"buffer":0.24},
  "profiles":{
    "samurai":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "kalestra":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "aelthira":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "runeshell":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "lyra":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "shadowgem":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "drake":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "jarl":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "rift":{"primary":false,"speed":1.05,"fixedDamage":true,"monster":{}},
    "wick":{"primary":false,"speed":1.02,"fixedDamage":true,"monster":{}},
    "ember":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "king":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "rogue":{"primary":false,"speed":1.04,"player":{"q":0.4,"e":0,"r":0.4},"monster":{"r":1.35},"boss":1.14,
      "chain":["s","r",7,"Death mark"]}
  },
  "shots":{"burst":[820,8],"precision":[1220,5],"tempest":[10,6],
    "scatter":[1050,9],"hook":[940,10],"gale":[820,53],"bolt":[1440,7],"phantom":[1510,10]},
  "control":{"gale":2,"thunder":0.48,"reel":0.55,"hook":0.55,"wallStun":0.75,"breath":2,"vortex":2,"vortexRadius":225,"pull":0.3,
    "rush":0.36,"slam":0.58,"jump":0.42,"repulse":0.52,"repulseRange":260,"repulseWall":1.5,"knockback":300},
  "homing":["wick","ember"],
  "hammerArc":160,"shipbreaker":{"innerRadius":140,"outerDamage":40},
  "beamInterval":0.2,"echoPower":0.5,"flashRange":550,"boltWind":0.075,"meteorBonus":5,
  "shade":{"duration":1.24,"volleys":[0.22,0.4,0.96],"spacing":32,"speed":1950,"recoil":22},
  "undertow":{"step":90,"interval":0.075,"width":200},
  "farm":{"bounceReach":280,"rangedTargets":3},
  "kits":{
    "samurai":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1150],
      "q":[[30,30,30,30],[5,5,5,5],670],"e":[[5,5,5,5],[9,9,9,9],204],"r":[[23,23,23],[31,31,31],540],"move":[[0,0,0,0],[7,7,7,7],390]},
    "kalestra":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1150],
      "q":[[16,16,16,16],[6,6,6,6],685],"e":[[5,5,5,5],[10,10,10,10],630],"r":[[14,14,14],[34,34,34],640],"move":[[0,0,0,0],[8,8,8,8],350]},
    "aelthira":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1150],
      "q":[[31,31,31,31],[5.5,5.5,5.5,5.5],740],"e":[[5,5,5,5],[10,10,10,10],645],"r":[[24,24,24],[32,32,32],680],"move":[[0,0,0,0],[8,8,8,8],420]},
    "runeshell":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1150],
      "q":[[32,32,32,32],[5,5,5,5],375],"e":[[5,5,5,5],[9,9,9,9],548],"r":[[18,18,18],[32,32,32],250],"move":[[0,0,0,0],[7,7,7,7],465]},
    "lyra":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1150],
      "q":[[32,32,32,32],[5.5,5.5,5.5,5.5],795],"e":[[5,5,5,5],[10,10,10,10],680],"r":[[24,24,24],[33,33,33],226],"move":[[0,0,0,0],[8,8,8,8],438]},
    "shadowgem":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1150],
      "q":[[31,31,31,31],[5.5,5.5,5.5,5.5],835],"e":[[5,5,5,5],[10,10,10,10],662],"r":[[18,18,18],[33,33,33],760],"move":[[0,0,0,0],[8,8,8,8],396]},
    "drake":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1150],
      "q":[[33,33,33,33],[5,5,5,5],390],"e":[[5,5,5,5],[9,9,9,9],250],"r":[[12,12,12],[33,33,33],530],"move":[[0,0,0,0],[8,8,8,8],460]},
    "jarl":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1150],
      "q":[[5,5,5,5],[7,6.7,6.4,6.1],710],"e":[[25,25,25,25],[6,5.7,5.4,5.1],670],"r":[[10,10,10],[34,31,28],960]},
    "wick":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1150],
      "q":[[25,25,25,25],[7,6.6,6.2,5.8],920],"e":[[0,0,0,0],[9,8.5,8,7.5],745],"r":[[25,25,25],[32,29,26],800]},
    "rift":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1150],
      "q":[[25,25,25,25],[7.5,7,6.5,6],160],"e":[[10,10,10,10],[8,7.6,7.2,6.8],450],"r":[[65,65,65],[24,22,20],280],"move":[[10],[8],630]},
    "rogue":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1100],
      "q":[[16,17,18,19],[8,7.6,7.2,6.8],170],"e":[[0,0,0,0],[14,13,12,11],0],"r":[[39,43,47],[32,29,26],570]},
    "king":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1150],
      "q":[[25,25,25,25],[16,15,14,13],1080],"e":[[0,0,0,0],[9,8.5,8,7.5],720],"r":[[35,35,35],[36,33,30],1600]},
    "ember":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1150],
      "q":[[25,25,25,25],[5.5,5.2,4.9,4.6],670],"e":[[5,5,5,5],[9,8.6,8.2,7.8],350],"r":[[10,10,10],[38,35,32],960]}
  }
};

// Gameplay tables are shared by reference. Events and art keep the actor ID.
for(const [hero,base] of Object.entries(combat.variants)){
  for(const table of [combat.profiles,combat.kits,combat.order])table[hero]=table[base];
}
export const stormMage=key=>(combat.variants[key]??key)==="jarl";
