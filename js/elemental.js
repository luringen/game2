import {waterShot,geyser,torrent,surf,splash} from "./water-magic.js";
import {kiss,heartfall,soulmates,heartRush,lovestruck} from "./heart-magic.js";
import {lavaShot,eruption,moltenCore,lavaRush,shatter} from "./volcano.js";

// The base kit uses Tempest's WebGL passes. Its variants draw distinct
// effects at the same projected origin, radius and simulation age.
export const elementArt={
  siren:{shot:waterShot,ground:geyser,beam:torrent,rush:surf,hit:splash,light:"#16efff"},
  amora:{shot:kiss,ground:heartfall,beam:soulmates,rush:heartRush,hit:lovestruck,light:"#ff5185"},
  magma:{shot:lavaShot,ground:eruption,beam:moltenCore,rush:lavaRush,hit:shatter,light:"#ff5b14"}
};
