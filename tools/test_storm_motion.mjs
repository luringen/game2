// Exercise the actual packed Meshy rig and measure toe travel on the chart.
import assert from "node:assert/strict";
import {animateCrew} from "../js/lighting.js";
import {movement} from "../js/movement.js";
import {sampleRemote,interpolate} from "../js/helm.js";
import {sovereignRig} from "../js/sovereign.js";
import {readFileSync} from "node:fs";
const {anchors,skeleton}=JSON.parse(readFileSync(new URL("../img/tempest.json",import.meta.url)));
const rig=sovereignRig(anchors,skeleton);
const unplanted=sovereignRig(anchors,skeleton);
function toe(pose,sign){
  const side=sign>0?"Left":"Right";
  const k=16*Object.keys(anchors).indexOf(side+"ToeBase");
  const [x,y,z]=anchors[side+"Toe_End"];
  return [0,1,2].map(j=>pose[k+j]*x+pose[k+j+4]*y+pose[k+j+8]*z+pose[k+j+12]);
}

function route(fps,direction,speed,aim){
  const dt=1/fps,f={look:{key:"jarl"},hero:{harbor:true},x:0,y:0,angle:aim??direction};
  const prev=[],offset=[],raw=[];
  for(let n=0;n<fps*3;n++){
    const t=n*dt;
    f.frameX=f.x;f.frameY=f.y;
    f.x+=speed*Math.cos(direction)*dt;
    f.y+=speed*Math.sin(direction)*dt;
    if(aim!=null){f.fireAngle=aim;f.firedAt=t}
    animateCrew(f,dt,t,.65);
    const a=f.archonFacing,c=Math.cos(a),s=Math.sin(a);
    const motion=rig(f,t,a),source=unplanted({...f,stormStep:null},t,a);
    for(const i of [0,1]){
      const project=({pose})=>{
        const [u,v,z]=toe(pose,i?-1:1);
        assert.ok(Number.isFinite(z)&&z>=-.951);
        return [f.x+f.stormStep.scale*(s*u-c*v),f.y-f.stormStep.scale*(.484*(c*u+s*v)+.875*z)];
      };
      const [x,y]=project(motion),[X,Y]=project(source);
      const u=f.stride/(2*Math.PI)-.397-.5*i;
      if(t>1&&Math.abs(u-Math.round(u))<.06&&prev[i].support){
        offset.push(Math.hypot(x-prev[i].x,y-prev[i].y)*fps);
        raw.push(Math.hypot(X-prev[i].X,Y-prev[i].Y)*fps);
      }
      prev[i]={x,y,X,Y,support:Math.abs(u-Math.round(u))<.06};
    }
  }
  const mean=v=>v.reduce((a,b)=>a+b,0)/v.length;
  return [f.stride,mean(offset),mean(raw)];
}
for(const fps of [30,60,144]){
  for(const aim of [null,0]){
    const results=Array.from({length:8},(_,i)=>route(fps,i*Math.PI/4,movement.player.speed,aim));
    assert.ok(results.every(([s])=>Math.abs(s-results[0][0])<1e-6));
    const mean=i=>results.reduce((a,r)=>a+r[i],0)/8;
    assert.ok(mean(1)<mean(2)*.35);
    assert.ok(results.every(([,ik,raw])=>ik<raw));
    console.log(fps,aim==null?"travel":"fixed aim","support drift (chart units/s)",mean(2).toFixed(1),"->",mean(1).toFixed(1));
  }
}

// Reversals, speed modifiers, moving casts, braking and teleport invalidation.
for(const fps of [30,60,144]){
  const f={look:{key:"jarl"},hero:{harbor:true},x:0,y:0,angle:0};
  const dt=1/fps;
  let t=0,last;
  for(const speed of [322,-322,118,435,0]){
    for(let i=0;i<fps;i++){
      const stride=f.stride||0;
      f.frameX=f.x;f.frameY=f.y;
      f.x+=speed*dt;
      if(i===3){
        f.firedAt=t;f.fireAngle=Math.PI;
        f.launches=[{at:t,slot:"a",hand:0},{at:t+.075,slot:"a",hand:1}];
      }
      animateCrew(f,dt,t,.65);
      const a=f.archonFacing;
      const expected=(stride+Math.abs(speed)*dt*Math.PI*2/f.stormStep.length)%(Math.PI*2);
      assert.ok(Math.abs(f.stride-expected)<1e-6);
      if(last!=null)assert.ok(Math.abs(Math.atan2(Math.sin(a-last),Math.cos(a-last)))<35*dt);
      last=a;
      const pose=rig(f,t,a);
      assert.ok(pose.pose.every(Number.isFinite));
      if(i===3+Math.round(.05*fps))assert.ok(pose.coil[0]>.7&&pose.coil[1]===0);
      if(i===3+Math.round(.125*fps))assert.ok(pose.coil[1]>.7&&pose.coil[0]===0);
      t+=dt;
    }
  }
  assert.ok(f.gait<.001);
  f.x+=600;animateCrew(f,dt,t,.65);
  assert.equal(f.stormStep,null);
}

// A bursty 20 Hz feed should settle at the last confirmed location without
// pushing a remote actor beyond the latest point, even when packets bunch up.
const other={look:{key:"jarl"},hero:{harbor:true},x:0,y:0};
let packet=0;
for(let frame=0;frame<300;frame++){
  const t=frame/120;
  if(packet<40&&t>=packet*.05+.014*Math.sin(packet*2.7)){
    packet++;sampleRemote(other,{x:packet*15,y:0},t,false);
  }
  const x=other.x;
  interpolate(other,1/120,true);
  assert.ok(other.x>=x&&other.x<=packet*15);
}
assert.equal(other.x,600);
console.log("Turns, stops, speed changes, release hands and remote interpolation OK");
