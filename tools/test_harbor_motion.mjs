import assert from "node:assert/strict";
import {crewPose,newCrewActor} from "../js/harbor-motion.js";
import {movement} from "../js/movement.js";
import {keyLight} from "../js/harbor-light.js";

{
  const u=["isle6-0","swabbie",10,10,55,55,0,0,null,0,0,0,3];
  const f=newCrewActor(u,0);
  f.skin={clan:"frost"};
  crewPose(f,u,0,0);
  u[6]=Math.PI;
  crewPose(f,u,.05,.05);
  assert.ok(f.meshAngle>0&&f.meshAngle<=.14);
  u[13]=0;u[14]=Math.PI;
  crewPose(f,u,.1,.1);
  assert.ok(Math.abs(f.meshAngle-Math.PI)<1e-6);
}

// Equal-strength light sources used to swap the entire shadow direction
// at the midpoint. Crossing that boundary should now be continuous.
{
  const scene={runes:[],lights:[[-12,0,26,"#ffab469c"],[12,0,26,"#09dfff50"]]};
  const a=keyLight(scene,-.01,0,0),b=keyLight(scene,.01,0,0);
  assert.ok(Math.abs(a.x-b.x)<.01&&Math.abs(a.red-b.red)<1);
  assert.ok(a.power>.75&&a.red>90&&a.blue>90);
}

// Interpolate the 20 Hz transform once per packet. The animation clock
// must use the distance actually rendered, with no pause between packets.
for(const fps of [24,30,60,120,144,240]){
  const u=["isle2-0","swabbie",0,200,55,55,0,0,null,0,0,0,0];
  const f=newCrewActor(u,0);
  for(let i=0;i<fps*3;i++){
    const now=i/fps,n=Math.floor(now*20);
    u[2]=n*10;
    const x=f.x;
    crewPose(f,u,now,n/20);
    if(now>1){
      assert.ok(Math.abs((f.x-x)*fps-200)<25);
      assert.equal(f.prior,f.frame);
      assert.equal(f.drawFrame%48,10+(f.frame%48-9)%12);
      assert.ok(f.blend>=0&&f.blend<=1);
      assert.ok(f.lean>0&&f.lean<.057);
    }
    assert.ok(f.x<=u[2]);
  }
  const phase=(f.seed+f.x/movement.crew.stride.swabbie)%1;
  assert.ok(Math.abs(f.step-phase)<1e-6);
}

for(const role of ["swabbie","raider","gunner","captain","warden"]){
  const u=["isle3-0",role,100,100,55,55,Math.PI/2,0,null,0,0,0,0];
  const f=newCrewActor(u,0);
  const draw=(at,calm=false)=>crewPose(f,u,at,at,calm);
  const idle=draw(0);
  assert.ok(idle<10);
  assert.notEqual(draw(.2),idle);
  u[3]+=12;
  assert.ok(draw(.25)>=10&&draw(.26)<22);
  const turning=structuredClone(f),side=u.slice();
  side[6]=0;
  crewPose(turning,side,.32,.32);
  assert.ok(turning.blend<1&&turning.view===1);
  assert.equal(Math.floor(turning.prior/48),turning.view);
  u[7]=1;
  u[13]=role==="warden"?720:500;
  assert.equal(draw(.3),22);
  u[13]=30;
  assert.equal(draw(.69),27);
  // Only an actual release holds the attack angle through impact.
  u[7]=0;u[13]=0;u[14]=Math.PI/2;u[6]=-Math.PI/2;
  assert.equal(draw(.72),28);
  assert.equal(f.drawFrame,f.frame);
  assert.equal(f.lean,0);
  assert.equal(f.prior,null);
  u[13]=-120;
  assert.equal(draw(.84),30);
  u.length=13;
  u[4]-=9;
  assert.equal(draw(1.1),96+36);
  u[6]=Math.PI;
  u[10]=1;
  assert.equal(draw(1.2),48+37);
  assert.ok(f.flip);
  u[10]=0;
  assert.equal(draw(1.6,true),48);
  assert.equal(draw(2.1,true),48);
}
console.log("Campaign crew, all five roles: idle, pursuit, windup, strike, hit, stun and calm mode OK");
