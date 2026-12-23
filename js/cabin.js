// Shared by the renderer, practice simulation and seat reservation checks.
export const cabin = {
  "sofas":[
    {"x":1439,"y":584,"w":102,"h":272,"turn":1,"places":3},
    {"x":2099,"y":584,"w":102,"h":272,"turn":-1,"places":3},
    {"x":1670,"y":878,"w":104,"h":104,"turn":0},
    {"x":1866,"y":878,"w":104,"h":104,"turn":0}
  ],
  "tables":[[1684,638,272,164]],
  "walls":[[1110,280,335,81],[2400,305,190,154]],
  "range":{
    "north":[2610,0,1710,281],
    "east":[4248,281,72,959],
    "south":[2610,1240,1710,100],
    "upperJamb":[2595,0,30,374],
    "lowerJamb":[2595,854,30,486]
  }
};
