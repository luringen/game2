// Shared by the renderer, practice simulation and seat reservation checks.
// The three lower caps cover the projected wall tops, up to their foundations.
// Fifth table value extends collision to the projected back edge in the lounge.
// Keep the practice table's existing sightline clear.
export const cabin = {
  "ship":{
    "axis":670,
    "rail":[[115,670],[126,335],[241,22],[473,-213],[815,-351],[1250,-400],
      [2050,-416],[3230,-416],[3970,-384],[4420,-312],[4810,-159],
      [5140,85],[5380,370],[5520,600],[5548,670]],
    "vault":[501,566,116,208],
    "kraken":[4820,670,136],
    "krakenBrow":[4820,598,136],
    "cargo":[[928,181,102,152],[928,1017,102,152],[4320,181,102,152],[4320,1017,102,152]],
    "guns":[[1370,-322],[2170,-332],[3030,-332],[3890,-304]]
  },
  "sofas":[
    {"x":1439,"y":650,"w":102,"h":272,"turn":1,"places":3},
    {"x":2099,"y":650,"w":102,"h":272,"turn":-1,"places":3},
    {"x":2700,"y":344,"w":304,"h":102,"turn":0,"faceY":1,"places":3},
    {"x":2700,"y":1112,"w":304,"h":102,"turn":0,"faceY":-1,"places":3}
  ],
  "tables":[[1684,704,272,164,44],[3308,673,204,123,0]],
  "rugs":[[1355,368,930,818],[3190,347,440,786]],
  "runner":[2332,678,604,154],
  "practiceBots":[[3796,428],[3966,428],[4136,428],[3796,1174],[3966,1174],[4136,1174]],
  "railDisplays":[[374,-126,596,-0.79],[4936,-76,536,0.64]],
  "walls":[[1110,280,335,81],[2400,305,190,154]],
  "quarter":{
    "north":[1030,0,1580,281],
    "display":[1510,6,620,310],
    "cornice":[1030,-82,1580,82],
    "west":[1030,281,60,229],
    "westLower":[1030,944,60,296],
    "westCap":[1028,875,64,69],
    "south":[1030,1240,610,100],
    "southReturn":[2000,1240,610,100],
    "trees":[1090,1155,120,85],
    "parcels":[2440,1155,155,85]
  },
  "range":{
    "north":[2610,0,544,281],
    "northReturn":[3666,0,654,281],
    "display":[3738,20,506,294],
    "cornice":[2610,-82,544,82],
    "corniceReturn":[3666,-82,654,82],
    "east":[4248,281,72,229],
    "eastLower":[4248,944,72,296],
    "eastCap":[4248,875,72,69],
    "south":[2610,1240,544,100],
    "southReturn":[3666,1240,654,100],
    "upperJamb":[2589,0,42,627],
    "lowerJamb":[2589,935,42,405],
    "lowerCap":[2588,883,44,52]
  }
};
