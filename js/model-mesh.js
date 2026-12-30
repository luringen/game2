import {makeBloodPass} from "./blood-pass.js";
import {portalFrames,portalPass} from "./model-portal.js";
import {link} from "./captain-pass.js";
import {miterWalls} from "./model-amethyst.js";

import {surface as mat,fragment as fs,maxLights,uploadMaterials,wreck,fountain,grotto,campCorner} from "./model-materials.js";

// Orthographic WebGL2 terrain. World Y increases south. Positive Z
// projects north by the same amount before the existing camera pitch transform.
const vs=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 shade;
layout(location=3) in vec3 surface;
uniform vec4 view;
uniform float unit,clock;
uniform vec2 chart;
out vec2 light;
out vec3 world;
out vec2 uv;
flat out int kind;
void main(){
  world=position;uv=surface.xy;kind=int(surface.z);
  // Detached crystals only. The wall mesh stays on one fixed Z plane.
  if(kind==${mat.shard})world.z+=unit*.78*sin(clock*1.72+world.y/unit);
  vec2 p=vec2(world.x,world.y-world.z);
  // Offset only the seaward rocks: their bases dip 28 units below the
  // terrace, so the floor would hard-clip the bottom of their silhouette.
  float depth=world.y+world.z;
  if((kind==${mat.reef}||kind==${mat.crag})&&abs(position.y-chart.x)<chart.y*401.)depth+=unit*57.;
  gl_Position=vec4((p-view.xy)*view.zw+vec2(-1.,1.),-depth/12000.,1.);
  float key=max(0.,dot(normal,normalize(vec3(-.43,-.65,.79))));
  float fill=max(0.,dot(normal,normalize(vec3(.64,.16,.46))));
  light=vec2(shade.x*(.125+.596*key+.187*fill),shade.y);
}`;

const at=([x,y],z)=>[x,y,z];
const mix=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
const circle=([x,y],r,n=48,phase=0)=>Array.from({length:n},(_,i)=>{
  const a=phase+Math.PI*2*i/n;return [x+r*Math.cos(a),y+r*Math.sin(a)];
});
function rect(x,y,u,v,w){
  const n=w/2/Math.hypot(u-x,v-y),dx=(y-v)*n,dy=(u-x)*n;
  return [[x-dx,y-dy],[u-dx,v-dy],[u+dx,v+dy],[x+dx,y+dy]];
}
function chamfer(x,y,w,b){
  const r=w/2,s=r-b;
  return [[-r,-s],[-s,-r],[s,-r],[r,-s],[r,s],[s,r],[-s,r],[-r,s]].map(([u,v])=>[x+u,y+v]);
}

// Split the outline, holes and stair cuts at every vertex row. This also handles
// concave shorelines and shared edges without a depth bias on the floor.
function slabs(rings,emit){
  const rows=new Set(),edges=[];
  for(const poly of rings){
    let [a,b]=poly.at(-1);
    for(const [x,y] of poly){
      rows.add(y);
      if(y!==b)edges.push([a,b,x,y]);
      a=x;b=y;
    }
  }
  let y0;
  for(const y1 of [...rows].sort((a,b)=>a-b)){
    if(y0!==undefined){
      const cross=[];
      for(const [x,y,u,v] of edges){
        if(Math.min(y,v)>y0||Math.max(y,v)<y1)continue;
        const s=(u-x)/(v-y);
        cross.push([x+s*(y0-y),x+s*(y1-y)]);
      }
      cross.sort(([a,b],[c,d])=>a+b-c-d);
      for(let j=1;j<cross.length;j+=2){
        const [l,b]=cross[j-1],[r,d]=cross[j];
        if(r+d-l-b>.0001)emit([[l,y0],[r,y0],[d,y1],[b,y1]]);
      }
    }
    y0=y1;
  }
}

export function terrainMesh(layout){
  const {model:m,runes,collision}=layout[7],boundary=collision[0].boundary;
  const k=m.k,solid=[],shadow=[],arena=m.planes.at(-1),depth=arena[3];
  const materials=[],lamps=[],mid=layout[2]/2;
  let surface=mat.floor;
  function tri(p,q,r,tone=1,opacity=null,coords=null){
    const [a,b,c]=q.map((v,i)=>v-p[i]),[d,e,f]=r.map((v,i)=>v-p[i]);
    let x=b*f-c*e,y=c*d-a*f,z=a*e-b*d;
    const length=Math.hypot(x,y,z);
    if(length<.00001)return;
    const s=1/length;
    x*=s;y*=s;z*=s;
    const data=opacity?shadow:solid;
    for(let i=0;i<3;i++){
      data.push(...[p,q,r][i],x,y,z,tone[i]??tone,opacity?opacity[i]:1);
      if(!opacity)materials.push(coords?.[i][0]??0,coords?.[i][1]??0,surface);
    }
  }
  const quad=(p,q,r,s,t=1)=>{tri(p,q,r,t);tri(p,r,s,t)};
  function face(p,q,r,s,kind,tone=1){
    const was=surface;surface=kind;
    tri(p,q,r,tone,null,[[0,0],[1,0],[1,1]]);
    tri(p,r,s,tone,null,[[0,0],[1,1],[0,1]]);
    surface=was;
  }
  function prop(x,y,z,width,height,kind){
    face([x-width/2,y,z+height],[x+width/2,y,z+height],
      [x+width/2,y,z],[x-width/2,y,z],kind);
  }
  // Generate only visual layers. Use the actual shoreline for the breakers
  // and place the rock roots seaward, outside the collision polygon.
  function coast(edge,bottom){
    const z=bottom-k*10;
    const d=mid*3;
    surface=mat.ocean;
    // Leave the interior empty to avoid shading the ocean below the arena.
    const fill=(x,y,r,b)=>quad(...[[x,y],[r,y],[r,b],[x,b]].map(([u,v])=>[mid+u,mid+v+z,z]));
    const sx=mid*.73,sy=mid*.59;
    fill(-d,-d,d,-sy);fill(-d,sy,d,d);
    fill(-d,-sy,-sx,sy);fill(sx,-sy,d,sy);
    let seed=4721,step=0;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const normals=edge.map(([x,y],i)=>{
      const [a,b]=edge.at(i-1),[u,v]=edge[(i+1)%edge.length];
      const length=Math.hypot(u-a,v-b);
      return [(b-v)/length,(u-a)/length];
    });
    function out(i,f){
      const [x,y]=edge[i],[a,b]=normals[i];
      return [x+a*f*k,y+b*f*k,z+1];
    }
    for(let i=0;i<edge.length;i++){
      const j=(i+1)%edge.length,a=edge[i],b=edge[j];
      const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      face(out(i,-36),out(j,-36),out(j,66),out(i,66),mat.surf);
      for(;step<length;step+=k*(25+random()*17)){
        const t=step/length,[u,v]=mix(a,b,t),[nx,ny]=mix(normals[i],normals[j],t);
        const dx=Math.abs(u-mid)/k,dy=(v-mid)/m.sy;
        if(dx>265&&dx<492&&(dy< -455||dy>415))continue;
        const x=u+nx*28*k,y=v+ny*25*k-(dy< -445?26*k:0);
        const w=k*(50+random()*49),flip=random()<.5?1:-1;
        const h=w*(.69+.29*random());
        const south=dy>410;
        // Draw the same random samples even where a landmark replaces
        // the reef. All other stretches of coast keep their exact planting.
        const rock=random()<.58?mat.reef:mat.crag,fern=random()<.45;
        const crown=south&&(random()<.45?mat.reef:mat.crag),flower=random()<.32;
        if(u>mid&&((dx>492&&dy>343)||(dx>555&&dy< -295&&dy> -386)))continue;
        if(u>mid&&dx>454&&dy>498)continue;
        if(u<mid&&(v<mid||(dx>505&&dy>258&&dy<421)))continue;
        if(u>mid&&dx>535&&dy>164&&dy<310)continue;
        prop(x,y+(south?49:25)*k,-k*28,w*flip,h,rock);
        if(fern)prop(x+nx*k*7,y+(south?29:9)*k,-k*4,w*.71*flip,w*.60,mat.fern);
        if(crown)prop(x,y+k*39,-k*5,-flip*w*.82,w*.77,crown);
        if(flower)prop(x+nx*k*8,y+k*43,-k*9,w*.72,w*.48,mat.flowers);
      }
      step-=length;
    }
    // Project the waterline in chart space. Recess each foot into
    // the cliff so the exposed rock stays behind the playable deck.
    function strand(kind,x,y,width,height,sink){
      prop(mid+x*k,mid+y*m.sy-sink*k,-sink*k,width*k,height*k,kind);
    }
    // Broad slate shelves follow the north and west shores of the garden.
    // Survey coordinates mark the centre of each waterline. Negative
    // widths turn a ledge over to follow a bend in the shoreline.
    const {fernBank:fern,flatBank:flat,lilyBank:lily}=mat;
    for(const [kind,col,row,w] of [
      [flat,150,79,142],[fern,236,99,102],[lily,323,85,-135],
      [fern,393,128,112],[flat,465,153,129],[lily,543,157,-116],[flat,600,150,82],
      [fern,89,143,109],[lily,60,205,119],[flat,48,249,121],
      [fern,36,322,114],[flat,-10,362,116],[flat,11,458,76],[flat,-4,492,95],
      [lily,-3,546,105],[fern,43,605,104],[flat,50,614,96]
    ]){
      const h=Math.abs(w)*(kind===fern?1.05:kind===lily?.84:.68);
      strand(kind,col-642,row-606.5,w,h,row<160?22:14);
    }
    strand(mat.spring,fountain.x,fountain.y,fountain.width,fountain.height,2);
    // Bridge the two bends behind the falls, leaving the gallery visible.
    strand(mat.bloomLedge,636,231,102,90,27);
    strand(mat.bloomLedge,635,318,103,91,23);
    strand(mat.geode,grotto.x,grotto.y,grotto.width,grotto.height,3);
    strand(mat.snowLedge,588,-300,125,106,0);
    strand(mat.mooring,616,-261,142,62,0);
    strand(mat.anchorWreck,-570,439,91,178,0);
    strand(mat.bloomLedge,582,458,136,119,10);
    strand(mat.dragon,wreck.x,wreck.y,wreck.width,wreck.height,13);
    // Pitch the lowest ledge back into the water. Its foamy toe must
    // sit behind the landing even when the deck height is adjusted.
    const zDeck=-m.settings.lower*m.settings.scale/100;
    const toe=mid+572*m.sy,land=mid+469*k,sea=mid+594*k;
    const lip=zDeck+10*k,bed=zDeck-16*k;
    face([sea,toe-100*k+lip,lip],[land,toe-100*k+lip,lip],
         [land,toe+bed,bed],[sea,toe+bed,bed],mat.bloomLedge);
  }
  function terrace(ring,z,t){
    const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);
    const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
    const h=(Math.max(...ys)-Math.min(...ys))*.73;
    const st=([x,y])=>[.5+(x-cx)/(h*2.35),.5+(y-cy)/h];
    slabs([ring],poly=>{
      const uv=poly.map(st);
      surface=mat.terrace;
      const [a,b,c,d]=poly.map(p=>at(p,z));
      tri(a,b,c,t,null,uv);tri(a,c,d,t,null,[uv[0],uv[2],uv[3]]);
    });
    surface=mat.floor;
  }
  function belt(lo,hi,bottom=1,top=bottom){
    for(let i=0;i<lo.length;i++){
      const j=(i+1)%lo.length;
      tri(lo[i],lo[j],hi[j],[bottom,bottom,top]);
      tri(lo[i],hi[j],hi[i],[bottom,top,top]);
    }
  }
  // Soft contact falloff around the true footprints. Draw after the opaque
  // pass with depth writes disabled, so the penumbra never paints over walls.
  function occlusion(poly,z,w=k*13,strength=.51){
    const rim=poly.map(([x,y],i)=>{
      const [a,b]=poly[(i+1)%poly.length],[c,d]=poly.at(i-1);
      const n=w/Math.hypot(a-c,b-d);
      return [x+(b-d)*n+w*.18,y+(c-a)*n+w*.31];
    });
    let last=poly,alpha=strength;
    for(const [t,next] of [[.28,strength*.46],[1,0]]){
      const edge=poly.map((p,i)=>mix(p,rim[i],t));
      for(let i=0;i<poly.length;i++){
        const j=(i+1)%poly.length;
        const [a,b,c,d]=[last[i],last[j],edge[j],edge[i]].map(p=>at(p,z+.12));
        tri(a,b,c,0,[alpha,alpha,next]);tri(a,c,d,0,[alpha,next,next]);
      }
      last=edge;alpha=next;
    }
  }
  function block(poly,z,h,bevel=k*.94,t=1,style=mat.plain){
    const post=poly.length===8,rail=poly.length===4;
    const start=materials.length;
    const lo=poly.map(p=>at(p,z)),upper=poly.map(p=>at(p,z+h-bevel));
    const top=poly.map(([x,y],i)=>{
      const [a,b]=poly[(i+1)%poly.length],[c,d]=poly.at(i-1);
      const n=1/Math.hypot(a-c,b-d);
      return [x-(b-d)*n*bevel,y+(a-c)*n*bevel,z+h];
    });
    for(let i=0;i<lo.length;i++){
      const j=(i+1)%lo.length;
      const front=lo[i][0]>lo[j][0];
      const kind=post?(i%2?(front?style:mat.post):mat.brass):rail&&i%2===0?style:mat.plain;
      const s=front?1:0;
      surface=kind;
      tri(lo[i],lo[j],upper[j],[.39*t,.39*t,1.05*t],null,[[s,1],[1-s,1],[1-s,0]]);
      tri(lo[i],upper[j],upper[i],[.39*t,1.05*t,1.05*t],null,[[s,1],[1-s,0],[s,0]]);
    }
    surface=mat.brass;
    belt(upper,top,1.28*t);
    if(rail)face(...top,mat.rail,t*1.1);
    else{
      surface=post?mat.cap:mat.grey;
      const xs=top.map(p=>p[0]),ys=top.map(p=>p[1]),left=Math.min(...xs),north=Math.min(...ys);
      const w=Math.max(...xs)-left,d=Math.max(...ys)-north;
      const uv=top.map(([x,y])=>[(x-left)/w,(y-north)/d]);
      for(let i=2;i<top.length;i++)tri(top[0],top[i-1],top[i],t*1.1,null,[uv[0],uv[i-1],uv[i]]);
    }
    if(style===mat.grey){
      for(let i=start+2;i<materials.length;i+=3)materials[i]=style;
    }
    surface=mat.floor;
    if(style===mat.grey){
      // Painted silhouettes expose parts of the old square footprints.
      // Soften the contact all the way through to the wall's centre.
      const centre=at(mix(poly[0],poly[poly.length/2],.5),z+.12);
      for(let i=0;i<poly.length;i++)tri(centre,at(poly[i],z+.12),at(poly.at(i-1),z+.12),0,[.48,.21,.21]);
      occlusion(poly,z,k*11,.21);
    }else occlusion(poly,z);
  }
  const cuts=[boundary],inner=[arena[0]];
  for(const [poly,a,b,c] of m.planes.slice(0,-1)){
    if(a)inner.push(poly);
    else cuts.push(poly);
    if(!a&&!b){
      terrace(poly,c,c>0?1.12:1.04);
      if(c>0){
        // Raised platforms rest on the island, with a sheer face at the door.
        const ring=poly[0][0]>layout[2]/2?[...poly].reverse():poly;
        surface=mat.skirt;
        belt(ring.map(p=>at(p,0)),ring.map(p=>at(p,c)),.42,.97);
        surface=mat.floor;
      }
      continue;
    }
    const [p,q,r,s]=poly;
    const h=([x,y])=>a*x+b*y+c;
    const n=Math.max(10,Math.ceil(Math.abs(h(q)-h(p))/(2.65*k)));
    const step=(h(q)-h(p))/n;
    for(let i=0;i<n;i++){
      const l=i/n,u=(i+1)/n,z=h(p)+(i+.5)*step;
      const A=mix(p,q,l),B=mix(p,q,u),C=mix(s,r,u),D=mix(s,r,l);
      const points=(a<0||b>0?[A,B,C,D]:[D,C,B,A]).map(t=>at(t,z));
      // Gradient under the nosing of each tread.
      const [v0,v1,v2,v3]=points;
      surface=mat.tread;
      tri(v0,v1,v2,[.68,1.24,1.24],null,[[0,0],[0,1],[1,1]]);
      tri(v0,v2,v3,[.68,1.24,.68],null,[[0,0],[1,1],[1,0]]);
      surface=mat.brass;
      face(at(B,z),at(C,z),at(C,z+(i===n-1?.5:1)*step),at(B,z+(i===n-1?.5:1)*step),mat.plain,.72);
      if(!i)quad(at(A,h(p)),at(D,h(p)),at(D,z),at(A,z),.7);
    }
    for(const [start,end] of [[p,q],[s,r]]){
      const rail=rect(...start,...end,k*5.2);
      const lip=rail.map(t=>at(t,h(t)+k*5));
      const base=rail.map(t=>at(t,Math.min(h(p),h(q))-k*5));
      surface=mat.brass;
      belt(base,lip,.55,1);
      if(b&&p[0]<mid&&s[0]>mid){
        // Frame the portal-facing stairs in the same timber and brass as
        // the adjacent walls. Keep both caps within the solid cheek.
        face(...lip,mat.rail);
        const inset=k*2.6/Math.abs(end[1]-start[1]);
        for(const t of [inset,1-inset]){
          const foot=mix(start,end,t);
          block(chamfer(...foot,k*5.2,k*.52),h(foot)-k*3,k*12,k*.35,1,mat.post);
        }
      }else quad(...lip,1.24);
    }
    surface=mat.floor;
  }
  slabs([...cuts,arena[0]],p=>quad(...p.map(v=>at(v,0))));
  surface=mat.arena;
  slabs(inner,p=>quad(...p.map(v=>at(v,depth)),.83));
  // Continuous stone skirt below the lowest terrace. Match its top to each
  // exposed shoreline edge, including the two lower stair runs.
  const skirt=[...boundary].reverse();
  function coastHeight([x,y]){
    for(const [poly,a,b,c] of m.planes){
      if(poly.some(p=>Math.hypot(x-p[0],y-p[1])<.01))return a*x+b*y+c;
    }
    return 0;
  }
  const bottom=Math.min(...m.planes.map(([p,a,b,c])=>a||b?0:c))-k*20;
  coast(boundary,bottom);
  surface=mat.skirt;
  belt(skirt.map(p=>at(p,bottom)),skirt.map(p=>at(p,coastHeight(p))),.28,.82);
  // Mitre the narrow rail caps where two terrace sections meet. Their
  // centre lines and the movement boundaries stay at the surveyed positions.
  const joints=new Map();
  function join(x,y,z,a,b){
    const id=[x,y,z].join();
    const prev=joints.get(id);
    if(!prev){joints.set(id,[a,b]);return}
    const [[p,q]]=prev;
    const dx=(p-x)+(a[0]-x),dy=(q-y)+(a[1]-y);
    const div=(p-x)*dx+(q-y)*dy;
    if(div<.001)return;
    const t=((p-x)**2+(q-y)**2)/div;
    prev[0][0]=a[0]=x+dx*t;prev[0][1]=a[1]=y+dy*t;
    prev[1][0]=b[0]=x-dx*t;prev[1][1]=b[1]=y-dy*t;
  }
  const shapes=m.rails.map(([x,y,u,v,w,h,z])=>{
    const corners=rect(x,y,u,v,w);
    if(z!==0&&w<10*k){
      join(x,y,z,corners[0],corners[3]);
      join(u,v,z,corners[1],corners[2]);
    }
    return corners;
  });
  // Use the surveyed ground-level barricades, mirrored on the east.
  // Leave the central arena, portal frames and upper/lower decks intact.
  const columnOf=x=>Math.round(642-Math.abs(x-mid)/k);
  // The camp walls now reach into the portal approach. Exclude only the
  // portal back at column 172, not a whole band across the island.
  const backing=x=>columnOf(x)===172;
  const districtWall=(x,y,z)=>z===0&&Math.abs(x-mid)>k*35&&!backing(x)&&
    !(x>mid&&x<mid+100*k&&y>mid); // The timber shelf at the south portal
  const campSides=m.rails.filter(([x,,u])=>x===u&&columnOf(x)===84);
  const facesPortal=(x,y)=>campSides.some(([a,b,,d])=>x===a&&y===(b<mid?d:b));
  const chartY=row=>mid+(row-606.5)*m.sy;
  const wallHeight=m.settings.wall*m.settings.scale/100;
  const blockHeight=(x,z,h)=>z===0&&!backing(x)?Math.max(wallHeight,h):h;
  const WALL_HEIGHT=wallHeight*1.38,WALL_THICKNESS=21*k;
  const violetWall=(x,y,z)=>x>mid&&y>mid&&districtWall(x,y,z);
  const violetRails=[];
  const posts=new Map(m.posts.map(p=>[[p[0],p[1]].join(),p]));
  // Each row in a profile gives world Y, elevation and UV along
  // a folded fascia. Optional cross cuts preserve inset proportions.
  function clad(kind,a,b,points,cuts=[[0,0],[1,1]]){
    surface=kind;
    for(let i=1;i<points.length;i++){
      const [rear,high,j]=points[i-1],[front,low,f]=points[i];
      for(let c=1;c<cuts.length;c++){
        const [s,us]=cuts[c-1],[t,ut]=cuts[c];
        const h=a+(b-a)*s,g=a+(b-a)*t;
        const p=[h,rear,high],q=[g,rear,high],m=[g,front,low],n=[h,front,low];
        tri(p,q,m,1,null,[[us,j],[ut,j],[ut,f]]);
        tri(p,m,n,1,null,[[us,j],[ut,f],[us,f]]);
      }
    }
  }
  // Match the irregular painted foot with a narrow, feathered shadow.
  function contact(a,b,base){
    const centre=(a+b)*.5;
    const foot=circle([0,0],1,20).map(([dx,dy])=>[centre+dx*(b-a)*.52,base+k*(dy*10-3),.2]);
    for(let i=0;i<foot.length;i++)tri([centre,base-k*3,.2],foot[i],foot.at(i-1),0,[.61,0,0]);
  }
  // The northwest quay shares a slate course between the anchor panels
  // and the returns. Fold the artwork at the actual top edge of each face.
  function quayWall(x,y,u,v,column,row,returns){
    const height=WALL_HEIGHT;
    function post(cx,front,w){
      clad(mat.quayPost,cx-w/2,cx+w/2,[[front-w,height,0],[front,height,.143],[front,0,1]]);
      lamps.push([cx,front,height*.43,1/(k*50)]);
    }
    function course(left,right,back,front){
      const w=right-left;
      surface=mat.quayPanel;
      // Along a side wall the long axis of the cap stones runs north/south.
      const a=[left,back,height],b=[right,back,height],c=[right,front,height],d=[left,front,height];
      const length=Math.min(1,(front-back)/(w*5));
      tri(a,b,c,1,null,[[0,.215],[0,0],[length,0]]);
      tri(a,c,d,1,null,[[0,.215],[length,0],[length,.215]]);
    }
    if(x===u){
      const w=k*(column===84?24:column===562?26:22);
      const back=column===84?y+w/2:column===326?chartY(194)+w/2:y-w/2;
      const front=column===84?v-w/2:v+w/2;
      course(x-w/2,x+w/2,back,front);
      if(column===145){
        // Fold the net over the coping, with the weighted end hanging
        // down outside the western edge.
        const edge=x-w/2,lip=back+42*k;
        clad(mat.fishnet,edge-16*k,edge+14*k,[
          [back-9*k,height+.8,0],[lip,height+.8,.65],[lip,height*.48,1]]);
      }
      if(column!==84){
        clad(mat.quayPost,x-w/2,x+w/2,[[front,height,.143],[front,0,1]]);
        lamps.push([x,front,height*.43,1/(k*50)]);
        contact(x-w/2,x+w/2,front);
      }
      return;
    }
    // End posts keep their width when F6 changes the stair opening.
    const short=row===194;
    const w=(short?22:24)*k;
    const front=y+w/2;
    let left=x+w/2,right=u-w/2;
    if(returns){
      left=x+(column===562?13:11)*k;
      right=u+5*k;
    }else if(short){
      if(column===158){
        // The narrow opening on the west is partly in front of this
        // face. Put the lantern next to the stairs where it stays visible.
        right=u+4*k-w;
        post(right+w/2,front,w);
        left=x-w/2;
      }else{
        right=u+w/2;
        left=x-4*k;
      }
    }else{
      if(column===84&&row===350)left=x-w/2; // continuous west corner
      else post(x,front,w);
      post(u,front,w);
    }
    // Side courses consume the north end of an elbow. Stop its front
    // panel at the joint so the brass bands stay clear.
    const joint=(short&&column!==158)||(column===84&&row===350);
    const profile=[[y-w/2,height,0],[front,height,.19],[front,0,1]];
    if(joint){
      clad(mat.quayPanel,left,right,profile.slice(0,2));
      if(short)right-=w;
      else left+=w;
    }
    // Reserve a nearly square centre for the relief. On narrow returns
    // use just the riveted masonry beside it.
    const span=right-left;
    const inset=Math.min(.35,height*.398/span);
    const cuts=returns||(short&&column===158)?[[0,0],[1,.30]]:
      span<48*k?[[0,.25],[1,.75]]:
      [[0,0],[.5-inset,.30],[.5+inset,.70],[1,1]];
    clad(mat.quayPanel,left,right,joint?profile.slice(1):profile,cuts);
    if(short&&column!==158){
      // Chain lies across the corner and along the north/south return.
      const ax=u+13*k,bx=ax-65*k,ay=y-5*k,by=ay+30*k,z=height+.9;
      face([bx,ay,z],[ax,ay,z],[ax,by,z],[bx,by,z],mat.cleats);
    }else if(column===84&&row===350){
      clad(mat.hawser,u-48*k,u-17*k,[
        [front-15*k,height+.8,0],[front+.8,height+.8,.59],[front+.8,height-10*k,1]]);
    }
    contact(Math.min(x,left),Math.max(u,right),front);
  }
  let mapleSpan,snowSpan;
  function dressWall(x,y,u,v){
    const column=columnOf(x),row=Math.round((y-mid)/m.sy+606.5);
    const north=y<mid,ice=x>mid&&north;
    const post=posts.get([x,y].join())||posts.get([u,v].join());
    const height=WALL_HEIGHT;
    const returns=y===v&&Math.abs(Math.abs(u-x)/k-36)<.01;
    const thickness=returns?k*13:post?.[2]??k*20;
    if(north&&!ice){
      quayWall(x,y,u,v,column,row,returns);
      surface=mat.floor;
      return;
    }
    // Keep the post cap, front face and ground contact at the exact
    // elevations of the original barrier, including after F6 adjustments.
    function arch(kind,left,right,flip=false,start=0,end=1){
      const a=Math.min(x,u)-left*k,b=Math.max(x,u)+right*k;
      const base=y+thickness*.5;
      const points=[[base-thickness,height,0],[base,height,thickness/(height+thickness)],[base,0,1]];
      const cuts=[[0,flip?end:start],[1,flip?start:end]];
      clad(kind,a,b,points,cuts);
      contact(a,b,base);
      if(ice){
        if(kind===mat.frostGun)lamps.push([(a+b)/2,base,height*.68,1/(k*54)]);
        return;
      }
      if(returns)return;
      for(const lx of [x,u])lamps.push([lx,base,height*.35,1/(k*56)]);
    }
    // A pitched ridge above the north/south footprint. Its sides roll
    // down to the ground so the rock and fern overhangs have real depth.
    function spine(kind,width,flip=false){
      const top=y-height-thickness*.5;
      const base=v+thickness*.5;
      const ridge=kind===mat.redBank?base-height*.87:base;
      const cx=x;
      const strip=(t,f)=>[0,.5,1].map(s=>{
        const z=height*f*(s===.5 ? 1 : ice ? .985 : .78);
        return [cx+(s-.5)*width*k,top+(ridge-top)*t+z,z];
      });
      const f=height/(ridge-top);
      // Map collars and lanterns independently of shaft length. Split
      // again at the actual front edge so the pier covers its return.
      const bands=ice&&column!==84
        ?[[0,0],[.224,.143],[.389,.40],[.551,.49],[.714,.80],[1,1]]
        :[[0,0],[1,1]];
      const lip=1-(ice?f:Math.min(.48,f));
      const cut=bands.findIndex(([t])=>t>=lip);
      if(cut>0){
        const [p,j]=bands[cut-1],[q,l]=bands[cut];
        bands.splice(cut,0,[lip,j+(l-j)*(lip-p)/(q-p)]);
      }
      surface=kind;
      for(let i=1;i<bands.length;i++){
        const [p,t]=bands[i-1],[q,s]=bands[i];
        const a=strip(p,Math.min(1,(1-p)/(1-lip))),b=strip(q,Math.min(1,(1-q)/(1-lip)));
        for(let j=0;j<2;j++){
          const l=flip?1-j*.5:j*.5,r=l+(flip?-.5:.5);
          tri(a[j],a[j+1],b[j+1],1,null,[[l,t],[r,t],[r,s]]);
          tri(a[j],b[j+1],b[j],1,null,[[l,t],[r,s],[l,s]]);
        }
      }
      if(ice){
        const lamp=top+(ridge-top)*.46;
        lamps.push([cx,lamp,k*18,1/(k*39)]);
        if(column!==84)prop(cx+7*k,base+k,.3,k*25,k*16,mat.tuft);
      }
      if(!north){
        const lamp=kind===mat.redBank?.80:.85;
        lamps.push([x,top+(ridge-top)*lamp+k*7,k*8,1/(k*44)]);
      }
    }
    // Each metal corner turns at the actual side wall. Map its snow
    // and lantern separately so the two unequal runs keep round fittings.
    function snowCorner(){
      const right=column===158;
      const side=mid+(642-(right?145:326))*k;
      const a=right?u-3*k:side+9*k,b=right?side-9*k:x+3*k;
      const front=y+4*k,rear=front-10*k,toe=chartY(right?288:248)+(right?10:7)*k;
      const panel=right?mat.frostPanel:mat.frostPort;
      clad(panel,a,b,[[rear,height,0],[front,height,60/374],[front,0,1]]);
      const edge=right?b:a-20*k;
      contact(a,b,front);
      if(right){
        // Continue the snowy coping to the battery. The riveted lantern
        // panel sits between two lengths of the same painted snow strip.
        const lamp=toe-9*k;
        clad(mat.frostReturn,edge,edge+20*k,[[rear,height,0],[front,height,60/924],
          [lamp-11*k,height,526/924]]);
        clad(mat.frostReturn,edge,edge+20*k,[[lamp-11*k,height,587/924],[toe,height,720/924]]);
        snowSpan=()=>clad(mat.frostReturn,edge,edge+20*k,
          [[toe,height,518/924],[chartY(350),height,188/924]]);
        lamps.push([edge+10*k,lamp,height,1/(k*48)]);
      }else{
        clad(mat.frostBow,edge,edge+20*k,[[rear,height,0],[front,height,60/924],
          [toe,height,544/924],[toe,.66*height,.715],[toe,0,1]]);
        lamps.push([edge+10*k,toe,height*.68,1/(k*48)]);
        lamps.push([a+(b-a)*.48,front,height*.74,1/(k*57)]);
        prop(side,front+(toe-front)*.55,height+.4,k*14,k*29,mat.pendant);
      }
    }
    function mapleCorner(){
      const left=column===145,sign=left?1:-1;
      const kind=left?mat.redRun:mat.redCorner;
      const foot=chartY(1026)+8*k;
      const end=mid+(230-642-sign*(37*m.settings.width/100+5))*k;
      const a=x-sign*13*k,b=x+sign*13*k;
      // Split at the elbow to vary stair width without moving either
      // rope collar. Only the return touches the narrow landing post.
      const inner=left?.311:.405;
      const top=left?.758:.677,rim=left?.811:.756;
      const turn=foot-10*k;
      // Include the cap projecting across the opening in the fade.
      const overlap=left?Math.min(height*.68,34*k):0;
      const back=y-thickness*.5+overlap;
      const start=left?.33+(top-.33)*overlap/(turn-back+overlap):0;
      clad(kind,a,b,[[back,height,start],[turn,wallHeight,top]],[[0,0],[1,inner]]);
      clad(kind,a,end,[[turn,wallHeight,top],[foot,wallHeight,rim],[foot,0,1]],
        [[0,0],[(b-a)/(end-a),inner],[1,1]]);
      if(left){
        // A lintel above the walkable cut. The renderer fades just this
        // span near the local player, never the solid rock or the lamp.
        mapleSpan=()=>clad(kind,a,b,[[chartY(885),height,0],[back,height,start]],[[0,0],[1,inner]]);
      }
      const l=Math.min(a,end),r=Math.max(a,end);
      contact(l,r,foot);
      lamps.push([x-sign*2*k,foot,wallHeight*.37,1/(k*41)]);
    }
    if(returns){
      // Only the two portal shelves have a short horizontal return.
      if(ice){
        clad(mat.frostPanel,u-k,x-12*k,[[y-6*k,height,0],[y+6*k,height,.16],[y+6*k,0,1]]);
      }
      else arch(mat.emberWall,6,5,true,0,.38);
    }else if(ice){
      if(x===u){
        if(column===562)spine(mat.frostWest,41);
        else if(column===84)spine(mat.frostEast,36);
        // Both stair returns are already included in the folded corners.
      }else if(row===194)snowCorner();
      else arch(row===350&&column===84?mat.frostGun:mat.frostChain,14,14,facesPortal(x,y));
    }else if(x===u){
      if(column===84)spine(mat.redBank,54);
      else if(column===145||column===332)mapleCorner();
      else spine(mat.redGate,34,true);
    }else if(column===475&&row===878)arch(mat.mapleFace,15,15);
    else arch(mat.emberWall,15,15,facesPortal(x,y)||row===1102);
    surface=mat.floor;
  }
  for(const [i,[x,y,u,v,w,originalHeight,z]] of m.rails.entries()){
    const shape=shapes[i];
    const h=blockHeight(x,z,originalHeight);
    const shelf=y===v&&Math.abs(Math.abs(u-x)/k-36)<.01;
    if(violetWall(x,y,z)){
      violetRails.push(m.rails[i]);
      continue;
    }
    if(districtWall(x,y,z)){
      block(shape,z,h,k*.81,.96,mat.grey);
      dressWall(x,y,u,v);
      continue;
    }
    block(shape,z,h,k*.81,.96,shelf&&z===0?mat.emblem:mat.plain);
    if(z===depth&&y===v){
      // Each half-wall runs from its outer corner to the stair post.
      // Only the north fascia is visible down to the pit floor.
      const sign=Math.sign(x-mid),end=u+sign*18*k,cx=(x+end)*.5;
      const front=y+w*.5+.7,base=y<mid?depth+.7:.7,high=h+depth-base-k;
      prop(cx,front,base,x-end,high,y<mid?mat.frieze:mat.scroll);
      if(y<mid){
        prop(cx+sign*21*k,front+1,base+high-k*23,sign*34*k,26*k,mat.ivy);
        prop(x-sign*11*k,front+1,base+high-k*22,-sign*13*k,25*k,mat.rope);
      }
      lamps.push([cx,front,base,-1/(k*38)]);
    }
    // The exposed timber return in the violet quarter still carries its casks.
    if(shelf&&z===0&&x>mid&&Math.abs(y-mid)>300*m.sy){
      const sign=Math.sign(u-x);
      for(const [offset,width] of [[17,15],[29,12]]){
        const bx=x+offset*k*sign;
        prop(bx,y+k*5,h+.3,k*width*1.14,k*width*1.16,mat.barrel);
      }
    }
    if(z===depth)occlusion(shape,0,k*14,.45);
  }
  // Build one solid per connected amethyst run. XY comes from the
  // surveyed barriers and stair posts. The cap never depends on camera pitch.
  function amethystWalls(){
    const runs=[],half=WALL_THICKNESS/2;
    const run=(a,b,kind=mat.gemWall,flip=false)=>runs.push({a,b,kind,flip});
    const cheeks=m.posts.filter(([x,y,,,z])=>violetWall(x,y,z)&&Math.abs(y-chartY(1026))<.01);
    let bend;
    for(const [x,y,u,v] of violetRails){
      const row=Math.round((y-mid)/m.sy+606.5);
      if(row===1102){
        bend=[x,y];
        run([u-half,y],bend,mat.gemLode);
      }else if(row===963||row===986){
        const left=row===986;
        const [px,py,w]=cheeks.find(([cx])=>(cx<mid+412*k)===left);
        const junction=[x,py],end=[px+(left?-1:1)*w/2,py];
        run([x,y-half],junction,left?mat.gemPier:mat.gemGate,!left);
        if(left)run(junction,end,mat.gemFacet);
        else run(end,junction,mat.gemFacet);
      }else if(x===u)run([x,y],[u,v],mat.gemGate,true);
      else run([u-half,y],[x+(row===878?half:0),y],row===876?mat.gemVault:mat.gemWall,facesPortal(x,y));
    }
    const shoulder=runs.find(s=>s.kind===mat.gemPier).b;
    run(bend,shoulder,mat.gemFacet);

    const {strips,junctions}=miterWalls(runs,WALL_THICKNESS,WALL_HEIGHT);
    function panel(kind,vertices,uv){
      surface=kind;
      for(let j=2;j<vertices.length;j++){
        tri(vertices[0],vertices[j-1],vertices[j],1,null,[uv[0],uv[j-1],uv[j]]);
      }
    }
    function side(a,b,kind=mat.gemWall,l=.27,r=.49,upperRight=r){
      const v=kind===mat.gemVault?.26:kind===mat.gemFacet?.25:kind===mat.gemLode?.215:.205;
      const foot=(kind===mat.gemLode||kind===mat.gemFacet)?.994:.943;
      panel(kind,[a.base,b.base,b.top,a.top],[[l,foot],[r,foot],[upperRight,v],[l,v]]);
    }
    function crystal(a,b,t,size,lift){
      const [x,y]=mix(a.top,b.top,t);
      prop(x,y+half*.45,WALL_HEIGHT+k*lift,k*size,k*size*1.16,mat.shard);
    }
    const stone=[[.07,.055],[.91,.055],[.91,.204],[.07,.204]];
    // One planar mapping over the stair return and the triangular
    // junction prevents compressed stripes at the three-way joint.
    const landing=runs.find(s=>s.a===shoulder);
    const crown=([x,y])=>[(x-shoulder[0]+half)/(landing.b[0]-shoulder[0]+half),
      .156+.188*(y-shoulder[1])/WALL_THICKNESS];
    for(const {a:origin,start,end,kind,flip} of strips){
      const corners=[start.right,end.left,end.right,start.left];
      const [a,b,c,d]=corners;
      const pier=kind===mat.gemPier||kind===mat.gemGate;
      // The rope and leaves run along the two narrow arms. Only their
      // texture orientation changes, never the positions of the cap.
      if(pier){
        const [l,r]=flip?[.95,.05]:[.05,.95];
        const extent=kind===mat.gemPier?.54:.73;
        panel(kind,corners.map(p=>p.top),[[r,.086],[r,extent],[l,extent],[l,.086]]);
        if(start.closed)crystal(a,d,.5,11,7);
      }else if(kind===mat.gemLode){
        // The long vein crosses the front bevel into the top surface.
        panel(kind,corners.map(p=>p.top),[[0,.054],[1,.054],[1,.215],[0,.215]]);
        crystal(a,b,.38,8,7);
        crystal(a,b,.435,10,10);
      }else if(kind===mat.gemFacet){
        const uv=origin===shoulder?corners.map(p=>crown(p.top)):[[0,.062],[1,.062],[1,.25],[0,.25]];
        panel(kind,corners.map(p=>p.top),uv);
        if(origin===shoulder)crystal(a,b,.26,7,6);
        if(origin!==bend)crystal(a,b,origin===shoulder?.4:.64,9,10);
      }else{
        // Keep the crystal grain at the same density on the short returns.
        const scale=Math.min(.43,Math.hypot(b.top[0]-a.top[0],b.top[1]-a.top[1])/(310*k));
        const l=.5-scale,r=.5+scale;
        panel(mat.gemWall,corners.map(p=>p.top),[[l,.049],[r,.049],[r,.177],[l,.177]]);
      }
      panel(mat.gemWall,corners.map(p=>p.base).reverse(),stone);
      side(a,b);
      if(end.closed)side(b,c);
      const full=kind===mat.gemFacet||kind===mat.gemLode;
      const l=pier?.24:full?0:.036,r=pier?.53:full?1:.964;
      // Meet the planar cap at the mitre without cutting off the fern below it.
      if(origin===shoulder)side(c,d,kind,1,0,crown(d.top)[0]);
      else side(c,d,pier?mat.gemWall:kind,flip?l:r,flip?r:l);
      if(start.closed)side(d,a);
      occlusion(corners.map(p=>p.base),0,k*11,.38);
      const [lx,ly]=pier?mix(b.top,c.top,.5):mix(d.top,c.top,.35);
      lamps.push([lx,ly,k*(pier?14:11),1+1/(k*(pier?46:48))]);
    }
    for(const points of junctions){
      panel(mat.gemFacet,points.map(p=>p.top),points.map(p=>crown(p.top)));
      panel(mat.gemWall,points.map(p=>p.base).reverse(),stone);
    }
    surface=mat.floor;
  }
  amethystWalls();
  for(const [arc,w,originalHeight] of m.curves){
    const h=Math.max(wallHeight,originalHeight);
    const edge=(i,u,z)=>{
      const [x,y]=arc[i],[a,b]=arc[Math.max(0,i-1)],[c,d]=arc[Math.min(arc.length-1,i+1)];
      const s=u/Math.hypot(c-a,d-b);
      return [x+s*(b-d),y+s*(c-a),z];
    };
    surface=mat.brass;
    const lip=k*.9;
    for(let i=1;i<arc.length;i++){
      const section=j=>[edge(j,-w/2,0),edge(j,-w/2,h-lip),edge(j,-w/2+lip,h),
                         edge(j,w/2-lip,h),edge(j,w/2,h-lip),edge(j,w/2,0)];
      const p=section(i-1),q=section(i);
      for(let j=0;j<5;j++){
        if(j===0||j===4){
          surface=mat.plain;
          const a=(i-1)/(arc.length-1),b=i/(arc.length-1),top=j===0?0:1;
          tri(p[j],q[j],q[j+1],.85,null,[[a,1-top],[b,1-top],[b,top]]);
          tri(p[j],q[j+1],p[j+1],.85,null,[[a,1-top],[b,top],[a,top]]);
          surface=mat.brass;
        }else quad(p[j],q[j],q[j+1],p[j+1],j===2?1.15:1.25);
      }
      if(i===1)quad(p[0],p[1],p[4],p[5],.8);
      occlusion(rect(...arc[i-1],...arc[i],w),0,w*.7,.42);
    }
  }
  for(const [x,y,w,originalHeight,z] of m.posts){
    const violet=violetWall(x,y,z);
    if(violet&&w>=16*k)continue; // Already joined into the stone mesh.
    const h=violet?WALL_HEIGHT:blockHeight(x,z,originalHeight);
    if(districtWall(x,y,z)&&(y<mid||w>=16*k)){
      block(chamfer(x,y,w,w*.1),z,h,k*1.35,1.04,mat.grey);
      continue;
    }
    const lowerPost=x<mid&&Math.abs(y-mid-419.5*m.sy)<.01&&w<k*15;
    const lamp=lowerPost||(h>m.settings.wall*m.settings.scale/100&&w<k*30&&z<=0&&w>=k*17)||
      (z>0&&w>=k*16)||(z<0&&w<k*16);
    const d=Math.abs(x-layout[2]/2)/k;
    const region=x>mid&&d>200&&Math.abs(y-mid)>m.sy*158;
    const type=z===depth&&d<120||region&&y>mid?mat.amethyst:
      z===0&&d<93||region&&y<mid?mat.tideLamp:mat.lamp;
    block(chamfer(x,y,w,w*.1),z,h,k*1.35,1.04,lamp?type:mat.post);
    if(lamp){
      const f=1/(k*66);
      lamps.push([x,y+w*.5,z+h*.39,type===mat.amethyst?1+f:type===mat.tideLamp?-f:f]);
    }
  }
  for(const [poly,h] of m.spires){
    const center=mix(poly[0],poly[2],.5);
    const ring=poly.map(p=>at(p,k*11)),peak=poly.map(p=>at(mix(p,center,.56),h*.81));
    surface=mat.grey;
    belt(poly.map(p=>at(p,0)),ring,.43,.84);belt(ring,peak,.82,1.09);
    belt(peak,poly.map(()=>at(center,h)),1.28);
    occlusion(poly,0,k*13,.69);
    const side=Math.sign(center[0]-layout[2]/2);
    prop(center[0]+side*k*22,center[1]+k*10,.3,k*30,k*25,mat.fern);
    prop(center[0],center[1]+k*19,.3,k*84,k*89,mat.prism);
    prop(center[0]-side*k*23,center[1]+k*16,.4,k*29,k*24,mat.flowers);
    lamps.push([...center,k*14,-1/(k*68)]);
  }
  const firstGardenShadow=shadow.length/8;
  // Exposed edges of buried slate. A sloped shoulder and a chipped,
  // bevelled crown interrupt the soft ground cover without enclosing it.
  function ledge(x,y,r,angle,seed){
    const c=Math.cos(angle),s=Math.sin(angle);
    const rim=[],crown=[],toe=[];
    const h=r*(.26+.12*Math.sin(seed));
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,span=r*(1+.11*Math.cos(3*a+seed)+.08*Math.sin(4*a-seed));
      const u=span*Math.cos(a),v=span*.68*Math.sin(a);
      const point=(scale,z)=>[x+scale*(c*u-s*v),y+scale*(s*u+c*v),z];
      toe.push(point(1,.08));
      rim.push(point(.84,h*(.58+.14*Math.sin(seed+a*2))));
      crown.push(point(.67+.08*Math.sin(seed+a),h*(1.+.13*Math.cos(a))));
    }
    const was=surface;
    surface=mat.outcrop;
    belt(toe,rim,.35,.76);belt(rim,crown,.71,1.3);
    for(let i=0;i<crown.length;i++)tri(crown[i],crown[(i+1)%crown.length],[x,y,h*1.14],1.22);
    surface=was;
    occlusion(toe,.08,r*.69,.66);
  }
  // Low clumps at the bases of walls leave the lanes and entrances open.
  for(const side of [-1,1])for(const end of [-1,1]){
    const pos=(x,y)=>[mid+side*x*k,mid+end*y*m.sy];
    // Extents in each reflected quarter, measured from the arena centre.
    // The last two pockets meet at a through road. Extend the camps under
    // the foot of the walls rather than ending on an inset oval.
    const north=end<0,west=side<0;
    const [reach,mouth]=north?campCorner.north:campCorner.south;
    // Let the turf and fringe follow the actual camp footprint, with a
    // little overlap under each cross wall to hide the feathered edges.
    const [,back,,front]=campSides.find(([x,y])=>(x<mid)===west&&(y<mid)===north);
    const near=Math.abs((north?front:back)-mid)/m.sy;
    const far=Math.abs((north?back:front)-mid)/m.sy;
    const beds=[
      [246,430,202,north?378:397], [246,430,12,201],
      [68,reach,mouth,north?462:502],
      [431,565,near-8,far+8],
      [5,245,north?181:198,mouth-1]
    ];
    for(const [index,[l,r,t,bottom]] of beds.entries()){
      const x=(l+r)/2,y=(t+bottom)/2;
      const [cx,cy]=pos(x,y),a=(r-l)*k/2,b=(bottom-t)*m.sy/2,z=.064;
      // Cut the shared corner once. The two pieces of the crystal bed
      // share UVs on the seam and never overlap the neighbouring camp.
      function patch(left,right,from,to){
        const plan=[[left,from],[right,from],[right,to],[left,to]];
        // Reflection across one axis reverses winding. Keep every normal up.
        if(west!==north)plan.reverse();
        const points=plan.map(([u,v])=>[...pos(u,v),z]);
        const uv=plan.map(([u,v])=>{
          const s=(u-l)/(r-l),row=(v-t)/(bottom-t);
          return [west?1-s:s,north?1-row:row];
        });
        if(index===1)uv.push(...uv.splice(0,2));
        if(index===0&&west)for(const p of uv)[p[0],p[1]]=[p[1],1-p[0]];
        surface=mat.bed;
        for(const [i,j] of [[1,2],[2,3]])
          tri(points[0],points[i],points[j],1,null,[uv[0],uv[i],uv[j]]);
        surface=mat.floor;
      }
      if(index===0){
        patch(l,r,t,mouth);
        patch(reach,r,mouth,bottom);
      }else patch(l,r,t,bottom);
      if(index===4)continue;
      const seed=[350,354,166,493][index]+side*7+end*17;
      for(const [i,t] of [2.26,2.52,4.14,5.55].entries()){
        const theta=t+.27*Math.sin(seed+t);
        const u=cx+side*a*.76*Math.cos(theta),v=cy+end*b*.76*Math.sin(theta);
        const r=k*(i===0?8.3:5.2+1.8*Math.sin(seed+i));
        ledge(u,v,r,side*end*(theta+1.57),seed+i);
        if(!i){
          ledge(u-side*r*.96,v+end*r*.75,r*.46,theta+.35,seed+7);
          prop(u+side*r*.93,v+end*r*.4,.26,side*r*2.4,r*1.82,mat.fern);
        }
        if(i===1||i===3){
          const width=k*(24+5*Math.sin(seed+i));
          prop(u+side*4*k,v+3*k,.35,width*side,width*.76,index===0&&i===3?mat.flowers:mat.tuft);
        }
      }
    }
    // Low grass follows the open side of each camp. Leave the middle
    // clear. Stagger each clump and alternate its silhouette and size.
    const delta=north?0:22;
    const fringe=[
      [97,444+delta,32],[86,422+delta,26],[88,393+delta,36],
      [96,370+delta,29],[109,358+delta,26],[123,351+delta,42],
      [144,344+delta,35],[163,339+delta,36],[182,342+delta,25],[197,337+delta,37],
      [217,345+delta,24],[226,364+delta,32],[236,388+delta,24],
      [reach-27,420+delta,39],[221,449+delta,29],[136,450+delta,31],[109,451+delta,38],
      [488,near+13,36],[463,near+26,32],[451,132,27],
      [443,164,43],[443,194,30],[453,217,27],[471,235,41],
      [507,240,29],[538,228,28],[544,195,31],[546,134,37],
      [106,245+delta,18],[124,242+delta,24],[157,244+delta,26],
      [317,249+delta,26],[342,242+delta,29],[378,250+delta,22],
      [390,329,25],[310,344,24],[304,103,23],[339,44+delta*.5,22],
      [379,51+delta*.5,31],[392,119,27],[366,155+delta*.5,32],
      [108,364+delta,19],[91,404+delta,29],[204,352+delta,21],
      [170,449+delta,21],[224,381+delta,26],[450,175,27],
      [496,245+delta*.5,25],[524,102+delta*.5,31],
      [reach-19,387+delta,35],[reach-43,355+delta,33],[reach-59,344+delta,29],
      [526,near+13,30],[455,near+46,25]
    ];
    for(const [i,[col,row,size]] of fringe.entries()){
      const seed=i*17+side*7+end*13;
      const [x,y]=pos(col+2*Math.cos(seed),row+2*Math.sin(seed));
      const w=k*size*(1.34+.23*Math.sin(seed*3));
      const h=w*(.40+.053*Math.cos(seed*2));
      const foot=y+h*(.15+.09*Math.sin(seed));
      prop(x,foot,.25,Math.sin(seed)>.1?w:-w,h,
        Math.sin(seed*5)>.15?mat.sedge:mat.bracken);
      // A soft solid contact under the blades, with no hollow centre.
      const base=foot-h*.25;
      const ellipse=circle([0,0],1,10).map(([a,b])=>[x+a*w*.49,base+b*h*.33,.21]);
      for(const [j,p] of ellipse.entries()){
        tri([x,base,.21],p,ellipse.at(j-1),0,[.44,0,0]);
      }
    }
    // Local details sit on the wall returns, outside the entrance paths.
    const [postX,postY]=pos(558,end<0?177:130);
    const top=m.settings.wall*m.settings.scale/100;
    if(north&&west){
      // Fishing gear beside the left shore, out of the stair entrance.
      for(const [col,row,width,kind] of [[96,290,24,mat.barrel],[114,301,23,mat.coil]]){
        const [u,v]=pos(642-col,606.5-row);
        occlusion(circle([u,v-k*2],k*width*.36,12),.11,k*7,.67);
        prop(u,v,.4,k*width,k*width*1.08,kind);
      }
      for(const [col,row,width] of [[158,299,14],[345,264,16],[312,262,12]]){
        prop(...pos(642-col,606.5-row),.4,k*width,k*width*.73,mat.tuft);
      }
      // Pennants stand behind the anchor on the northern return.
      const [x,y]=pos(181,459);
      prop(x,y,top+.5,k*100,k*45,mat.smuggler);
      prop(x+47*k,y+10*k,.5,k*22,k*21,mat.planter);
      lamps.push([x+38*k,y,top*.54,1/(k*41)]);
    }else if(!west){
      const decor=north?mat.globe:mat.helm;
      const size=decor===mat.globe?34:37;
      const hangingY=postY+k*38;
      const lip=postY+k*6,span=k*(size-.5),cap=top+k*8;
      prop(postX,lip,top+.3,span,k*8,mat.shelf);
      face([postX-span/2,lip-k*14,cap],[postX+span/2,lip-k*14,cap],
           [postX+span/2,lip,cap],[postX-span/2,lip,cap],mat.shelf);
      prop(postX,lip,cap+.2,side*-size*k,(decor===mat.globe?67:56)*k,decor);
      prop(postX-side*11*k,lip+k,cap,k*23,k*19,mat.tuft);
      prop(postX,hangingY,top+.6,14*k,33*k,mat.pendant);
      lamps.push([postX,hangingY,top*.43,1/(k*56)]);
    }
    if(!west)prop(...pos(503,124),2*k,27*k,28*k,mat.tuft);
    if(west&&!north){
      // Extend the dark shoreline just below the southern outcrop.
      for(const [x,y,size] of [[288,514,71],[240,525,85],[271,537,66],[216,541,69]]){
        prop(...pos(x,y),-k*28,-k*size,k*size*.86,mat.crag);
      }
    }
    prop(...pos(395,308),1,side*27*k,26*k,mat.tuft);
    if(north){
      const upper=m.settings.upper*m.settings.scale/100;
      const seal=Math.min(upper*1.12,k*61);
      prop(...pos(349,462),.8+(upper*.52-seal*.38),seal,seal*.76,mat.badge);
    }else{
      const drop=m.settings.lower*m.settings.scale/100;
      const seal=Math.min(drop,42*k);
      prop(...pos(342,450),-seal,seal,seal*.76,mat.badge);
      if(!west)prop(...pos(315,411),k*6,20*k,36*k,mat.rope);
    }
    for(const [x,y,w,kind] of [[224,400,40,mat.fern],[199,397,27,mat.flowers],
        [109,395,37,mat.flowers],[462,243,38,mat.fern],[491,243,41,mat.flowers],
        [466,117,43,mat.fern],[451,119,23,mat.flowers],[132,246,30,mat.flowers],
        [166,246,22,mat.tuft],[103,245,21,mat.tuft],[231,400,29,mat.tuft]]){
      if((west||north)&&y<260)continue;
      const offset=end===1&&y===246?22:0;
      prop(layout[2]/2+x*k*side,layout[2]/2+(y+offset)*end*m.sy,.6,w*k*side,w*k*.71,kind);
    }
  }
  // Anchored to visible masonry and the crystal footprints. Narrow plant
  // silhouettes and small contact shadows keep the paving readable.
  for(const [x,y,w,kind] of [[539,340,61,mat.palm],[515,101,56,mat.palm],
      [368,313,39,mat.thicket],[212,425,29,mat.thicket],[158,262,32,mat.thicket],
      [318,371,39,mat.thicket],[373,93,39,mat.thicket],[508,195,32,mat.thicket],
      [392,260,32,mat.thicket]]){
    const u=mid-x*k,v=mid-y*m.sy;
    prop(u,v,.41,k*w,k*w,kind);
    const root=[u-k*w*.21,v-k*4];
    occlusion(circle(root,w*k*.009,12),.09,k*w*.31,.81);
    if(kind===mat.palm){
      prop(root[0]+k*5,v+k*2,.24,k*24,k*19,mat.thicket);
      const shoot=u+k*w*.21;
      prop(shoot,v+k*3,.31,k*16,k*14,mat.emberFern);
      lamps.push([shoot,v+k*2,k*3,-1/(k*17)]);
    }
  }
  const lastGardenShadow=shadow.length/8;
  // Existing portal shelves carry their chains on the front edge.
  for(const [x,y,u,v,w,originalHeight,z] of m.rails){
    if(z!==0||Math.abs(x-mid)>100*k||districtWall(x,y,z))continue;
    const h=Math.max(wallHeight,originalHeight);
    if(x===u&&Math.abs(Math.abs(x-mid)/k-80)<.01){
      const a=x-k*9,b=x+k*9,start=y+14*k,end=Math.min(v-14*k,start+k*31);
      face([a,start,h+.32],[b,start,h+.32],[b,end,h+.32],[a,end,h+.32],mat.ensign);
    }
    if(y!==v||Math.abs(Math.abs(u-x)/k-36)>.01)continue;
    const lip=y+w*.5+.7;
    prop((x+u)*.5,lip,h*.19,k*26,h*.71,mat.chain);
  }
  // Festoon ropes span each raised parapet at the back of the deck.
  for(const [x,y,u,v,,h,z] of m.rails){
    if(y!==v||z<=0||Math.abs(x-u)<200*k)continue;
    const cx=mid+Math.sign(x-mid)*382*k;
    prop(cx,y+20*k,z+h*.32,134*k,39*k,mat.garland);
    lamps.push([cx,y+4*k,z+6*k,1/(47*k)]);
  }
  function torus(p,r,z,w,n=48){
    // Rounded profile, open centre.
    const outer=circle(p,r,n);
    let last=outer.map(t=>at(t,z));
    for(let j=0;j<=6;j++){
      const theta=Math.PI*j/6;
      const next=circle(p,r-w*.5*(1-Math.cos(theta)),n).map(t=>at(t,z+w*(.23+.46*Math.sin(theta))));
      belt(last,next,j===0?.52:1.04,1.08);last=next;
    }
    belt(last,circle(p,r-w,n).map(t=>at(t,z)),.82,.4);
    occlusion(outer,z,w*1.4,.48);
  }
  for(const p of runes){
    const start=materials.length,shadowStart=shadow.length;
    block(circle(p,k*39),0,k*2,k*1.4);
    for(let i=start+2;i<materials.length;i+=3)materials[i]=mat.grey;
    surface=mat.grey;
    torus(p,k*29,k*2,k*4);
    // Remove contact under the old rings. The new sill has a rectangular footprint.
    shadow.length=shadowStart;
    const [x,y]=p,side=Math.abs(x-layout[2]/2)>300*k;
    const a=side?k*16:k*35,b=side?k*35:k*16;
    occlusion([[x-a,y-b],[x+a,y-b],[x+a,y+b],[x-a,y+b]],0,k*11,.62);
    lamps.push([...p,k*6,-1/(k*70)]);
  }
  surface=mat.ring;
  for(const p of m.rings)torus(p,k*32,depth,k*4);
  for(const p of layout[3])torus(p,k*21,0,k*5,4);
  const archStart=solid.length/8;
  mapleSpan();
  snowSpan();
  const buffer=new Float32Array(solid.length+shadow.length);
  buffer.set(solid);buffer.set(shadow,solid.length);
  const attributes=new Float32Array(buffer.length/8*3);
  attributes.set(materials);
  // Hide contacts belonging to small props along with them in grey mode.
  for(let i=firstGardenShadow;i<lastGardenShadow;i++)attributes[materials.length+i*3+2]=mat.outcrop;
  return {buffer,count:solid.length/8,archStart,attributes,lamps};
}

export class ModelRenderer {
  constructor(){
    const canvas=this.canvas=document.createElement("canvas");
    this.gl=canvas.getContext("webgl2",{alpha:true,antialias:true,preserveDrawingBuffer:true});
    canvas.addEventListener("webglcontextlost",e=>e.preventDefault());
    canvas.addEventListener("webglcontextrestored",()=>{this.init();this.upload(this.layout)});
    this.textured=true;
    this.init();
  }
  init(){
    const gl=this.gl,program=link(gl,vs,fs);
    gl.useProgram(program);
    this.portals=portalPass(gl);
    this.program=program;this.view=gl.getUniformLocation(program,"view");
    gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo=gl.createBuffer());
    for(const [i,n,offset] of [[0,3,0],[1,3,12],[2,2,24]]){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,this.appearance=gl.createBuffer());
    gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,3,gl.FLOAT,false,12,0);
    this.uniform={};
    for(const id of ["painted","unit","chart","clock","archOpacity","lamps[0]","lightCount"])this.uniform[id]=gl.getUniformLocation(program,id);
    this.controller?.abort();
    const ctrl=this.controller=new AbortController();
    this.ready=this.loaded=false;
    uploadMaterials(gl,program,ctrl.signal).then(()=>{
      if(!ctrl.signal.aborted)this.loaded=true;
    }).catch(error=>{
      if(!ctrl.signal.aborted)console.warn("Model Map 4K materials unavailable",error);
    }).finally(()=>{
      if(!ctrl.signal.aborted){this.ready=true;this.last=null;this.onLoad?.()}
    });
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(.115,.115,.115,1);
    this.impacts=null;
    makeBloodPass(gl,program).then(pass=>{
      if(this.program===program)this.impacts=pass;
    }).catch(err=>console.warn("Model Map impacts unavailable",err));
  }
  upload(layout){
    this.layout=layout;
    const {buffer,count,archStart,attributes,lamps}=terrainMesh(layout),gl=this.gl;
    this.archStart=archStart;
    this.lamps=lamps;this.gates=portalFrames(layout);
    gl.uniform2f(this.uniform.chart,layout[2]/2,layout[7].model.sy);
    gl.uniform1f(this.uniform.unit,layout[7].model.k);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.appearance);
    gl.bufferData(gl.ARRAY_BUFFER,attributes,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER,buffer,gl.STATIC_DRAW);
    this.solid=count;this.shadows=buffer.length/8-count;
    this.last=null;
  }
  render(width,height,x,y,w,h,viewer){
    const c=this.canvas,gl=this.gl;
    if(c.width!==width||c.height!==height){
      c.width=width;c.height=height;gl.viewport(0,0,width,height);this.last=null;
    }
    const painted=this.textured&&this.loaded;
    const tick=painted?Math.floor(performance.now()*.04):0;
    if(this.last&&this.last[0]===x&&this.last[1]===y&&this.last[2]===w&&this.last[3]===h&&this.last[4]===tick)return c;
    gl.uniform1f(this.uniform.clock,tick/40);
    gl.uniform1i(this.uniform.painted,painted);
    if(painted){
      const lights=[];
      for(const [a,b,z,f] of this.lamps){
        const r=1/(f>1?f-1:Math.abs(f));
        if(a<x-r||a>x+w+r||b-z<y-2*r||b-z>y+h+2*r)continue;
        lights.push(a,b,z,f);
        if(lights.length===4*maxLights)break;
      }
      if(lights.length)gl.uniform4fv(this.uniform["lamps[0]"],lights);
      gl.uniform1i(this.uniform.lightCount,lights.length/4);
      gl.clearColor(.023,.037,.054,1);
    }else gl.clearColor(.115,.115,.115,1);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(this.view,x,y,2/w,-2/h);
    gl.uniform2f(this.uniform.archOpacity,1,1);
    gl.drawArrays(gl.TRIANGLES,0,this.archStart);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.BLEND);gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES,this.solid,this.shadows);
    if(painted&&this.archStart<this.solid){
      const {k,sy}=this.layout[7].model,mid=this.layout[2]/2;
      // Fade only the span above the occupied passage, including on
      // overview renders where both corners can be in the same draw.
      const opacity=(column,from,to)=>{
        if(!viewer)return 1;
        const dx=(viewer.x-mid)/k+642-column,py=(viewer.y-mid)/sy+606.5;
        const distance=Math.hypot(dx,Math.max(0,from-py,py-to));
        const t=Math.max(0,Math.min(1,(distance-22)/44));
        return .08+.92*t*t*(3-2*t);
      };
      gl.uniform2f(this.uniform.archOpacity,opacity(145,882.5,954.5),opacity(1139,298,342));
      gl.drawArrays(gl.TRIANGLES,this.archStart,this.solid-this.archStart);
    }
    gl.depthMask(true);gl.disable(gl.BLEND);
    if(painted){
      this.portals.draw(this.gates,this.layout[7].model.settings.scale,x,y,w,h,tick/40);
      gl.useProgram(this.program);
    }
    this.last=[x,y,w,h,tick];
    return c;
  }
  dispose(){
    const gl=this.gl;
    this.controller.abort();this.portals.dispose();
    gl.deleteBuffer(this.appearance);gl.deleteBuffer(this.vbo);gl.deleteProgram(this.program);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.canvas.width=this.canvas.height=1;
  }
}
