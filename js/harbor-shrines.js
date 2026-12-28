import {buildQuay,RISE} from "./quay-geometry.js";

// The gate is built once, with +Y towards the playable side. All four
// copies use the same local coordinates, including the water and its UVs.
const {sin,cos,PI}=Math,tau=2*PI;
// Lean only the south arch seaward. Keep each horizontal course level
// and the entire sill fixed at the original crossing. The instanced
// shader uses the same basis as the chart, foliage and shadow hull.
export const southLean=sin(35*PI/180),southRise=cos(35*PI/180);
export function archSection(c,v,h){
  return c<-.99?[v-h*southLean,h*southRise]:[v,h];
}
// Keep the gate separate from the grove atlas (30 + layer), including
// barrels, carved guardians and wrecks. Mesh, chart and GLSL share IDs.
export const gateMaterials=Object.freeze({water:80,pool:81,bronze:82,stone:83,glass:84,spray:85});
const {stone,bronze,water,pool,glass,spray}=gateMaterials;
const rim=0xb3945c,patina=0x8c724d;
export function gateFrame(world,i){
  const [x,y]=world.runes[i],dx=world.objective[0]-x,dy=world.objective[1]-y;
  const length=Math.hypot(dx,dy);
  return [x,y,dy/length,-dx/length];
}

// The Reach arches sit inland. Two interlocking courses fill the recess
// from the back of their footings to the irregular coastal shelf. Keep the
// front course low under the south arch, which leans over its own bank.
export function gateRidge(x,y,c,s,place){
  const south=c<0;
  function ledge(u,d,w,h,z){
    place(x+c*u+s*d,y+s*u-c*d,c?w:h,c?h:w,z);
  }
  ledge(-41,84,59,68,south?26:41);
  ledge( 42,83,56,66,south?29:36);
  ledge(  4,91,67,72,south?23:46);
  ledge(-39,49,49,49,south?13:24);
  ledge( 39,49,49,49,south?12:28);
  ledge( -3,54,55,47,south?10:33);
}

// Only a confirmed server crossing fires the two ends of the same link.
const surge=new WeakMap();
export function wakeGates(layout,x,y,time){
  const world=layout[7];
  const end=world.runes.findIndex(([u,v])=>Math.hypot(x-u,y-v)<=world.portalReach);
  if(end<0)return;
  if(!surge.has(layout))surge.set(layout,new Float64Array(4).fill(-10));
  const starts=surge.get(layout);
  starts[end]=starts[world.links[end]]=time;
}
export function tidePower(layout,i,time){
  const t=time-(surge.get(layout)?.[i]??-10);
  if(t<=0||t>=1.24)return 0;
  const a=Math.min(1,t/.18),b=Math.max(0,(t-.18)/1.06);
  return a*a*(3-2*a)*(1-b*b*(3-2*b));
}

export function tidalGate({block,quad,line,tube,moving}){
  moving(1);
  // Concentric courses sit just above the wet, engraved bed.
  const pad=(a,r,z)=>[r*cos(a),r*sin(a),z];
  for(let i=0;i<24;i++){
    const a=tau*i/24,b=tau*(i+1)/24,h=2.65+.15*cos(i*11);
    const p=(u,r,z=h)=>pad(u,r,z);
    const l=a+.003,r=b-.003;
    const top=[0x747f7c,0x646e6a,0x717c77,0x677374,0x7e8984][i%5];
    quad(p(l,26),p(l,34),p(r,34),p(r,26),top,stone);
    quad(p(l,34),p(l,34.65,h-.61),p(r,34.65,h-.61),p(r,34),0x92a098,stone);
    quad(p(l,34.65,h-.61),p(l,34.7,-.3),p(r,34.7,-.3),p(r,34.65,h-.61),0x404c50,stone);
    quad(p(l,26),p(r,26),p(r,25.4,2.1),p(l,25.4,2.1),patina,bronze);
    line(p(a,25.8,2.68),p(b,25.8,2.68),.26,rim,bronze);
    if(i%6===0){
      const gem=(u,d)=>p(u,d,2.91);
      quad(gem(a,27.1),gem(a-.076,30),gem(a,33),gem(a+.076,30),0x429b91,glass);
    }
    const middle=[0,0,2.23],uv=u=>[cos(u),sin(u)];
    quad(middle,p(a,26,2.23),p(b,26,2.23),middle,0x30474a,pool,[[0,0],uv(a),uv(b),[0,0]]);
  }

  // Distinguish the arch from the flat pad within the same instance.
  moving(-1);
  const y=-20,z=29;
  for(const s of [-1,1]){
    const x=s*28;
    block(x,y,0,14.4,16,5.9,0x4c575c,stone,0,.8);
    for(let i=0;i<3;i++)block(x,y,5.9+i*6.8,11.4,11.8,6.8,0x657277,stone,0,.42);
    block(x,y,26.2,14.1,14.1,2.8,0x88928f,stone,0,.46);
    for(const dir of [-1,1]){
      const q=y+6.04*dir;
      block(x,q,7,3,.65,17,0x1c2a2b,stone);
      block(x,q+.41*dir,8,1,.46,15,0x267677,glass);
      for(const h of [6.9,23.3])block(x,q,h,3.8,1.3,1,patina,bronze,0,.24);
    }
  }
  // Individually bevel the arch stones on both faces. The central course
  // is a little proud of the others and carries a cast anchor on each face.
  const at=(a,r,t)=>[r*cos(a),y+t,z+r*sin(a)];
  for(let j=0;j<17;j++){
    const a=PI*j/17+.002,b=PI*(j+1)/17-.002,key=j===8;
    const R=key?36.4:33.6+.6*sin(17*j),D=key?7.2:5.7+.3*cos(j*2.7);
    const col=[0x687476,0x7b8581,0x5b686f,0x68777c,0x72827e][j%5];
    for(const s of [-1,1]){
      const f=D*s,k=(D-.65)*s;
      const l=at(a,22.2,f),r=at(b,22.2,f),u=at(a,R-.68,f),v=at(b,R-.68,f);
      // Recess the architrave into each block, leaving a narrow raised
      // bronze lip and a dark water-worn groove under the outer course.
      const face=(angle,radius,offset)=>at(angle,radius,f+s*offset);
      const band=(d,e,h,g,tint,material=stone)=>
        quad(face(a,d,h),face(a,e,g),face(b,e,g),face(b,d,h),tint,material);
      band(22.2,23.1,0,.62,0x84684b,bronze);
      band(23.1,23.7,.62,.62,0xd3af73,bronze);
      band(23.7,24.4,.62,-.51,0x424a48);
      band(24.4,25.9,-.51,-.51,0x3c5455);
      band(25.9,26.6,-.51,0,0x827453,bronze);
      band(26.6,R-.68,0,0,col);
      quad(u,at(a,R,k),at(b,R,k),v,0xa3b1a8,stone);
      quad(l,r,at(b,21.6,k),at(a,21.6,k),0x64655a,bronze);
      line(l,r,.43,rim,bronze);
      if(j===3||j===13||key){
        line(face(a,21.5,.84),face(a,R,.84),.61,rim,bronze);
        line(face(a,R,.84),u,.64,patina,bronze);
      }
    }
    const d=D-.65;
    quad(at(a,R,d),at(a,R,-d),at(b,R,-d),at(b,R,d),col,stone);
    quad(at(a,21.6,-d),at(a,21.6,d),at(b,21.6,d),at(b,21.6,-d),0x486063,stone);
    for(const t of [a,b])quad(at(t,21.6,-d),at(t,R,-d),at(t,R,d),at(t,21.6,d),0x343936,stone);
  }
  // One suspension eye above the keystone, a bronze shank wrapping
  // across the top, then the flukes in relief on the two vertical faces.
  const lug=a=>[1.9*cos(a),y,69.2+1.9*sin(a)];
  for(let i=0;i<12;i++)line(lug(tau*i/12),lug(tau*(i+1)/12),.64,rim,bronze);
  line([0,y,65],[0,y,67.5],1,rim,bronze);
  line([0,y-8.15,65.6],[0,y+8.15,65.6],1,rim,bronze);
  for(const s of [-1,1]){
    const p=(u,v)=>[u,y+s*8.15,60+v];
    line(p(0,5.6),p(0,-6.8),1.01,rim,bronze);
    line(p(-5,2.7),p(5,2.7),.68,rim,bronze);
    for(const d of [-1,1]){
      line(p(0,-6.8),p(d*4.5,-4.7),1,rim,bronze);
      line(p(d*4.5,-4.7),p(d*6.6,-2),.94,rim,bronze);
      tube(p(d*6.1,-3.3),p(d*7.3,.4),1.94,0,rim,bronze,4);
    }
  }

  // Pendulous ivy breaks up the outside of the arch, with a folded
  // midrib on each leaf to pick up the warm light from below.
  for(const s of [-1,1])for(let n=0;n<3;n++){
    const length=[9,14,7][n],side=n===2?-1:1;
    let a=[s*(21+n*2.7),y+side*7.4,54-n];
    for(let i=0;i<length;i++){
      const b=[a[0]+s*(.45+.53*sin(i)),a[1],a[2]-1.46];
      line(a,b,.12,0x535427,26);
      const dir=i%2?1:-1;
      const tip=[a[0]+dir*2.5,a[1]+side*.9,a[2]-3];
      const rib=[a[0]+dir*1.1,a[1]+side*.97,a[2]-1.45];
      quad(a,[a[0]+dir*1.9,a[1]+side*.4,a[2]-.52],tip,rib,0x839637,26);
      quad(a,rib,tip,b,0x417035,26);
      a=b;
    }
  }

  // A convex wave in the centre spills out of the doorway and flattens
  // into the pool. The transverse profile is visible at the two side gates.
  function point(i,j,side){
    const u=i/16-1,v=j/24;
    const h=2.02+v*(z-2.02+22.5*Math.sqrt(1-u*u));
    const bow=(1-u*u)*sin(v*PI);
    const spill=(1-v)**4*(1-u*u);
    const depth=side>0?4.7+9*bow+6*spill:-2.8-1.6*bow;
    return [22.8*u,y+depth,h];
  }
  for(const side of [1,-1])for(let j=0;j<24;j++)for(let i=0;i<32;i++){
    const v=[point(i,j,side),point(i,j+1,side),point(i+1,j+1,side),point(i+1,j,side)];
    quad(...v,side>0?0xffffff:0,water,v.map(([x,,h])=>[x/22.8,(h-27)/24.7]));
  }
  // Small drops are part of the same mesh and inherit its instance frame.
  moving(1);
  for(let j=0;j<23;j++){
    const a=j*2.4,r=19+6*sin(4*j);
    const p=[cos(a)*r,-6+sin(j*3.1)*12,3+Math.abs(sin(a))*16];
    const v=(u,h)=>[p[0]+u,p[1]+u*.76,p[2]+h];
    quad(v(-.28,0),v(0,.66),v(.28,0),v(0,-.66),0x74ffec,spray,Array(4).fill([j*.618,0]));
  }
  moving(0);
}

// The chart and loading fallback project the same local gate mesh. No
// camera-facing portal sheet, nor a second layer over the WebGL effect.
let chart;
export function chartGate(ctx,x,y,i){
  chart??=buildQuay(null,{kind:"forest",build:tidalGate});
  const v=chart.vertices,c=cos(i*PI/2),s=sin(i*PI/2),faces=[];
  for(let k=0;k<v.length;k+=52){
    const type=v[k+11];
    if(type===spray)continue;
    const points=[];
    let depth=0;
    for(let j=k;j<k+52;j+=13){
      const [u,h]=archSection(v[j+12]<0?c:1,v[j+1],v[j+2]);
      const f=s*v[j]+c*u;
      points.push([c*v[j]-s*u,f-RISE*h]);
      depth+=f*RISE+h;
    }
    const tone=type===water?"#119898":type===pool?"#1a4748":type===glass?"#48e6dc":
      "rgb("+[8,9,10].map(b=>Math.floor(v[k+b]*(type===bronze?200:136)))+")";
    faces.push({depth,points,tone});
  }
  ctx.save();ctx.translate(x,y);
  ctx.lineWidth=.44;
  for(const face of faces.sort((a,b)=>a.depth-b.depth)){
    ctx.beginPath();
    for(const p of face.points)ctx.lineTo(...p);
    ctx.closePath();ctx.fillStyle=ctx.strokeStyle=face.tone;
    ctx.fill();ctx.stroke();
  }
  ctx.restore();
}
