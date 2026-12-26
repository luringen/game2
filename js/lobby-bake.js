import {addProps,shipBatches} from "./ship-materials.js";
import {buildQuay,RISE} from "./quay-geometry.js";
import {packLibrary} from "./pbr-materials.js";
import {atlas,surfaces} from "./lounge-atlas.js";

self.onmessage=async({data})=>{
  try{
    const [wood,stone]=await Promise.all(["combat/oak.png","temple/paving.webp"].map(async path=>
      createImageBitmap(await (await fetch(new URL("../img/"+path,import.meta.url))).blob())));
    const cloth=atlas().transferToImageBitmap();
    const maps=surfaces(wood,stone);
    const mesh=buildQuay(null,{kind:"hub"});
    const hub=shipBatches(addProps(mesh,data.props),RISE);
    hub.bowIndices=mesh.indices.slice(0,mesh.bowEnd);
    const packed=packLibrary(data);
    self.postMessage({cloth,maps,hub,packed},[cloth,hub.bowIndices.buffer,hub.vertices.buffer,hub.indices.buffer,
      ...maps.map(m=>m.buffer),...packed.flat().map(m=>m.buffer)]);
  }catch(error){self.postMessage({error:error.message})}
};
