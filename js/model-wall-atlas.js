// Source crop and destination in the 2048px master. The offline baker
// and WebGL sampling share these bounds, including the transparent gutters.
export const walls={
  cooper:{
    anchorRoot:["rootarch",[48,64,1152,352],[48,1270,1152,352]],
    lanternRoot:["rootarch",[16,452,1220,360],[8,1660,1104,360]],
    archRoot:["rootarch",[174,831,910,373],[1128,1655,910,373]],
    bellRoot:["rootspine",[100,12,248,1232],[1272,12,248,1232]],
    tideRoot:["rootspine",[495,12,248,1232],[1532,12,248,1232]],
    vineRoot:["rootspine",[902,12,248,1232],[1792,12,248,1232]],
    rootWall:["rootwall",[0,51,1774,754],[1216,1268,816,372]]
  },
  haven:{
    // The old left half held desk and statue views. The pennants and
    // helm in the right half stay at their native source coordinates.
    // Split each corner at its mitre to let the long and short arms
    // follow the two surveyed depths without stretching the gun port.
    frostPanel:["ironcorner",[839,56,496,374],[12,10,496,374]],
    frostPort:["ironcorner",[186,56,517,374],[12,398,517,374]],
    frostReturn:["ironcorner",[1335,56,139,924],[8,800,139,924]],
    frostBow:["ironcorner",[62,56,124,924],[160,800,124,924]],
    frostWest:["icepiers",[36,14,340,1746],[296,800,320,1236]],
    frostEast:["icepiers",[510,14,320,1746],[1273,12,244,1232]],
    gemPier:["gempiers",[73,64,288,1634],[1532,12,248,1232]],
    gemGate:["gempiers",[510,64,288,1634],[1792,12,248,1232]],
    frostGun:["battery",[191,19,1150,468],[628,1269,697,377]],
    frostChain:["icewall",[20,661,1214,536],[1341,1269,697,377]],
    gemVault:["gemwall",[46,65,1172,570],[628,1662,797,372]],
    gemWall:["gemwall",[45,790,1170,362],[1441,1662,597,352]]
  },
  lumen:{
    redBank:["emberspine",[69,0,316,1254],[1272,12,248,1232]],
    redGate:["emberpiers",[524,50,282,1680],[1532,12,202,1232]],
    redCorner:["maplecorner",[124,54,816,1358],[1746,12,292,613]],
    redRun:["maplerun",[147,74,724,1398],[1746,638,292,616]],
    emberWall:["emberwall",[18,23,1738,790],[8,1270,1556,764]],
    snowLedge:["headland",[66,24,914,680],[1578,1270,460,344]],
    bloomLedge:["headland",[27,709,982,806],[1578,1630,460,390]]
  },
  orrery:{
    anchorWreck:["anchorwreck",[76,0,838,1536],[1280,10,742,1238]],
    dragon:["dragon",[0,0,1536,1024],[10,1268,1152,768]],
    mooring:["battery",[126,532,1302,470],[1174,1676,864,350]]
  }
};
