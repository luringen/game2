// Source crop and destination in the 2048px master. The offline baker
// and WebGL sampling share these bounds, including the transparent gutters.
export const walls={
  cooper:{
    spring:["greenbank",[61,584,473,670],[1270,10,365,520]],
    fernBank:["greenbank",[23,13,575,543],[1649,10,384,363]],
    flatBank:["greenbank",[630,94,624,382],[1649,385,384,235]],
    lilyBank:["greenbank",[556,670,698,530],[1649,632,384,292]],
    geode:["geode",[0,0,1122,1402],[1270,544,365,456]],
    cleats:["rigging",[477,50,754,330],[1270,1036,425,186]],
    hawser:["rigging",[489,400,565,301],[1707,1036,320,170]],
    quayPanel:["quay",[390,183,992,630],[8,1268,722,462]],
    quayPost:["quay",[64,64,298,748],[744,1268,185,464]],
    fishnet:["rigging",[54,20,370,1222],[942,1268,215,754]],
    coil:["rigging",[554,742,425,455],[1798,1268,228,246]],
    mapleFace:["mapleface",[30,40,1548,823],[10,1744,582,292]],
    gemFacet:["gemfacet",[62,73,1129,1133],[1168,1268,615,617]]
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
    gemLode:["gemlode",[45,74,2080,568],[1174,1268,864,390]],
    dragon:["dragon",[0,0,1536,1024],[10,1268,1152,768]],
    mooring:["battery",[126,532,1302,470],[1174,1676,864,350]]
  }
};
