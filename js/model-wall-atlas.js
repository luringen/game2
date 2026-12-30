// Source crop and destination in the 2048px master. The offline baker
// and WebGL sampling share these bounds, including the transparent gutters.
const full=[0,0,1254,1254];
export const retained={haven:[627,0,627,485],reefs:null,cooper:full,leaves:full,lumen:full,orrery:full};
export const walls={
  reefs:{
    quayWave:["harborbank",[367,135,836,287],[1290,1674,646,222]],
    quayLid:["harborbank",[358,1085,846,127],[1290,1908,732,110]],
    quayMoss:["harborbank",[342,831,885,188],[10,1267,600,128]],
    quayCliff:["harborbank",[0,0,338,1254],[1006,10,166,616]],
    // The original ferns stay at native resolution beside the coastal shelves.
    fern:["reefs",[0,627,627,627],[10,1408,627,627]],
    flowers:["reefs",[627,627,627,627],[650,1408,627,627]],
    mapleRim:["mapletide",[7,18,221,1224],[10,10,221,1224]],
    mapleShelf:["mapletide",[431,404,817,180],[1185,10,817,180]],
    mapleShoal:["mapletide",[406,664,844,182],[1185,202,844,182]],
    lilacRim:["lilactide",[6,6,243,1248],[246,10,234,1202],[[6,6],[249,6],[249,190],[223,306],[201,528],[200,1248],[6,1248]]],
    lilacShelf:["lilactide",[411,261,837,290],[1185,396,837,290]],
    lilacShoal:["lilactide",[406,671,842,280],[1185,698,842,280]],
    iceRim:["frosttide",[5,4,228,1245],[492,10,228,1245]],
    iceSpur:["frosttide",[216,3,259,1245],[734,10,259,1245],[[248,3],[475,3],[475,300],[410,480],[390,1248],[216,1248],[216,215]]],
    iceShelf:["frosttide",[446,220,804,434],[1185,990,727,392]],
    iceShoal:["frosttide",[407,728,835,300],[1290,1396,739,266]]
  },
  leaves:{
    // Keep the four existing foliage cells in the original 1254px square.
    pitTorch:["nightcourt",[74,543,192,665],[1780,560,192,665]],
    pitFrieze:["nightcourt",[35,80,1182,330],[976,1304,1060,296]],
    pitSeal:["nightcourt",[723,554,523,529],[1170,1614,412,417]],
    gemIslet:["gemgarden",[19,160,933,640],[1268,12,768,527]],
    gemSteps:["gemwatch",[26,860,497,335],[1268,555,497,335]],
    helm:["gemwatch",[590,843,317,378],[1268,909,317,378]],
    gemCourt:["gemwatch",[54,26,947,381],[12,1268,947,381]],
    wisp:["gemgarden",[43,919,359,196],[12,1665,359,196]],
    plume:["gemgarden",[427,901,428,218],[386,1665,428,218]],
    bud:["gemgarden",[909,924,312,186],[830,1665,312,186]]
  },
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
    quayNet:["harborbank",[360,480,766,329],[12,1714,594,255]],
    // Keep only the garland from the old right half.
    arena:["marble",[0,0,1254,1254],[630,509,737,737]],
    frostPlain:["frostbasalt",[25,480,868,341],[12,12,601,236]],
    frostCorner:["frostbasalt",[27,96,864,343],[12,264,601,239]],
    frostPillar:["frostbasalt",[929,58,136,1151],[12,534,136,1151]],
    frostReturn:["frostbasalt",[1093,56,134,1151],[166,534,134,1151]],
    pitAnchor:["nightcourt",[407,547,267,663],[318,534,267,663]],
    gemPier:["gemgarden",[975,74,268,725],[1532,12,248,671]],
    gemGate:["gemwatch",[1044,41,173,1173],[1792,12,173,1173]],
    shard:["gempiers",[187,64,98,113],[1532,700,98,113]],
    frostLantern:["frostbasalt",[18,851,879,342],[628,1269,879,342]],
    gemVault:["gemwatch",[50,420,955,410],[628,1662,797,342]],
    gemWall:["gemwall",[45,790,1170,362],[1441,1662,597,352]]
  },
  lumen:{
    redBank:["emberspine",[69,0,316,1254],[1272,12,248,1232]],
    redGate:["emberpiers",[524,50,282,1680],[1532,12,202,1232]],
    redCorner:["maplestairs",[737,468,541,690],[1746,12,292,372]],
    redRun:["maplestairs",[39,21,535,1137],[1746,396,292,621]],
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
