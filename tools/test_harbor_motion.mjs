import assert from "node:assert/strict";
import {crewPose,newCrewActor} from "../js/harbor-motion.js";

for(const role of ["swabbie","raider","gunner","captain","warden"]){
  const u=["isle3-0",role,100,100,55,55,Math.PI/2,0,null,0,0,0,0];
  const f=newCrewActor(u,0);
  const draw=(at,calm=false)=>crewPose(f,u,at,at,calm);
  const idle=draw(0);
  assert.ok(idle<10);
  assert.notEqual(draw(.2),idle);
  u[3]+=12;
  assert.ok(draw(.25)>=10&&draw(.26)<22);
  u[7]=1;
  u[13]=role==="warden"?720:400;
  assert.equal(draw(.3),22);
  u[13]=30;
  assert.equal(draw(.69),27);
  // Only an actual release holds the attack angle through impact.
  u[7]=0;u[13]=0;u[14]=Math.PI/2;u[6]=-Math.PI/2;
  assert.equal(draw(.72),28);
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
