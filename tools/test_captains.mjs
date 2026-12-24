import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rigFor,profiles} from "../js/captain-motion.js";
import {beginReaverCast,rack,supportGrip} from "../js/warlord.js";
import {animateCrew} from "../js/lighting.js";

const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const point=(p,i,v)=>v.map((_,j)=>p[i+j]*v[0]+p[i+j+4]*v[1]+p[i+j+8]*v[2]+p[i+j+12]);
for(const [hero,profile] of Object.entries(profiles)){
  const {locomotion}=profile;
  const {anchors,parts,skeleton}=JSON.parse(readFileSync(new URL("../img/"+hero+".json",import.meta.url)));
  const joints=Object.keys(anchors).length;
  assert.equal(parts.length,hero==="tempest"||profile.casting||profile.rifle?1:2);
  for(const part of parts){
    const vertices=Buffer.from(part.vertices,"base64"),indices=Buffer.from(part.indices,"base64");
    assert.equal(vertices.length%24,0);
    for(let i=0;i<vertices.length;i+=24){
      assert.equal(vertices[i+18]+vertices[i+19]+vertices[i+20]+vertices[i+21],255);
      for(let j=0;j<4;j++)assert.ok(vertices[i+14+j]<joints+parts.length-1);
      if(part.name.endsWith("-weapon")){
        assert.equal(vertices[i+14],joints);
        assert.equal(vertices[i+18],255);
      }
    }
    for(let i=0;i<indices.length;i+=2)assert.ok(indices.readUInt16LE(i)<vertices.length/24);
    for(const map of Object.values(part.maps)){
      assert.equal(readFileSync(new URL("../img/"+map,import.meta.url)).toString("ascii",8,12),"WEBP");
    }
  }
  const move=rigFor(anchors,profile,skeleton);
  const index=name=>Object.keys(anchors).indexOf(name)*16;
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
      assert.ok(dist(socket,point(pose,index("RightHand"),anchors.RightFingers))<1e-5);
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
      if(!walking){
        const wrist=anchors.RightHand.map((v,k)=>v+.69*(anchors.RightHandMiddle1[k]-v));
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
        const palm=anchors[name].map((v,k)=>v+.69*(anchors[name+"Middle1"][k]-v));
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
    const weapon=joints*16;
    const run={walkX:1,gait:1,runWeight:1};
    const stridePose=stride=>{
      const {pose,grip}=move({...run,stride},0,0);
      assert.ok(dist(point(pose,weapon,[0,0,-grip]),point(pose,index("Spine"),rack.slice(0,3)))<1e-5);
      return ["RightFoot","RightHand"].map(key=>point(pose,index(key),anchors[key])[1]);
    };
    const [foot,hand]=stridePose(Math.PI/2),[back,wrist]=stridePose(-Math.PI/2);
    assert.ok((foot-back)*(hand-wrist)<-.12,"arm counters the stride");
    // Both sides of the stride wrap must have the same pose and velocity.
    const cycle=phase=>move({...run,stride:phase},.33,0).pose.slice();
    const l=cycle(2*Math.PI-.001),centre=cycle(0),r=cycle(.001);
    for(let i=0;i<centre.length;i++)assert.ok(Math.abs(l[i]+r[i]-2*centre[i])<.00012,"stride seam");
    const right=cycle(0),left=cycle(Math.PI);
    assert.ok(right[index("Hips")+12]<-.035&&left[index("Hips")+12]>.035);
    const pull=cycle(Math.PI/2);
    assert.ok(pull[index("Hips")+1]<0&&pull[index("Spine")+1]>0);
    assert.ok(pull[index("Lumbar")+1]>pull[index("Hips")+1]&&pull[index("Lumbar")+1]<pull[index("Spine")+1]);
    for(const side of ["Right","Left"]){
      const shoulder=anchors[side+"Arm"];
      assert.ok(dist(point(pull,index(side+"Collar"),shoulder),point(pull,index(side+"Arm"),shoulder))<1e-5);
      assert.ok(dist(point(pull,index("Spine"),shoulder),point(pull,index(side+"Arm"),shoulder))>.02);
    }
    // Project the stance ankle back onto the moving deck. Check the
    // actual rig, including diagonal, reverse and sideways travel.
    for(let i=0;i<8;i++){
      const direction=i*Math.PI/4,zoom=i%2?.8:1;
      const scale=37.44*profile.bodyScale*1.22*1.32*(zoom<1?1.15:1);
      const actor={angle:i%2?direction:0,x:0,y:0,look:{key:"rift"}};
      let contacts=0,previous;
      for(let j=0;j<fps*2.7;j++){
        const t=j/fps;
        const speed=t>2.25?0:t<1?379.5:Math.floor((t-1)/.15)%2?379.5:-379.5;
        actor.frameX=actor.x;actor.frameY=actor.y;
        actor.x+=speed*Math.cos(direction)/fps;
        actor.y+=speed*Math.sin(direction)/fps;
        animateCrew(actor,1/fps,t,zoom);
        const {pose}=move(actor,t,actor.visualAim);
        const feet=["RightFoot","LeftFoot"].map(name=>point(pose,index(name),anchors[name]));
        assert.ok(feet[0][0]<feet[1][0]);
        for(let side=0;side<2;side++){
          const boot=actor.reaverFeet[side],p=feet[side];
          if(previous)assert.ok(dist(p,previous[side])*fps<17,"smooth reversal");
          if(!boot.planted)continue;
          contacts++;
          const c=Math.cos(actor.visualAim),s=Math.sin(actor.visualAim);
          const ground=[actor.x+scale*(s*p[0]-c*p[1]),actor.y-.484*scale*(c*p[0]+s*p[1])];
          assert.ok(dist(ground,[boot.worldX,boot.worldY])<1e-4,"planted foot stays on deck");
        }
        previous=feet;
      }
      assert.ok(contacts>fps*.2);
      assert.ok(previous.every(p=>Math.abs(p[2]-anchors.RightFoot[2])<.001),"both boots down on stop");
    }
    for(const direction of [-1,1]){
      let prev;
      for(let i=0;i<fps;i++){
        const {pose}=move({walkY:direction,gait:1,runWeight:1,stride:i*13/fps},i/fps,0);
        const foot=key=>point(pose,index(key),anchors[key])[0];
        assert.ok(foot("LeftFoot")>foot("RightFoot"));
        const hand=point(pose,index("RightHand"),anchors.RightHand);
        if(prev)assert.ok(dist(prev,hand)*fps<8,"smooth sidestep");
        prev=hand;
      }
    }
    // Measure both ends of each sole on consecutive frames. Checking
    // just the ankle against a freshly recomputed anchor misses skating
    // and a boot spinning in place as the player aims across the seam.
    for(let i=0;i<8;i++){
      const direction=i*Math.PI/4;
      const actor={angle:Math.PI,visualAim:Math.PI,x:0,y:0,look:{key:"rift"}};
      const scale=37.44*profile.bodyScale*1.22*1.32*1.15;
      let prev=[],samples=0;
      for(let j=0;j<fps*2;j++){
        const t=j/fps,speed=t<1?379.5:95;
        const aim=actor.visualAim??actor.angle;
        actor.angle=Math.atan2(Math.sin(Math.PI+t-.5),Math.cos(Math.PI+t-.5));
        actor.frameX=actor.x;actor.frameY=actor.y;
        actor.x+=speed*Math.cos(direction)/fps;actor.y+=speed*Math.sin(direction)/fps;
        animateCrew(actor,1/fps,t);
        assert.ok(Math.abs(actor.visualAim-aim)<=18/fps+.00001);
        const c=Math.cos(actor.visualAim),s=Math.sin(actor.visualAim);
        const {pose}=move(actor,t,actor.visualAim);
        for(const [k,name] of ["RightFoot","LeftFoot"].entries()){
          if(!actor.reaverFeet[k].planted){prev[k]=null;continue}
          const sole=[-.12,.135].flatMap(y=>{
            const p=point(pose,index(name),[anchors[name][0],y,-.951]);
            assert.ok(Math.abs(p[2]+.951)<1e-5);
            return [actor.x+scale*(s*p[0]-c*p[1]),actor.y-.484*scale*(c*p[0]+s*p[1])];
          });
          if(prev[k]){
            assert.ok(dist(prev[k],sole)<1e-4,"locked sole remains fixed through aim changes");
            samples++;
          }
          prev[k]=sole;
        }
      }
      assert.ok(samples>fps*.2,"sustained contacts, including sideways travel");
    }
    // A turn or an interrupted attack must not restart the lower body.
    const runner={angle:0,x:0,y:0,look:{key:"rift"}};
    for(let j=0;j<fps*3;j++){
      const t=j/fps,direction=Math.floor(t*5)%2?-1:1;
      const speed=t%.6>.32?0:379.5*direction;
      runner.angle=direction>0?0:Math.PI;
      runner.frameX=runner.x;runner.frameY=runner.y;
      runner.x+=speed/fps;
      const phase=runner.stride||0;
      animateCrew(runner,1/fps,t);
      if(!speed)assert.equal(runner.stride,phase);
      const m=move(runner,t,runner.visualAim);
      assert.ok(m.pose.every(Number.isFinite));
      const feet=["RightFoot","LeftFoot"].map(name=>point(m.pose,index(name),anchors[name]));
      assert.ok(feet[1][0]-feet[0][0]>.149,"turn clearance");
    }
    for(const [time,slot] of [[3,"a"],[3.2,"move"],[3.25,"a"],[3.29,"q"]]){
      const pose=move(runner,time,runner.visualAim).pose.slice();
      beginReaverCast(runner,{slot,time,duration:.18,a:runner.visualAim});
      assert.deepEqual(move(runner,time,runner.visualAim).pose,pose,"interrupt from the blended pose");
    }
    // Small idle aim changes leave both soles still. A half-turn needs
    // two replacement steps without advancing the distance clock.
    const pivot={look:{key:"rift"},frameX:0,frameY:0,x:0,y:0};
    const lifted=[false,false];
    for(let j=0;j<2*fps;j++){
      const t=j/fps;
      pivot.angle=t<.5?0:t<1?.13:Math.PI;
      animateCrew(pivot,1/fps,t);
      assert.equal(pivot.stride,0);
      for(const [k,boot] of pivot.reaverFeet.entries()){
        if(t<1)assert.ok(Math.abs(boot.yaw-pivot.visualAim-(k?-.067:.067))<1e-5);
        if(boot.lift>.03)lifted[k]=true;
      }
    }
    assert.ok(lifted.every(Boolean)&&pivot.reaverFeet.every(foot=>foot.lift===0));
    for(const slot of ["a","s","e","q","r","move"]){
      let last,elbow;
      for(let frame=0;frame<fps*1.6;frame++){
        const t=frame/fps;
        const {pose,grasp,grip,brace}=move({riftCast:{slot,time:0},...run,stride:t*12},t,0);
        assert.ok(grip>.48&&grip<.59&&supportGrip<grip);
        assert.ok(pose.every(Number.isFinite));
        assert.equal(pose.length,(joints+1)*16);
        for(const side of ["Right","Left"]){
          const palm=point(pose,index(side+"Hand"),anchors[side+"Hand"]);
          assert.ok(dist(palm,point(pose,index(side+"ForeArm"),anchors[side+"Hand"]))<1e-5);
          if((side==="Right"?grasp:brace)===1){
            const [x,y,z]=anchors[side+"Hand"];
            const fist=point(pose,index(side+"Hand"),[x-Math.sign(x)*.034,y,z-.044]);
            assert.ok(dist(fist,point(pose,weapon,[0,0,side==="Right"?-grip:-supportGrip]))<1e-5);
          }
        }
        const blade=point(pose,weapon,[0,0,.94]),end=point(pose,weapon,[0,0,-.94]);
        const joint=point(pose,index("RightForeArm"),anchors.RightForeArm);
        if(elbow&&(slot==="e"||slot==="r"))assert.ok(dist(joint,elbow)*fps<22,"smooth overhead draw");
        elbow=joint;
        assert.ok(Math.abs(dist(blade,end)-1.88*profile.scale)<1e-5);
        if(last)assert.ok(dist(blade,last)*fps<90,slot+" blade speed at "+t+": "+dist(blade,last)*fps);
        last=blade;
      }
    }
    const previousStrike={slot:"a",time:0};
    // Test a real third-to-fourth transition. Both hands must stay on the
    // same physical shaft during the wind-up, contact and follow-through.
    const finish={riftCast:{...previousStrike,swing:2,time:-.45}};
    beginReaverCast(finish,{slot:"a",time:0,swing:3,duration:.34});
    for(const speed of [0,1]){
      for(let j=0;j<=fps*.48;j++){
        const t=j/fps,stride=t*13;
        const {pose,grip,brace,grasp}=move({...finish,stride,walkX:speed,gait:speed,runWeight:speed},t,0);
        assert.equal(grasp,1);
        assert.equal(brace,1);
        for(const [side,offset] of [["Right",grip],["Left",supportGrip]]){
          const [x,y,z]=anchors[side+"Hand"];
          const centre=point(pose,index(side+"Hand"),[x-Math.sign(x)*.034,y,z-.044]);
          assert.ok(dist(centre,point(pose,weapon,[0,0,-offset]))<1e-5);
          const at=joint=>point(pose,index(side+joint),anchors[side+joint]);
          assert.ok(dist(at("UpLeg"),at("Foot"))<.8,"rear leg remains in reach");
        }
      }
    }
    assert.equal(move(finish,.18,0).cut,0);
    assert.equal(move(finish,.34,0).cut,1);
    assert.deepEqual(move(finish,1.31,0).socket,move({},1.31,0).socket);
    for(const swing of [0,1,2]){
      const wield=t=>move({riftCast:{...previousStrike,swing}},t,0);
      const high=wield(.10).socket,hit=wield(.18);
      assert.ok(high[2]-hit.socket[2]>.5&&hit.socket[1]<-1.35,"downward strike");
      assert.equal(hit.cut,1);
      assert.equal(wield(.425).grasp,1);
      assert.deepEqual(wield(1.1).socket,move({},1.1,0).socket);
    }
    const before=move({riftCast:previousStrike},.37,0).pose.slice();
    const combo={riftCast:previousStrike};
    beginReaverCast(combo,{slot:"r",time:.37});
    assert.deepEqual(before,move(combo,.37,0).pose);
    let held=move(combo,.37,0).socket;
    for(let i=1;i<=fps*.6;i++){
      const m=move(combo,.37+i/fps,0);
      assert.equal(m.grasp,1);
      assert.ok(dist(m.socket,held)*fps<45,"continuous combo");
      held=m.socket;
    }
    const cast={riftCast:{time:0,slot:"e",duration:.5}};
    assert.equal(move(cast,0,0).leap,0);
    assert.equal(move(cast,.24,0).leap,1);
    assert.equal(move(cast,.5,0).leap,0);
  }
  console.log(hero,"OK");
}
