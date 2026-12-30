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
    frostPanel:["snowcap",[24,34,592,658],[12,10,592,658]],
    frostReturn:["snowcap",[616,34,246,1700],[8,688,260,1348]],
    frostWest:["icepiers",[36,14,340,1746],[283,688,326,1348]],
    frostEast:["icepiers",[510,14,320,1746],[1273,12,244,1232]],
    gemPier:["gempiers",[73,64,288,1634],[1532,12,248,1232]],
    gemGate:["gempiers",[510,64,288,1634],[1792,12,248,1232]],
    frostGun:["icewall",[20,53,1214,521],[628,1269,697,377]],
    frostChain:["icewall",[20,661,1214,536],[1341,1269,697,377]],
    gemVault:["gemwall",[46,65,1172,570],[628,1662,797,372]],
    gemWall:["gemwall",[45,790,1170,362],[1441,1662,597,352]]
  },
  lumen:{
    redBank:["emberspine",[69,0,316,1254],[1272,12,248,1232]],
    redPier:["emberpiers",[91,46,282,1680],[1532,12,248,1232]],
    redGate:["emberpiers",[524,50,282,1680],[1792,12,248,1232]],
    emberWall:["emberwall",[18,23,1738,790],[160,1270,1728,764]]
  }
};
