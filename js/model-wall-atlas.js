// Source crop and destination in the 2048px master. The offline baker
// and WebGL sampling share these bounds, including the transparent gutters.
const full=[0,0,1254,1254];
export const retained={haven:[627,0,627,485],reefs:null,cooper:full,leaves:full,lumen:null,orrery:full};
export const walls={
  reefs:{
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
    wisp:["gemgarden",[43,919,359,196],[12,1665,359,196]],
    plume:["gemgarden",[427,901,428,218],[386,1665,428,218]],
    bud:["gemgarden",[909,924,312,186],[830,1665,312,186]]
  },
  cooper:{
    spring:["greenbank",[61,584,473,670],[1270,10,365,520]],
    fernBank:["greenbank",[23,13,575,543],[1649,10,384,363]],
    flatBank:["greenbank",[630,94,624,382],[1649,385,384,235]],
    lilyBank:["greenbank",[556,670,698,530],[1649,632,384,292]],
    geode:["geode",[0,0,1122,1402],[1270,544,365,456]]
  },
  haven:{
    // The source garland still occupies the middle of the first row.
    // Sample individual faces of the supplied basalt kit. All joins,
    // chamfers and course boundaries belong to the mesh.
    pitStone:["basalt-wall",[93,134,67,103],[12,10,164,228]],
    ashlar:["basalt-wall",[253,140,151,43],[196,10,302,86]],
    pitRail:["basalt-wall",[306,70,217,37],[1280,12,651,111]],
    pitCap:["basalt-wall",[230,625,90,34],[1280,138,261,126]],
    copingLip:["basalt-wall",[312,107,167,22],[1280,278,501,66]],
    swell:["basalt-wall",[835,134,516,76],[12,280,588,87]],
    tidePost:["basalt-wall",[216,677,122,246],[917,502,194,390]],
    emberPost:["basalt-wall",[534,677,122,246],[917,905,194,390]],
    violetPost:["basalt-wall",[850,677,122,246],[917,1308,194,390]],
    icePost:["basalt-wall",[1165,677,122,246],[12,1664,182,367]],
    emberCap:["basalt-wall",[588,613,72,42],[202,1664,278,94]],
    violetCap:["basalt-wall",[908,611,72,43],[202,1771,278,94]],
    iceCap:["basalt-wall",[1165,623,116,38],[202,1877,290,95]],
    arena:["marble",[0,0,1254,1254],[12,502,870,870]],
    elder:["starbloom",[15,149,610,374],[1265,458,610,374]],
    aster:["starbloom",[632,174,613,343],[1215,849,613,343]],
    cluster:["starbloom",[19,740,599,405],[1215,1210,599,405]],
    bluefern:["starbloom",[622,776,624,362],[1215,1631,624,362]],
    pitAnchor:["nightcourt",[407,547,267,663],[902,1750,113,280]],
    gemWall:["gemwall",[45,790,1170,362],[12,1400,800,250]]
  },
  lumen:{
    emberBank:["westbank",[90,0,405,1254],[462,1090,305,944]],
    tidalGarden:["westbank",[505,121,716,972],[789,1055,716,972]],
    emberShelf:["southbank",[0,89,1254,275],[1615,526,420,92]],
    quartzShelf:["southbank",[0,440,1254,258],[1615,631,420,86]],
    southGarden:["southbank",[0,729,1254,490],[1615,730,420,164]],
    lava:["skerries",[0,105,712,355],[12,12,712,355]],
    basaltVein:["skerries",[0,480,700,342],[12,381,700,342]],
    iceTeeth:["skerries",[0,825,705,332],[12,738,705,332],[[0,825],[644,825],[705,975],[705,1157],[0,1157]]],
    snowberry:["skerries",[718,83,536,503],[742,12,536,503]],
    maple:["skerries",[670,626,584,473],[742,538,584,473],[[713,626],[1254,626],[1254,1099],[713,1099],[670,925],[697,820]]],
    chimney:["vent",[150,154,351,387],[1343,12,351,387]],
    smoke:["vent",[736,24,430,569],[12,1090,430,569]],
    flame:["vent",[199,651,253,551],[1350,425,253,551]],
    sconce:["vent",[790,687,310,495],[1708,12,310,495]],
    snowLedge:["headland",[66,24,914,680],[1578,1270,460,344]],
    bloomLedge:["headland",[27,709,982,806],[1578,1630,460,390]]
  },
  orrery:{
    anchorWreck:["anchorwreck",[76,0,838,1536],[1280,10,742,1238]],
    dragon:["dragon",[0,0,1536,1024],[10,1268,1152,768]],
    mooring:["battery",[126,532,1302,470],[1174,1676,864,350]]
  }
};
