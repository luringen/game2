// node tools/bake_hitboxes.mjs
// Project each skinned body through the combat camera. Fit overlapping discs
// so the server can sweep shots continuously without loading models or WebGL.
import {readFileSync,writeFileSync} from "node:fs";
import {legends} from "../js/legends.js";
import {legendRig} from "../js/legend-motion.js";
import {rigFor,profiles} from "../js/captain-motion.js";

const size=144, cell=2, origin=size/2, headings=16;
const only=process.argv[2];
const result=only?JSON.parse(readFileSync(new URL("../hitboxes.json",import.meta.url))):{headings,bodies:{}};
const world=1.32, scale=1.22*1.15*world;
const area=size*size;
const mask=new Uint8Array(area);
const distance=new Float32Array(area);

function project(mesh,pose,a,modelScale,rolled){
  const {vertices,indices,xy}=mesh;
  const c=Math.cos(a),s=Math.sin(a);
  for(let i=0,n=0;i<vertices.length;i+=mesh.stride){
    const x=vertices.readInt16LE(i)/16384,y=vertices.readInt16LE(i+2)/16384,z=vertices.readInt16LE(i+4)/16384;
    let u=0,v=0,w=0;
    for(let j=0;j<4;j++){
      const m=16*vertices[i+14+j],k=mesh.stride===36?vertices.readFloatLE(i+20+4*j):vertices[i+18+j]/255;
      if(!k)continue;
      u+=k*(pose[m]*x+pose[m+4]*y+pose[m+8]*z+pose[m+12]);
      v+=k*(pose[m+1]*x+pose[m+5]*y+pose[m+9]*z+pose[m+13]);
      w+=k*(pose[m+2]*x+pose[m+6]*y+pose[m+10]*z+pose[m+14]);
    }
    if(rolled){
      // Match the curled vertex envelope in captains.js, including the tail.
      const k=.747/Math.max(.747,Math.hypot(u,v,w+.203));
      u*=k;v*=k;w=(w+.203)*k-.203;
    }
    const px=37.44*(s*u-c*v),py=-37.44*(.484*(c*u+s*v)+.875*w)-9.6;
    xy[n++]=origin+scale*modelScale*px/cell;
    xy[n++]=origin+(scale*(modelScale*py+22*(1-modelScale))-32*(world-1))/cell;
  }
  for(let i=0;i<indices.length;i+=6){
    const A=indices.readUInt16LE(i)*2,B=indices.readUInt16LE(i+2)*2,C=indices.readUInt16LE(i+4)*2;
    const ax=xy[A],ay=xy[A+1],bx=xy[B],by=xy[B+1],cx=xy[C],cy=xy[C+1];
    const l=Math.ceil(Math.min(ax,bx,cx)),r=Math.max(ax,bx,cx),b=Math.max(ay,by,cy);
    for(let y=Math.ceil(Math.min(ay,by,cy));y<=b;y++)for(let x=l;x<=r;x++){
      const ab=(bx-ax)*(y-ay)-(by-ay)*(x-ax),bc=(cx-bx)*(y-by)-(cy-by)*(x-bx),ca=(ax-cx)*(y-cy)-(ay-cy)*(x-cx);
      if(Math.min(ab,bc,ca)>=0||Math.max(ab,bc,ca)<=0)mask[y*size+x]=1;
    }
  }
}

function fit(){
  // Chamfer distance to the contour, then greedily cover the interior.
  for(let i=0;i<area;i++)distance[i]=mask[i]?Math.min(distance[i-1]+1,distance[i-size]+1,
    distance[i-size-1]+1.414,distance[i-size+1]+1.414):0;
  for(let i=area-1;i>=0;i--)if(mask[i])distance[i]=Math.min(distance[i],distance[i+1]+1,
    distance[i+size]+1,distance[i+size-1]+1.414,distance[i+size+1]+1.414);
  const discs=[];
  for(let count=0;count<64;count++){
    let best=0;
    for(let i=0;i<area;i++)if(mask[i]&&distance[i]>distance[best])best=i;
    if(!best)break;
    const x=best%size,y=Math.floor(best/size),r=distance[best];
    discs.push([(x-origin)*cell,(y-origin)*cell,Math.round(r*cell)]);
    const edge=r+1.12;
    for(let j=Math.floor(y-edge);j<=y+edge;j++)for(let k=Math.floor(x-edge);k<=x+edge;k++){
      if((j-y)**2+(k-x)**2<=edge*edge)mask[j*size+k]=0;
    }
  }
  return discs;
}

for(const [key,model] of Object.entries({rift:"ghoststep",jarl:"tempest",wick:"wick",ember:"ember",corsair:"corsair",king:"shadowform",siren:"siren",magma:"magma",rogue:"rogue",...Object.fromEntries(Object.keys(legends).map(k=>[k,k]))})){
  if(only&&only!==key)continue;
  const {anchors,parts,skeleton}=JSON.parse(readFileSync(new URL("../img/"+model+".json",import.meta.url)));
  const jointCount=Object.keys(anchors).length;
  const body=parts[0],profile=profiles[model]??{},move=legends[key]?legendRig(anchors,key,skeleton):rigFor(anchors,profile,skeleton);
  const vertices=Buffer.from(body.vertices,"base64"),indices=Buffer.from(body.indices,"base64");
  const mesh={vertices,indices,stride:body.floatWeights?36:24,xy:new Float32Array(vertices.length/12)};
  const bodies=[mesh];
  const poses=[[0,0],[1,0],[0,1],[-1,0],[0,-1]];
  if(legends[key]){
    // Ignore accessories, wing tips, trailing fabric and tail. These are
    // decorative and would give the widest costumes an unfair disadvantage.
    bodies.length=0;
    for(const part of parts){
      const vertices=Buffer.from(part.vertices,"base64"),indices=Buffer.from(part.indices,"base64");
      const tris=[];
      for(let i=0;i<indices.length;i+=6){
        const tri=indices.subarray(i,i+6);
        if([0,2,4].every(n=>{
          const j=tri.readUInt16LE(n)*24;
          const bone=vertices[j+14];
          if(key==="shadowgem")return bone<jointCount;
          if(key==="runeshell")return vertices.readInt16LE(j+2)<.55*16384;
          if(bone>=15&&bone<24)return false;
          const x=vertices.readInt16LE(j)/16384,y=vertices.readInt16LE(j+2)/16384;
          return vertices.readInt16LE(j+4)>-3000||Math.hypot(x,y)<.36;
        }))tris.push(tri);
      }
      bodies.push({vertices,indices:Buffer.concat(tris),stride:24,xy:new Float32Array(vertices.length/12)});
    }
  }
  if(profile.rifle){
    // The rifle shares the body mesh. Ignore its silhouette, just as we do
    // the separate axe and glaive. Include a stationary aiming stance.
    const weapon=Object.keys(anchors).indexOf("Rifle");
    const tris=[];
    for(let i=0;i<indices.length;i+=6){
      const tri=indices.subarray(i,i+6);
      if([0,2,4].every(n=>vertices[tri.readUInt16LE(n)*24+14]!==weapon))tris.push(tri);
    }
    mesh.indices=Buffer.concat(tris);
    poses.push([0,0,"scope"]);
  }
  if(key==="ember")poses.push([1,0,"blaze"]);
  const frames=result.bodies[key]=[];
  for(let i=0;i<headings;i++){
    const a=2*Math.PI*i/headings;
    for(const [x,y,special] of poses){
      const gait=Math.hypot(x,y);
      mask.fill(0);
      for(const stride of [0,1.57,3.14,4.71]){
        const f={stride,gait,runWeight:gait*.76,walkX:x*Math.cos(a)-y*Math.sin(a),walkY:x*Math.sin(a)+y*Math.cos(a)};
        if(key==="runeshell"&&gait)f.shellRoll={tuck:1,heading:Math.PI/2-a,spin:[Math.sin(stride/2),0,0,Math.cos(stride/2)]};
        if(profile.rogue){
          f.legYaw=-y*1.48;
        }
        if(special==="scope")f.hero={scope:5};
        if(special==="blaze")f.blazeLean=f.runWeight=1;
        const {pose}=move(f,stride/2.7,a);
        for(const bodyMesh of bodies)project(bodyMesh,pose,a,profile.bodyScale??1,f.shellRoll);
      }
      const discs=fit();
      if(!discs.length||mask.includes(1))throw Error("Incomplete body "+key+" "+i);
      frames.push(discs);
    }
  }
  console.log(key,Math.max(...frames.map(f=>f.length)),frames[0].slice(0,5));
}
writeFileSync(new URL("../hitboxes.json",import.meta.url),JSON.stringify(result)+"\n");
