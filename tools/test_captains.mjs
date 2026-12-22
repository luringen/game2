import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rigFor,profiles} from "../js/captain-motion.js";
import {animateCrew} from "../js/lighting.js";

const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const point=(p,i,v)=>v.map((_,j)=>p[i+j]*v[0]+p[i+j+4]*v[1]+p[i+j+8]*v[2]+p[i+j+12]);
for(const [hero,profile] of Object.entries(profiles)){
  const {locomotion,grip}=profile;
  const {anchors}=JSON.parse(readFileSync(new URL("../img/"+hero+".json",import.meta.url)));
  const move=rigFor(anchors,profile);
  const index=name=>Object.keys(anchors).indexOf(name)*16;
  const walking=locomotion==="ground";
  for(const fps of [30,60,90,144,240]){
    const f={angle:Math.PI-.015,x:0,y:0,look:{key:walking?"rift":"jarl"}};
    for(let i=0;i<fps*3;i++){
      const t=i/fps;
      f.frameX=f.x;f.frameY=f.y;
      if(t<1)f.x+=300/fps;
      else if(t<2)f.y-=260/fps;
      f.angle=t<1?Math.PI-.015:-Math.PI+.015;
      animateCrew(f,1/fps,t);
      assert.ok(Math.abs(f.hipTrail)<.04);
      const {pose,tip,socket}=move(f,t,f.visualAim);
      assert.ok(pose.every(Number.isFinite)&&Number.isFinite(tip.x+tip.y));
      const hand=anchors.RightHand;
      const palm=point(pose,index("RightHand"),walking?[hand[0]-.044,hand[1],hand[2]-.05]:hand);
      assert.ok(dist(palm,point(pose,pose.length-16,[0,0,-grip]))<1e-5);
      if(!walking){
        assert.ok(dist(socket,point(pose,pose.length-16,[0,0,profile.tip]))<1e-5);
        const original=pose.slice();
        assert.deepEqual(move({...f,stride:f.stride+Math.PI},t,f.visualAim).pose,original);
        const [x,y,z]=socket,c=Math.cos(f.visualAim),s=Math.sin(f.visualAim);
        assert.ok(Math.abs(tip.x-37.44*(s*x-c*y))<1e-5);
        assert.ok(Math.abs(tip.y-37.44*(.484*(c*x+s*y)-.875*z)+9.6)<1e-5);
        continue;
      }
      const feet=[];
      for(const side of ["Right","Left"]){
        const thigh=index(side+"UpLeg"),shin=index(side+"Leg"),foot=index(side+"Foot");
        const ankle=anchors[side+"Foot"],knee=anchors[side+"Leg"];
        assert.ok(dist(point(pose,thigh,knee),point(pose,shin,knee))<1e-5);
        assert.ok(dist(point(pose,shin,ankle),point(pose,foot,ankle))<1e-5);
        const pos=point(pose,foot,ankle);
        assert.ok(pos[2]>=ankle[2]-.001);
        feet.push(pos);
      }
      assert.ok(feet[0][0]<feet[1][0]);
      assert.ok(Math.min(...feet.map(v=>v[2]-anchors.RightFoot[2]))<.03);
    }
    if(!walking)continue;
    const previousStrike={slot:"a",time:0};
    const before=move({riftCast:previousStrike},.37,0).pose.slice();
    const after=move({previousStrike,riftCast:{slot:"r",time:.37}},.37,0).pose;
    assert.deepEqual(before,after);
    const cast={riftCast:{time:0,slot:"e",duration:.5}};
    assert.equal(move(cast,0,0).leap,0);
    assert.equal(move(cast,.24,0).leap,1);
    assert.equal(move(cast,.5,0).leap,0);
  }
  console.log(hero,"OK");
}
