import {waterShot,geyser,torrent,surf,splash} from "./water-magic.js";
import {kiss,heartfall,soulmates,heartRush,lovestruck} from "./heart-magic.js";

// The base kit uses Tempest's WebGL passes. Its variants draw distinct
// effects at the same projected origin, radius and simulation age.
export const elementArt={
  siren:{shot:waterShot,ground:geyser,beam:torrent,rush:surf,hit:splash,light:"#16efff"},
  amora:{shot:kiss,ground:heartfall,beam:soulmates,rush:heartRush,hit:lovestruck,light:"#ff5185"}
};
