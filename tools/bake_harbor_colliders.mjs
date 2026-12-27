// Run from the project root after changing Campaign geometry.
// node tools/bake_harbor_colliders.mjs [--check]
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync} from "node:fs";
import {forestMesh} from "../js/forest-mesh.js";
import {gateFrame} from "../js/harbor-shrines.js";
import {foot,lip} from "../js/forest-court.js";
import {southSill} from "../js/watch-dock.js";
import {banner,cask,crate,snag,awning,fanPalm,windPalm} from "../js/forest-groves.js";

const layout=JSON.parse(execFileSync("python",["-B","-c","import json,harbor;print(json.dumps(harbor.layout()))"]));
const world=layout[7],S=world.scale,[cx,cy]=world.objective.map(n=>n/S);
const boundary=layout[0][0].map(p=>p.map(x=>x/S));
const solids=[],round=n=>Math.round(n*S);
const circle=(kind,x,y,r)=>solids.push([kind,round(x),round(y),round(r)]);
const polygon=(kind,points)=>solids.push([kind,...points.flatMap(([x,y])=>[round(x),round(y)])]);
function box(kind,x,y,w,d,a=0){
  const c=Math.cos(a),s=Math.sin(a);
  polygon(kind,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
    [x+(i*w*c-j*d*s)/2,y+(i*w*s+j*d*c)/2]));
}

function distance([x,y],[a,b],[u,v]){
  const dx=u-a,dy=v-b;
  const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(x-a-dx*t,y-b-dy*t);
}
function nearLand(p){
  let inside=false;
  for(let i=0;i<boundary.length;i++){
    const a=boundary[i],b=boundary.at(i-1);
    if(distance(p,a,b)<20/S)return true;
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<a[0]+(p[1]-a[1])*(b[0]-a[0])/(b[1]-a[1]))inside=!inside;
  }
  return inside;
}
// Drop almost collinear vertices at sub-foot scale, retaining each notch.
function contour(kind,points){
  const ring=points.slice();
  for(let i=ring.length-1;i>=0&&ring.length>5;i--){
    if(distance(ring[i],ring.at(i-1),ring[(i+1)%ring.length])<.36)ring.splice(i,1);
  }
  polygon(kind,ring);
}

forestMesh(layout,{
  rock(kind,sections){
    // Intersect the actual sloping faces with the local ground plane.
    contour(kind,sections.map(([[x,y,z],[u,v,h]])=>[x+(u-x)*-z/(h-z),y+(v-y)*-z/(h-z)]));
  },
  shore(ring,h){
    if(h>4&&ring.some(nearLand))contour("reef",ring);
  },
  fence(x,y,q,posts){
    const points=posts.map(([u,v])=>[x+q*u,y+v]);
    if(!points.some(nearLand))return;
    for(const [i,[a,b]] of points.entries()){
      circle("post",a,b,2.1);
      if(!i)continue;
      const [u,v]=points[i-1];
      box("rope",(a+u)/2,(b+v)/2,Math.hypot(u-a,v-b),1.2,Math.atan2(b-v,a-u));
    }
  },
  dressing(foliage,trees){
    // Sprites are pivoted at the bottom centre. Only the planted root,
    // pole or cargo touches the ground, never the sail or leaf silhouette.
    for(const {x,y,w} of trees)if(nearLand([x,y]))circle("trunk",x,y,w*.085);
    for(const [id,x,y,z,w,h,flip] of foliage){
      const sign=flip?-1:1;
      if(id===fanPalm||id===windPalm){
        if(nearLand([x,y-h*.09]))circle("trunk",x,y-h*.09,w*.084);
      }else if(z<5&&nearLand([x,y])){
        if(id===banner)circle("post",x-sign*w*.32,y-h*.045,w*.075);
        if(id===cask)circle("barrel",x,y-h*.23,w*.29);
        if(id===crate)box("crate",x,y-h*.21,w*.69,h*.37,-.13*sign);
        // Fallen timber slopes back into the wall. Leave the fern tips open.
        if(id===snag)box("log",x-sign*w*.08,y-h*.34,w*.76,h*.31,-.34*sign);
        if(id===awning){
          for(const q of [-1,1])circle("post",x+q*w*.43,y-h*.06,1.4);
          box("crate",x,y-h*.15,w*.46,h*.28);
        }
      }
    }
  }
});

for(const [a,b,r,h,kind] of world.cover){
  const x=a/S,y=b/S,w=r/S,d=h/S;
  if(kind==="ruin")box("wall",x,y,w,d);
  if(kind==="base"){
    const sy=Math.sign(y-cy),sx=Math.sign(x-cx);
    if(w>30&&w<55){
      box("gate",x,y+Math.max(sy,0)*southSill,39,6.8);
      for(const q of [-1,1])box("post",x+q*18.3,y+Math.max(sy,0)*southSill,8.3,8.3);
    }else{
      box("base",x,y,w,d);
      if(d>2*w&&sy<0)circle("barrel",x-sx*8,y+sy*14,5);
    }
  }
}
for(const {chest:[a,b],approach} of world.bases){
  const x=a/S,y=b/S;
  box("vault",x,y,28,16);
  if(approach>0){
    box("base",x,y-10.5,37,4);
    for(const q of [-1,1])box("post",x+q*18.5,y-10.5,7.1,7.1);
  }
}
for(const q of [-1,1])for(const sign of [-1,1]){
  const v=cy+sign*156,y0=cy+(sign<0?-lip:foot),y1=cy+(sign<0?-foot:lip);
  box("cliff",cx+q*59,v+4,20,20);
  box("cliff",cx+q*97,v,58,14);
  box("pier",cx+q*74,cy+(sign<0?-137:180),12,11);
  polygon("cliff",[[43.6,y0],[58,y0],[58,y1],[50,y1]].map(([u,y])=>[cx+q*u,y]));
}
// Arch coordinates are the local coordinates used by the instanced shader.
// The engraved pad and the portal window are passable.
for(let i=0;i<world.runes.length;i++){
  const [a,b,c,s]=gateFrame(world,i),angle=Math.atan2(s,c);
  const at=(u,v)=>[a/S+c*u-s*v,b/S+s*u+c*v];
  for(const q of [-1,1]){
    box("arch",...at(q*28,-20),14.4,16,angle);
    box("pier",...at(q*43,-17),15,13.65,angle+.17*q);
    circle("pier",...at(q*32,-9),5.1);
  }
}
const data="[\n"+solids.map(row=>"  "+JSON.stringify(row)).join(",\n")+"\n]\n";
const name="harbor-colliders.json";
if(process.argv.includes("--check")){
  if(readFileSync(name,"utf8").replaceAll("\r\n","\n")!==data)throw Error("Rebuild "+name);
}else writeFileSync(name,data);
console.log(solids.length,"Campaign footprints",data.length,"bytes");
