import {makeBloodPass} from "./blood-pass.js";
import {portalPass,preparePortal} from "./model-portal.js";
import {linkAsync} from "./captain-pass.js";

import {surface as mat,fragment as fs,maxLights,assets,portalAssets,uploadMaterials,wreck,campCorner} from "./model-materials.js";
import {tidePass,prepareTide,fountain,grotto} from "./model-tide.js";

const impactUnit=assets.length+portalAssets.length;
const gatePierOffset=6.4;

// Project only the part of a solid between the actor and the camera.
// Cutting the footprint first also works beside slanted and long walls.
export function coverOutline({poly,z,h,rear,front,outline},y){
  if(y>=front)return null;
  if(y<=rear&&outline)return outline;
  let face=poly;
  if(y>rear){
    face=[];
    for(let i=0;i<poly.length;i++){
      const [x,a]=poly[i],[u,b]=poly[(i+1)%poly.length];
      if(a>=y)face.push(poly[i]);
      if((a<y)!==(b<y))face.push([x+(u-x)*(y-a)/(b-a),y]);
    }
  }
  const points=[];
  for(let i=0;i<face.length;i++){
    const [x,a]=face[i],[u,b]=face[(i+1)%face.length];
    if(x===u)continue;
    const height=z+(x<u?h:0);
    points.push([x,a-height],[u,b-height]);
  }
  return points;
}

function cover(poly,z,h,grey=false){
  const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
  const rear=Math.min(...ys),front=Math.max(...ys);
  const solid={poly,z,h,rear,front,left:Math.min(...xs),right:Math.max(...xs),
    top:rear-z-h,bottom:front-z,grey};
  solid.outline=coverOutline(solid,rear);
  return solid;
}

// Orthographic WebGL2 terrain. World Y increases south. Positive Z
// projects north by the same amount before the existing camera pitch transform.
const vs=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 shade;
layout(location=3) in vec3 surface;
uniform vec4 view;
out vec2 light;
out vec3 planeNormal;
out vec3 world;
out vec2 uv;
flat out int kind;
void main(){
  planeNormal=normal;world=position;uv=surface.xy;kind=int(surface.z);

  vec2 p=vec2(world.x,world.y-world.z);
  float depth=world.y+world.z;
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
  const k=m.k,solid=[],shadow=[],arena=m.planes.at(-1);
  const materials=[],lamps=[],mid=layout[2]/2;
  let surface=mat.floor;
  const vapor=[],obstacles=[];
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
  function face(p,q,r,s,kind,tone=1,reverse=false){
    const was=surface;surface=kind;
    const l=reverse?1:0,h=1-l;
    tri(p,q,r,tone,null,[[l,0],[h,0],[h,1]]);
    tri(p,r,s,tone,null,[[l,0],[h,1],[l,1]]);
    surface=was;
  }
  // Upright cutouts on the same row are coplanar even if their heights
  // differ. Reserve depth only where their projected rectangles overlap.
  // Advancing both Y and Z keeps the screen position (Y - Z) unchanged.
  const props=[];
  function prop(x,y,z,width,height,kind){
    if(kind===mat.chimney){
      // The visible rim and barrel stop at the grate. Smoke is never solid.
      const barrel=cover(chamfer(0,0,1,.22).map(([u,v])=>[x+u*width,y+(v-.5)*height]),z,0);
      barrel.rear=barrel.front=y;
      barrel.painted=true;
      obstacles.push(barrel);
    }
    if(kind!==mat.smoke){
      const half=Math.abs(width)/2,foot=y-z,top=foot-height;
      // At 16 bits the 24,000-unit depth interval needs >0.366 units
      // between layers. A quarter unit on both axes gives a gap of 0.5.
      let depth=y;
      while(props.some(p=>Math.abs(p.depth-depth)<.25&&Math.abs(p.x-x)<half+p.half&&
            top<p.foot&&p.top<foot))depth+=.25;
      props.push({x,half,top,foot,depth});
      z+=depth-y;y=depth;
    }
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

    const normals=edge.map(([x,y],i)=>{
      const [a,b]=edge.at(i-1),[u,v]=edge[(i+1)%edge.length];
      const length=Math.hypot(u-a,v-b);
      return [(b-v)/length,(u-a)/length];
    });
    // At concave bends two foam strips can cover the same pixel. Give
    // both shoulders the same depth profile and keep y-z unchanged so
    // the stronger part of the wave wins without moving the shoreline.
    function out(i,f,lift=1){
      const [x,y]=edge[i],[a,b]=normals[i];
      return [x+a*f*k,y+b*f*k+lift,z+lift];
    }
    for(let i=0;i<edge.length;i++){
      const j=(i+1)%edge.length;
      const a=out(i,-9,k*2),b=out(j,-9,k*2);
      face(b,a,out(i,-36),out(j,-36),mat.surf);
      face(a,b,out(j,66),out(i,66),mat.surf);
    }
    // Project the waterline in chart space. Recess each foot into
    // the cliff so the exposed rock stays behind the playable deck.
    function strand(kind,x,y,width,height,sink,crest=sink-height){
      // Recess the crest independently when it passes below a platform.
      // Moving Y with Z preserves the painted silhouette in the game camera.
      const ledge=(u,v,d)=>[mid+(x+u*width)*k,mid+y*m.sy-(v*height+d)*k,-d*k];
      face(ledge(-.5,1,crest),ledge(.5,1,crest),ledge(.5,0,sink),ledge(-.5,0,sink),kind);
    }
    // Broad slate shelves follow the north and west shores of the garden.
    // Survey coordinates mark the centre of each waterline. Negative
    // widths turn a ledge over to follow a bend in the shoreline.
    const {fernBank:fern,flatBank:flat,lilyBank:lily}=mat;
    for(const [kind,col,row,w,crest] of [
      [flat,150,-1,142],[fern,236,19,102],[lily,323,5,-135],
      [fern,393,48,112],[flat,465,153,129],[lily,543,157,-116],[flat,600,150,82],
      [fern,89,63,109],[lily,14,205,119,2],[flat,-13,249,121,2],
      [fern,36,322,114],[flat,-10,362,116],[flat,11,458,76],[flat,-4,492,95],
      [lily,-3,546,105],[fern,43,605,104],[flat,50,614,96]
    ]){
      const h=Math.abs(w)*(kind===fern?1.05:kind===lily?.84:.68);
      strand(kind,col-642,row-606.5,w,h,row<160?67:14,crest);
    }
    // Fill the longer approaches and recess the high banks behind the alcoves.
    strand(mat.maple,-577,481,51,36,7,2);
    strand(mat.elder,591,484,52,34,8,2);
    strand(mat.aster,-544,-478,50,37,8,2);
    strand(mat.fernBank,-572,-444,-77,95,14,2);
    strand(mat.lilyBank,-249,-486,92,104,28);
    strand(mat.iceShelf,247,-487,-98,88,21);
    strand(mat.fernBank,-590,-456,-95,112,25,2);
    strand(mat.iceRim,590,-462,84,125,24,2);
    strand(mat.mapleShelf,-320,582,-119,83,27);
    strand(mat.lilacShelf,316,577,115,74,25);
    strand(mat.spring,fountain.x,fountain.y,fountain.width,fountain.height,2);
    // The thin cliff strips turn with the shore. Interpolate the outer
    // edge at each bend, holding the inner edge just under the deck.
    function rim(kind,width,stations,sink=9,portion=1){
      surface=kind;
      const start=stations[0][1],span=stations.at(-1)[1]-start;
      let prev;
      for(const [col,row] of stations){
        const y=mid+(row-606.5)*m.sy-sink*k,z=-sink*k;
        const x=mid+(col-642)*k;
        const a=[x-width*k/2,y,z],b=[x+width*k/2,y,z],v=1.-portion*(1.-(row-start)/span);
        if(prev){
          const [l,r,t]=prev;
          tri(l,r,b,1,null,[[0,t],[1,t],[1,v]]);
          tri(l,b,a,1,null,[[0,t],[1,v],[0,v]]);
        }
        prev=[a,b,v];
      }
    }
    rim(mat.quayCliff,128,[[57,32],[18,165],[-17,242],[-46,329],[-12,405]],1);
    rim(mat.mapleRim,82,[[64,579],[52,643],[22,669],[1,736],[15,793],[4,854],[27,914]],3);
    // Inland edge of the ember cliffs. Lay the strip on the exposed deck
    // above the breakers, just outside the long wall of the western camp.
    rim(mat.emberBank,91,[[50,619],[36,680],[43,763],[42,840],[45,896]],-5);
    rim(mat.lilacRim,105,[[1225,549],[1229,621],[1242,649],[1258,683],[1264,815]],4);
    rim(mat.lilacRim,110,[[1260,781],[1252,880],[1238,927],[1230,973],[1250,1038],[1223,1074]],4.25);
    rim(mat.iceRim,105,[[1167,-26],[1217,97],[1252,210],[1237,322]],3);
    rim(mat.iceSpur,116,[[1230,306],[1252,412],[1261,456],[1271,527],[1258,555],[1222,574],[1215,624]],3.25);
    // Fit the inland shelves between the curtain and the breakers. They
    // follow the deck so the edge of the boards cannot slice a shelf in half.
    rim(mat.iceRim,94,[[1247,323],[1246,376],[1248,460],[1259,538],[1233,591]],-3);
    rim(mat.lilacRim,91,[[1231,619],[1238,678],[1248,780],[1246,868],[1223,918]],-3);
    strand(mat.iceShoal,596,-18,143,58,8);
    strand(mat.bloomLedge,579,36,119,79,6);
    strand(mat.iceShelf,83,-459,178,86,19);
    strand(mat.iceShoal,204,-449,-177,66,21);
    strand(mat.iceShelf,493,-530,114,64,23);
    // Bridge the deep sides of the lower staircases. The outer two
    // waterlines follow the adjustable spawn terraces.
    const landing=1106+55*m.settings.run/100;
    const drop=m.settings.lower*m.settings.scale/100/m.sy;
    const tide=landing+drop;
    // End just below each deck's coping. Use a short crop on the outer
    // returns so the rocks keep the same proportions as their neighbours.
    const belowDeck=drop*m.sy/k+8;
    rim(mat.mapleRim,111,[[64,997],[86,1031],[105,landing],[84,tide+32],[99,tide+59]],belowDeck,.61);
    rim(mat.lilacRim,101,[[1191,989],[1168,landing],[1201,tide+21],[1187,tide+57]],belowDeck,.65);
    const waterline=510-bottom/m.sy;
    for(const sign of [-1,1]){
      const west=sign<0,outer=west?mat.mapleShoal:mat.lilacShoal;
      const inner=west?mat.mapleShelf:mat.lilacShelf;
      // Stagger the layers, sinking the rear ribbon into the rock skirt.
      const rise=waterline-489;
      // Keep the high cliff above the waterline free of breaker sprites.
      const flank=412-37*m.settings.width/100-42;
      strand(west?mat.maple:mat.elder,sign*flank,520,west?-62:62,43,3);
      // Recess separate rock toes under the ends of the deck. Their
      // crests disappear behind the fascia, leaving only the waterline.
      strand(outer,sign*466,tide-513,west?118:-114,38,belowDeck+5,belowDeck-4);
      strand(inner,sign*370,tide-516,west?-124:120,36,belowDeck+4,belowDeck-4);
      strand(inner,sign*216,waterline-16,west?174:-175,rise*.77,13);
      strand(outer,sign*217,waterline+6,west?-174:173,rise*.89,3);
      // The centre pairs overlap at the south portal. Recess the east
      // shelves along the view axis without moving the painted waterline.
      const recess=west?0:.25;
      strand(outer,sign*86,waterline-29,west?196:-188,rise*.93,12+recess);
      strand(inner,sign*81,waterline+4,west?181:179,rise*.87,4+recess);
    }
    // Bridge the two bends behind the falls, leaving the gallery visible.
    strand(mat.bloomLedge,636,231,102,90,27);
    strand(mat.bloomLedge,696,318,103,91,23,2);
    strand(mat.geode,grotto.x,grotto.y,grotto.width,grotto.height,3);
    strand(mat.snowLedge,585,-298,125,106,0);
    strand(mat.mooring,607,-258,142,62,0);
    strand(mat.anchorWreck,-613,439,84,163,0,2);
    strand(mat.bloomLedge,628,458,136,119,10,2);
    strand(mat.dragon,wreck.x,wreck.y,wreck.width,wreck.height,13);
    for(const [x,y,w,crest] of [[-225,561,156],[-107,564,-164],[-609,386,117,2],[-625,202,121],[-611,119,-105]]){
      strand(mat.lava,x,y,w,Math.abs(w)*.51,7,crest);
    }
    for(const [x,y,w,crest] of [[96,563,213],[220,554,-166],[603,158,112],[608,396,-110,2]]){
      strand(mat.basaltVein,x,y,w,Math.abs(w)*.47,6,crest);
    }
    for(const [x,y,w,crest] of [[164,-460,156],[641,-366,128,2],[599,-113,90]]){
      strand(mat.iceTeeth,x,y,w,Math.abs(w)*.56,6,crest);
    }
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
  function obstacle(poly,z,h,grey){obstacles.push(cover(poly,z,h,grey))}
  function block(poly,z,h,bevel=k*.94,t=1,style=mat.plain,contact=true){
    const post=poly.length===8,rail=poly.length===4;
    const court=style===mat.pitStone;
    if(!court&&(post||rail))obstacle(poly,z,h,style===mat.grey);
    const edge=court?mat.copingLip:mat.brass;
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
      const kind=court?mat.pitStone:
        post?(i%2?(front?style:mat.post):mat.brass):rail&&i%2===0?style:mat.plain;
      const s=front?1:0;
      surface=kind;
      tri(lo[i],lo[j],upper[j],[.39*t,.39*t,1.05*t],null,[[s,1],[1-s,1],[1-s,0]]);
      tri(lo[i],upper[j],upper[i],[.39*t,1.05*t,1.05*t],null,[[s,1],[1-s,0],[s,0]]);
    }
    surface=edge;
    belt(upper,top,1.28*t);
    if(rail)face(...top,court?mat.pitRail:mat.rail,t*1.1);
    else{
      surface=court?mat.pitCap:post?mat.cap:mat.grey;
      const xs=top.map(p=>p[0]),ys=top.map(p=>p[1]),left=Math.min(...xs),north=Math.min(...ys);
      const w=Math.max(...xs)-left,d=Math.max(...ys)-north;
      const uv=top.map(([x,y])=>[(x-left)/w,(y-north)/d]);
      for(let i=2;i<top.length;i++)tri(top[0],top[i-1],top[i],t*1.1,null,[uv[0],uv[i-1],uv[i]]);
    }
    if(style===mat.grey||style===mat.gilt){
      for(let i=start+2;i<materials.length;i+=3)materials[i]=style;
    }
    surface=mat.floor;
    if(style===mat.grey){
      // Painted silhouettes expose parts of the old square footprints.
      // Soften the contact all the way through to the wall's centre.
      const centre=at(mix(poly[0],poly[poly.length/2],.5),z+.12);
      for(let i=0;i<poly.length;i++)tri(centre,at(poly[i],z+.12),at(poly.at(i-1),z+.12),0,[.48,.21,.21]);
      occlusion(poly,z,k*11,.21);
    }else if(contact)occlusion(poly,z);
  }
  const cuts=[boundary];
  const gates=new Set(Object.values(m.arena.entries));
  for(const [index,[poly,a,b,c]] of m.planes.slice(0,-1).entries()){
    cuts.push(poly);
    const h=([x,y])=>a*x+b*y+c;
    const court=gates.has(index);
    if(!a&&!b&&!court){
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
    const n=court?14:Math.max(12,Math.ceil(Math.abs(h(q)-h(p))/(3.1*k)));
    const step=(h(q)-h(p))/(n-1);
    for(let i=0;i<n;i++){
      const l=i/n,u=(i+1)/n;
      const z=h(p)+i*step;
      const A=mix(p,q,l),B=mix(p,q,u),C=mix(s,r,u),D=mix(s,r,l);
      // On both flat gates V increases southward, so every painted riser
      // faces south. Only the four outer staircases have vertical faces.
      const points=(q[1]<p[1]?[C,D,A,B]:[D,C,B,A]).map(t=>at(t,z));
      // Gradient under the nosing of each tread.
      const [v0,v1,v2,v3]=points;
      surface=mat.pitTread;
      tri(v0,v1,v2,[.68,1.24,1.24],null,[[0,0],[0,1],[1,1]]);
      tri(v0,v2,v3,[.68,1.24,.68],null,[[0,0],[1,1],[1,0]]);
      if(!court&&i<n-1)face(at(B,z),at(C,z),at(C,z+step),at(B,z+step),mat.pitStone,.72);
    }
    for(const [start,end] of [[p,q],[s,r]]){
      const rail=rect(...start,...end,k*5.2);
      const lip=rail.map(t=>at(t,h(t)+k*5));
      const base=rail.map(t=>at(t,Math.min(h(p),h(q))-k*5));
      // Map the exposed triangular stair cheeks across the full slope.
      for(let j=0;j<4;j++){
        const l=(j+1)%4;
        face(lip[l],lip[j],base[j],base[l],mat.pitStone,.8);
      }
      if(court){
        face(...lip,mat.pitRail);
        const inset=k*2.6/Math.abs(end[1]-start[1]);
        for(const t of [inset,1-inset]){
          const foot=mix(start,end,t);
          block(chamfer(...foot,k*5.2,k*.52),-k*3,k*12,k*.35,1,mat.pitStone);
        }
      }else face(...lip,mat.pitRail,1.08);
    }
    surface=mat.floor;
  }
  slabs([...cuts,arena[0]],p=>quad(...p.map(v=>at(v,0))));
  surface=mat.arena;
  slabs([arena[0]],p=>quad(...p.map(v=>at(v,arena[3])),.83));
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
  const chartY=row=>mid+(row-606.5)*m.sy;
  const wallHeight=m.settings.wall*m.settings.scale/100;
  const campSides=m.sideCamps.map(c=>m.rails[c.outer]);
  const landings=m.planes.filter(([,,slope])=>slope!==0).flatMap(([poly])=>poly);
  const stairJamb=(x,y)=>landings.find(([u,v])=>Math.abs(y-v)<.01&&Math.abs(Math.abs(u-x)-5*k)<.01);
  const campEnds=new Set(m.sideCamps.map(c=>c.lower));
  const campPiers=new Set(m.sideCamps.flatMap(c=>[c.upperTip,c.upperTip+2,c.divider+1]));
  // Jewel posts frame each alcove entrance and the opposite flower bed.
  const courtTips=new Set(["145,288","326,248","145,166","145,949","145,1071","332,973"]);
  const piers=new Map(m.posts.filter(p=>p[4]===0).map(([x,y,w])=>[[x,y].join(),w]));
  // A corner belongs to just one post. Bury the ends inside its shaft,
  // allowing for the larger cut needed by the oblique wall sections.
  function abut(p,q){
    const w=piers.get(p.join());
    if(!w)return p;
    const dx=Math.abs(q[0]-p[0]),dy=Math.abs(q[1]-p[1]);
    // The faces of the sloping arms terminate square against the stair
    // posts. Keep their visible edge outside the carved front panel.
    const square=stairJamb(...p);
    const inset=square ? .42 : dx&&dy ? .13 : .405;
    const end=mix(p,q,inset*w/Math.max(dx,dy));
    if(square)end.square=true;
    return end;
  }

  // Every stone contributes to the same static terrain buffer. Split the
  // bond at half a module on alternate courses, including the last return.
  function course(a,b,width,lo,hi,kind,pitch,stagger=false,reverse=false){
    const len=Math.hypot(a[0]-b[0],a[1]-b[1]);
    const n=Math.max(1,Math.round(len/(pitch*k)));
    const shift=stagger&&len>pitch*k*.73 ? .5 : 0;
    function miter(p,q,along){
      const dy=(b[1]-a[1])/(b[0]-a[0]);
      for(const pt of [p,q]){
        pt[1]+=(along-pt[0])*dy;
        pt[0]=along;
      }
    }
    const cap=kind===mat.copingLip,base=kind===mat.plinth;
    for(let j=0;j<n+shift;j++){
      const t0=Math.max(0,(j-shift)/n),t1=Math.min(1,(j+1-shift)/n);
      const left=mix(a,b,t0),right=mix(a,b,t1);
      const tone=(base ? .66 : 1)*(.93+.12*Math.sin(left[0]*.71+right[1]*.43+lo));
      const body=rect(...left,...right,width);
      const bevel=Math.min((hi-lo)*.18,k*(cap ? .53 : .36),len*(t1-t0)*.09);
      const top=rect(...mix(a,b,t0+bevel/len),...mix(a,b,t1-bevel/len),cap?width:width-bevel*2);
      if(t0===0&&a.square){
        miter(body[0],body[3],a[0]);
        miter(top[0],top[3],a[0]);
      }
      if(t1===1&&b.square){
        miter(body[1],body[2],b[0]);
        miter(top[1],top[2],b[0]);
      }
      for(let l=0;l<4;l++){
        const s=(l+1)%4,p=body[l],q=body[s];
        if(!(l===1&&t1<1||l===3&&t0>0)){
          const style=kind===mat.swell&&(l%2||p[0]<q[0])?mat.pitStone:kind;
          face(at(q,hi-bevel),at(p,hi-bevel),at(p,lo),at(q,lo),style,tone,reverse);
        }
        face(at(top[s],hi),at(top[l],hi),at(p,hi-bevel),at(q,hi-bevel),
          cap?mat.copingLip:mat.pitStone,tone*1.12);
      }
      if(cap||base)face(...top.map(p=>at(p,hi)),cap?mat.pitRail:mat.ashlar,tone,j%2);
    }
  }
  function wall(a,b,w,z,top,wave=false,reverse=false){
    obstacle(rect(...a,...b,w),z,top-z);
    const h=top-z,foot=z+h*.14,split=z+h*.49,lip=z+h*.84;
    course(a,b,w,z,foot,mat.plinth,32);
    course(a,b,w*.92,foot,split,mat.ashlar,29,true);
    course(a,b,w*.92,split,lip,wave?mat.swell:mat.ashlar,wave?96:29,false,reverse);
    course(a,b,w,lip,top,mat.copingLip,34);
    occlusion(rect(...a,...b,w),z,13*k,.48);
  }

  function pier(x,y,w,z,h,relief=mat.pitStone,reverse=false,ice=false){
    obstacle(chamfer(x,y,w,w*.072),z,h);
    const ring=(scale,t)=>chamfer(x,y,w*scale,w*.072).map(p=>at(p,z+h*t));
    const foot=ring(1,0),base=ring(1,.119),lower=ring(.925,.15);
    const neck=ring(.925,.816),rim=ring(1,.84),crown=ring(1,.961),top=ring(.921,1);
    function band(lo,hi,style,tone,front=style){
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        face(hi[j],hi[i],lo[i],lo[j],i===5?front:style,tone,reverse);
      }
    }
    band(foot,base,mat.plinth,.65);
    band(base,lower,mat.pitStone,1.12);
    band(lower,neck,mat.pitStone,.96,relief);
    band(neck,rim,mat.pitStone,.55);
    band(rim,crown,mat.copingLip,.96);
    band(crown,top,mat.copingLip,1.23);
    const was=surface;
    surface=relief===mat.emberPost?mat.emberCap:relief===mat.violetPost?mat.violetCap:
      ice||relief===mat.icePost?mat.iceCap:mat.pitCap;
    const uv=top.map(([u,v])=>[.5+(u-x)/w,.5+(v-y)/w]);
    for(let i=2;i<8;i++)tri(top[0],top[i-1],top[i],1,null,[uv[0],uv[i-1],uv[i]]);
    if(ice){
      // A few tapering teeth on the seaward edge, inside the overhang.
      surface=mat.icicle;
      for(const [u,t] of [[.285,.111],[.368,.18],[.412,.077]]){
        // Keep the ice clear of the vertical coping that supports it.
        const a=x+w*u,b=y+w*.5+.25,c=z+h*.855+.25;
        tri([a-w*.034,b,c],[a+w*.03,b,c],[a,b,c-h*t],1,null,[[0,0],[1,0],[.5,1]]);
      }
    }
    surface=was;
    occlusion(chamfer(x,y,w,w*.072),z,10*k,.56);
  }
  for(const [i,[x,y,u,v,w,h,z]] of m.rails.entries()){
    if(z!==0){
      block(shapes[i],z,h,k*.81,.96,mat.plain);
      continue;
    }
    const a=abut([x,y],[u,v]),b=abut([u,v],[x,y]);
    const wave=campEnds.has(i)||Math.abs(b[0]-a[0])>40*k&&(a.square||b.square);
    if(campEnds.has(i)){
      // End the exposed arm within its existing square collision end.
      const dir=Math.sign(u-x);
      b[0]-=dir*w;
      pier(u-dir*w*.5,v,w,z,h);
    }
    wall(a,b,w,z,z+h,wave,x>mid);
    if(i>=m.arena.rail&&x!==u&&y!==v){
      const [px,py]=mix([x,y],[u,v],.5);
      pier(px,py,w+2*k,z,h+4*k);
    }
  }
  function beacon(x,y,z,width){
    prop(x,y,z,width,width*2.18,mat.flame);
    plantShadow(x,y-width*.12,width*.71,width*.35,.87,z+.35);
    lamps.push([x,y,z+width*1.35,-1-1/(width*2.25)]);
  }
  const braziers=[];
  // The two flanks step back within the existing solid wing. The relief
  // occupies only the exposed portion above the lower coping.
  for(const [edge,outside,inner,landing] of m.arena.wings){
    const sign=Math.sign(outside-edge),mirror=sign>0;
    const front=Math.max(inner,landing),back=Math.min(inner,landing);
    const l=Math.min(edge,outside),r=Math.max(edge,outside);
    const cut=back+(front-back)*.45,cy=(cut+back)/2;
    const sill=wallHeight*.68,lip=wallHeight*1.07,top=m.arena.wingHeight??wallHeight*1.23;
    const a=[l,cy],b=[r,cy];
    obstacle(rect(...a,...b,cut-back),-k,top+k);
    course(a,b,cut-back,-k,sill,mat.ashlar,31);
    course(a,b,cut-back,sill,lip,mat.swell,74,false,mirror);
    course(a,b,cut-back,lip,top,mat.copingLip,32);
    wall([l,(cut+front)/2],[r,(cut+front)/2],front-cut,-k,sill);
    const bx=edge+sign*gatePierOffset*k;
    pier(bx,front-3*k,17*k,-k,wallHeight*1.39,mat.tidePost,mirror);
    // Fit the niche to the exposed fascia between the pier and outer wall.
    // Its upper edge meets the wave band in the camera's Y - Z projection.
    const span=r-l,base=wallHeight*.56;
    const post=gatePierOffset+8.5,wide=span-post*k;
    const cx=outside-sign*wide/2;
    prop(cx,front+.5*k,base,wide,sill+front-cut-base+.5*k,mat.fireRelief);
    const bowlY=cut-(cut-back)*.14;
    braziers.push([(l+r)/2,bowlY,top,sign*span*.96,span*.64]);
    plantShadow((l+r)/2,bowlY-span*.034,span*.27,span*.116,.84,top+.5);
    lamps.push([(l+r)/2,bowlY,top+span*.16,-1/(span*.58)]);
    lamps.push([bx,front+5*k,14*k,-1/(36*k)]);
  }
  // The curved collision hulls remain visible in the grey model. In the
  // painted view their silhouettes come from the front and rear elevations.
  for(const [arc,w,originalHeight] of m.curves){
    for(let i=1;i<arc.length;i++){
      const segment=rect(...arc[i-1],...arc[i],w);
      block(segment,0,Math.max(wallHeight,originalHeight),k*.9,1,mat.grey);
    }
  }
  for(const [i,[x,y,w,h,z]] of m.posts.entries()){
    if(z!==0){
      const lamp=w>=k*14;
      block(chamfer(x,y,w,w*.1),z,h,k*1.35,1.04,lamp?mat.lamp:mat.post);
      if(lamp)lamps.push([x,y+w*.5,z+h*.39,1/(k*45)]);
      continue;
    }
    const d=Math.abs(x-mid)/k,court=i>=m.arena.post;
    // The jambs inside the painted portal lintels are inspection-only.
    const sideGate=!court&&Math.abs(d-470)<.01&&Math.abs(y-mid)<75*m.sy;
    if((!court&&d<1&&y>mid)||(sideGate&&w>22*k)){
      block(chamfer(x,y,w,w*.085),z,h,k*.83,1,mat.grey);
      continue;
    }
    const jamb=stairJamb(x,y),north=y<mid,east=x>mid;
    const tint=north?(east?mat.icePost:mat.tidePost):(east?mat.violetPost:mat.emberPost);
    const tip=[Math.round(642-d),Math.round((y-mid)/m.sy+606.5)];
    const baseEnd=courtTips.has(tip.join());
    const carved=!court&&(campPiers.has(i)||baseEnd||jamb&&east&&north);
    const reverse=jamb?jamb[0]<x:baseEnd?east===(d>412):east;
    pier(x,y,w,z,h,carved?tint:mat.pitStone,reverse,north&&east&&d>440);
    // Anchor both flames to their landing posts as the stair run changes.
    if(!court&&!baseEnd&&[145,326,332].includes(tip[0]))beacon(x,y+w*.14,z+h,14*k);
    if(jamb){
      const inward=Math.sign(jamb[0]-x),u=x+inward*w*.59,v=y+w*.51;
      prop(u,v,2*k,-inward*12*k,20*k,mat.stairLamp);
      lamps.push([u,v+2*k,10*k,1/(48*k)]);
    }
  }
  const firstGardenShadow=shadow.length/8;
  function districtPlants(x,y,side,north,width){
    const accent=north?(side<0?mat.elder:mat.snowberry):(side<0?mat.maple:mat.elder);
    prop(x+side*k*5,y+k*4,.3,side*k*width,k*width*(north&&side>0?.87:.73),accent);
    prop(x-side*k*12,y+k*9,.3,k*24,k*15,north?mat.aster:side<0?mat.fern:mat.bud);
    plantShadow(x,y+k*7,k*23,k*14,.69);
  }
  for(const [poly,h] of m.spires){
    const center=mix(poly[0],poly[2],.5);
    const ring=poly.map(p=>at(p,k*6)),peak=poly.map(p=>at(mix(p,center,.56),k*13));
    surface=mat.grey;
    belt(poly.map(p=>at(p,0)),ring,.43,.84);belt(ring,peak,.82,1.09);
    belt(peak,poly.map(()=>at(center,k*15)),1.28);
    const side=Math.sign(center[0]-mid),north=center[1]<mid;
    // Keep the rear foliage and vent together inside the kerb, including
    // the tighter turn between the southern diamond and the camp.
    const x=center[0]-side*k*4,y=center[1]+(north?19:-15)*m.sy;
    const rim=chamfer(x,y,47*k,10*k).map(([a,b])=>[a,y+(b-y)*.77]);
    obstacle(rim,0,4*k);
    for(const [i,p] of rim.entries()){
      const q=rim.at(i-1),a=mix(p,[x,y],.08),b=mix(q,[x,y],.08);
      face(at(q,4*k),at(p,4*k),at(p,0),at(q,0),mat.pitStone,.8);
      face(at(a,4*k),at(b,4*k),at(q,4*k),at(p,4*k),mat.gilt);
    }
    occlusion(rim,0,k*7,.51);
    districtPlants(x,y,side,north,37);
    prop(x,y+k*13,.4,k*24,k*26,mat.chimney);
    vapor.push([x,y+k*13,k*21]);
    beacon(x-side*k*16,y+k*10,.4,k*10);
  }
  // Unlike masonry, the painted leaves don't hide the centre of their
  // footprint. Fade a filled ellipse out from the roots.
  function plantShadow(x,y,rx,ry,strength,z=.21){
    const root=[x,y,z];
    const ellipse=circle([0,0],1,10).map(([a,b])=>[x+a*rx,y+b*ry,z]);
    for(const [j,p] of ellipse.entries())tri(root,p,ellipse.at(j-1),0,[strength,0,0]);
  }
  // Keep the quartz and fronds outside the stone silhouette, rooted
  // at the front of the short wall and along the edge of the clearing.
  for(const [col,row,width,kind] of [
    [734,888,-28,mat.wisp],[742,891,22,mat.plume],[760,890,-16,mat.wisp],
    [810,890,30,mat.bud],[822,888,-19,mat.wisp],[1118,692,-22,mat.plume],
    [1141,693,25,mat.wisp],[1084,887,24,mat.wisp],[1187,887,-26,mat.plume],
    [1096,737,30,mat.plume],[1098,776,-21,mat.wisp],[1185,780,19,mat.wisp]
  ]){
    const x=mid+(col-642)*k,y=chartY(row),w=Math.abs(width)*k;
    prop(x,y,.3,width*k,w*(kind===mat.bud?.60:.52),kind);
    occlusion(circle([x,y-w*.05],w*.061,12),.11,w*.39,.69);
  }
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
    // The four beds beside the arena are now just foliage.
    districtPlants(...pos(north?343:342,north?80.5:102.5),side,north,43);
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
      [96,245,north?151:169,mouth-1]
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
      if(index===4||index===0)continue;
      const seed=[350,354,166,493][index]+side*7+end*17;
      for(const [i,t] of [2.26,2.52,4.14,5.55].entries()){
        const theta=t+.27*Math.sin(seed+t);
        const u=cx+side*a*.76*Math.cos(theta),v=cy+end*b*.76*Math.sin(theta);
        if(index===1&&(i!==1||Math.abs(u-mid)<298*k))continue;
        if(index===3&&Math.abs(u-mid)<477*k)continue;
        const r=k*(i===0?6.4:4.7+1.4*Math.sin(seed+i));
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
    const divider=(near+far)/2;
    const fringe=[
      [97,444+delta,32],[86,422+delta,26],[88,393+delta,36],
      [96,370+delta,29],[109,358+delta,26],[123,351+delta,42],
      [144,344+delta,35],[163,339+delta,36],[182,342+delta,25],[197,337+delta,37],
      [217,345+delta,24],[226,364+delta,32],[236,388+delta,24],
      [reach-27,420+delta,39],[221,449+delta,29],[136,450+delta,31],[109,451+delta,38],
      [488,near+13,36],[511,near+26,32],[532,132,27],
      [443,divider+end*5,21],[443,divider+end*24,18],[520,217,27],[479,235,41],
      [507,240,29],[538,228,28],[544,195,31],[546,134,37],
      [106,245+delta,18],[124,242+delta,24],[157,244+delta,26],
      [319,99,23],[352,149,25],[327,164,22],
      [326,126,21],[347,63,21],[312,103,23],[327,53+delta*.5,22],
      [333,73+delta*.5,21],[352,119,27],[358,177,23],
      [108,364+delta,19],[91,404+delta,29],[204,352+delta,21],
      [170,449+delta,21],[224,381+delta,26],[550,175,27],
      [496,245+delta*.5,25],[524,102+delta*.5,31],
      [reach-19,387+delta,35],[reach-43,355+delta,33],[reach-59,344+delta,29],
      [526,near+13,30],[540,near+46,25]
    ];
    for(const [i,[col,row,size]] of fringe.entries()){
      const seed=i*17+side*7+end*13;
      const [x,y]=pos(col+2*Math.cos(seed),row+2*Math.sin(seed));
      const w=k*size*(1.34+.23*Math.sin(seed*3));
      const h=w*(.40+.053*Math.cos(seed*2));
      const foot=y+h*(.15+.09*Math.sin(seed));
      prop(x,foot,.25,Math.sin(seed)>.1?w:-w,h,
        Math.sin(seed*5)>.15?mat.sedge:mat.bracken);
      plantShadow(x,foot-h*.25,w*.49,h*.33,.44);
    }
    // Keep the new side entrances clear between the court and the portals.
    const bloom=north&&west;
    const leaves=north?(west?mat.elder:mat.snowberry):(west?mat.maple:mat.elder);
    const spray=north?(west?mat.aster:mat.snowberry):(west?mat.fern:mat.plume);
    const fringeArt=north?(west?mat.bluefern:mat.flowers):(west?mat.tuft:mat.wisp);
    for(const [i,[col,row,size]] of [[584,343,39],[523,301,52],[495,275,37],[538,69,55],
        [491,82,42],[538,31,37],[514,16,30],[280,408,54],[278,425,57],[206,461,49],
        [134,455,44],[105,413,37],[118,363,32],[215,376,25],[219,175,35],
        [148,187,45],[117,219,35],[96,239,28],[196,135,36],[232,75,18]].entries()){
      const [x,y]=pos(col,row+(north?0:col<240?16:0));
      prop(x,y,.4,side*k*size,size*k*(i%3===0?.73:.62),i%3===0?leaves:spray);
      plantShadow(x,y-k*4,size*k*.41,size*k*.29,.48);
    }
    // The hedge is tallest against the clifftop. Taper it at the
    // corners of each open camp to keep actors readable through the gap.
    for(const [i,[col,row,size]] of [
      [551,303,62],[587,357,56],[582,385,68],[586,413,49],
      [540,246,52],[478,231,41],[538,203,32],[532,117,43],[534,81,48],
      [495,63,38],[479,45,33],[583,108,52],[584,175,63],[569,262,54],
      [285,431,54],[259,423,45],[216,451,45],[94,439,41],[73,389,39],
      [121,362,31],[206,364,31],[198,159,49],[209,133,37],[218,112,42],
      [112,241,29],[164,248,21],[102,164,33],[144,163,29],
      [130,174,42],[103,179,34],[97,240,26],[313,83,27],[318,119,26],
      [354,155,28],[355,123,26],[311,182,23],[353,196,26]
    ].entries()){
      const [x,y]=pos(col,row+(north?0:col<260?20:0));
      const art=i%4<2?leaves:i%4===2?spray:fringeArt;
      const w=size*k*(.95+.13*Math.cos(i+side));
      const aspect=art===mat.snowberry?.91:art===mat.wisp||art===mat.plume?.54:.73;
      prop(x,y,.37,w*(i%2===0?-1:1),w*aspect,art);
      plantShadow(x,y-k*3,w*.44,w*.29,.48);
    }
    // Follow the district around each diagonal. Keep the snowy canopy in
    // the northeast and tuck shorter fronds against the southern steps.
    const border=north?[spray,mat.cluster,leaves]:[spray,leaves,west?mat.fern:mat.bud];
    for(const [i,[col,row]] of [[199,129],[172,144],[148,159],[135,168],[207,121],[155,156],[126,160],[186,135],[180,144],[201,125]].entries()){
      const [x,y]=pos(col,row);
      const size=[39,44,38,25,26,32,28,32,31,34][i]*k;
      const kind=border[i%3];
      prop(x,y,.5,side*size,size*(kind===mat.plume||kind===mat.bud?.55:.81),kind);
      plantShadow(x,y-2*k,size*.42,size*.29,.53);
    }
    if(!north){
      for(const [col,row,size] of [[212,111,24],[189,128,29],[157,145,35],[136,164,34],[124,177,28]]){
        const [x,y]=pos(col,row);
        prop(x,y,.6,k*size*side,k*size*(west?.81:.62),leaves);
        prop(x+side*3*k,y+.8,.7,k*size*.84,k*size*.49,fringeArt);
      }
    }
    for(const [col,row,w] of north?[[527,34,19],[188,120,26]]:[[527,34,19]]){
      const [x,y]=pos(col,row);
      prop(x,y,.4,k*w,k*w*27/26,mat.chimney);
      occlusion(circle([x,y],k*w*.31,12),.13,k*w*.42,.68);
      vapor.push([x,y,k*w*.85]);
    }
    for(const [i,[col,row,size]] of [[488,near+19,40],[536,near+26,47],[536,far-15,45],
      [470,far-17,37],[199,433+delta,41],[127,424+delta,36],[97,374+delta,33],
      [216,374+delta,48],[529,161,39],[323,63,25],[266,431,33],[104,243+delta,36]].entries()){
      const [x,y]=pos(col,row);
      const kind=bloom?[mat.aster,mat.elder,mat.bluefern,mat.cluster][i%4]:
        !north&&!west?[mat.plume,mat.bud,mat.wisp][i%3]:i%2?mat.flowers:mat.fern;
      prop(x,y,.4,side*size*k,size*k*(bloom?.61:.57),kind);
      plantShadow(x,y-2*k,size*k*.42,size*k*.29,.56);
    }
    if(bloom){
      for(const [col,row,width] of [[59,211,42],[56,285,58],[67,344,53],[51,408,57],
        [50,477,45],[63,535,51],[109,571,33],[396,136,35],[356,243,31]]){
        prop(mid+(col-642)*k,chartY(row),.4,k*width,k*width*.61,row%2?mat.elder:mat.aster);
      }
      for(const [x,y] of [[107,291],[126,304],[102,526]]){
        const [u,v]=pos(642-x,606.5-y);
        occlusion(circle([u,v],k*7,12),.11,k*7,.67);
        prop(u,v,.4,k*25,k*27,mat.barrel);
      }
    }
    for(const [x,y,w,kind] of [[224,400,40,mat.fern],[199,397,27,mat.flowers],
        [109,395,37,mat.flowers],[462,243,38,mat.fern],[491,243,41,mat.flowers],
        [503,117,43,mat.fern],[486,119,23,mat.flowers],[132,246,30,mat.flowers],
        [166,246,22,mat.tuft],[103,245,21,mat.tuft],[231,400,29,mat.tuft]]){
      if((west||north)&&y<260)continue;
      const offset=end===1&&y===246?22:0;
      prop(layout[2]/2+x*k*side,layout[2]/2+(y+offset)*end*m.sy,.6,w*k*side,w*k*.71,kind);
    }
  }
  // Anchored to visible masonry and the crystal footprints. Narrow plant
  // silhouettes and small contact shadows keep the paving readable.
  for(const [x,y,w,kind] of [[584,340,61,mat.palm],[515,101,56,mat.palm],
      [212,425,29,mat.thicket],[151,232,28,mat.thicket],
      [294,365,39,mat.thicket],[339,161,27,mat.thicket],[508,195,32,mat.thicket]]){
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
  // Finials at the stair foot and inset badges on the upper galleries.
  for(const sign of [-1,1]){
    for(const dx of [-1,1]){
      const x=mid+sign*(415+dx*54)*k;
      prop(x,chartY(63)+1,k*6,39*k,k*30,mat.badge);
    }
  }
  // Pair the lanterns with the physical rail at either end of each low deck.
  for(const [x,y,u,v,,h,z] of m.rails){
    if(z>=0||y!==v||Math.abs(x-u)<52*k)continue;
    for(const t of Math.abs(x-u)>110*k?[.17,.83]:[.5]){
      const [a,b]=mix([x,y],[u,v],t);
      prop(a,b+5*k,z+h*.86,k*15,k*26,mat.sconce);
      lamps.push([a,b,z+h*.8,1/(37*k)]);
    }
  }
  // Lay low paintings along the deck. Unlike vertical sprites, the back
  // edges tuck underneath vents and coping instead of obscuring them.
  function bank(kind,col,row,width,height,z){
    const place=(u,v)=>{
      const lift=(z+4*(1-v))*k;
      return [mid+(col-642+(u-.5)*width)*k,chartY(row)+(v-1)*height*k+lift,lift];
    };
    face(place(0,0),place(1,0),place(1,1),place(0,1),kind);
  }
  bank(mat.tidalGarden,120,664,91,136,2);
  // Carry slate across the join between the sea cliffs and the raised
  // foundations. Stagger the fronds just below the foot of the decks.
  bank(mat.flatBank,116,111,118,82,2);
  bank(mat.iceShelf,1184,115,-118,76,2);
  bank(mat.bluefern,111,86,38,26,6);
  bank(mat.snowberry,1152,77,46,37,6);
  bank(mat.elder,125,103,54,34,5);
  bank(mat.aster,149,91,-41,27,5);
  bank(mat.snowberry,1161,106,-53,43,5);
  bank(mat.flowers,1134,92,42,26,5);
  // The eastern portal sits at the join between frost and amethyst.
  // Leave the two smoking vents and the face of the gate clear.
  bank(mat.cluster,1167,632,82,55,2);
  bank(mat.snowberry,1188,570,-47,43,2);
  bank(mat.aster,1184,606,55,37,4);
  bank(mat.flowers,1159,581,47,29,3);
  bank(mat.plume,1179,656,62,32,2);
  bank(mat.bud,1146,647,-39,23,3);
  bank(mat.elder,1222,688,-47,34,3);
  // Root the upper beds at the foot of the raised decks. Stop short
  // of the stair cheeks even at the widest landing setting.
  for(const [col,row,width] of [[61,114,41],[61,102,34],[176,94,31],
      [284,94,36],[309,92,46],[355,86,35],[427,141,54],[496,140,38]]){
    bank(col%2?mat.elder:mat.aster,col,row,width,width*.61,2);
    bank(mat.snowberry,1284-col,row,-width,width*.88,2);
  }
  for(const [col,row,w,kind] of [
    [61,236,48,mat.aster],[19,337,47,mat.bluefern],[12,396,37,mat.elder],
    [61,190,43,mat.bluefern],[1223,189,42,mat.snowberry],
    [1227,372,45,mat.snowberry],[1217,468,40,mat.snowberry],
    [1199,875,48,mat.plume],[1223,939,42,mat.bud],[61,1002,41,mat.maple]
  ])bank(kind,col,row,w,w*(kind===mat.snowberry?.89:kind===mat.maple?.81:.59),3);
  // A continuous skirt behind both southern camps and the portal.
  bank(mat.emberBank,359,1108,42,130,1);
  bank(mat.emberBank,539,1109,-31,96,1);
  bank(mat.emberShelf,450,1123,233,51,2);
  bank(mat.quartzShelf,834,1126,-234,48,2);
  bank(mat.southGarden,642,1112,184,72,3);
  // Low clumps just below the paving, leaving a gap into the Ember camp.
  for(const [col,row,width,aspect,kind] of [
    [348,980,-20,.44,mat.bracken],[356,977,13,.63,mat.maple],
    [364,979,16,.39,mat.sedge],[381,976,-12,.44,mat.sedge],
    [391,973,18,.47,mat.bracken],[398,968,-11,.56,mat.flowers]
  ]){
    const x=mid+(col-642)*k,y=chartY(row),w=Math.abs(width)*k,h=w*aspect;
    prop(x,y,.4,width*k,h,kind);
    plantShadow(x,y-h*.23,w*.43,h*.32,.4);
  }
  for(const [col,row,width] of [[325,1138,47],[350,1068,33],[373,1087,28],[584,1074,39]]){
    prop(mid+(col-642)*k,chartY(row),.6,k*width,k*width*.81,mat.maple);
  }
  for(const [col,row,width] of [[747,1065,32],[743,1082,41],[747,1104,39],
                                [916,1050,43],[926,1074,54],[911,1099,43],
                                [957,1135,53],[945,1149,29],[699,1074,39]]){
    const x=mid+(col-642)*k;
    prop(x,chartY(row),.4,k*width,k*width*.67,mat.elder);
    prop(x+7*k,chartY(row+4),.6,-width*k*.77,k*width*.4,mat.bud);
  }
  // Mirror the coastal clumps and the two garden beds at each spawn.
  for(const dir of [-1,1]){
    const west=dir<0;
    for(const [col,row,width] of [[281,486,41],[258,500,47],[585,480,36],[583,494,32],[586,510,40],[283,508,47]]){
      const x=mid+dir*col*k,y=mid-row*m.sy,w=k*width;
      prop(x,y,1.52,dir*w,w*(west?.70:.86),west?(col%2?mat.elder:mat.aster):mat.snowberry);
      plantShadow(x,y-4*k,w*.42,w*.31,.54);
    }
    for(const [col,row,width] of [[277,484,35],[544,478,43],[548,498,34],[527,515,41],[287,506,47],[298,526,42]]){
      const x=mid+dir*col*k,y=mid+row*m.sy,w=k*width;
      prop(x,y,1.5,dir*w,w*.71,west?mat.maple:mat.elder);
      plantShadow(x,y-4*k,w*.42,w*.31,.54);
    }
  }
  for(const dir of [-1,1]) for(const north of [true,false]){
    const west=dir<0,row=north?166:949;
    const tall=north?(west?mat.bluefern:mat.snowberry):(west?mat.fern:mat.plume);
    const bush=north?(west?mat.aster:mat.snowberry):(west?mat.maple:mat.elder);
    const flower=north?(west?mat.cluster:mat.flowers):(west?mat.fern:mat.bud);
    const grass=mat.sedge,tip=mat.bracken;
    // Keep the northern fringe just inside the straight stone border.
    const col=north?328.75:332, start=north?123:973;
    const sprig=north?(west?mat.bluefern:mat.flowers):(west?mat.fern:mat.wisp);
    const blade=north?mat.tuft:(west?mat.tuft:mat.plume);
    for(const [j,[off,dist,width,art,ratio]] of [
      [16,8,21,tip,.45],[13,13,28,grass,.54],[18,18,24,blade,.66],
      [21,23,14,grass,.48],[12,26,26,tall,.71],[19,31,20,tip,.52],
      [11,34,26,grass,.45],[18,37,23,west&&!north?mat.fern:blade,.66],[14,42,16,grass,.44],
      [16,42,19,tip,.51],[12,47,19,sprig,.67],[20,48,13,grass,.49],[13,56,30,tip,.59],
      [18,62,24,blade,.78],[10,65,21,grass,.57],[16,70,25,bush,.74],
      [22,73,15,tip,.51],[12,76,19,grass,.53],[15,84,29,west&&!north?mat.fern:blade,.68],
      [16,89,27,grass,.52],[11,95,21,tip,.52],[18,98,19,tall,.69],
      [17,103,23,grass,.53],[12,112,29,blade,.68],[19,116,18,tip,.42],
      [15,121,21,grass,.46]
    ].entries()){
      const x=mid+dir*(642-col+off)*k,y=mid+(start+dist-606.5)*m.sy,w=width*k;
      prop(x,y,.4,w*(j%3===0?dir:-dir),w*ratio,art);
      plantShadow(x,y-1.6*k,w*.43,w*.19,.34);
    }
    // Leave the centre of the alcove clear for the three guards.
    for(const [j,[column,delta,width,art,ratio]] of [
       [102,17,29,tall,.73],[123,14,28,bush,.74],[139,11,23,grass,.43],
       [146,21,15,tip,.45],[104,25,21,flower,.56],[98,34,26,grass,.42],
       [97,47,24,tip,.45],[101,57,22,tall,.71],[99,68,31,grass,.41],
       [107,77,30,tip,.45],[126,76,23,grass,.43],[142,81,27,tip,.46],
       [139,72,16,grass,.44],[110,44,13,grass,.43],[124,23,12,tip,.41],
       [104,83,27,bush,.69],[149,32,12,grass,.39],
       [67,45,36,tall,.74],[54,79,42,bush,.69],[68,102,40,flower,.65],
       [81,126,36,bush,.68],[88,134,39,tip,.47],
       [99,35,18,tip,.49],[96,50,21,grass,.49],[135,18,20,tip,.47],[111,75,18,grass,.56],[149,66,21,grass,.44],
       ...(north?[[96,-55,36,bush,.74],[114,-46,30,tall,.76],[127,-41,25,grass,.46],[84,-44,27,flower,.56],[130,-51,18,flower,.60]]:[])
    ].entries()){
      const x=mid+dir*(642-column)*k, y=mid+(row+delta-606.5)*m.sy, w=width*k;
      prop(x,y,.37,w*(j%2?dir:-dir),w*ratio*1.15,art);
      plantShadow(x,y-2*k,w*.46,w*.22,.36);
    }
  }
  const lastGardenShadow=shadow.length/8;
  // Both brass studs are inset 4.9% from the ends, 126 units apart.
  for(const [x,y,u,v,,h,z] of m.rails){
    if(y!==v||z<=0||Math.abs(x-u)<200*k)continue;
    const cx=mid+Math.sign(x-mid)*382*k;
    prop(cx,y+20*k,z+h*.32,140*k,45*k,mat.garland);
    for(const dx of [-36,36])lamps.push([cx+dx*k,y+16*k,z+10*k,1/(40*k)]);
    lamps.push([cx,y+16*k,z+22*k,-1/(20*k)]);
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
    shadow.length=shadowStart;
    const [x,y]=p,side=Math.abs(x-mid)>300*k;
    if(!side&&y<mid){
      // Contact falls from the bottom step, immediately behind the lip.
      occlusion(rect(x-36*k,y,x+36*k,y,21*k),0,k*11,.62);
    }else if(side){
      // The back of the jamb sits in the planting bed, not on the road.
      const dir=Math.sign(mid-x),bx=x-dir*39*k;
      prop(bx,y-26*k,.4,dir*33*k,24*k,dir>0?mat.elder:mat.snowberry);
      prop(bx-dir*7*k,y+6*k,.4,dir*43*k,30*k,mat.cluster);
      prop(bx-dir*2*k,y+17*k,.5,-dir*32*k,19*k,dir>0?mat.aster:mat.fern);
      prop(bx,y+39*k,.4,-dir*34*k,22*k,dir>0?mat.maple:mat.plume);
    }
    lamps.push([...p,k*6,-1/(k*(side?89:70))]);
  }
  const mistStart=solid.length/8;
  // Keep the translucent tips in the blended pass, after the stone below.
  for(const args of braziers)prop(...args,mat.brazier);
  for(const [x,y,z] of vapor){
    prop(x+3*k,y+.8,z,34*k,56*k,mat.smoke);
    if(Math.abs(x-mid)<210*k)prop(x-k,y+1,z-k*2,22*k,44*k,mat.smoke);
  }
  const buffer=new Float32Array(solid.length+shadow.length);
  buffer.set(solid);buffer.set(shadow,solid.length);
  const attributes=new Float32Array(buffer.length/8*3);
  attributes.set(materials);
  // Hide contacts belonging to small props along with them in grey mode.
  for(let i=firstGardenShadow;i<lastGardenShadow;i++)attributes[materials.length+i*3+2]=mat.outcrop;
  return {buffer,count:solid.length/8,attributes,lamps,mistStart,obstacles};
}

export class ModelRenderer {
  constructor(){
    const canvas=this.canvas=document.createElement("canvas");
    this.gl=canvas.getContext("webgl2",{alpha:true,antialias:true,preserveDrawingBuffer:true});
    this.obstacles=[];
    canvas.addEventListener("webglcontextlost",e=>{
      if(this.disposed)return;
      e.preventDefault();
      this.controller.abort();
      this.program=this.impacts=null;
      this.loaded=this.ready=false;
    });
    canvas.addEventListener("webglcontextrestored",()=>{if(!this.disposed)this.init()});
    this.textured=true;
    this.lightData=new Float32Array(4*maxLights);
    this.init();
  }
  init(){
    this.controller?.abort();
    const ctrl=this.controller=new AbortController();
    this.ready=this.loaded=false;
    this.error=null;
    this.setup(ctrl.signal).catch(error=>{
      if(ctrl.signal.aborted)return;
      console.error("Could not prepare island renderer",error);
      this.error=error;
      this.onLoad?.();
    });
  }
  async setup(signal){
    const gl=this.gl;
    // Submit all four programs before asking the driver for any locations.
    // The loading screen, preview chart and socket keep running meanwhile.
    const [program,portal,tide]=await Promise.all([
      linkAsync(gl,vs,fs),preparePortal(gl),prepareTide(gl)
    ]);
    if(signal.aborted)return;
    gl.useProgram(program);
    this.portals=portalPass(gl,program,portal);
    this.tide=tidePass(gl,impactUnit+1,tide);
    gl.useProgram(program);
    this.program=program;this.view=gl.getUniformLocation(program,"view");
    gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo=gl.createBuffer());
    for(const [i,n,offset] of [[0,3,0],[1,3,12],[2,2,24]]){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,this.appearance=gl.createBuffer());
    gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,3,gl.FLOAT,false,12,0);
    this.uniform={};
    for(const id of ["coastMask","claim","painted","unit","chart","portalRows","clock","pierOffset","ringCenters[0]","lamps[0]","lightCount"])this.uniform[id]=gl.getUniformLocation(program,id);
    if(this.layout)this.upload(this.layout);
    uploadMaterials(gl,program,signal).then(()=>{
      if(!signal.aborted)this.loaded=true;
    }).catch(error=>{
      if(!signal.aborted)console.warn("Model Map 2K materials unavailable",error);
    }).finally(()=>{
      if(!signal.aborted){this.ready=true;this.last=null;this.onLoad?.()}
    });
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(.115,.115,.115,1);
    this.impacts=null;
    makeBloodPass(gl,program,impactUnit).then(pass=>{
      if(!signal.aborted)this.impacts=pass;
    }).catch(err=>console.warn("Model Map impacts unavailable",err));
  }
  upload(layout){
    this.layout=layout;
    if(!this.program)return;
    const {buffer,count,attributes,lamps,mistStart,obstacles}=terrainMesh(layout),gl=this.gl;
    this.obstacles=obstacles;
    this.lamps=lamps;this.portals.upload(layout);
    this.bakeCoast=true;
    gl.uniform2f(this.uniform.chart,layout[2]/2,layout[7].model.sy);
    const {k,sy,arena}=layout[7].model;
    const mid=layout[2]/2;
    gl.uniform4fv(this.uniform.portalRows,layout[7].runes.map(([,y])=>(y-mid)/sy));
    gl.uniform1f(this.uniform.unit,k);
    gl.uniform1f(this.uniform.pierOffset,Math.abs(arena.wings[0][0]-layout[2]/2)/k+gatePierOffset);
    gl.uniform2fv(this.uniform["ringCenters[0]"],layout[7].model.rings.flat());
    gl.bindBuffer(gl.ARRAY_BUFFER,this.appearance);
    gl.bufferData(gl.ARRAY_BUFFER,attributes,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER,buffer,gl.STATIC_DRAW);
    this.mistStart=mistStart;this.solid=count;this.shadows=buffer.length/8-count;
    this.last=null;
  }
  render(width,height,x,y,w,h,marks=0){
    const c=this.canvas,gl=this.gl;
    if(!this.program)return c;
    if(c.width!==width||c.height!==height){
      c.width=width;c.height=height;gl.viewport(0,0,width,height);this.last=null;
    }
    const painted=this.textured&&this.loaded;
    const animated=painted&&!this.calm;
    const tick=animated||marks?Math.floor(performance.now()*.04):0;
    const time=animated?tick/40:0;
    if(this.last&&this.last[0]===x&&this.last[1]===y&&this.last[2]===w&&this.last[3]===h&&
       this.last[4]===tick&&this.last[5]===marks&&this.last[6]===time)return c;
    gl.uniform1f(this.uniform.clock,time);
    gl.uniform1i(this.uniform.painted,painted);
    if(painted){
      if(this.bakeCoast){
        this.tide.bake(this.layout,this.view,this.uniform.coastMask,this.mistStart);
        this.bakeCoast=false;
      }
      const lights=this.lightData;
      let count=0;
      for(const [a,b,z,f] of this.lamps){
        const r=1/(Math.abs(f)>1?Math.abs(f)-1:Math.abs(f));
        if(a<x-r||a>x+w+r||b-z<y-2*r||b-z>y+h+2*r)continue;
        lights[count++]=a;lights[count++]=b;lights[count++]=z;lights[count++]=f;
        if(count===lights.length)break;
      }
      if(count)gl.uniform4fv(this.uniform["lamps[0]"],lights,0,count);
      gl.uniform1i(this.uniform.lightCount,count/4);
      gl.clearColor(.023,.037,.054,1);
    }else gl.clearColor(.115,.115,.115,1);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(this.view,x,y,2/w,-2/h);
    gl.uniform1f(this.uniform.claim,this.claim??-1);
    gl.drawArrays(gl.TRIANGLES,0,this.mistStart);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.BLEND);gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES,this.solid,this.shadows);
    if(painted)gl.drawArrays(gl.TRIANGLES,this.mistStart,this.solid-this.mistStart);
    gl.depthMask(true);
    if(painted)this.portals.draw(x,y,w,h,time);
    gl.disable(gl.BLEND);
    if(painted){
      this.tide.draw(x,y,w,h,time,this.layout,!!this.calm);
      gl.useProgram(this.program);
    }
    this.last=[x,y,w,h,tick,marks,time];
    return c;
  }
  dispose(){
    const gl=this.gl;
    this.disposed=true;
    this.controller.abort();
    if(this.program){
      this.portals.dispose();this.tide.dispose();
      gl.deleteBuffer(this.appearance);gl.deleteBuffer(this.vbo);gl.deleteProgram(this.program);
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.canvas.width=this.canvas.height=1;
  }
}
