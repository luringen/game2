import {DM_LANDING,DM_PLATFORMS,DM_BASTIONS,DM_HOOK_WALLS,hullPlanes,CARGO,DM_CENTER,DM_TIMBER,DM_H,terrain,wideDeck,PLATEAUS} from "./map.js";
import {hall} from "./grand-hall.js";
import {shipHull,figurehead,shipSea} from "./transom.js";
import {furnishLounge} from "./lounge-mesh.js";
import {profiles,rigFor} from "./captain-motion.js";

// Only rendering uses the third axis. Positive Z is height. A surface
// raised by z is registered at y+RISE*z so its top lines up with its 2D footprint.
export const RISE=.86;
const {sin,cos,hypot,PI}=Math, tau=2*PI;
const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
const sub=(a,b)=>add(a,b,-1);
const norm=a=>a.map(v=>v/(hypot(...a)||1));
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const UP=[0,0,1];
const sides=[-1,1];
const stone=0x5a5860, dark=0x292738, gold=0xc18a4a, brass=0x83512c, iron=0x292635;
const granite=0,metal=1,timber=2,glass=3,carpet=4,tiles=5,sea=6,bronze=7,blade=8,cloth=9,basalt=11,cascade=12;
const sq=(x,y)=>[cos(x)*y,sin(x)*y,0];
const tint=c=>[(c>>16)/255,(c>>8&255)/255,(c&255)/255];

// WebGL derivatives and implicit texture LOD operate on 2x2 fragment quads.
// Retain the same neighbours at each world location, even when panning by
// one pixel. Guard pixels cover bilinear sampling at both ends of the crop.
export function shipRaster(x,y,w,h,width,height){
  const dx=w/width,dy=h/height;
  const left=(2*Math.floor(x/(2*dx))-1)*dx,top=(2*Math.floor(y/(2*dy))-1)*dy;
  return [left,top,(width+4)*dx,(height+4)*dy,width+4,height+4];
}

// One indexed batch for opaque geometry. No scene-graph traversal per frame.
export function buildQuay(wick,room={kind:'dm',width:3292,height:2440}){
  const vertices=[],indices=[],lights=[];
  let motion=0;
  function vertex(p,n,uv,rgb,m){
    const i=vertices.length/13;
    vertices.push(...p,...n,...uv,...rgb,m,motion);
    return i;
  }
  function quad(a,b,c,d,color,m=0,uv=null,normals=null){
    const u=sub(b,a),v=sub(d===a?c:d,a),n=norm(cross(u,v)),rgb=tint(color);
    const w=hypot(...u)/224,h=hypot(...v)/224;
    const i=vertex(a,normals?.[0]??n,uv?.[0]??[0,0],rgb,m);
    vertex(b,normals?.[1]??n,uv?.[1]??[w,0],rgb,m);
    vertex(c,normals?.[2]??n,uv?.[2]??[w,h],rgb,m);
    vertex(d,normals?.[3]??n,uv?.[3]??[0,h],rgb,m);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  function block(x,y,z,w,d,h,col,m=0,angle=0,bevel=0){
    const u=sq(angle,1),v=sq(angle+PI/2,1);
    function ring(height,inset){
      return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
        add(add([x,y,height],u,(w/2-inset)*i),v,(d/2-inset)*j));
    }
    const base=ring(z,0),cap=ring(z+h,bevel);
    const shoulder=bevel?ring(z+h-bevel,0):cap;
    quad(...cap,col,m);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      quad(base[i],base[j],shoulder[j],shoulder[i],col,m);
      if(bevel)quad(shoulder[i],shoulder[j],cap[j],cap[i],col,m);
    }
  }
  function tube(a,b,r,s,col,m=metal,count=8,cap=true){
    const dir=norm(sub(b,a));
    const u=norm(cross(Math.abs(dir[2])>.95?[0,1,0]:UP,dir)),v=cross(dir,u);
    const point=i=>add(u.map(t=>t*cos(tau*(i+.5)/count)),v,sin(tau*(i+.5)/count));
    let p=point(-1);
    for(let i=0;i<count;i++){
      const q=point(i),b0=add(b,p,s),b1=add(b,q,s);
      quad(add(a,p,r),add(a,q,r),b1,b0,col,m);
      if(cap&&s)quad(b,b0,b1,b1,col,m);
      p=q;
    }
  }
  function column(x,y,z,r,s,h,c,m=metal,n=8){
    tube([x,y,z],[x,y,z+h],r,s,c,m,n);
  }
  function line(a,b,r,col=brass,m=metal){tube(a,b,r,r,col,m,5,false)}
  function rope(a,b,sag,r,col=0xbb8954){
    let last=a;
    for(let i=1;i<=12;i++){
      const t=i/12,p=add(a,sub(b,a),t);
      p[2]-=4*t*(1-t)*sag;
      line(last,p,r,col,timber);last=p;
    }
  }
  function lamp(x,y,z,k=1){
    const part=(h,r,s,d,c,m)=>column(x,y,z+h*k,r*k,s*k,d*k,c,m,6);
    part(0,15,12,4,iron);part(4,12,10,2,gold);
    const lantern=room.kind==="hub"&&!room.moored;
    if(lantern){
      part(6,9,12,8,0xffba39,glass);
      part(14,12,10,14,0xffe590,glass);
      part(5,13,12,2,iron);
      part(27,12,15,2,iron);
    }else part(6,9,10,22,0xffd06a,glass);
    for(let i=0;i<6;i++){
      const p=add([x,y,z+6*k],sq((i+.5)*tau/6,10*k));
      if(lantern){
        const edge=add([x,y,z+14*k],sq((i+.5)*tau/6,12.6*k));
        line(p,edge,1.58*k,iron);
        line(edge,add(p,UP,22*k),1.58*k,iron);
      }else line(p,add(p,UP,22*k),1.25*k,brass);
    }
    part(28,14,14,2,gold);part(30,14,3,10,0x77431b);part(40,3,1,4,gold);
    // Cap ridges and a pivoting brass handle catch the light above the glass.
    for(const dir of sides){
      const base=[x+dir*6*k,y,z+39*k];
      line(base,[x+dir*5*k,y,z+47*k],k,brass);
      line([x+dir*5*k,y,z+47*k],[x,y,z+50*k],k,gold);
    }
    if(lantern)part(31,15,10,5,iron);
    part(32,13,13,1.3,iron);part(36,8,7,1,gold);
    for(const s of sides)line([x-6*k,y+9*k,z+(16-s*10)*k],[x+6*k,y+9*k,z+(16+s*10)*k],.8*k,brass);
    lights.push([x,y,z+15*k,k]);
  }
  function pier(a,b,width,n,z){
    const diff=sub(b,a),span=hypot(...diff),ang=Math.atan2(diff[1],diff[0]);
    const at=(t,s)=>add(add(a,diff,t),sq(ang+PI/2,s));
    for(let j=0;j<n;j++){
      const [x,y]=at((j+.5)/n,0);
      if(j%2===0)for(const s of sides){
        const [px,py]=at((j+.5)/n,s*(width*.41));
        column(px,py,z,1.8,1.5,1.2,iron,metal,5);
      }
      block(x,y,z-8,width,span/n-.8,8,j%3===0?0x745341:0x634537,timber,ang+PI/2,.65);
    }
    for(const s of sides){
      const [x,y]=at(.5,s*width*.43);
      block(x,y,z-21,span+8,11,14,0x3e302a,timber,ang,1);
      const posts=Math.ceil(span/104);
      let prev;
      for(let j=0;j<=posts;j++){
        const [u,v]=at(j/posts,s*width*.45);
        column(u,v,-124,7,7,146+z,0x4c352a,timber);
        column(u,v,z+16,8,8,4,brass);
        column(u,v,z+20,6.7,6,1.7,iron);
        for(const h of [-18,-14,8,11])column(u,v,z+h,7.45,7.45,1.8,h>0?brass:iron);
        const here=[u,v,z+15];
        if(prev)rope(prev,here,9,1.4);
        prev=here;
      }
    }
  }

  function ocean(w,h){
    const dx=Math.ceil(w/48)+40,dy=Math.ceil(h/48)+24;
    for(let i=-44;i<dx;i++)for(let j=-24;j<dy;j++){
      const p=(u,v)=>[u*48,v*48,-104];
      quad(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),0xffffff,sea);
    }
  }
  function finish(statueStart,statueEnd,oceanStart){
    return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices),lights,
      statueStart,statueEnd,oceanStart};
  }
  if(room.kind!=="dm"){
    const mesh={quad,block,lamp,column,line,tube,rope,lights,moving:v=>{motion=v}};
    if(room.kind==="portal"){
      furnishLounge(mesh,RISE,"portal");
      return finish(0,0,indices.length);
    }
    if(room.kind==="forest"){
      room.build(mesh,()=>indices.length);
      return finish(0,0,indices.length);
    }
    if(room.kind==="hub"||room.kind==="deck"){
      // Keep the vertex layout shared with the shadow passes. Sections label
      // whole pieces during construction, independently of camera and UVs.
      const sections=[];
      let activePart;
      mesh.section=part=>{
        activePart=part;
        const last=sections.at(-1);
        if(last&&last.end==null)last.end=indices.length;
        if(part)sections.push({part,start:indices.length});
      };
      const scoped=(part,build)=>(...args)=>{
        const parent=activePart;
        mesh.section(part);
        build(...args);
        mesh.section(parent);
      };
      mesh.lamp=scoped("lantern",lamp);
      mesh.rope=scoped("rope",rope);
      // Roll one section around a vertical axis. Local X measures arc
      // length on the image plane, so the painting keeps its native aspect.
      mesh.bend=(radius,build)=>{
        const start=vertices.length,at=indices.length;
        build();
        const flat=vertices.splice(start);
        indices.length=at;
        function point(a,b,t){
          const mix=k=>flat[a+k]+t*(flat[b+k]-flat[a+k]);
          const angle=mix(0)/radius,s=sin(angle),c=cos(angle),r=radius-mix(1);
          const x=r*s,y=radius-r*c;
          const tangent=mix(3)*radius/r,normal=mix(4);
          const nx=tangent*c-normal*s,ny=tangent*s+normal*c,nz=mix(5);
          const len=hypot(nx,ny,nz)||1;
          vertices.push(x,y,mix(2),nx/len,ny/len,nz/len,mix(6),mix(7),
            flat[a+8],flat[a+9],flat[a+10],flat[a+11],flat[a+12]);
        }
        for(let i=0;i<flat.length;i+=52){
          let a=i,b=i+13,c=i+26,d=i+39;
          if(Math.abs(flat[d]-flat[a])>Math.abs(flat[b]-flat[a]))[a,b,c,d]=[b,c,d,a];
          const span=Math.max(Math.abs(flat[b]-flat[a]),Math.abs(flat[c]-flat[d]));
          // Even subdivisions put a vertex at each wide panel's centre.
          const steps=span<=16?1:2*Math.ceil(span/32);
          for(let j=0;j<steps;j++){
            const v=vertices.length/13;
            point(a,b,j/steps);point(a,b,(j+1)/steps);
            point(d,c,(j+1)/steps);point(d,c,j/steps);
            indices.push(v,v+1,v+2,v,v+2,v+3);
          }
        }
      };
      // Bake a fixture and its lamp anchors together once. Leave atlas UVs
      // and material sections intact, rotating normals without translation.
      mesh.place=({x,y,z=0,yaw=0,tilt=0,scale=1},build)=>{
        const start=vertices.length,firstLight=lights.length;
        build();
        const c=cos(yaw),s=sin(yaw),a=cos(tilt),b=sin(tilt);
        function transform(v,i,normal=false){
          const u=v[i],d=a*v[i+1]-b*v[i+2],h=b*v[i+1]+a*v[i+2];
          const k=normal?1:scale;
          v[i]=(normal?0:x)+k*(c*u-s*d);
          v[i+1]=(normal?0:y)+k*(s*u+c*d);
          v[i+2]=(normal?0:z)+k*h;
        }
        for(let i=start;i<vertices.length;i+=13){
          transform(vertices,i);
          transform(vertices,i+3,true);
        }
        for(let i=firstLight;i<lights.length;i++){
          transform(lights[i],0);
          lights[i][3]*=scale;
        }
      };
      mesh.section("statue");
      figurehead(mesh);
      const bowEnd=indices.length;
      mesh.section(null);
      const layout=room.moored?"moored":room.kind;
      furnishLounge(mesh,RISE,layout);
      mesh.section(null);
      const cabinEnd=indices.length;
      mesh.section("hull");
      shipHull(mesh,layout);
      mesh.section(null);
      const end=indices.length;
      shipSea(mesh,layout==="hub"?RISE:0);
      return {...finish(end,end,end),bowEnd,cabinEnd,sections};
    }
    buildInterior(room,mesh);
    const end=indices.length;
    if(room.kind!=="dm2")ocean(room.width,room.height);
    return finish(end,end,end);
  }
  // Triangulate the convex server hull. Keep the near parapet outside the
  // combat area even where the camera projects the top towards the player.
  const edge=hullPlanes.map(p=>[p.x,p.y,0]).reverse();
  edge.push(edge[0]);
  for(let i=1;i<edge.length;i++){
    const a=edge[i-1],b=edge[i],delta=sub(b,a);
    quad(a,b,[...DM_CENTER,0],[...DM_CENTER,0],0xffffff,tiles);
    const len=hypot(...delta),angle=Math.atan2(delta[1],delta[0]);
    const near=Math.max(0,-delta[0]/len);
    const loc=(t,r)=>add(add(add(a,delta,t),sq(angle-PI/2,r)),[0,1,0],near*42);
    if(near>0)quad(a,b,loc(1,2),loc(0,2),dark,granite);
    const wall=(t,r,z,w,d,h,c,m=granite,k=0)=>{
      const [x,y]=loc(t,r);block(x,y,z,w,d,h,c,m,angle,k);
    };
    wall(.5,21,-140,len+12,42,158,dark);
    wall(.5,22,16,len+8,44,4,brass,metal,1);
    wall(.5,43,-35,len+2,9,7,stone,granite,1.5);
    wall(.5,45,-39,len+2,7,4,iron,metal,.7);
    const bays=Math.max(1,Math.round(len/153));
    for(let j=0;j<bays*3;j++){
      const t=(j+.5)/(3*bays);
      wall(t,20,-25,len/(3*bays)-.8,43,38,0x46454e,granite,1.6);
      wall(t,21,18,len/(3*bays)-.8,46,9,stone,granite,1.6);
      wall(t,44,-77,len/(3*bays)-1,7,36,j%3?stone:dark,granite,1.5);
      wall(t,41,26,len/(3*bays)-1,1.6,1.5,brass,metal,.3);
    }
    for(let j=0;j<bays;j++){
      const [x,y]=loc(j/bays,21),lit=j%2===0;
      wall(j/bays,21,-110,43,46,154,0x383641,granite,2);
      wall(j/bays,21,0,48,50,12,stone,granite,1.5);
      wall(j/bays,21,39,45,47,5,brass,metal,1);
      wall(j/bays,21,44,48,50,7,stone,granite,1);
      wall(j/bays,21,51,39,41,2,brass,metal);
      wall(j/bays,21,53,35,37,2,iron,metal);
      wall(j/bays,-2,14,18,3,23,iron,metal,1);
      wall(j/bays,-2,37,42,3,2,gold,metal);
      wall(j/bays,21,5,50,53,2,brass,metal);
      column(...loc(j/bays,-4).slice(0,2),20,3,3,12,gold);
      wall(j/bays,44,-90,51,13,74,dark,granite,2);
      wall(j/bays,44,-20,53,15,7,brass,metal,1.6);
      if(lit)lamp(x,y,55,1.11);
      else{
        block(x,y,55,26,28,4,0x353544,granite,angle,1);
        block(x,y,59,12,12,2,brass,metal,angle+PI/4,.8);
        block(x,y,61,8,8,2,iron,metal,angle+PI/4,.6);
      }
      const start=loc(j/bays,21),end=loc((j+1)/bays,21);
      start[2]=end[2]=56;
      rope(start,end,17,3.6);
      rope(add(start,UP,1.6),add(end,UP,1.6),17,1.2,0xe6b46e);
      for(let f=4;f<=24;f++){
        const knot=t=>{
          const p=add(start,sub(end,start),t);
          p[2]+=4-68*t*(1-t);
          return p;
        };
        line(knot(f/28),add(knot((f+1)/28),UP,-7),1.15,0x6a4626);
      }
    }
  }

  // Below the parapet a landing drops by another five feet to the sea.
  pier([-227,538,0],[197,171,0],93,29,-48);
  pier([-590,746,0],[-228,746,0],101,23,-57);
  pier([336,28,0],[686,28,0],71,25,-67);
  pier([336,28,0],[336,-105,0],64,9,-67);
  pier([602,-19,0],[702,-51,0],55,8,-67);
  // A non-playable stair down the outer face, clear of the navigable hull.
  for(let i=0;i<13;i++){
    const x=-130+i*9,y=444-i*7.8,z=-46+i*5.7;
    block(x,y,z-15,68,12,15,0x575258,granite,.856,1);
    block(x,y,z,62,1.4,.75,0x907756,metal,.856);
    for(const s of sides)block(x+s*25,y+s*28,z-16,9,13,26,stone,granite,.856,1);
  }
  block(3,321,-56,70,72,80,0x39343a,granite,.856,2);
  block(3,321,24,76,76,5,stone,granite,.856,2);
  for(const s of sides){
    line([-130+s*25,444+s*28,-31],[-21+s*25,350+s*28,38],2.2,gold);
  }
  lamp(-16,292,29,.83);
  for(const [x,y,z] of [[151,178,-48],[133,200,-48],[623,44,-67],[-315,727,-57],[-342,728,-57]]){
    column(x,y,z,10,12,14,0x6c4230,timber,10);
    column(x,y,z+14,12,10,14,0x734931,timber,10);
    for(const h of [2,14,25])column(x,y,z+h,12,12,2,iron,metal,10);
    column(x,y,z+28,9,9,1,0x533627,timber,10);
  }
  pier([702,75,0],[702,-51,0],62,10,-67);
  for(const [x,y,z] of [[-185,455,-48],[63,235,-48],[-283,710,-57],[394,0,-67],[602,0,-67],[702,62,-67]]){
    column(x,y,z,5,4,84,0x593e32,timber);
    line([x-9,y,z+75],[x+38,y,z+75],3,gold);
    line([x+27,y,z+75],[x+27,y,z+62],1,brass);
    lamp(x+27,y,z+32,.67);
  }
  // Columnar basalt, interlocking inclined facets and weathered pennants
  // form the outer harbour. None of these vertices define gameplay walls.
  function reef(x,y,r,h,seed){
    const sample=(i,j)=>{
      const a=i*tau/9+seed;
      const scale=r*(1+.14*sin(i*7+seed)+.12*sin(i*19-j))*(1-.18*j);
      return [x+cos(a)*scale+h*j*.064,y+sin(a)*scale,
        -126+h*[0,.4,.88,1][j]+sin(i*17+seed)*r*.18];
    };
    for(let i=0;i<9;i++){
      const n=(i+1)%9;
      for(let j=0;j<3;j++){
        const a=sample(i,j),b=sample(n,j),c=sample(n,j+1),d=sample(i,j+1);
        quad(a,b,c,c,0x354153,basalt);quad(a,c,d,d,0x3c4656,basalt);
      }
      const top=[x+h*.24,y,h-124];
      quad(sample(i,3),sample(n,3),top,top,0x546577,basalt);
    }
  }
  for(const [x,y,size] of [[985,28,1],[1650,-23,1.3],[2650,21,1.55],
    [3040,158,1],[3450,1120,1.5],[3280,1980,1.12],[1330,2570,.74],
    [80,2570,.8],[-502,1070,1.1],[-400,1850,.94]]){
    for(let j=0;j<17;j++){
      const a=j*2.39,b=Math.sqrt(j);
      reef(x+cos(a)*b*37*size,y+sin(a)*b*20,13+61*size/(1+b*.63),
        73+size*(196-39*b+42*sin(112*j+x)),x+j);
    }
    const u=x-36,v=y+93*size;
    for(const d of sides)line([u+21*d,v,98],[u+18*d,v-35,123],1.3,brass);
    line([u-29,v,98],[u+29,v,98],2.7,gold);
    for(let i=0;i<8;i++){
      const a=u-22+i*5.5,b=a+5.5,tip=q=>[q,v+13,-1+Math.abs(q-u)*.74];
      quad([a,v,97],[b,v,97],tip(b),tip(a),i===0||i===7?brass:0x601c32,carpet);
    }
    line([u,v+8,28],[u,v+5,73],1.85,gold);
    line([u-9,v+6,64],[u+9,v+6,64],1.6,gold);
    for(const s of sides)line([u,v+8,28],[u+s*13,v+8,43],2,gold);
  }
  // A cut in the basalt shelves carries a stream from the vault roof.
  // Curve the lip out over the shelf and flare the water at the landing.
  for(const [x,y] of [[803,1],[1474,-53],[2432,-30],[3210,285]]){
    reef(x-49,y-29,52,256,x);
    reef(x+36,y-58,48,198,y);
    reef(x+20,y-25,30,133,y+17);
    for(let i=0;i<16;i++){
      const v=i/16,w=(i+1)/16;
      const at=(s,t)=>[x+s*(22+15*(1-t)**8+2*sin(12*t))+.8*sin(33*t+s),
        y+39*(1-t**6)+7*(1-t)+s*6,174*t-107];
      quad(at(-1,v),at(1,v),at(1,w),at(-1,w),0xffffff,cascade,[[0,v],[1,v],[1,w],[0,w]]);
    }
  }
  // A second shelf behind the falls, with a rock arch and a sheltered reach.
  for(const off of [0,824,1660]){
    for(let i=0;i<12;i++){
      const x=590+off+57*i;
      reef(x,-190+28*sin(i),45+19*cos(i*2),177+85*sin(i*3.1+.83*x),x);
    }
    for(let i=0;i<=14;i++){
      const a=i/14*PI,x=809+off+139*cos(a);
      const step=vertices.length;
      reef(x,-107+12*sin(i),36,124-40*sin(a),x);
      for(let k=step+2;k<vertices.length;k+=13)vertices[k]+=173*sin(a);
    }
    for(let i=0;i<7;i++){
      const u=591+off+35*i;
      reef(u,-4+12*cos(i*3),22,30+17*sin(i*2),u);
    }
  }
  // Moorings and a broken sea wall on the other three shores.
  for(const [x,y,angle,n] of [[-255,1280,1.57,22],[74,2177,.6,19],[807,2310,.04,28],
    [1671,2390,-.08,33],[2660,2370,-.62,24],[3255,1416,1.75,31],
    [3128,642,-1.92,23],[2000,53,.13,26],[1350,-28,.17,18]]){
    const a=[x,y,0],b=add(a,sq(angle,n*17));
    pier(a,b,87,n,-51);
    for(const f of [.12,.76]){
      const [u,v]=add(add(a,sub(b,a),f),sq(angle+PI/2,36));
      column(u,v,-124,8,6,118,0x684337,timber);
      lamp(u,v,-6,.76);
    }
  }
  for(const b of DM_TIMBER){
    const x=b.y+b.h/2,y=DM_H-b.x-b.w/2;
    block(x,y,0,b.h,b.w,8,brass,metal,0,1.6);
    lamp(x,y+21,8,1.12);
  }
  for(const b of [...DM_BASTIONS,...DM_HOOK_WALLS]){
    const {w,h}=b.local;
    function slab(offset,z,s,d,f,c,m=metal,bevel=1){
      block(b.cx+offset*b.cos,b.cy+offset*b.sin,z,s,d,f,c,m,b.angle,bevel);
    }
    slab(0,0,w+2,h+2,3,iron);
    slab(0,3,w,h,2,brass);
    for(const s of sides){
      const point=(u,v,z)=>[b.cx+u*b.cos-v*b.sin,b.cy+u*b.sin+v*b.cos,z];
      for(const z of [8,20])line(point(-w*.45,s*h*.5,z),point(w*.45,s*h*.5,z),1,brass);
      for(let j=1;j<=6;j++){
        const u=(j/7-.5)*w;
        tube(point(u,s*h*.47,14),point(u,s*(h*.5+1),14),2.3,1.6,gold,metal,6);
      }
      for(const t of sides){
        line(point(s*(w/2-18),t*6,28),point(s*23,t*6,28),1,brass);
        line(point(s*(w/2-20),0,28),point(s*(w/2-28),t*6,28),.93,gold);
      }
    }
    slab(0,4,w-2,h-2,19,dark,granite,2);
    slab(0,23,w,h,3,gold);
    slab(0,26,w-6,h-6,2,iron);
    for(const s of sides){
      slab(s*(w/2-9),2,17,h+3,28,brass,metal,2);
      slab(s*(w/2-9),30,11,h-2,3,stone);
    }
    for(const side of sides){
      const offset=side*(w/2-9);
      column(b.cx+offset*b.cos,b.cy+offset*b.sin,33,4,3,3,gold);
      const mid=[b.cx,b.cy,28];
      for(const sign of sides){
        line(add(mid,sq(b.angle,side*15)),add(mid,sq(b.angle+PI/2,sign*8)),1.3,gold);
      }
    }
    block(b.cx,b.cy,28,9,9,3,0x418191,metal,b.angle+PI/4,1);
    for(let i=-2;i<=2;i++)if(i)column(b.cx+i*25*b.cos,b.cy+i*25*b.sin,28,3,2,2,gold);
  }

  const {width,height,gap,stairs}=DM_LANDING;
  for(const {cx,cy} of DM_PLATFORMS){
    const rise=40,flat=cy+rise*RISE;
    block(cx,flat,0,width,height,rise-4,dark,granite,0,3);
    block(cx,flat,1,width+5,height+4,10,stone,granite,0,2);
    block(cx,flat,11,width+2,height+2,3,brass,metal,0,.8);
    for(const s of sides)for(let j=-2;j<=2;j++){
      block(cx+s*(width*.5),flat+j*height/5,15,7,height/5-1,17,0x393843,granite,0,1.6);
    }
    block(cx,flat,rise-5,width+2,height+2,5,brass,metal,0,1);
    block(cx,flat,rise,width,height,3,stone,granite,0,1);
    for(const [z,r,c,m] of [[43,108,brass,metal],[44,103,iron,metal],[45,86,gold,metal],[46,83,dark,granite]]){
      column(cx,flat,z,r,r,1.1,c,m,64);
    }
    column(cx,flat,47.3,21,21,.8,iron,metal,32);
    column(cx,flat,48.2,15,15,1,brass,metal,24);
    for(const r of [33,62,80,97]){
      const origin=[cx,flat,r<=62?47.4:46.5];
      for(let i=0;i<60;i++)line(add(origin,sq(tau*i/60,r)),add(origin,sq(tau*(i+1)/60,r)),.8,brass);
    }
    for(let i=0;i<48;i++){
      const a=i*tau/48,p=add([cx,flat,0],sq(a,94));
      block(p[0],p[1],45,i%6?6:14,i%6?2:4,1,gold,metal,a);
      if(i%6===0){
        const o=[cx,flat,48],b=add(o,sq(a,i%12?52:79));
        quad(o,add(o,sq(a-.57,25)),b,b,gold,metal);
        quad(o,b,add(o,sq(a+.57,25)),o,brass,metal);
      }
    }
    for(const s of sides){
      const u=cx+s*(width/2-18);
      block(u,flat,43,35,height,13,iron,granite,0,2);
      block(u,flat,56,31,height,3,brass,metal,0,1);
      block(u,flat,59,25,height,2,dark,granite);
      for(const t of sides){
        block(u+t*9,flat,61,1,height,1,gold,metal);
        for(const side of sides){
          line([u+t*10,flat,62],[u,flat+side*13,62],1.5,gold);
          line([u+t*10,flat+side*60,62],[u,flat+side*20,62],1,brass);
        }
      }
      block(u,flat,61,10,10,3,0x327489,metal,PI/4,1);
      for(const t of sides){
        const y=flat+t*(height/2-21);
        block(u,y,53,39,39,12,brass,metal,0,2);
        lamp(u,y,65,.82);
      }
      const n=10,run=(stairs-s*rise*RISE)/n;
      for(let i=0;i<n;i++){
        const y=cy+s*(height/2+stairs-(i+.5)*run),z=(i+1)*43/n;
        block(cx,y,0,gap,run+.15,z,stone,granite,0,1);
        for(const t of sides){
          block(cx+t*(gap/2+44)/2,y+s*run*.43,z-.53,gap/2-45,1.6,1.4,brass,metal,0,.32);
          block(cx+t*36,y,z+.56,1,run,.6,brass,metal);
        }
        block(cx,y,z,89,run,.55,0x50192c,carpet);
        block(cx,y,z+.55,4,4,.65,brass,metal,PI/4);
        for(const t of sides){
          block(cx+t*41,y,z+.55,1.8,run,.65,gold,metal);
          block(cx+t*(gap/2-6),y,z,12,run,8,brass,metal,0,.8);
        }
      }
      for(const t of sides){
        const x=cx+t*(gap/2-6),y=cy+s*(height/2+stairs-5);
        block(x,y,0,20,20,17,stone,granite,0,1.5);
        lamp(x,y,17,.47);
      }
    }
  }
  // Wick stands in the former gallery guard's footprint. The statue is a
  // separate depth-tested batch so it can fade away near fighters.
  const statueStart=indices.length;
  const sx=953,sy=728;
  for(const [z,r,s,h,c,m] of [
    [0,98,94,12,dark,granite],[12,92,88,10,stone,granite],
    [22,85,85,5,brass,metal],[27,81,75,7,stone,granite],
    [34,73,71,44,iron,granite],[78,75,80,7,brass,metal],
    [85,81,79,6,stone,granite],[91,74,73,3,brass,metal],[94,69,67,2,dark,granite]
  ])column(sx,sy,z,r,s,h,c,m);
  for(const side of sides){
    const x=sx+side*72;
    block(x,sy+48,13,24,24,66,dark,granite,0,2);
    block(x,sy+48,76,28,28,5,gold,metal,0,1);
    lamp(x,sy+48,81,.77);
    const chain=t=>[x+(sx-x)*t,sy+61+t*12,68-t*6-67*t*(1-t)];
    for(let i=0;i<11;i++){
      const p=chain(i/11),b=chain((i+1)/11);
      const above=[0,i%2?1.8:0,i%2?1:2.55];
      const mid=add(p,sub(b,p),.5);
      for(const sign of sides){
        line(p,add(mid,above,sign),.96,gold);
        line(add(mid,above,sign),b,.96,brass);
      }
    }
  }
  line([sx,sy+71,40],[sx,sy+71,72],2.7,gold);
  line([sx-11,sy+71,64],[sx+11,sy+71,64],2.4,gold);
  for(const s of sides)line([sx,sy+71,40],[sx+s*16,sy+71,49],2.4,gold);
  // Cast waves connect the spectral robe to the pedestal.
  for(let i=0;i<5;i++){
    const curl=t=>[sx+(52-t*32)*cos(t*3+i*1.26),sy+(47-t*30)*sin(t*3+i*1.26),95+26*t];
    for(let j=0;j<14;j++){
      tube(curl(j/14),curl((j+1)/14),5-j*.23,5-(j+1)*.23,0x236966,metal,7,false);
      line(add(curl(j/14),UP,4.7-j*.2),add(curl((j+1)/14),UP,4.5-j*.2),.9,brass);
    }
  }
  const pose=rigFor(wick.anchors,profiles.wick)({stride:0,gait:0,runWeight:0,walkX:0,walkY:0},1.54,1.83).pose;
  const first=vertices.length;
  let low=Infinity,high=-Infinity;
  for(const [id,part] of wick.parts.entries()){
    const data=new DataView(bytes(part.vertices).buffer),start=vertices.length/13;
    for(let i=0;i<data.byteLength;i+=24){
      const skin=(x,y,z,point)=>{
        const out=[0,0,0];
        for(let j=0;j<4;j++){
          const m=16*data.getUint8(i+14+j),w=data.getUint8(i+18+j)/255;
          if(!w)continue;
          for(let k=0;k<3;k++)out[k]+=w*(pose[m+k]*x+pose[m+4+k]*y+pose[m+8+k]*z+pose[m+12+k]*point);
        }
        const [u,v,h]=out,a=1.83;
        return [sin(a)*u-cos(a)*v,-cos(a)*u-sin(a)*v,h];
      };
      const p=skin(...[0,2,4].map(o=>data.getInt16(i+o,true)/16384),1);
      const n=norm(skin(...[6,7,8].map(o=>data.getInt8(i+o)/127),0));
      low=Math.min(low,p[2]);high=Math.max(high,p[2]);
      vertex(p,n,[10,12].map(o=>data.getUint16(i+o,true)/65535),[1,1,1],id?blade:bronze);
    }
    for(const j of new Uint16Array(bytes(part.indices).buffer))indices.push(start+j);
  }
  const scale=202/(high-low);
  for(let i=first;i<vertices.length;i+=13){
    vertices[i]=sx+vertices[i]*scale;
    vertices[i+1]=sy+vertices[i+1]*scale;
    vertices[i+2]=96+(vertices[i+2]-low)*scale;
  }
  const statueEnd=indices.length;

  // Cross sections of a carvel-built hull, tapering into the prow.
  motion=1;
  const ship=(x,y,z)=>[-213+.855*x+.519*y,171-.519*x+.855*y,z];
  const stations=[[-390,62,69],[-324,89,63],[-222,107,36],[-90,118,22],[26,112,20],
    [120,100,24],[210,79,34],[268,51,50],[324,8,83]];
  const plank=([x,y,z],s,v)=>ship(x*(.87+.13*v),s*y*(.53+.47*Math.sin(v*1.72)),-124+(124+z)*v);
  // The transom and the narrow stem close the hull at water level.
  for(const a of [stations[0],stations[stations.length-1]]){
    for(let i=0;i<13;i++){
      const c=plank(a,1,i/13),d=plank(a,-1,i/13);
      quad(c,d,plank(a,-1,(i+1)/13),plank(a,1,(i+1)/13),0x382925,timber);
      if(i%3===0)line(c,d,2,brass);
    }
    line(plank(a,-1,1),plank(a,1,1),4,gold);
  }
  for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i];
    quad(plank(a,-1,1),plank(b,-1,1),plank(b,1,1),plank(a,1,1),0x6a4836,timber);
    for(const s of sides){
      for(let j=0;j<13;j++){
        const f=j/13,k=(j+1)/13;
        const u=plank(a,s,k),v=plank(b,s,k);
        quad(plank(a,s,f),plank(b,s,f),v,u,j%3?0x3c2a26:0x49332b,timber);
        line(u,v,j===12?4:j===10||j===6?2:.8,j===12||j===10||j===6?brass:0x191824);
        if(j>4)line(plank(a,s,f),u,3,iron);
      }
      const u=plank(a,s,1),v=plank(b,s,1);
      line(add(u,UP,6),add(v,UP,6),2,brass);
      line(add(u,UP,-8),add(v,UP,-8),2.6,iron);
      line(add(u,UP,20),add(v,UP,20),2,gold);
      for(let j=0;j<4;j++){
        const p=add(u,sub(v,u),j/4);
        line(p,add(p,UP,20),j===0?4:2,brass);
        if(j===0&&i%3===1)lamp(...add(p,UP,19),.67);
        if(j===0){
          line(add(p,UP,15),add(p,UP,22),5,brass);
          const f=plank(a,s,.54);
          line(f,p,2.4,brass);
        }
        if(i<=4||j%2){
          const c=add(plank(a,s,.77),sub(plank(b,s,.77),plank(a,s,.77)),(j+.5)/4);
          const f=norm(sub(v,u)),o=add(c,[.519,.855,0],4*s);
          const corner=(x,h)=>add(add(o,f,x),UP,h);
          quad(corner(-8,-10),corner(8,-10),corner(8,7),corner(-8,7),i<=4?0xffab45:0x15151c,i<=4?glass:metal);
          if(i<=4){
            for(const sign of sides)line(corner(8*sign,-9),corner(8*sign,7),1.45,brass);
            line(corner(-9,-10),corner(9,-10),1.65,gold);
            for(const sign of sides)line(corner(9*sign,7),corner(0,11),1.75,brass);
          }
          for(const j of [-7,0,7])line(corner(j,-8),corner(j,7),1.2,iron);
          for(const j of [-8,0,7])line(corner(-7,j),corner(7,j),1.1,iron);
        }
      }
    }
  }
  // Raised sterncastle, quarterdeck rail, companion steps and capstan.
  {
    const deck=(u,v,h,w,d,k,c,m=timber)=>block(...ship(u,v,h),w,d,k,c,m,-.546,1);
    for(let j=0;j<12;j++)deck(-352+j*9,0,67,8.5,122,6,0x6a4830);
    for(let j=0;j<7;j++)deck(-248+8*j,0,33,8,43,35-j*5,0x795138);
    for(const v of [-59,59]){
      for(let i=0;i<6;i++)line(ship(-352+i*19,v,64),ship(-352+i*19,v,91),2.4,iron);
      for(const h of [80,91])line(ship(-352,v,h),ship(-257,v,h),1.6,gold);
      lamp(...ship(-348,v,91),.78);
    }
    for(const x of [25,155]){
      deck(x,0,32,55,60,8,0x291e1a);
      for(let i=-3;i<=3;i++)deck(x,i*8,40,52,2,2,0x93633b);
      for(const v of [-23,-8,8,23])deck(x+v,0,40,2,56,2,0x7d5030);
    }
    for(let j=0;j<4;j++)tube(ship(215,0,37+j*7),ship(215,0,44+j*7),j%2?9:17,14,j%2?iron:brass);
  }
  for(const y of [-65,65]){
    for(const x of [-258,-73,-36,23,56]){
      const [u,v,z]=ship(x,y,x<-250?47:23);
      block(u,v,z,22,18,17,0x563526,timber,-.546,1.5);
      line(ship(x,y,z+15),ship(x,y*1.52,z+18),5,iron);
      line(ship(x,y*1.5,z+18),ship(x,y*1.57,z+18),5.5,brass);
    }
  }
  // Raised brass scrollwork at the bow, and lashing points down the gunwales.
  for(const s of sides){
    const prow=(x,z)=>ship(x,s*(10+.78*(324-x)),z);
    for(let i=0;i<32;i++){
      const curl=t=>prow(302+(29-20*t)*cos(8*t),46+(33-23*t)*sin(8*t));
      line(curl(i/32),curl((i+1)/32),3.1-i*.044,gold);
    }
    for(const i of [1,2,3,4,5,6]){
      const a=plank(stations[i],s,.95);
      line(add(a,UP,2),add(a,UP,-40),3,brass);
      for(const d of [0,20,40]){
        const v=add(a,UP,-d);
        line(v,add(v,[.519,.855,0],5*s),2.65,gold);
      }
    }
  }
  line(ship(245,0,24),ship(435,0,152),6,brass);
  rope(ship(324,0,38),ship(422,0,144),13,2);
  rope(ship(395,0,130),ship(141,0,397),22,1.9);
  for(const x of [-172,98]){
    const anchor=(d,y,h)=>ship(x+d,y,h);
    tube(anchor(0,0,12),anchor(0,0,435),13,7,0x56362a,timber,10);
    for(const h of [44,63,106,210,310])tube(anchor(0,0,h),anchor(0,0,h+6),14,14,brass);
    for(const s of sides){
      for(let j=-2;j<=2;j++)line(anchor(0,0,320),anchor(26*j,97*s,32),1.45,0x594432);
      line(anchor(0,0,417),anchor(s*153,0,42),1.8,brass);
    }
    for(const side of sides){
      const top=anchor(0,0,275),foot=anchor(0,94*side,26);
      for(let i=1;i<17;i++){
        const p=add(foot,sub(top,foot),i/17);
        line(add(p,[.855,-.519,0],-51*(1-i/18)),add(p,[.855,-.519,0],51*(1-i/18)),.95,0x443329);
      }
    }
    const sail=(u,v)=>anchor((u-.5)*208+30*sin(PI*v),15+42*sin(PI*v)*sin(.28+2.6*u),
      76+v*263+22*(1-v)*sin(PI*u)+(1-v)**6*(6*sin(68*u)+8*sin(41*u)));
    line(sail(-.06,1),sail(1.06,1),5,brass);
    for(const s of sides){
      const yard=sail(.5+s*.56,1);
      line(yard,anchor(0,0,427),1.45,0x714833);
      line(yard,anchor(s*58,-89,28),1.2,0x644128);
      line(sail(.5+s*.5,0),anchor(s*49,92,32),1.4,0x624333);
    }
    motion=2;
    for(let i=0;i<32;i++)for(let j=0;j<18;j++){
      if(j===0&&(i===6||i===23))continue;
      const u=i/32,v=j/18,p=(i+1)/32,q=(j+1)/18;
      quad(sail(u,v),sail(p,v),sail(p,q),sail(u,q),0x842034,cloth,[[u,v],[p,v],[p,q],[u,q]]);
    }
    motion=1;
  }
  rope(ship(214,70,25),[65,235,-14],53,2.1);
  rope(ship(-126,104,28),[-228,701,-37],79,1.7);
  rope(ship(-294,95,58),[-214,539,-23],57,2.2);
  motion=0;
  // Partly submerged rocks along the outside edge of the pier.
  for(let j=0;j<3;j++){
    const x=-234+23*j,y=566-124*j;
    for(let i=0;i<5;i++){
      const a=i*2.83,r=i===0?32:11+4*(i%3);
      const foot=[x+sin(a)*i*9,y+cos(a)*i*7,-116];
      const peak=add(foot,[sin(a)*8,cos(a)*6,r*1.31]);
      tube(foot,peak,r,r*.49,0x364554,granite,7);
      tube(peak,add(peak,[-6,0,r*.31]),r*.49,0,0x4d5760,granite,7);
    }
  }
  // Cargo can break. Keep it out of the baked shadow atlas and use the
  // server's cargo index for the instance visibility mask in the vertex pass.
  const oceanStart=indices.length;
  for(const {x,y,w,h,cargo} of CARGO){
    const u=x+w/2,v=y+h/2;
    motion=3+cargo;
    block(u+4,v+5,.1,w-4,h-6,.5,0x15141d,granite);
    block(u,v+8,0,w-6,h-14,19,0x62412d,timber,0,2);
    block(u,v+8,19,w-4,h-12,3,brass,metal,0,1.2);
    block(u,v+8,22,w-10,h-18,2,0x805a36,timber);
    for(const s of sides){
      block(u+s*19,v+8,0,5,h-10,25,iron,metal,0,1);
      for(const d of sides)column(u+s*19,v+8+d*16,25,2.7,2,1.2,gold);
    }
  }
  motion=0;
  ocean(room.width,room.height);
  return finish(statueStart,statueEnd,oceanStart);
}

function bytes(source){
  const s=atob(source),a=new Uint8Array(s.length);
  for(let i=0;i<a.length;i++)a[i]=s.charCodeAt(i);
  return a;
}

// The art on each relief is sampled from the same world coordinates as
// the floor. Keep the top registered over the collider while adding thickness.
function buildInterior(room,mesh){
  const {quad,block,lamp,column,line}=mesh;
  const {kind,width,height}=room;
  const rect=(x,y,w,h,z)=>{
    const at=(u,v)=>[u,v+z*RISE,z];
    const points=[at(x,y),at(x+w,y),at(x+w,y+h),at(x,y+h)];
    const uv=points.map(([u,v])=>[(u-room.x)/width,(v-z*RISE-room.y)/height]);
    quad(...points,0xffffff,10,uv);
  };
  function relief(x,y,w,h,z){
    block(x+w/2,y+h/2+z*RISE,0,w,h,z-1,0x382730,timber,0,1.3);
    block(x+w/2,y+h/2+z*RISE,z-2,w+1,h+1,1.9,brass,metal,0,.7);
    rect(x,y,w,h,z);
  }
  // Bind the illustrated crest to a solid rail with wraparound footings.
  // Everything stays within the footprint of the existing collision box.
  function fittings(x,y,w,h,z,lamps=false){
    const across=w>h;
    const half=Math.max(w,h)/2,b=Math.min(w,h);
    const cx=x+w/2,cy=y+h/2+z*RISE;
    for(const dir of sides){
      const offset=dir*(half-9);
      const u=cx+(across?offset:0),v=cy+(across?0:offset);
      block(u,v,0,across?18:b,across?b:18,z+3,iron,metal,0,2);
      block(u,v,z+2,across?16:b,across?b:16,3,brass,metal,0,1.3);
      block(u,v,z+5,across?12:b-4,across?b-4:12,2,iron,metal,0,.8);
      for(const sign of sides){
        const d=sign*(b*.5-5);
        column(u+(across?0:d),v+(across?d:0),z+7,2,1.45,1.3,gold);
      }
      if(lamps&&dir<0)lamp(u,v,z+7,.56);
      const d=dir*(b*.5-2);
      const at=s=>[cx+(across?s:d),cy+(across?d:s),z+.7];
      line(at(16-half),at(half-16),1,brass);
    }
  }
  rect(room.x,room.y,width,height,0);
  if(kind==="dm2"){
    for(const a of hall.walls){relief(...a,35);fittings(...a,35)}
    // Leather rolls above the tufted seats. The buttons and seams
    // are laid out in sofa space, including the two facing the Kraken.
    for(const [x,y,w,h] of hall.sofas){
      relief(x,y,w,h,27);
      const cx=x+w/2,cy=y+h/2;
      const sign=w>h?Math.sign(cy-hall.height/2):Math.sign(cx-hall.width/2);
      const at=(u,v,z)=>[cx+(w>h?u:v*sign),cy+(w>h?v*sign:u)+z*RISE,z];
      const half=Math.max(w,h)/2-15;
      const point=(u,a)=>at(u,36+13*Math.cos(a),30+10*Math.sin(a));
      for(let j=0;j<7;j++){
        const a=j*tau/14,b=(j+1)*tau/14;
        quad(point(-half,a),point(half,a),point(half,b),point(-half,b),0x115158,21);
      }
      for(const d of sides){
        line(point(-half,d>0?.27:2.87),point(half,d>0?.27:2.87),1,brass);
        const [u,v]=at(d*half,36,32);
        column(u,v,27,13,12,10,iron);
        column(u,v,37,12,10,3,gold);
        column(u,v,40,9,8,2,brass);
        for(let i=1;i<=5;i++)column(...point(i*23*d,Math.PI/2),1.9,1.3,1,gold);
      }
    }
    for(const [x,y,w,h] of hall.tables){
      relief(x,y,w,h,32);
      for(const s of sides)for(const d of sides){
        const u=x+w/2+s*(w/2-13),v=y+h/2+d*(h/2-13)+32*RISE;
        block(u,v,32,28,12,4,brass,metal,-s*d*.78,1);
        column(u,v,36,3.8,3,2,gold);
      }
    }
    for(const x of [15,hall.width-15]){
      for(let y=120;y<hall.height-100;y+=297){
        block(x,y,0,38,38,38,iron,metal,0,2);
        lamp(x,y,38,.85);
      }
    }
    for(const [x,y,w,h] of hall.walls){
      line([x+5,y+h+23,4],[x+w-5,y+h+23,4],1.5,brass);
    }
    return;
  }
  for(const b of terrain(kind)){
    if(b.kind==="channel"){
      const {x,y,w,h}=b;
      // The water is recessed visually by the raised inner lip. Unlike
      // the outer ocean, the four corners stay pinned to the channel.
      const pt=(i,j)=>[x+i*w,y+j*h+RISE,1];
      quad(pt(0,0),pt(1,0),pt(1,1),pt(0,1),0xffffff,20,[[0,0],[1,0],[1,1],[0,1]]);
      for(const d of sides){
        const u=x+w/2+d*(w-6)/2,v=y+h/2+d*(h-6)/2;
        block(u,y+h/2,1,7,h,7,0x563323,timber,0,1.3);
        block(x+w/2,v,1,w,7,7,0x563323,timber,0,1.3);
        line([u,y,8],[u,y+h,8],1.6,gold);
        line([x,v,8],[x+w,v,8],1.6,gold);
        for(const sign of sides){
          const p=x+w/2+sign*(w-9)/2;
          column(p,v,1,8,8,9,iron);
          column(p,v,10,8,6,3,gold);
          if(sign===d)lamp(p,v,13,.44);
        }
      }
    }else{
      relief(b.x,b.y,b.w,b.h,25);
      if(Math.min(b.w,b.h)>=18&&Math.min(b.w,b.h)<=58&&Math.max(b.w,b.h)>80)
        fittings(b.x,b.y,b.w,b.h,25,b.w>148);
    }
  }
  if(!wideDeck(kind))for(const b of PLATEAUS){
    relief(b.x,b.y,b.w,b.h,22);
    for(const s of sides)for(const d of sides){
      const x=b.x+b.w/2+s*(b.w/2-19),y=b.y+b.h/2+d*65+22*RISE;
      column(x,y,22,12,10,8,iron);column(x,y,30,11,12,3,brass);
      if(d===s)lamp(x,y,33,.52);
    }
  }
}
