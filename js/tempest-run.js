import {multiply,rotate,sample,turn,worldPose} from "./skin.js";

// Thigh, shin and boot pitch in degrees from Tempest's Running take.
// Mean of the left and mirrored right sagittal tracks at 19 intervals.
// Keep only these angles so neither hero needs to load Tempest's mesh.
const steps=[
  [-28,100,90],[-41,66,65],[-44,38,39],[-39,12,13],[-34,-8,-2],
  [-30,-14,4],[-29,1,15],[-24,21,13],[-12,34,17],[4,43,32],
  [24,44,57],[34,52,87],[35,72,106],[31,94,127],[28,116,142],
  [23,136,149],[19,153,146],[7,153,135],[-10,134,114]
];

// Retarget once at load time. Keep Run_03's stance width, axial twist,
// upper body and grips. Align the boot contacts before changing leg pitch.
export function tempestRun(run,id,parents,offsets){
  const frame=()=>({rot:offsets.map(()=>[0,0,0,1]),pos:[],root:[0,0,0]});
  const local=frame(),world=frame(),clip=[];
  for(let k=0;k<38;k++){
    const phase=k/38;
    sample(local,run,phase+.22,1);
    worldPose(local,parents,offsets,world);
    for(const side of ["Left","Right"]){
      const u=(k+(side==="Left"?0:19))/2;
      const a=steps[Math.floor(u)%19],b=steps[Math.ceil(u)%19];
      const hip=id[side+"UpLeg"];
      for(let j=0;j<3;j++){
        const i=hip+j,q=world.rot[i];
        const target=(a[j]+(b[j]-a[j])*(u%1))*Math.PI/180;
        const [,y,z]=rotate(q,j===2?[0,-1,0]:offsets[i+1]);
        const angle=j===2?Math.atan2(-z,-y):Math.atan2(y,-z);
        // Keep some of the source bend to clear the bow and heavy greaves.
        turn(q,0,.84*(target-angle),0);
        const [x0,y0,z0,w0]=world.rot[parents[i]];
        multiply(local.rot[i],[-x0,-y0,-z0,w0],q);
      }
    }
    clip.push({root:local.root.slice(),rot:Float32Array.from(local.rot.flat())});
  }
  clip.push(clip[0]);
  return clip;
}
