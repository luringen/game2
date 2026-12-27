import {bakeCoast} from "./coast-paint.js";
import {forestMesh} from "./forest-mesh.js";
import {leaves} from "./forest-groves.js";
import {slateMap} from "./forest-materials.js";
import {casterCells} from "./pbr-light.js";
import {bakeForestGround} from "./harbor-terrain.js";
import {bakePaving,bakeRoad} from "./paving.js";
import {useGroundImages,plantPixels} from "./harbor-sprites.js";

// Keep the expensive triangulation and shadow broad phase off the input thread.
self.onmessage=({data})=>{
  try{
    const {layout,images,size}=data;
    useGroundImages(images);
    const {floor,zones}=bakeForestGround(layout),paving=bakePaving(),road=bakeRoad();
    const {pigment,relief}=bakeCoast();
    const mesh=forestMesh(layout),grain=slateMap(),plants=plantPixels(leaves,size);
    mesh.casters=casterCells(mesh);
    self.postMessage({mesh,grain,floor,zones,paving,road,plants,pigment,relief},[
      floor,zones,pigment.buffer,relief.buffer,paving.buffer,road.buffer,plants.buffer,grain.buffer,mesh.vertices.buffer,
      mesh.indices.buffer,mesh.elevation.buffer,mesh.casters.indices.buffer,mesh.roots.data.buffer,
      mesh.groves.instances.buffer,mesh.glow.data.buffer]);
  }catch(error){self.postMessage({error:error.message})}
};
