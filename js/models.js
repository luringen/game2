import {drawHex} from "./hex.js";
import {begin,solid,project,fingers,relief,shoe,glove} from "./depth.js";

// Coat, lining, skin, fittings, magic, shoulder width, head scale.
const designs={
  jet:["#586826","#262138","#95c740","+e7ba55","!adff25",.88,1],
  wick:["#1b4754","#141d35","#45deaa","+e6a14a","!43ffbc",.98,1],
  pearl:["#ae245c","#351d4c","#f2ac75","+ffcf78","!80f2ff",.85,.94],
  hex:["#6d369d","#27123f","#9753ac","+e4ac51","!ff90fd",1.04,1],
  brine:["#4262b2","#242355","#95ccf6","+b1e6ff","!80faff",.87,.94],
  rook:["#b12130","#42182b","#b96c42","+ffbe4d","!ff9739",1.14,1],
  dredge:["#674033","#27343b","#45251d","+c38a42","!ffd052",1.23,1.08],
  jarl:["#59343e","#231b2b","#653238","+b85a35","!ff6314",1.23,1],
  echo:["#62288a","#25143c","#c2a3da","+d3a267","!e688ff",1,1],
  astra:["#bd2926","#22264d","#ef4630","+ffc960","!ffd852",.94,1]
};
const black="#130f20",white="#fff2d6",boot="#38202a",tau=Math.PI*2;
const {sin,cos,hypot}=Math;
const mul=(v,s)=>[v[0]*s,v[1]*s,v[2]*s];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mix=(a,b,t)=>add(mul(a,1-t),mul(b,t));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=v=>mul(v,1/(hypot(...v)||1));
const Y=[0,1,0],Z=[0,0,1];
function bead(p,r,color){solid(p,[r,0,0],[0,r,0],[0,0,r],color)}
function link(a,b,r,color,flat=1){
  const axis=add(b,mul(a,-1)),n=unit(axis);
  if(!hypot(...n))return;
  const u=unit(cross(n,Math.abs(n[2])>.94?Y:Z));
  solid(mix(a,b,.5),mul(axis,.5+r*.29/hypot(...axis)),mul(u,r),mul(cross(n,u),r*flat),color);
}
function band(a,b,t,r,h,color){
  const n=unit(add(b,mul(a,-1))),u=unit(cross(n,Math.abs(n[2])>.94?Y:Z));
  solid(mix(a,b,t),mul(n,h),mul(u,r),mul(cross(n,u),r),color);
}

// Grip coordinates are sampled from the weapon's actual animated transform.
const gear=document.createElement("canvas");
gear.width=gear.height=400;
const baseGear=gear.getContext("2d"),targets=[];
let closeup;
function gearLayer(c,key){
  if(key!=="hex")return baseGear;
  const m=c.getTransform();
  if(Math.hypot(m.a,m.b)<=2)return baseGear;
  if(!closeup){
    const sheet=document.createElement("canvas");
    sheet.width=sheet.height=1200;
    closeup=sheet.getContext("2d");
  }
  return closeup;
}
export function hold(c,x,y,side=1,open=0){
  const m=c.getTransform();
  const scale=c.canvas.width/200;
  targets[side<0?0:1]=[(m.a*x+m.c*y+m.e)/scale-100,(m.b*x+m.d*y+m.f)/scale-100,open,Math.atan2(m.b,m.a)];
}
export function character(c,f,t,sky,step,breath,drawWeapon){
  const key=f.look.key,angle=f.visualAim??f.angle;
  const [coat,dark,,gold,magic,size,head]=designs[key]??designs.rook;
  const floating=key==="wick"||key==="astra",hover=floating?-3+sin(t*3)*1.5:0;
  c.save();c.translate(0,hover);
  targets.length=0;
  const g=gearLayer(c,key);
  if(drawWeapon){
    const ratio=g.canvas.width/200;
    g.setTransform(ratio,0,0,ratio,100*ratio,100*ratio);g.clearRect(-100,-100,200,200);
    const view=f.shotView;
    if(view)f.shotView=view.multiply(c.getTransform()).multiply(g.getTransform().inverse());
    g.save();drawWeapon(g);g.restore();
    if(f.shotView)f.shotView=view;
  }
  if(key==="hex"&&drawHex(c,f,t,sky,targets,step,breath,drawWeapon?g.canvas:null)){
    c.restore();return;
  }
  begin(f.hitFlash||0,sky);
  const sx=sin(angle),sz=cos(angle),tilt=.27,up=Math.sqrt(1-tilt*tilt);
  const right=[sx,-sz*tilt,-sz*up],front=[sz,sx*tilt,sx*up],vertical=[0,up,-tilt];
  const recoil=Math.min(1,(f.recoil||0)/7),lunge=f.lunge||0;
  const lean=(f.strafe||0)*1.3+(f.turnLean||0)*1.2;
  const root=[lean+(f.walkX||0)*lunge*3-sz*recoil*1.6,(f.land||0)*4+(f.brace||0)*2+breath*.42,0];
  const at=(x,y,z)=>add(root,add(mul(right,x),add(mul(vertical,y),mul(front,z))));
  const ball=(x,y,z,a,b,d,col)=>solid(at(x,y,z),mul(right,a),mul(vertical,b),mul(front,d),col);
  const rod=(a,b,r,col,flat)=>link(at(...a),at(...b),r,col,flat);
  const dot=(x,y,z,r,col)=>bead(at(x,y,z),r,col);
  // Pelvis, gambeson, sash and double-breasted coat.
  ball(0,-2,0,9*size,11,6.6,coat);
  ball(0,-5,2,7*size,7,5,dark);
  ball(0,4,0,9.3*size,4,7,dark);
  ball(0,2.4,0,9.6*size,2.3,7.4,boot);
  ball(0,2.4,7.2,3,2.1,1,gold);ball(0,2.4,8,1.8,1.15,.5,black);
  for(const s of [-1,1]){
    rod([s*7,-9,3],[s*1,1,7],2.2,coat);
    rod([s*6,-9,5],[s*.8,1,7.8],.58,gold);
    for(let n=0;n<3;n++)dot(s*3,-5+n*2.35,6.8,.72,gold);
    rod([s*5,1,-4],[s*9,8,-6],3.2,coat,.52);
  }
  // Cross belts, collar and back seam stay attached through the turn.
  rod([-6,-8,-5],[6,2,-7],1.45,boot);
  rod([-6,-8,-6],[6,2,-8],.4,gold);
  ball(0,-8,0,10*size,2.1,7.8,gold);
  ball(0,-7,0,10*size,1.65,7.8,dark);
  for(const s of [-1,1]){
    rod([s*7,1,4],[s*9,8,2],2.35,coat);
    rod([s*7,2,6],[s*9,8,4],.5,gold);
    dot(s*6,2,-5,.87,gold);
  }
  if(!floating){
    const walk=[f.walkX??sz,0,f.walkY??sx];
    for(const s of [-1,1]){
      const stride=step*s*(1-.64*lunge),lift=Math.max(0,s*cos(f.stride??t*10))*(f.gait??0);
      const hip=at(s*4.4*size,4,0);
      const ankle=add(at(s*(key==="hex"?8:5.7)*size,16-lift*4-lunge*3,0),[walk[0]*stride*8,walk[2]*stride*5,walk[2]*stride*6]);
      const knee=add(mix(hip,ankle,.5),mul(front,1.6+lift*3));
      link(hip,knee,3.8*size,dark);link(knee,ankle,3.3*size,boot);
      bead(knee,3.25*size,coat);bead(add(knee,mul(front,2)),2*size,gold);
      band(knee,ankle,.39,3.5*size,1.15,gold);band(knee,ankle,.76,3.2*size,1.3,dark);
      shoe(key,ankle,sz,sx,size,lift);
    }
  }else if(key==="wick"){
    for(let i=0;i<8;i++){
      const a=i*tau/8;
      rod([7*cos(a),3,5*sin(a)],[10*cos(a+.35),11+2*sin(t*4+i),8*sin(a+.35)],2.9,dark);
      rod([6*cos(a),8,5*sin(a)],[5*cos(a+t),16+3*sin(t*3+i),5*sin(a+t)],1.5,i%2?magic:"#149e83");
    }
  }else{
    const left=f.hero?.storm||0;
    const spread=sin(Math.max(0,Math.min(1,left*5,(2-left)*5))*Math.PI/2);
    const flap=sin(t*7)*(3+spread*8);
    for(const s of [-1,1])for(let i=0;i<8;i++){
      const x=19-i*1.1+spread*(22-i*1.6);
      const y=-6+i*1.9+flap-spread*(23-i*1.5);
      rod([s*7,-6,-3],[s*x,y,-5],2.65,i<3?coat:i===3?gold:spread>.6?white:"#375abf");
      rod([s*9,-6,-1],[s*x,y,-4],.48,i<4?gold:"#9bd3ff");
    }
    for(let i=-3;i<=3;i++)rod([i*1.6,2,-2],[i*3,14-Math.abs(i)*2,-10],2.2,i%2?coat:"#366acc");
  }

  // The head is a view-dependent relief. The shoulders and both hands
  // are always generated by the skeleton, never taken from the atlas.
  relief(key,angle,root,step,lean,head);
  // Exactly one articulated chain per shoulder. Convert each weapon grip
  // from its projected location back onto the model's hand plane.
  for(const s of [-1,1]){
    const target=targets[s>0?1:0];
    const shoulder=at(s*10*size,-4,0);
    const wrist=target?[target[0],target[1],sx*10+5-s*sz*3]:
      key==="hex"?add(at(s*16,6+step*s,1-step*s*4),[-sz*(10+5*Math.abs(sz)),0,6]):
      at(s*12*size,5+step*s,3-step*s*5);
    const elbow=add(mix(shoulder,wrist,.48),add(mul(right,s*3),[0,4.5,-2]));
    link(shoulder,elbow,4.1*size,coat);
    bead(shoulder,4.75*size,dark);
    band(shoulder,elbow,.14,5.25*size,2.6,coat);
    band(shoulder,elbow,.27,5*size,.85,gold);
    const badge=add(shoulder,mul(right,s*4.4*size));
    bead(badge,2.1,gold);bead(add(badge,mul(right,s)),1.54,magic);
    if(key==="rook"||key==="echo"||key==="astra"){
      for(let i=-2;i<=2;i++){
        const p=add(badge,mul(front,1.7*i));
        link(p,add(p,[0,4.7,0]),.65,gold);
      }
    }
    band(shoulder,elbow,.67,4.05*size,.85,dark);
    band(shoulder,elbow,.58,4.16*size,.45,gold);
    bead(elbow,3.55*size,dark);
    link(elbow,wrist,3.6*size,coat);
    band(elbow,wrist,.42,3.94*size,1.8,dark);
    band(elbow,wrist,.7,3.64*size,.93,gold);
    bead(add(mix(elbow,wrist,.5),[0,0,3]),1.2,magic);
    band(elbow,wrist,.85,3.2*size,.7,coat);
    const near=!!target&&sx>=-.44;
    fingers(near);
    glove(key,wrist,elbow,s,target?.[2]||0,near,!target,t);
    fingers(false);
  }
  project(c,drawWeapon?()=>c.drawImage(g.canvas,-100,-100,200,200):null,!!drawWeapon&&sx<-.44);
  c.restore();
}
