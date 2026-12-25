import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rigFor,profiles} from "../js/captain-motion.js";
import {beginReaverCast,idleSeconds,updateWarriorIdle} from "../js/warlord.js";
import {animateCrew} from "../js/lighting.js";
import {releaseTime} from "../js/sovereign.js";

const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const point=(p,i,v)=>v.map((_,j)=>p[i+j]*v[0]+p[i+j+4]*v[1]+p[i+j+8]*v[2]+p[i+j+12]);
for(const [hero,profile] of Object.entries(profiles)){
  const {locomotion}=profile;
  const {anchors,parts,skeleton}=JSON.parse(readFileSync(new URL("../img/"+hero+".json",import.meta.url)));
  const joints=Object.keys(anchors).length;
  assert.equal(parts.length,hero==="tempest"||profile.rogue||profile.casting||profile.rifle?1:2);
  for(const part of parts){
    const vertices=Buffer.from(part.vertices,"base64"),indices=Buffer.from(part.indices,"base64");
    const stride=part.floatWeights?36:24;
    assert.equal(vertices.length%stride,0);
    for(let i=0;i<vertices.length;i+=stride){
      if(part.floatWeights){
        const weights=[0,1,2,3].map(j=>vertices.readFloatLE(i+20+4*j));
        assert.ok(Math.abs(weights.reduce((a,b)=>a+b)-1)<1e-5);
      }else assert.equal(vertices[i+18]+vertices[i+19]+vertices[i+20]+vertices[i+21],255);
      for(let j=0;j<4;j++)assert.ok(vertices[i+14+j]<joints+parts.length-1);
      if(part.name.endsWith("-weapon")){
        assert.equal(vertices[i+14],joints);
        assert.equal(vertices[i+18],255);
      }
    }
    for(let i=0;i<indices.length;i+=2)assert.ok(indices.readUInt16LE(i)<vertices.length/stride);
    for(const map of Object.values(part.maps)){
      assert.equal(readFileSync(new URL("../img/"+map,import.meta.url)).toString("ascii",8,12),"WEBP");
    }
  }
  const move=rigFor(anchors,profile,skeleton);
  const index=name=>Object.keys(anchors).indexOf(name)*16;
  if(profile.rogue){
    assert.equal(joints,88);
    assert.ok(parts[0].floatWeights);
    const f={look:{key:"rogue"},x:0,y:0,frameX:0,frameY:0,angle:0};
    for(const fps of [30,60,120]){
      for(let d=0;d<8;d++){
        const a=d*Math.PI/4;
        for(let frame=0;frame<fps;frame++){
          f.frameX=f.x;f.frameY=f.y;
          const sign=frame<fps*.6?1:frame<fps*.8?-1:0;
          f.x+=Math.cos(a)*sign*325/fps;f.y+=Math.sin(a)*sign*325/fps;
          animateCrew(f,1/fps,frame/fps,.8);
          const {pose,tip}=move(f,frame/fps,f.visualAim);
          assert.ok(pose.every(Number.isFinite)&&Number.isFinite(tip.x+tip.y));
        }
      }
    }
    // Spell overlays must not replace the running legs during either shot.
    for(const [slot,wind,travel] of [["a",.085,0],["s",.26,0],["q",.09,.46],["r",.19,.235],["e",.14,0]]){
      const f={gait:1,runWeight:1,stride:1.41};
      const reference=move(f,0,0).pose.slice();
      f.veilCast={slot,wind,travel,at:0};
      for(let frame=0;frame<=60;frame++){
        const {pose,tip,dissolve}=move(f,frame/60,0);
        assert.ok(pose.every(Number.isFinite)&&dissolve>=0&&dissolve<=1);
        assert.ok(Number.isFinite(tip.x+tip.y));
        if(!travel)assert.deepEqual(pose.slice(index("LeftUpLeg")),reference.slice(index("LeftUpLeg")));
        if(frame===60)assert.deepEqual(pose,reference);
      }
    }
    console.log(hero,"OK");
    continue;
  }
  if(profile.warlord){
    checkWarrior(anchors,skeleton,parts,move);
    console.log(hero,"OK");
    continue;
  }
  if(hero==="tempest"||hero==="king"){
    // Sample between the authored keys. A flipped knee pole or a wrapped
    // ankle angle can be invisible when checking only exact GLB frames.
    for(let n=0;n<16;n++){
      const a=n*Math.PI/8;
      const runner={walkX:Math.cos(a),walkY:Math.sin(a),gait:1,runWeight:1};
      let prev;
      for(let i=0;i<=120;i++){
        const {pose}=move({...runner,stride:i*Math.PI/60},2,0);
        const joints=["Right","Left"].flatMap((side,k)=>[
          point(pose,index(side+"Leg"),anchors[side+"Leg"]),
          point(pose,index(side+"Foot"),anchors[side+"ToeBase"]||[k?.26:-.26,-.37,-.94])
        ]);
        if(prev)joints.forEach((v,j)=>assert.ok(dist(prev[j],v)<.11,hero+" knee and toe continuity"));
        prev=joints;
      }
    }
  }
  if(hero==="tempest"){
    assert.equal(joints,34);
    assert.equal(parts[0].floatWeights,true);
    assert.deepEqual(Object.keys(skeleton.clips).sort(),[
      "Charged_Ground_Slam","Charged_Spell_Cast","Dead","Idle","Idle_02","Idle_03","Running","Walking","mage_soell_cast_3"
    ]);
    // Equal travel must advance the same phase, including through turns.
    for(const fps of [30,60,144]){
      for(const zoom of [.8,1]){
        const runner=()=>({look:{key:"jarl"},angle:0,x:0,y:0});
        const lateral=runner(),turning=runner();
        function advance(f,angle,i){
          f.frameX=f.x;f.frameY=f.y;
          f.x+=320*Math.cos(angle)/fps;
          f.y+=320*Math.sin(angle)/fps;
          animateCrew(f,1/fps,i/fps,zoom);
        }
        for(let i=0;i<fps*4;i++){
          advance(lateral,0,i);
          advance(turning,Math.floor(2*i/fps)*Math.PI/4,i);
          const gap=turning.stride-lateral.stride;
          assert.ok(Math.abs(Math.atan2(Math.sin(gap),Math.cos(gap)))<1e-8,"Tempest directional stride");
        }
      }
    }
    // Both feet stay in the bind stance until a real idle starts. Neither
    // attack input nor a single moving frame may resume the old idle timer.
    for(const fps of [30,60,144]){
      const f={look:{key:"jarl"},angle:0,x:0,y:0,frameX:0,frameY:0};
      const tick=i=>animateCrew(f,1/fps,i/fps);
      for(let i=1;i<=10*fps;i++){
        tick(i);
        if(i%fps)continue;
        const {pose,hands}=move(f,i,0);
        const foot=point(pose,index("LeftFoot"),anchors.LeftFoot);
        if(i<=9*fps){
          assert.ok(dist(foot,anchors.LeftFoot)<1e-5);
          assert.ok(hands[1].p[0]>.46&&hands[0].p[0]<-.46);
          assert.ok(Math.abs(hands[1].p[2]-hands[0].p[2])<.08);
        }else assert.ok(dist(foot,anchors.LeftFoot)>.04);
      }
      f.x=2;tick(10*fps+1);
      assert.equal(f.archonRest,0);
      f.frameX=f.x;
      for(let i=2;i<=fps;i++)tick(10*fps+i);
      assert.ok(!f.restFade&&f.archonRest<1);
      f.archonRest=26;f.firedAt=11;f.fireAngle=0;tick(11*fps+1);
      assert.equal(f.archonRest,0);
    }
    for(const archonRest of [10,27,43]){
      const a=move({archonRest},1,0).pose.slice();
      assert.ok(dist(a,move({},1,0).pose)>1);
    }
    assert.ok(move({galeAt:0},releaseTime.gale,0).hands.every(h=>h.p[2]>1));
    const contact=move({fallAt:0},releaseTime.thunder,0).hands[0].p[2];
    assert.ok(contact<-.78&&contact>-.95);
    assert.ok(move({beamAt:0,hero:{wrath:2.4}},releaseTime.wrath,0).hands.every(h=>h.p[1]<-.8));
    const both=move({launches:[{at:0,slot:"r"}]},releaseTime.r,0).hands;
    assert.ok(both.every(h=>h.p[1]<-.6)&&dist(both[0].p,both[1].p)>.2);
    const fallen=move({fallen:true,fallPhase:1},1,0).pose;
    assert.ok(point(fallen,index("Head"),anchors.Head)[2]<-.45);
    const launches=[];
    for(const hand of [0,1,0]){
      const at=.075*launches.length,t=at+.063;
      const run={walkX:1,gait:1,runWeight:1,stride:t*11};
      const normal=move(run,t,0).pose.slice();
      launches.push({at,hand,slot:"a"});
      const shot=move({...run,launches,castHand:hand},t,0);
      assert.ok(shot.socket[1]<-.35,"burst releases from the extended palm");
      for(const foot of ["RightFoot","LeftFoot"]){
        const i=index(foot);
        assert.deepEqual(shot.pose.slice(i,i+16),normal.slice(i,i+16),"shooting preserves the stride");
      }
    }
  }
  for(const fps of [30,60,144]){
    const key=({tempest:"jarl",ghoststep:"rift"})[hero]||hero;
    const f={angle:1.1,x:0,y:0,look:{key},hero:{storm:0}};
    let time=0;
    function travel(seconds,speed,direction=0){
      for(let n=0;n<Math.round(fps*seconds);n++){
        f.frameX=f.x;f.frameY=f.y;
        f.x+=speed*Math.cos(f.angle+direction)/fps;
        f.y+=speed*Math.sin(f.angle+direction)/fps;
        time+=1/fps;
        animateCrew(f,1/fps,time);
      }
      const {pose}=move(f,time,f.visualAim);
      assert.ok(pose.every(Number.isFinite));
      return -pose[index("Spine")+9];
    }
    const running=travel(.5,300);
    f.dodgeT=.17;
    assert.ok(travel(.14,740)>running+.2,hero+" forward dash");
    f.dodgeT=0;
    travel(.4,0);
    assert.ok(f.dashLean<.001);
    for(const angle of [Math.PI/2,Math.PI,-Math.PI/2]){
      f.dodgeT=.17;
      travel(.14,740,angle);
      assert.ok(f.dashLean<.001);
    }
    f.dodgeT=0;
    f.grapple={x:f.x+450*Math.cos(f.angle),y:f.y+450*Math.sin(f.angle)};
    travel(.4,420);
    assert.ok(f.dashLean<.001);
    f.grapple=null;
    if(hero==="ember"){
      f.hero.storm=2;
      assert.ok(travel(.5,490)>running+.2);
      travel(.4,0);
      assert.ok(f.blazeLean<.001);
    }
  }
  // Compare the same stride in local space, independent of world heading.
  for(const a of [0,1.3,Math.PI,-1.7]){
    const lean=(dx,dy)=>{
      const {pose}=move({gait:1,runWeight:1,stride:1.75,
        walkX:dx*Math.cos(a)-dy*Math.sin(a),walkY:dx*Math.sin(a)+dy*Math.cos(a)},1,a);
      return -pose[index("Spine")+9];
    };
    const sprint=lean(1,0);
    assert.ok(sprint>.29&&sprint<.53,hero+" running lean");
    assert.ok(sprint>lean(0,1)+.09&&sprint>lean(0,-1)+.09&&sprint>lean(-1,0));
  }
  if(profile.pistol){
    // Full hover follows movement, never the walk cycle, including during
    // weapon fire. The original ground pose must match exactly on expiry.
    const king={gait:1,walkX:1,walkY:0,stride:.8,runWeight:1,shadeAt:0,heroAt:0,hero:{shade:10}};
    const sample=(t,info=king)=>move(info,t,0);
    for(const t of [0,10]){
      const normal=sample(t,{...king,hero:{}}).pose.slice();
      assert.deepEqual(sample(t).pose,normal);
    }
    assert.ok(sample(.23).glide>0&&sample(.23).glide<1);
    assert.ok(sample(9.7).glide>0&&sample(9.7).glide<1);
    for(const t of [.6,1.3,4,8.4,9.4]){
      const floating=sample(t).pose.slice();
      assert.deepEqual(sample(t,{...king,stride:4.7,gait:.28,runWeight:0}).pose,floating);
      const back=sample(t,{...king,walkX:-1}).pose.slice();
      assert.ok(back[index("Spine")+9]-floating[index("Spine")+9]>.16);
      const armed=sample(t,{...king,lastPistol:t-.06,drawAt:t-.4});
      const palm=point(armed.pose,index("LeftHand"),anchors.LeftHand);
      assert.ok(dist(palm,point(armed.pose,joints*16,[.69,0,-.165]))<1e-5);
    }
    for(const fps of [30,60,144]){
      for(const walkX of [0,1]){
        let min=1,max=0,last=0;
        for(let i=0;i<=fps*10;i++){
          const t=i/fps;
          const {hover}=sample(t,{...king,walkX});
          assert.ok(Math.abs(hover-last)<1.4/fps);
          last=hover;
          if(t>.55&&t<9.4){
            const fraction=hover*32.76/73;
            min=Math.min(min,fraction);max=Math.max(max,fraction);
          }
        }
        assert.ok(min>.15&&max<.2&&max-min>.03);
      }
    }
    const trail={...king,angle:0,look:{key:"king"},x:0,y:0};
    for(let i=0;i<100;i++){
      trail.frameX=trail.x;trail.frameY=0;trail.x+=4;
      animateCrew(trail,1/60,i/60);
    }
    assert.ok(trail.shadeTrail.length>25&&trail.shadeTrail.length<=37);
    const stopped={...trail,hero:{shade:0},shadeTrail:trail.shadeTrail.slice()};
    animateCrew(stopped,1/60,3);
    assert.ok(stopped.shadeTrail.length);
    animateCrew(stopped,1/60,3.2);
    assert.equal(stopped.shadeTrail.length,0);
    trail.hero.diveLeft=.35;
    animateCrew(trail,1/60,1.7);
    assert.equal(trail.shadeTrail,null);
    for(const gunSlot of ["a","r"])for(let i=0;i<100;i++){
      const t=i/100, firedAt=gunSlot==="r"?0:Math.floor(t/.7)*.7;
      const {pose,socket,tip}=move({drawAt:0,firedAt,gunSlot,lastPistol:gunSlot==="a"?firedAt:-5,
        matterAt:gunSlot==="r"?firedAt:-5,gait:1,walkX:1,stride:t*17},t,t*6);
      assert.equal(tip.locks.length,3);
      assert.ok(tip.locks.every(lock=>Number.isFinite(lock.x+lock.y+lock.depth)));
      const hand=point(pose,index("RightHand"),anchors.RightFingers);
      assert.ok(Math.abs(tip.hand.x-37.44*(Math.sin(t*6)*hand[0]-Math.cos(t*6)*hand[1]))<1e-4);
      const forward=Math.cos(t*6)*hand[0]+Math.sin(t*6)*hand[1];
      assert.ok(Math.abs(tip.hand.y+37.44*(.484*forward+.875*hand[2])+9.6)<1e-4);
      assert.ok(Math.abs(tip.hand.depth-(.484*hand[2]-.875*forward))<1e-4);
      assert.ok(pose.every(Number.isFinite));
      const palm=point(pose,index("LeftHand"),anchors.LeftHand);
      assert.ok(palm[0]>.2&&hand[0]<-.25,"pistol left, dark matter right");
      const weapon=pose.length-16;
      assert.ok(dist(palm,point(pose,weapon,[.69,0,-.165]))<1e-5);
      assert.ok(dist(socket,point(pose,weapon,[-.95,0,.2]))<1e-5);
    }
    const raised={lastPistol:0,drawAt:0};
    const up=move(raised,2.99,0).socket;
    assert.ok(up[1]<-1.1);
    const down=move(raised,3.4,0).socket;
    assert.ok(down[2]<up[2]-.5&&down[1]>up[1]+.35);
    assert.ok(dist(down,move({...raised,matterAt:3.32,gunSlot:"r",firedAt:3.32},3.4,0).socket)<1e-5);
    console.log(hero,"OK");
    continue;
  }
  if(profile.rifle){
    for(let i=0;i<180;i++){
      const t=i/60;
      const {pose,socket}=move({scopeAt:0,hero:{scope:6-t},firedAt:.4,scopedShot:t>=.4,stride:0},t,t);
      assert.ok(pose.every(Number.isFinite));
      const grip=point(pose,index("Rifle"),anchors.Rifle);
      assert.ok(Math.abs(dist(grip,socket)-dist(anchors.Rifle,[.85,-.455,.2]))<1e-5);
      if(t>.3)assert.ok(socket[1]<-1.10);
      for(const side of ["Right","Left"]){
        const wrist=anchors[side+"Hand"];
        assert.ok(dist(point(pose,index(side+"ForeArm"),wrist),point(pose,index("Rifle"),wrist))<1e-5);
      }
    }
    // Let an unfired salvo expire. Lower the muzzle without snapping to idle.
    const held=move({scopeAt:0,hero:{scope:.01}},6,0).socket;
    const released={loweredAt:6};
    assert.ok(dist(held,move(released,6,0).socket)<1e-5);
    assert.ok(dist(move(released,6.3,0).socket,move({},6.3,0).socket)<1e-5);
    console.log(hero,"OK");
    continue;
  }
  if(profile.casting){
    assert.equal(joints,53);
    assert.ok(parts[0].floatWeights);
    for(const [name,count] of Object.entries({Idle_8:241,Walking:32,Running:20,Run_02:22,RunFast:15,Dead:90})){
      assert.equal(Buffer.from(skeleton.clips[name],"base64").length,count*(12+8*joints),name);
    }
    const foots=["LeftFoot","RightFoot","LeftLeg","RightLeg"];
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const runner={gait:1,runWeight:1,walkX:Math.cos(a),walkY:Math.sin(a),legYaw:Math.sin(a)};
      for(const speed of [{runWeight:0},{},{stepSpeed:460},{dashLean:1},{blazeLean:1}]){
        const first=move({...runner,...speed},0,a).pose.slice();
        assert.ok(dist(first,move({...runner,...speed,stride:2*Math.PI},0,a).pose)<.00001,"loop seam");
      }
      for(const time of [.04,.075,.115,.15,.19]){
        const f={...runner,stride:time*12};
        const base=move(f,time,a).pose.slice();
        const firedAt=Math.floor(time/.075)*.075;
        const shot=move({...f,emberStart:0,firedAt,gunSlot:"a"},time,a);
        assert.ok(shot.socket[1]<-.42,"keep the casting arm extended during the burst");
        for(const name of foots){
          const k=index(name);
          assert.deepEqual(shot.pose.slice(k,k+16),base.slice(k,k+16),"casts preserve foot phase");
        }
      }
    }
    const hand=(f,t)=>point(move(f,t,0).pose,index("LeftHand"),anchors.LeftHand);
    assert.ok(hand({cinderAt:0},.55)[2]>.6,"raise off hand for Cinderfall");
    assert.ok(hand({breath:{start:0}},.18)[0]>.4,"spread arms for breath");
    assert.ok(hand({gunSlot:"r",firedAt:0},.1)[1]<-.25,"brace during Inferno Lance");
    assert.ok(point(move({fallPhase:1},0,0).pose,index("Head"),anchors.Head)[2]<-.66,"fall onto the deck");
    // Include the diagonal where the former linear blend cancelled the arm swing.
    for(const angle of [0,Math.PI/2,Math.PI,Math.atan2(1,-.54)]){
      const samples=[];
      for(let i=0;i<32;i++){
        const f={gait:1,runWeight:1,stride:i*Math.PI/16,walkX:Math.cos(angle),walkY:Math.sin(angle)};
        const {pose}=move(f,1,0);
        samples.push(point(pose,index("RightHand"),anchors.RightHand)[1]);
      }
      assert.ok(Math.max(...samples)-Math.min(...samples)>.32);
    }
    for(let i=0;i<180;i++){
      const t=i/60;
      const {pose,socket,tip}=move({firedAt:Math.floor(t),walkX:1,gait:1,stride:t*12},t,t*3);
      assert.ok(pose.every(Number.isFinite)&&Number.isFinite(tip.x+tip.y));
      assert.ok(dist(socket,point(pose,index("RightHandMiddle1"),anchors.RightHandMiddle1))<1e-5);
    }
    console.log(hero,"OK");
    continue;
  }
  if(locomotion==="lantern"){
    for(const a of [0,1.57,3.14,-1.57]){
      for(const t of [0,1.7]){
        const {socket,pose}=move({firedAt:1},t,a);
        const palm=point(pose,index("RightHand"),anchors.RightHand);
        assert.ok(socket[2]-palm[2]>.4,"crescent held up");
        assert.ok(socket[1]-palm[1]<-.55&&Math.abs(socket[0]-palm[0])<.25,"points forward");
      }
    }
    for(let i=0;i<120;i++){
      const {pose,tip,socket}=move({hookAt:0,scatterAt:1,firedAt:.7,walkX:1},i/60,i*.05);
      assert.ok(pose.every(Number.isFinite)&&Number.isFinite(tip.x+tip.y));
      const palm=point(pose,index("RightHand"),anchors.RightHand);
      assert.ok(dist(palm,point(pose,joints*16,[0,0,-.34]))<.00001);
      assert.ok(dist(socket,point(pose,joints*16,[0,0,.585]))<1e-5);
    }
    console.log(hero,"OK");
    continue;
  }
  const walking=locomotion==="ground";
  for(const fps of [30,60,90,144,240]){
    const f={angle:Math.PI-.015,x:0,y:0,look:{key:walking?hero:"jarl"}};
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
      if(!walking){
        const wrist=anchors.RightHand.map((v,k)=>v+[.014,-.023,-.145][k]);
        assert.ok(dist(socket,point(pose,index("RightHand"),wrist))<1e-5);
        const original=pose.slice();
        const next=move({...f,stride:f.stride+Math.PI},t,f.visualAim).pose;
        if(f.gait>.9)assert.ok(dist(original,next)>.25,"Tempest must cycle his legs");
        const loop=move({...f,stride:f.stride+2*Math.PI},t,f.visualAim).pose;
        assert.ok(dist(original,loop)<.0001,"step phase wraps smoothly");
        const [x,y,z]=socket,c=Math.cos(f.visualAim),s=Math.sin(f.visualAim);
        assert.ok(Math.abs(tip.x-37.44*(s*x-c*y))<1e-5);
        assert.ok(Math.abs(tip.y+37.44*(.484*(c*x+s*y)+.875*z)+9.6)<1e-5);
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
    if(!walking){
      for(const gunSlot of ["a","r"])for(const active of [0,1]){
        const {pose,hands,socket}=move({firedAt:0,gunSlot,castHand:active},.09,1);
        assert.equal(hands[active].p,socket);
        const name=active?"LeftHand":"RightHand";
        const palm=anchors[name].map((v,k)=>v+[active?-.014:.014,-.023,-.145][k]);
        assert.ok(dist(socket,point(pose,index(name),palm))<1e-5);
        assert.ok(socket[1]<-.35,"cast must reach forward");
      }
      for(const event of [{beamAt:0,hero:{wrath:2.8}},{fallAt:0},{galeAt:0}]){
        const rest=move(event,0,0).hands;
        const peak=[0,0];
        for(let i=1;i<fps*1.5;i++){
          const {pose,hands}=move(event,i/fps,0);
          assert.ok(pose.every(Number.isFinite));
          for(const j of [0,1])peak[j]=Math.max(peak[j],dist(rest[j].p,hands[j].p));
        }
        assert.ok(peak.every(d=>d>.35));
      }
      continue;
    }
    if(profile.wraith){
      const blade=parts.find(part=>part.name==="wraith-weapon");
      assert.deepEqual(Object.keys(blade.maps).sort(),["color","metal","normal"]);
      const f={walkX:1,gait:1,runWeight:1};
      const rest=move({},0,0).socket;
      for(const [attack,start,end] of [[{swordAt:0,swordSide:1},.125,.35],
          [{swordAt:0,swordSide:-1,empowered:true},.125,.35],[{spinAt:0},.066,.324],[{curseAt:0},.1,.2]]){
        for(let frame=0;frame<fps*.6;frame++){
          const t=frame/fps;
          const {pose,socket}=move({...f,...attack,stride:t*17},t,Math.PI/2);
          assert.ok(pose.every(Number.isFinite));
          const weapon=pose.length-16;
          assert.ok(dist(socket,point(pose,weapon,[0,0,-.94]))>2.6);

          for(const [side,sign] of [["Right",-1],["Left",1]]){
            const wrist=index(side+"Hand");
            for(const i of [wrist,wrist+4,wrist+8])assert.ok(Math.abs(Math.hypot(...pose.slice(i,i+3))-1)<1e-5);
            if(t<start||t>end)continue;
            const palm=point(pose,wrist,anchors[side+"Hand"]);
            assert.ok(dist(palm,point(pose,weapon,[0,0,-.686-sign*.105]))<1e-5);
          }
        }
      }
      assert.ok(dist(rest,move({swordAt:0},.2,0).socket)>1.5);
      assert.deepEqual(rest,move({swordAt:0},0,0).socket);
      assert.ok(dist(move({swordAt:0,swordSide:1},.15,0).socket,move({swordAt:0,swordSide:-1},.15,0).socket)>3);
      for(const age of [0,.15,1,2.95,3.125,3.25]){
        const motion=move({...f,deathlessAt:0},age,0);
        if(age===0||age===3.25)assert.equal(motion.hover,0);
        else if(age<=3)assert.ok(motion.hover>.34&&motion.hover<.4);
        else assert.ok(motion.hover>0&&motion.hover<.25);
      }
      continue;
    }
  }
  console.log(hero,"OK");
}

// Validate the Warlord and its two hand sockets through the production mixer.
function checkWarrior(anchors,skeleton,parts,move){
  const names=Object.keys(anchors),joints=names.length;
  const index=name=>names.indexOf(name)*16;
  const keys={Running:20,Walking:32,Axe_Spin_Attack:76,BackLeft_run_inplace:25,
    Basic_Jump:177,Dead:90,push_up:46,Triple_Combo_Attack:131,
      run_fast_10_inplace:25,run_fast_6_inplace:26,
      Idle_15:211,idle_to_push_up:78,push_up_to_idle:93};
  assert.equal(joints,52);
  assert.equal(parts[1].instances,2);
  assert.ok(parts[0].floatWeights);
  assert.equal(skeleton.fps,30);
  for(const [name,count] of Object.entries(keys)){
    assert.equal(Buffer.from(skeleton.clips[name]??skeleton.supplement[name],"base64").length,count*(12+joints*8),name);
  }
  const run={gait:1,runWeight:1};
  const cycle=phase=>move({...run,stride:phase},.33,0).pose.slice();
  assert.deepEqual(cycle(0),cycle(2*Math.PI));
  const stance=cycle(Math.PI/4),fold=cycle(5*Math.PI/4);
  const delta=name=>point(fold,index(name),anchors[name])[1]-point(stance,index(name),anchors[name])[1];
  assert.ok(delta("RightFoot")*delta("RightHand")<-.032,"opposing arm swing");
  assert.ok(point(cycle(Math.PI),index("RightFoot"),anchors.RightFoot)[2]>-.43,"running knee flexion");
  assert.ok(dist(stance.slice(0,12),fold.slice(0,12))>.05,"authored hip turn");
  const still=move({},.21,0).pose.slice();
  assert.deepEqual(move({},.21,0).pose,still,"repeatable pose on redraw");
  for(let i=15;i<still.length;i+=16)assert.equal(still[i],1);
  // Measure each socket in the moving pelvis frame, including rotation.
  // Both hilts must stay fixed while blades sweep back and hands swing.
  const hipSpace=(pose,p)=>{
    const origin=point(pose,0,anchors.Hips);
    return [0,4,8].map(i=>p.reduce((v,x,j)=>v+(x-origin[j])*pose[i+j],0));
  };
  function checkBelt({pose,tips,draw},pace){
    assert.equal(draw,0);
    for(const [i,name] of ["RightHand","LeftHand"].entries()){
      const sword=(joints+i)*16,sign=i?1:-1;
      const hilt=point(pose,sword,[0,0,0]);
      const socket=hipSpace(pose,hilt);
      assert.ok(Math.abs(socket[1])<1e-5,"hilt exactly on pelvis lateral axis");
      assert.ok(dist(socket,[sign*.345,0,.025])<1e-5,"symmetric hip sockets");
      const hand=point(pose,index(name),anchors[name]);
      assert.ok(dist(hand,hilt)>.08,"free hand");
      if(pace!==undefined){
        const wrist=hipSpace(pose,hand);
        assert.ok(Math.abs(wrist[0])<.47&&wrist[1]<-.1,"hands close and in front of hilts");
        const tip=hipSpace(pose,tips[i]);
        const angle=Math.atan2(tip[1]-socket[1],socket[2]-tip[2]);
        assert.ok(Math.abs(angle-(.09+.73*pace))<.001,"speed-dependent blade lean");
        assert.ok(sign*(tip[0]-socket[0])>.1&&tip[2]<socket[2],"outward cant");
      }
      assert.ok(Math.abs(dist(hilt,tips[i])-.773)<1e-5,"axe head reach");
      assert.ok(tips[i][2]>-.95,"stowed sword clears deck");
    }
  }
  for(const [gait,pace] of [[{},0],[{gait:1},.34],[run,1],[{...run,sprint:1},1],[{...run,backpedal:1},.76]]){
    for(let i=0;i<32;i++)checkBelt(move({...gait,stride:i*Math.PI/16},i/60,-Math.PI/2),pace);
  }
  const hip=point(still,0,anchors.Hips),head=point(still,index("Head"),anchors.Head);
  assert.ok(head[2]-hip[2]>.62&&Math.abs(head[1]-hip[1])<.08,"upright idle");
  for(const name of ["Right","Left"]){
    const hand=anchors[name+"Hand"];
    const palm=point(still,index(name+"Hand"),hand);
    const middle=point(still,index(name+"HandMiddle3"),anchors[name+"HandMiddle3"]);
    assert.ok(dist(palm,middle)>.21,"relaxed fingers at rest");
  }
  const resting={};
  let now=0;
  for(const kind of ["stretch","push"]){
    updateWarriorIdle(resting,now,false);
    const start=resting.warriorIdle.due;
    assert.ok(start>=now+16&&start<=now+30);
    updateWarriorIdle(resting,start,false);
    assert.equal(resting.warriorIdle.kind,kind);
    const bottom=start+2.81;
    const floorPose=move(resting,bottom,0);
    checkBelt(floorPose);
    if(kind==="push")assert.ok(point(floorPose.pose,index("Head"),anchors.Head)[2]<-.6);
    for(const slot of ["walk","a","q","s","e","r","move"]){
      const actor={warriorIdle:{...resting.warriorIdle}};
      const before=move(actor,bottom,0).pose.slice();
      if(slot!=="walk")beginReaverCast(actor,{time:bottom,slot,a:0,duration:.18});
      updateWarriorIdle(actor,bottom,slot==="walk");
      assert.equal(actor.warriorIdle.cancel,bottom);
      assert.deepEqual(move(actor,bottom,0).pose,before,"interrupt from current pose");
      assert.equal(move(actor,bottom+.14,0).draw,slot==="walk"||slot==="move"?0:1);
      updateWarriorIdle(actor,bottom+.16,true);
      assert.equal(actor.warriorIdle.kind,undefined);
    }
    now=start+idleSeconds[kind];
    updateWarriorIdle(resting,now,false);
    checkBelt(move(resting,now,0));
  }
  for(const fps of [30,60,90,144,240]){
    for(let i=0;i<8;i++){
      const direction=i*Math.PI/4;
      const f={angle:Math.PI,visualAim:Math.PI,x:0,y:0,look:{key:"rift"}};
      let contacts=0,previous,prevToe;
      for(let j=0;j<fps*3.1;j++){
        const t=j/fps;
        const speed=t<1?379.5:t<1.85?95:t<2.66?[379.5,-379.5,0][Math.floor(t*6)%3]:0;
        f.frameX=f.x;f.frameY=f.y;
        f.x+=speed*Math.cos(direction)/fps;f.y+=speed*Math.sin(direction)/fps;
        const phase=f.stride,aim=f.visualAim;
        animateCrew(f,1/fps,t,i%2?1:.8);
        if(!speed)assert.equal(f.stride,phase,"stop retains phase");
        assert.ok(Math.abs(f.visualAim-aim)<=18/fps+.00001,"bounded turn");
        const {pose}=move(f,t,f.visualAim);
        assert.ok(pose.every(Number.isFinite));
        const hip=point(pose,0,anchors.Hips);
        if(previous)assert.ok(dist(hip,previous)*fps<6,"no root pop on reversal");
        previous=hip;
        const {toe,anchorX,anchorY}=f.deckContact;
        if(toe!=null&&toe===prevToe){
          const p=point(pose,16*toe,anchors[names[toe]]),s=Math.sin(f.visualAim),c=Math.cos(f.visualAim);
          const contact=[f.x+f.deckScale*(s*p[0]-c*p[1]),f.y-.484*f.deckScale*(c*p[0]+s*p[1])];
          assert.ok(dist(contact,[anchorX,anchorY])<.0001,"support toe stays in world space");
          if(t<1)contacts++;
        }
        prevToe=toe;
        for(const side of ["Right","Left"]){
          const knee=anchors[side+"Leg"],ankle=anchors[side+"Foot"];
          assert.ok(dist(point(pose,index(side+"UpLeg"),knee),point(pose,index(side+"Leg"),knee))<1e-5);
          assert.ok(dist(point(pose,index(side+"Leg"),ankle),point(pose,index(side+"Foot"),ankle))<1e-5);
        }
      }
      assert.ok(contacts>=fps*.08,"running support in direction "+i);
      assert.ok(f.gait<.01);
    }
    const runner={...run,stride:1.93};
    for(const [time,slot] of [[3,"a"],[3.2,"move"],[3.25,"a"],[3.29,"q"]]){
      const pose=move(runner,time,0).pose.slice();
      beginReaverCast(runner,{slot,time,duration:.18,a:0});
      assert.deepEqual(move(runner,time,0).pose,pose,"interrupt from blended pose");
    }
    const spells=[["a",.18,0],["a",.18,1],["a",.18,2],["a",.34,3],
      ["s",.13],["e",.5],["q",.35],["r",.65],["move",.27]];
    for(const [slot,duration,swing=0] of spells)for(const gait of [0,1]){
      const actor={gait,runWeight:gait,riftCast:{slot,swing,duration,time:0}};
      let prev;
      for(let j=0;j<=fps*(duration+.6);j++){
        const t=j/fps;
        const motion=move({...actor,stride:t*10},t,0);
        const {pose,tips,draw}=motion;
        if(slot==="move"||!draw)checkBelt(motion);
        assert.equal(pose.length,(joints+2)*16);
        assert.ok(pose.every(Number.isFinite));
        for(const [i,name] of ["Right","Left"].entries()){
          const wrist=index(name+"Hand"),sword=(joints+i)*16,hand=anchors[name+"Hand"];
          const grip=anchors[name+"HandIndex1"].map((x,k)=>(x+anchors[name+"HandPinky1"][k])/2);
          grip[0]+=i?-.052:.052;grip[2]+=.017;
          if(draw===1){
            assert.ok(dist(point(pose,wrist,grip),point(pose,sword,[0,0,0]))<1e-5,"fixed grip");
            const knuckle=anchors[name+"HandMiddle1"];
            assert.ok(dist(point(pose,wrist,knuckle),point(pose,index(name+"HandMiddle1"),knuckle))<1e-5);
            const finger=name+"HandMiddle3";
            assert.ok(dist(point(pose,index(finger),anchors[finger]),point(pose,sword,[0,0,0]))<.082,"fingers wrap the grip");
          }
          assert.ok(dist(point(pose,wrist,hand),point(pose,index(name+"ForeArm"),hand))<1e-5);
          assert.ok(dist(tips[i],point(pose,sword,[0,0,.773]))<1e-5);
          assert.ok(tips[i][2]>-.95,"sword clears deck");
          if(prev)assert.ok(dist(prev[i],tips[i])*fps<100,slot+" blade continuity");
        }
        prev=tips;
      }
      const hit=move(actor,duration,0);
      if(slot==="move"){
        assert.ok(hit.power>.99);
      }else{
        assert.equal(hit.draw,1,"swords in hands on contact");
        assert.equal(hit.cut,1);
        assert.equal(move(actor,0,0).cut,0);
        const active=slot!=="a"||swing===3?[1,1]:swing===1?[0,1]:[1,0];
        assert.deepEqual(hit.cuts,active);
        assert.ok(hit.tips.some((p,i)=>active[i]&&p[1]<-.88),"contact in front");
      }
      const after=move(actor,1.31,0).pose.slice();
      assert.deepEqual(after,move({gait,runWeight:gait},1.31,0).pose);
    }
  }
  const jump={riftCast:{time:0,slot:"e",duration:.5}};
  assert.equal(move(jump,0,0).leap,0);
  assert.ok(move(jump,.28,0).leap>1);
  assert.equal(move(jump,.5,0).leap,0);
  const smash={x:83,y:21,riftCast:{time:0,slot:"r"}};
  for(const progress of [.47,.61,.8,1]){
    const e=move(jump,.5*progress,0),pose=e.pose.slice();
    const r=move(smash,.65*progress,0);
    assert.ok(dist(pose,r.pose)<.001,"Shipbreaker uses Groundbreaker pose");
    assert.ok(Math.abs(e.leap-r.leap)<.001);
    const p=point(r.pose,0,anchors.Hips);
    assert.ok(Math.abs(p[0])+Math.abs(p[1])<.0001,"Shipbreaker has no horizontal root motion");
    assert.deepEqual([smash.x,smash.y],[83,21]);
  }
}
