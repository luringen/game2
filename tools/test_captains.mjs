import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {captainAsset} from "../js/captains.js";
import {rigFor,profiles} from "../js/captain-motion.js";
import {closeLoop,decode,sample as sampleClip,worldPose} from "../js/skin.js";
import {sampleEdges} from "../js/reaver.js";
import {shapeHammer,headCenter,neck} from "../js/warhammer.js";
import {beginReaverCast,reaverMotion} from "../js/warlord.js";
import {animateCrew,floorFX} from "../js/lighting.js";
import {handSockets,trackHands} from "../js/fire-gauntlets.js";
import {releaseTime} from "../js/sovereign.js";

const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const point=(p,i,v)=>v.map((_,j)=>p[i+j]*v[0]+p[i+j+4]*v[1]+p[i+j+8]*v[2]+p[i+j+12]);
for(const [hero,profile] of Object.entries(profiles)){
  const {locomotion}=profile;
  const model=(profile.asset??hero)+".json";
  const source=readFileSync(new URL("../img/"+model,import.meta.url),"utf8").trim();
  const {anchors,parts,skeleton}=JSON.parse(source);
  if(hero==="tempest"||hero==="siren"||hero==="shadowform"||hero==="moonclaw"||hero==="amora"){
    // Detect a reused revision when the rig, UVs or artwork have changed.
    const images=[hero+"-face.png",...parts.flatMap(p=>Object.values(p.maps))].sort();
    if(profile.fortune)images.push("amora-skirt.webp");
    const hash=createHash("sha256").update(source);
    for(const file of images)hash.update(readFileSync(new URL("../img/"+file,import.meta.url)));
    const revision=hash.digest("hex").slice(0,12);
    for(const file of [model,...images]){
      assert.equal(captainAsset(hero,file).searchParams.get("v"),revision,"Update the "+hero+" revision in captains.js");
    }
  }
  const joints=Object.keys(anchors).length;
  assert.equal(parts.length,hero==="tempest"||profile.colossus||profile.moonclaw||profile.monk||profile.rogue||profile.casting||profile.fortune||profile.rifle?1:2);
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
    const width=part.index32?4:2;
    for(let i=0;i<indices.length;i+=width)assert.ok(indices.readUIntLE(i,width)<vertices.length/stride);
    if(part.name==="dreadbeard"){
      const paint=readFileSync(new URL("../img/dreadbeard.png",import.meta.url));
      assert.equal(paint.toString("ascii",1,4),"PNG");
      assert.deepEqual([paint.readUInt32BE(16),paint.readUInt32BE(20)],[1024,1536]);
    }else for(const map of Object.values(part.maps)){
      assert.equal(readFileSync(new URL("../img/"+map,import.meta.url)).toString("ascii",8,12),"WEBP");
    }
  }
  const move=rigFor(anchors,profile,skeleton);
  const index=name=>Object.keys(anchors).indexOf(name)*16;
  if(skeleton?.clips?.Dead||profile.pistol){
    const look={key:({shadowform:"king",tempest:"jarl",moonclaw:"rift",ghoststep:"rift"})[hero]??hero};
    const pose={look,fallen:true,angle:0,hero:{buff:[0,0,0,0]}};
    const scene={fighters:[],marks:[{type:"fall",pose,look,at:0,angle:0,x:0,y:0}]};
    const ctx={save(){},restore(){},translate(){},rotate(){},fillRect(){}};
    let last=-1,frames=0;
    for(let i=0;i<100;i++){
      scene.time=i/60;
      floorFX(ctx,scene,(c,f,t)=>{
        const phase=f.fallPhase;
        assert.ok(phase>=last&&phase<=1,hero+" death phase");
        if(phase<1)assert.equal(c.globalAlpha,1);
        const {pose}=move(f,t,0);
        assert.ok(pose.every(Number.isFinite));
        if(phase===1)assert.ok(point(pose,index("Head"),anchors.Head)[2]<0,hero+" down");
        last=phase;frames++;
      });
    }
    assert.equal(last,1);
    assert.ok(frames>60&&!scene.marks.length);
  }
  // Equal travel must advance the same phase, including through turns.
  for(const fps of [30,60,144]){
    for(const zoom of [.8,1]){
      const runner=()=>({look:{key:({shadowform:"king",tempest:"jarl",moonclaw:"rift",ghoststep:"rift"})[hero]||hero},angle:0,x:0,y:0});
      const lateral=runner(),turning=runner();
      function advance(f,angle,i){
        const prev=f.stride||0;
        f.frameX=f.x;f.frameY=f.y;
        f.x+=320*Math.cos(angle)/fps;
        f.y+=320*Math.sin(angle)/fps;
        animateCrew(f,1/fps,i/fps,zoom);
        const delta=f.stride-prev;
        return Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)));
      }
      for(let i=0;i<fps*4;i++){
        const ref=advance(lateral,0,i);
        const step=advance(turning,Math.floor(2*i/fps)*Math.PI/4,i);
        assert.ok(step>0&&Math.abs(step-ref)<1e-8,hero+" directional stride");
      }
    }
  }
  if(profile.moonclaw){
    assert.equal(joints,30);
    assert.ok(point(move({fallPhase:1},0,0).pose,index("Head"),anchors.Head)[2]<0,"fallen Moonclaw");
    console.log(hero,"OK");
    continue;
  }
  if(profile.fortune){
    assert.equal(joints,52);
    assert.deepEqual(Object.keys(skeleton.clips).sort(),
      ["Idle_12","Roll_Dodge_1","RunFast","Running","Walking","mage_soell_cast_4","mage_soell_cast_5"]);
    const times=[{firedAt:.88},{galeAt:.85},{fallAt:.31},{beamAt:.4,hero:{wrath:2}}];
    for(const fps of [30,60,144]){
      const f={look:{key:hero},angle:0,x:0,y:0};
      for(let d=0;d<8;d++){
        const a=d*Math.PI/4;
        for(let i=0;i<fps;i++){
          f.frameX=f.x;f.frameY=f.y;
          const speed=i<fps*.75?322.575:645.15;
          f.x+=speed*Math.cos(a)/fps;f.y+=speed*Math.sin(a)/fps;
          const phase=f.stride||0;
          animateCrew(f,1/fps,d+i/fps);
          const delta=f.stride-phase,cycles=Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))*fps/(2*Math.PI);
          assert.ok(cycles<=2.451&&cycles>.9,"controlled cadence during Heart Rush");
          const pose=move(f,1,0).pose.slice();
          const hip=point(pose,index("Hips"),anchors.Hips);
          assert.ok(Math.hypot(hip[0],hip[1])<=.02401,"only the alternating hip shift, no root travel");
          const cast=move({...f,...times[i%times.length]},1,0);
          assert.ok(cast.power>.65&&cast.tip.hands.every(p=>Number.isFinite(p.x+p.y)));
          assert.deepEqual(cast.pose.subarray(index("LeftUpLeg")),pose.subarray(index("LeftUpLeg")));
        }
      }
    }
    console.log(hero,"OK");
    continue;
  }
  if(profile.colossus){
    assert.deepEqual(Object.keys(skeleton.clips).sort(),["Idle_02","Run_03","Walking","mage_soell_cast_5","mage_soell_cast_6"]);
    const vertex=Buffer.from(parts[0].vertices,"base64"),base=skeleton.bladeIndex*24;
    assert.ok(parts[0].index32 && vertex.length/24>65535);
    // Axe, shackle and toe overlap in the exported rest pose.
    for(const [sample,joint] of [[125739,"RightHand"],[139168,"RightHand"],[0,"LeftHand"]]){
      assert.equal(vertex[sample*24+14],index(joint)/16);
      assert.equal(vertex[sample*24+18],255);
    }
    assert.notEqual(vertex[6201*24+14],index("LeftHand")/16);
    const edge=[0,2,4].map(d=>vertex.readInt16LE(base+d)/16384);
    const feet=new Set(["LeftFoot","RightFoot","LeftToeBase","RightToeBase"].map(name=>index(name)/16));
    const boots=[];
    for(let i=0;i<vertex.length;i+=24){
      if(feet.has(vertex[i+14])&&vertex[i+18]>175)boots.push(i);
    }
    for(let i=0;i<180;i++){
      const t=i/60;
      const {pose,tip,socket}=move({hookAt:0,scatterAt:1,firedAt:.7,prisonAt:1.75,
        gait:1,runWeight:Math.min(t,1),stride:t*7,legYaw:Math.cos(t*2)},t,i*.05);
      assert.ok(pose.every(Number.isFinite)&&Number.isFinite(tip.x+tip.y));
      const blade=[0,0,0];
      for(let k=0;k<4;k++){
        const p=point(pose,vertex[base+14+k]*16,edge);
        for(let j=0;j<3;j++)blade[j]+=p[j]*vertex[base+18+k]/255;
      }
      assert.ok(dist(socket,blade)<.0002,"hook follows skinned blade");
      if(i%3===0){
        let lowest=Infinity;
        for(const v of boots){
          let z=0;
          for(let k=0;k<4;k++){
            const m=vertex[v+14+k]*16+2;
            z+=vertex[v+18+k]/255*((pose[m]*vertex.readInt16LE(v)+pose[m+4]*vertex.readInt16LE(v+2)
              +pose[m+8]*vertex.readInt16LE(v+4))/16384+pose[m+12]);
          }
          lowest=Math.min(lowest,z);
        }
        assert.ok(Math.abs(lowest+.95)<.012,"boots grounded through stride and casts");
      }
    }
    console.log(hero,"OK");
    continue;
  }
  if(profile.mage){
    const water=hero==="siren";
    const grip=skeleton.grip;
    if(water){
      const f={look:{key:"siren"},x:0,y:0,frameX:0,frameY:0,angle:0};
      const rest=move(f,0,0).pose.slice();
      assert.notDeepEqual(move(f,.6,0).pose,rest,"Idle breath");
      for(const [name,count] of Object.entries({Idle_11:57,Running:20,Walking:32})){
        assert.equal(decode(skeleton.clips[name],joints).length,count);
      }
      const period=56/skeleton.fps;
      for(let frame=0;frame<=56;frame++){
        const {pose}=move(f,frame/skeleton.fps,0);
        const hand=point(pose,index("LeftHand"),grip);
        assert.ok(hand[2]>point(pose,index("LeftForeArm"),anchors.LeftForeArm)[2]+.1,"raised staff hand");
        assert.ok(dist(hand,point(pose,joints*16,grip))<1e-5);
      }
      assert.ok(dist(rest,move(f,period,0).pose)<1e-5,"Siren idle loop");
      for(let i=0;i<8;i++){
        const heading=i*Math.PI/4;
        for(let j=0;j<90;j++){
          const t=(90*i+j)/60;
          f.frameX=f.x;f.frameY=f.y;
          const d=j<44?5:j<58?-5:0;
          f.x+=Math.cos(heading)*d;f.y+=Math.sin(heading)*d;
          if(j===21)f[["firedAt","galeAt","fallAt","beamAt","surfAt"][i%5]]=t;
          animateCrew(f,1/60,t,.8);
          const {pose,tip}=move(f,t,f.archonFacing);
          assert.ok(pose.every(Number.isFinite)&&Number.isFinite(tip.orb.x+tip.orb.y));
          const [x,y,z]=point(pose,joints*16,skeleton.focus);
          const c=Math.cos(f.archonFacing),s=Math.sin(f.archonFacing);
          assert.ok(Math.abs(tip.orb.x-37.44*(s*x-c*y))<1e-4);
          assert.ok(Math.abs(tip.orb.y+37.44*(.484*(c*x+s*y)+.875*z)+9.6)<1e-4);
          assert.ok(dist(point(pose,index("LeftHand"),grip),point(pose,joints*16,grip))<1e-5);
        }
        assert.ok(f.gait<.05,"Siren settles at rest");
      }
    }
    for(let n=0;n<180;n++){
      const t=n/60;
      const f={gait:1,runWeight:1,stride:t*8,firedAt:.22,galeAt:.76,fallAt:1,beamAt:1.75,
        vortexAt:.3,shadeAt:.9,hero:!profile.shadow&&t>=1.75?{wrath:3.4-t}:{}};
      const {pose,tip}=move(f,t,2*t);
      assert.ok(pose.every(Number.isFinite));
      assert.ok(Number.isFinite(tip.x+tip.y));
      if(profile.shadow){
        assert.ok(dist(point(pose,index("RightHand"),grip),point(pose,joints*16,grip))<1e-5);
        assert.ok(Number.isFinite(tip.lantern.x+tip.lantern.y));
      }
      if(water){
        const weapon=joints*16;
        assert.ok(dist(point(pose,index("LeftHand"),grip),point(pose,weapon,grip))<1e-5);
        assert.ok(Math.abs(dist(point(pose,weapon,[0,0,-1]),point(pose,weapon,[0,0,1]))-2)<1e-5);
        assert.ok(Number.isFinite(tip.orb.x+tip.orb.y));
      }
    }
    console.log(hero,"OK");
    continue;
  }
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
    const raw=Buffer.from(parts[1].vertices,"base64"),hammer=Buffer.from(raw);
    shapeHammer(hammer);
    const head=[];
    for(let i=0;i<raw.length;i+=24){
      if(raw.readInt16LE(i+4)/16384<neck){
        assert.ok(raw.subarray(i,i+24).equals(hammer.subarray(i,i+24)));
        continue;
      }
      const [x,y,z]=[0,2,4].map(k=>raw.readInt16LE(i+k)/16384);
      const sized=[0,2,4].map(k=>hammer.readInt16LE(i+k)/16384);
      assert.ok(dist(sized,[1.56*x,1.464*y,neck+1.416*(z-neck)])<1/16384);
      head.push(sized);
      assert.ok(raw.subarray(i+9,i+24).equals(hammer.subarray(i+9,i+24)));
    }
    // The stowed hammer rotates with the chest, independent of camera heading.
    const weapon=joints*16;
    for(const pack of [null,{fill:0},{fill:1}])for(let i=0;i<24;i++){
      const f={gait:1,runWeight:1,stride:i*Math.PI/12,pack};
      const right=move(f,.33,0).pose.slice(weapon,weapon+16);
      const left=move(f,.33,Math.PI).pose.slice(weapon,weapon+16);
      assert.deepEqual(right,left,"same chest-relative sling in both running directions");
    }
    for(const swing of [0,1,2,3]){
      const t=swing===3?.34:.18;
      const f={riftCast:{slot:"a",swing,time:0,duration:t}};
      const m=move(f,t,0);
      assert.equal(m.bladeDraw,0);
      assert.equal(m.draw,0);
      assert.ok(m.pose.every(Number.isFinite));
      assert.equal(sampleEdges(new WeakMap(),f,m,0,t),null);
    }
    for(let i=0;i<8;i++)for(const gait of [0,1]){
      const f={gait,runWeight:gait};
      for(let j=0;j<=280;j++){
        const k=j%120,swing=k/30;
        if(k%30===0&&k<=60&&j<240)
          beginReaverCast(f,{slot:"a",hammer:true,swing,time:j/120,duration:[.15,.10,.35][swing]});
        f.stride=j*.09;
        const m=move(f,j/120,i*Math.PI/4);
        assert.ok(m.pose.every(Number.isFinite));
        assert.equal(m.bladeDraw,0);
        if(j>=9&&j<=240)assert.equal(m.draw,1);
        if(i===0&&j%3===0){
          const p=m.pose,k=joints*16;
          for(const [x,y,z] of head)
            assert.ok(p[k+14]+p[k+2]*x+p[k+6]*y+p[k+10]*z>=-.955,"combo above deck");
        }
        if([18,42,102].includes(k)&&j<240){
          const gripPose=m.pose.slice(weapon,weapon+16);
          const packed=move({...f,pack:{fill:1}},j/120,i*Math.PI/4);
          assert.deepEqual(packed.pose.slice(weapon,weapon+16),gripPose,"same drawn hammer with pack");
          assert.ok(m.socket[1]<-1.25&&Math.abs(m.socket[0])<.25);
          if(k===102)assert.equal(reaverMotion(f,j/120).layers[0].name,"Axe_Spin_Attack");
          for(const [side,sign] of [["Right",-1],["Left",1]]){
            const name=side+"Hand",offset=[-sign*.026,-.021,-.131];
            const palm=point(m.pose,index(name),anchors[name].map((x,n)=>x+offset[n]));
            const grip=point(m.pose,joints*16,[0,0,-sign*.18-.21]);
            assert.ok(dist(palm,grip)<.01,side+" "+dist(palm,grip));
          }
        }
        if(j===280)assert.equal(m.draw,0);
      }
    }
    // Keep the optional dual-wield rig covered.
    checkWarrior(anchors,skeleton,parts,rigFor(anchors,{...profile,dualBlades:true},skeleton));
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
    assert.equal(joints,56);
    for(const side of ["Left","Right"]){
      for(const digit of ["Index","Middle","Ring"])assert.ok(anchors[side+"Hand"+digit+"2"]);
      assert.ok(anchors[side+"HandMiddle1"]&&anchors[side+"Toe_End"]);
    }
    assert.equal(parts[0].floatWeights,true);
    assert.deepEqual(Object.keys(skeleton.clips).sort(),[
      "Charged_Ground_Slam","Charged_Spell_Cast","Dead","Idle","Running","Walking","mage_soell_cast_3","run_fast_7"
    ]);
    // The normal stride follows run_fast_7, with no second displacement
    // from the original three-metre GLB root track.
    {
      const run=closeLoop(decode(skeleton.clips.run_fast_7,joints));
      assert.equal(run.length,27);
      const bind=Object.values(anchors);
      const offsets=bind.map((v,i)=>i?v.map((x,j)=>x-bind[skeleton.parents[i]][j]):v);
      const frame=()=>({rot:bind.map(()=>[0,0,0,1]),pos:[],root:[0,0,0]});
      const local=frame(),world=frame();
      for(let i=0;i<26;i++){
        assert.ok(Math.hypot(run[i].root[0],run[i].root[1])<.2);
        sampleClip(local,run,i/26,1);
        worldPose(local,skeleton.parents,offsets,world);
        const stride=(i/26+.37-11/26)*2*Math.PI;
        const {pose}=move({gait:1,runWeight:1,stride},0,0);
        const hip=point(pose,0,anchors.Hips);
        for(const name of ["LeftFoot","RightFoot"]){
          const foot=point(pose,index(name),anchors[name]);
          const offset=world.pos[index(name)/16].map((x,j)=>x-world.pos[0][j]);
          assert.ok(dist(foot.map((x,j)=>x-hip[j]),offset)<1e-5);
        }
      }
    }
    // Stormflight is an upper/lower body clip driven by the existing stride.
    // It may charge in place, but the feet must wait for actual travel.
    {
      const boosted={hero:{flight:1},heroAt:4};
      const runner={gait:1,runWeight:1,walkX:1,stride:1.75};
      const base=move({},4,0).pose.slice();
      const charged=move(boosted,4,0);
      assert.equal(charged.rush,1);
      assert.deepEqual(charged.pose,base);
      const ordinary=move(runner,4,0).pose.slice();
      for(const stride of [0,.5,1.75,4.35]){
        const f={...boosted,...runner,stride};
        const sprint=move(f,4,0).pose.slice();
        assert.ok(dist(sprint,move({...f,stride:stride+2*Math.PI},4,0).pose)<1e-5);
        if(stride===1.75)assert.ok(dist(ordinary,sprint)>1);
        const fire=move({...f,launches:[{at:4,slot:"a",hand:1}]},4+releaseTime.a,0);
        for(const foot of ["RightFoot","LeftFoot"]){
          const j=index(foot);
          assert.deepEqual(fire.pose.slice(j,j+16),sprint.slice(j,j+16));
        }
      }
      assert.equal(move(boosted,5,0).rush,0);
      assert.deepEqual(move({...boosted,...runner},5,0).pose,ordinary);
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
          // Both palms hang by the hips throughout the relaxed Idle take.
          assert.ok(hands[1].p[0]>.23&&hands[0].p[0]<-.23);
          assert.ok(hands.every(h=>h.p[2]<anchors.Hips[2]));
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
    // Include the old Idle_03 window at 41–45 s and the following cycle.
    // A wide, arms-out stretch must never show up between attacks.
    for(let i=0;i<=60*30;i++){
      const t=i/30;
      const {pose,hands}=move({archonRest:t},t,0);
      for(const [j,side] of ["Right","Left"].entries()){
        const shoulder=point(pose,index(side+"Arm"),anchors[side+"Arm"]);
        assert.ok(shoulder[2]-hands[j].p[2]>.25,side+" hand raised during idle at "+t);
      }
    }
    const restHand=t=>move({},t,0).hands[1].p;
    assert.ok(dist(restHand(0),restHand(1.6))>.1,"Idle must move the arms");
    for(const archonRest of [10,27,42.28]){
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
    const key=({shadowform:"king",tempest:"jarl",moonclaw:"rift",ghoststep:"rift"})[hero]||hero;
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
    const dash=travel(.14,740);
    if(profile.monk){
      const {pose}=move(f,time,f.archonFacing);
      assert.ok(point(pose,index("Head"),anchors.Head)[2]<-.4,"Monk tucks into the forward roll");
    }else assert.ok(dash>running+.2,hero+" forward dash");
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
    // Check both sockets through the mage cast while moving in eight directions.
    for(let i=0;i<8;i++){
      const angle=Math.PI*i/4;
      for(const gait of [0,1]){
        const f={vortexAt:1,walkX:Math.cos(angle),walkY:Math.sin(angle),gait,runWeight:1};
        for(let n=0;n<=90;n++){
          f.stride=n*.19;
          const {pose,tip}=move(f,1+n/60,angle);
          assert.ok(pose.every(Number.isFinite));
          const offhand=point(pose,index("LeftHand"),anchors.LeftFingers);
          assert.ok(Math.abs(tip.offhand.x-37.44*(Math.sin(angle)*offhand[0]-Math.cos(angle)*offhand[1]))<1e-4);
          if(n===34)assert.ok(tip.arm[2][2]>.75,"mage raises his arm");
          if(n===90)assert.equal(tip.cast,0);
          const palm=point(pose,index("LeftHand"),anchors.LeftHand);
          assert.ok(dist(palm,point(pose,pose.length-16,[.69,0,-.165]))<1e-5);
        }
      }
    }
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
      assert.equal(tip.shoulders.length,2);
      assert.ok(tip.shoulders.every(p=>Number.isFinite(p.x+p.y+p.depth)));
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
    assert.equal(Buffer.from(skeleton.clips.Charged_Spell_Cast_1,"base64").length,130*(12+8*joints));
    assert.equal(Buffer.from(skeleton.clips.mage_soell_cast,"base64").length,69*(12+8*joints));
    // At normal speed the feet must follow the same Run_02 keys as at
    // boosted speed. The ground correction changes only their height.
    const run=closeLoop(decode(skeleton.clips.Run_02,joints));
    const frame=()=>({rot:Array.from({length:joints},()=>[0,0,0,1]),root:[0,0,0],pos:[]});
    const local=frame(),world=frame();
    for(let i=0;i<run.length-1;i++){
      sampleClip(local,run,i/21,1);
      local.root[0]=anchors.Hips[0];local.root[1]=anchors.Hips[1];
      worldPose(local,skeleton.parents,skeleton.offsets,world);
      for(const stepSpeed of [322.575,460]){
        const {pose}=move({gait:1,runWeight:1,stepSpeed,stride:(i-12.4)*2*Math.PI/21},i/30,0);
        for(const name of ["LeftToeBase","RightToeBase"]){
          const k=index(name),toe=point(pose,k,anchors[name]);
          assert.ok(dist(toe.slice(0,2),world.pos[k/16].slice(0,2))<1e-5,"Inferna runs with Run_02");
        }
      }
    }
    const mage=move({hero:{wrath:2.55},beamAt:.75},1,0);
    assert.ok(mage.socket[2]>.93,"R lifts the hand with the original casting take");
    const hands=handSockets(anchors);
    const beam=move({hero:{wrath:1.6},beamAt:0},1.2,0);
    assert.equal(beam.leftHeat,1);
    assert.equal(beam.rightHeat,1);
    assert.equal(move({hero:{wrath:0},beamAt:0},2.8,0).leftHeat,0);
    const track={path:new Float32Array(40)};
    for(const angle of [0,Math.PI*.5,-Math.PI*.75]){
      const shot=move({firedAt:0,gunSlot:"a"},.07,angle);
      const points=hands(shot,angle);
      assert.ok(points.every(Number.isFinite));
      assert.ok(points[3]>points[19],"M1 charges the throwing arm");
      assert.ok(Math.abs(points[0]*37.44-shot.tip.x)<.001);
      assert.ok(Math.abs(-points[1]*37.44-9.6-shot.tip.y)<.001);
      trackHands(track,points,.07,{x:10,y:15});
      const alt=move({firedAt:0,gunSlot:"a",emberHand:1},.07,angle);
      const left=hands(alt,angle);
      assert.ok(left[19]>left[3]&&alt.socket[1]<-.6);
      assert.ok(Math.abs(left[16]*37.44-alt.tip.x)<.001);
      assert.ok(Math.abs(-left[17]*37.44-9.6-alt.tip.y)<.001);
      assert.ok(Math.abs(shot.socket[0]+alt.socket[0])<.055,"mirrored launch");
      const raised=hands(move({cinderAt:0},.5,angle),angle);
      assert.ok(raised[19]>raised[3],"Cinderfall heats the raised left palm");
      trackHands(track,raised,.1,{x:600,y:15});
      assert.deepEqual(track.path.slice(16,20),raised.slice(0,4),"do not trail across respawn");
      assert.deepEqual(track.path.slice(36),raised.slice(16,20));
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
  if(profile.monk){
    const {monkMoves}=await import("../js/monk-motion.js");
    assert.equal(monkMoves.length,30);
    assert.equal(captainAsset(hero,model).searchParams.get("v"),createHash("sha256").update(source).digest("hex").slice(0,12));
    for(const harbor of [true,false]){
      const runner=key=>({look:{key},hero:{harbor},angle:Math.PI,x:0,y:0,isPlayer:true});
      const monk=runner("monk"),tempest=runner("jarl");
      const tau=2*Math.PI;
      for(let i=0;i<90;i++){
        const m=monk.stride||0,t=tempest.stride||0;
        for(const f of [monk,tempest]){
          f.frameX=f.x;f.frameY=f.y;
          if(i<45)f.x+=6;else f.y+=6;
          animateCrew(f,1/60,i/60,1);
        }
        assert.equal(monk.archonFacing,tempest.archonFacing);
        const step=(monk.stride-m+tau)%tau,base=(tempest.stride-t+tau)%tau;
        assert.ok(Math.abs(step-base)<1e-6,"match the Monk stride through starts and turns");
        const length=37.44*1.22*1.32*(2.04+1.63*monk.runWeight)/(1+.44*monk.runWeight);
        assert.ok(Math.abs(step-6*tau/length)<1e-6);
      }
      monk.dodgeT=.17;monk.dodgeVx=1;monk.dodgeVy=0;
      animateCrew(monk,.016,2,1);
      monk.dodgeT=0;
      animateCrew(monk,.016,2.2,1);
      assert.equal(monk.archonFacing,0);
      assert.ok(move(monk,2.2,0).pose.every(Number.isFinite));
      animateCrew(monk,.016,2.45,1);
      assert.equal(monk.monkRoll,null);
    }
    // The Q preview samples Sweeping_Kick rather than the old packed barrage.
    assert.ok(monkMoves.includes("Monk_JadeCyclone")&&!monkMoves.includes("Monk_M2_EightfoldBarrage"));
    assert.deepEqual(new Set(Object.keys(skeleton.clips).filter(n=>n!=="Monk_M2_EightfoldBarrage")),
      new Set(monkMoves.filter(n=>n!=="Monk_JadeCyclone")));
    for(const [name,clip] of Object.entries(skeleton.clips)){
      const times=skeleton.times[name];
      assert.equal(decode(clip,joints).length,times.length);
      assert.ok(times.every((t,i)=>!i||t>times[i-1]));
    }
    for(const slot of ["a","s","q","e","move","r","kick","punch"]){
      for(let i=0;i<190;i++){
        const f={monkCast:{at:0,slot,left:i%2===0},gait:.18,stride:i*.1};
        const {pose,tip}=move(f,i/60,i*.067);
        assert.ok(pose.every(Number.isFinite)&&tip.monk.length===6);
        for(const p of tip.monk)assert.ok(Number.isFinite(p.x+p.y+p.depth));
        if(i%11===0){
          const original=pose.slice();
          const eclipse=move({...f,skin:"eclipse_monk"},i/60,i*.067);
          assert.deepEqual(eclipse.pose,original);
          for(const [index,p] of tip.monk.entries()){
            const q=eclipse.tip.monk[index];
            assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.depth-q.depth)<1e-8);
          }
          assert.equal(eclipse.tip.blade,undefined);
        }
      }
    }
    const {combat:{monk:rules,fangCombo}}=await import("../js/combat-rules.js");
    const sockets=(slot,t)=>move({monkCast:{at:0,slot}},t,0).tip.monk;
    for(const [footX,footY] of [[1,0],[0,1],[-1,0],[.6,-.8]]){
      for(const gait of [0,.35,1])for(let i=0;i<36;i++){
        const f={gait,runWeight:gait,footX,footY,stride:i*.31};
        for(let swing=0;swing<3;swing++){
          const duration=swing===2?fangCombo.finishWind:fangCombo.wind;
          const monkCast={at:0,slot:"a",swing,duration};
          const contact=move({...f,monkCast},duration,0).tip.monk;
          assert.ok(contact[swing].x>[25,24,29][swing],"jab, cross, then right kick at melee contact");
        }
        assert.ok(move({...f,monkCast:{slot:"q",at:0}},rules.sweepHit,0).tip.monk[2].x>29);
        if(!gait)continue;
        // Only the two punches should leave the entire stride untouched.
        const t=i/120,base=move(f,t,0).pose.slice();
        for(const swing of [undefined,0,1]){
          const monkCast={at:0,slot:"a",swing,duration:fangCombo.wind};
          const pose=move({...f,monkCast},t,0).pose;
          for(const name of ["Hips","LeftUpLeg","LeftFoot","RightLeg","RightFoot"]){
            const start=index(name);
            assert.deepEqual(pose.subarray(start,start+16),base.subarray(start,start+16),name+" during M1");
          }
        }
      }
    }
    assert.ok(sockets("e",rules.kickTime)[3].x>26,"lead with left foot at Thunderkick impact");
    assert.ok(sockets("move",rules.slamTime)[2].x>30,"right foot leads the spinning Shift kick");
    assert.ok(sockets("s",rules.meditation/2).slice(2,4).every(p=>p.y<0),"both feet float");
    assert.ok(sockets("kick",rules.flight)[2].x>26&&sockets("punch",rules.flight)[1].x>30);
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
        assert.ok(dist(socket,point(pose,index("RightHandMiddle1"),anchors.RightHandMiddle1))<1e-5);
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
        const name=active?"LeftHandMiddle1":"RightHandMiddle1";
        assert.ok(dist(socket,point(pose,index(name),anchors[name]))<1e-5);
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
  }
  console.log(hero,"OK");
}

// Validate the belt, sling and palm contacts in the production mixer.
function checkWarrior(anchors,skeleton,parts,move){
  const names=Object.keys(anchors),joints=names.length;
  const index=name=>names.indexOf(name)*16;
  const keys={Running:20,Run_03:25,Basic_Jump:177,Walking:32,Axe_Spin_Attack:76,Attack:85,
    Heavy_Hammer_Swing:56,Dead:90,Sword_Judgment:131,Triple_Combo_Attack:131,Weapon_Combo_2:136};
  assert.equal(joints,52);
  assert.equal(parts[1].instances??1,1);
  assert.ok(parts[0].floatWeights);
  assert.equal(skeleton.fps,30);
  assert.deepEqual(Object.keys(skeleton.clips).sort(),Object.keys(keys).sort());
  for(const [name,count] of Object.entries(keys)){
    assert.equal(Buffer.from(skeleton.clips[name],"base64").length,count*(12+joints*8),name);
  }
  const run={gait:1,runWeight:1};
  const cycle=phase=>move({...run,stride:phase},.33,0).pose.slice();
  assert.deepEqual(cycle(0),cycle(2*Math.PI));
  const stance=cycle(Math.PI/4),fold=cycle(5*Math.PI/4);
  const delta=name=>point(fold,index(name),anchors[name])[1]-point(stance,index(name),anchors[name])[1];
  assert.ok(delta("RightFoot")*delta("LeftFoot")<-.032,"opposing strides");

  // Scabbards trail the moving hips and leave the hands free.
  for(const gait of [0,.5,1]){
    for(let n=0;n<48;n++){
      const motion=move({...run,gait,stride:n*Math.PI/24},.33,0),p=motion.pose;
      checkGrip(motion);
      for(const [j,side] of [[joints+1,"Right"],[joints+2,"Left"]]){
        const hilt=point(p,j*16,[0,0,0]),tip=point(p,j*16,[0,0,.83]);
        assert.ok(Math.abs(tip[0]-hilt[0])<.21&&tip[1]>hilt[1]+.28&&tip[2]<hilt[2]-.62,"trailing belt hang");
        const knee=point(p,index(side+"Leg"),anchors[side+"Leg"]);
        for(let i=0;i<9;i++)assert.ok(dist(knee,point(p,j*16,[0,0,i*.1]))>.16,"knee clearance");
      }
    }
  }

  const blade=JSON.parse(readFileSync(new URL("../img/emberfang.json",import.meta.url)));
  assert.equal(blade.instances,2);
  assert.equal(blade.name,"emberfang-weapon");
  const mesh=Buffer.from(blade.vertices,"base64"),triangles=Buffer.from(blade.indices,"base64");
  assert.ok(mesh.length>0&&mesh.length%24===0&&triangles.length%6===0);
  for(let i=0;i<mesh.length;i+=24){
    assert.equal(mesh[i+14],joints+1);
    assert.equal(mesh[i+18],255);
  }
  for(let i=0;i<triangles.length;i+=2)assert.ok(triangles.readUInt16LE(i)<mesh.length/24);
  for(const map of Object.values(blade.maps)){
    assert.equal(readFileSync(new URL("../img/"+map,import.meta.url)).toString("ascii",8,12),"WEBP");
  }

  function checkGrip({pose:p,socket,draw,bladeDraw,hold}){
    assert.ok(p.every(Number.isFinite));
    const socketOffset=joints*16;
    assert.equal(p.length,socketOffset+48);
    assert.ok(!draw||!bladeDraw,"one weapon set at a time");
    if(!bladeDraw)assert.ok(dist(socket,point(p,socketOffset,[0,0,headCenter]))<1e-5);
    if(!draw){
      const back=point(p,index("Spine2"),anchors.Spine2.map((x,i)=>x+[.21,.224,-.39][i]));
      assert.ok(dist(back,point(p,socketOffset,[0,0,0]))<1e-5,"back socket");
    }
    const grip=[];
    for(const [side,sign] of [["Right",-1],["Left",1]]){
      const hand=side+"Hand",fore=side+"ForeArm";
      const palm=anchors[hand].map((x,i)=>x+[-sign*.026,-.021,-.131][i]);
      const centre=point(p,index(hand),palm);
      const blade=socketOffset+(sign<0?16:32);
      const hilt=point(p,blade,[0,0,0]);
      if(hold<=.4){
        const hip=anchors.Hips.map((x,i)=>x+[sign*.318,-.038,.097][i]);
        assert.ok(dist(hilt,point(p,0,hip))<1e-5,"belt socket");
      }
      if(hold>.4&&draw===0){
        const grip=anchors[hand].map((x,i)=>x+[-sign*.024,-.017,sign===1?-.126:-.127][i]);
        assert.ok(dist(point(p,index(hand),grip),hilt)<1e-5,side+" blade grip");
        grip[1]-=.83;
        assert.ok(dist(point(p,index(hand),grip),point(p,blade,[0,0,.83]))<1e-5,side+" wrist rotation");
      }
      if(draw===1){
        // A hand may slide along the leather, but never across the shaft.
        const z=centre.reduce((v,x,i)=>v+(x-p[socketOffset+12+i])*p[socketOffset+8+i],0);
        assert.ok(z>=-.4&&z<.2);
        assert.ok(dist(centre,point(p,socketOffset,[0,0,z]))<1e-5);
        grip.push(z);
      }
      for(const [a,b] of [[hand,fore],[fore,side+"Arm"]]){
        const d=dist(point(p,index(a),anchors[a]),point(p,index(b),anchors[b]));
        assert.ok(Math.abs(d-dist(anchors[a],anchors[b]))<.001,"arm length");
      }
    }
    if(draw===1)assert.ok(Math.abs(grip[0]-grip[1]-.36)<1e-5);
  }
  // Sample the mesh itself to catch an inverted socket or floor clipping.
  const buffer=Buffer.from(parts[1].vertices,"base64"),vertices=[];
  shapeHammer(buffer);
  for(let i=0;i<buffer.length;i+=24)vertices.push([0,2,4].map(k=>buffer.readInt16LE(i+k)/16384));
  assert.ok(Math.max(...vertices.map(v=>v[2]))-Math.min(...vertices.map(v=>v[2]))>1.75);
  const bladeVertices=[];
  for(let i=0;i<mesh.length;i+=24)bladeVertices.push([0,2,4].map(k=>mesh.readInt16LE(i+k)/16384));
  for(const [slot,duration,swing=0] of [["a",.18],["a",.18,1],["a",.18,2],["a",.34,3],
    ["s",.13],["q",.35],["e",.5],["r",.65],["move",.27]]){
    for(const moving of [false,true]){
      const f=moving?{...run}:{};
      beginReaverCast(f,{slot,duration,swing,time:0});
      let last,lift=0,peak=0;
      for(let i=0;i<=(duration+.6)*120;i++){
        const t=i/120;
        f.stride=t*9;
        const motion=move(f,t,0),p=motion.pose;
        checkGrip(motion);
        peak=Math.max(peak,motion.socket[2]);
        lift=Math.max(lift,motion.leap);
        if(last)assert.ok(dist(last,motion.socket)<.62,slot+" continuous swing");
        last=motion.socket;
        if(i%5===0){
          for(const j of [(joints+1)*16,(joints+2)*16]){
            for(const [x,y,z] of bladeVertices){
              const bottom=p[j+14]+p[j+2]*x+p[j+6]*y+p[j+10]*z;
              assert.ok(bottom>=-.955,slot+" blade above deck");
            }
          }
        }
        if(slot==="e"||(!moving&&i%5===0)){
          const j=joints*16;
          for(const [x,y,z] of vertices){
            const bottom=p[j+14]+p[j+2]*x+p[j+6]*y+p[j+10]*z;
            assert.ok(bottom>=-.955,slot+" hammer above deck");
          }
        }
      }
      assert.ok(move(f,duration+.65,0).power===0);
      const hit=move(f,duration,0);
      if(slot!=="move"){
        const hammer=slot==="q"||slot==="e";
        assert.equal(hit.draw,hammer?1:0,slot+" hammer");
        assert.equal(hit.bladeDraw,hammer?0:1,slot+" dual blades");
        checkGrip(hit);
        assert.ok(hit.cut>.99&&hit.socket[1]<-1,slot+" forward contact");
      }
      if(slot==="e"){
        assert.equal(reaverMotion(f,duration).layers[0].name,"Basic_Jump");
        assert.ok(lift>.94&&hit.leap===0,"airborne before Groundbreaker contact");
        // Check the striking face, since a wider head lands with a higher centre.
        const contact=vertices.reduce((low,v)=>Math.min(low,point(hit.pose,joints*16,v)[2]),Infinity);
        assert.ok(peak>1.75&&Math.abs(contact+.925)<.018,"two-handed jumping slam");
      }
      if(slot==="r"){
        assert.ok(lift>.94&&hit.leap===0,"stationary jump lands at contact");
        for(const j of [joints+1,joints+2]){
          assert.ok(Math.abs(point(hit.pose,j*16,[0,0,.83])[2]+.925)<.012,"both blades land");
        }
        const cast={riftCast:{slot:"r",time:0}};
        for(const u of [.25,.5,.75,1]){
          const r=reaverMotion(cast,.65*u).layers[0];
          const e=reaverMotion({riftCast:{slot:"e",time:0}},.5*u).layers[0];
          assert.equal(r.name,e.name);
          assert.ok(Math.abs(r.frame-e.frame)<1e-5);
        }
      }
    }
  }
  // Sequence is driven by the replicated combo index, independent of the
  // legacy hand counter which may still be alternating after a pause.
  for(const swing of [0,1,2,3]){
    const duration=swing===3?.34:.18,f={...run};
    beginReaverCast(f,{slot:"a",swing,hand:swing? -1:1,duration,time:0});
    assert.equal(reaverMotion(f,duration).layers[0].name,["ShoulderCleaver","LeftRiposte","CrossCut","Axe_Spin_Attack"][swing]);
    const hit=move(f,duration,0);
    checkGrip(hit);
    assert.equal(hit.lead,[-1,1,0,0][swing]);
    const tip=i=>point(hit.pose,(joints+i)*16,[0,0,.83]);
    if(swing<2){
      assert.ok(dist(tip(1+swing),hit.socket)<1e-5);
      assert.ok(hit.socket[1]<tip(2-swing)[1]-.35,"one forward cut");
    }else if(swing===2)assert.ok(tip(1)[1]<-1&&tip(2)[1]<-1,"double cut");
    else assert.ok(hit.spin>.98&&dist(tip(1),tip(2))>2.65,"extended spinning blades");
    let previous=0,rotation=0;
    for(let i=0;i<120;i++){
      const p=move(f,i/120,0).pose;
      const [x,y]=["LeftArm","RightArm"].map(k=>point(p,index(k),anchors[k]));
      const angle=Math.atan2(x[1]-y[1],x[0]-y[0]),delta=angle-previous;
      if(i)rotation+=Math.atan2(Math.sin(delta),Math.cos(delta));
      if(swing!==3)assert.ok(Math.abs(rotation)<Math.PI/2,"no full-body spin before finisher");
      previous=angle;
    }
    assert.ok(Math.abs(rotation+(swing===3?2*Math.PI:0))<.01);
  }
  // A planted toe stays fixed as the heel turns. Use the actual idle FK
  // position, since the mesh bind anchors differ from the animated rig.
  const toes=["LeftToeBase","RightToeBase"];
  const rest=move({},0,0).pose.slice();
  for(let swing=0;swing<3;swing++){
    const f={riftCast:{slot:"a",swing,hold:swing?1:0,time:0,duration:.18}};
    for(let n=0;n<80;n++){
      const p=move(f,n/120,0).pose;
      for(const k of toes)assert.ok(dist(point(p,index(k),anchors[k]),point(rest,index(k),anchors[k]))<.002,"planted toe");
    }
    const tips=t=>{
      const p=move(f,t,0).pose;
      return [1,2].map(j=>point(p,(joints+j)*16,[0,0,.83]));
    };
    const [r0,l0]=tips(.15),[r1,l1]=tips(.21);
    if(swing===0)assert.ok(r0[2]-r1[2]>.9&&r1[0]-r0[0]>1,"diagonal from right shoulder");
    if(swing===1)assert.ok(Math.abs(l0[2]-l1[2])<.13&&l0[0]-l1[0]>1.5,"horizontal left riposte");
    if(swing===2)assert.ok(r0[0]<l0[0]&&r1[0]>l1[0],"cross through contact");
    for(const t of [.415,.55,.65]){
      const p=move(f,t,0).pose;
      for(const j of [joints+1,joints+2]){
        assert.ok(p[16*j+9]<-.35&&p[16*j+10]>.45,"high forward guard");
      }
    }
  }
  for(const fps of [30,60,144]){
    const f={},history=new WeakMap();
    for(let swing=0;swing<4;swing++){
      const duration=swing===3?.34:.18;
      f.riftCast={slot:"a",swing,hold:1,time:0,duration};
      let peak=0;
      for(let n=0;n<=fps*.7;n++){
        const t=n/fps,angle=n*.01,m=move(f,t,angle);
        const path=sampleEdges(history,f,m,angle,t);
        if(t===0||t>.62)assert.equal(path,null,"no lingering or cross-cast trail");
        if(!path)continue;
        assert.ok(path.count<=16&&path.samples.every(Number.isFinite));
        for(const i of [0,1]){
          const tip=point(m.pose,(joints+1+i)*16,[0,0,.83]);
          const x=tip[0]*Math.sin(angle)-tip[1]*Math.cos(angle);
          const base=i*128;
          assert.ok(Math.abs(path.samples[base+4]-x)<1e-5,"trail starts on actual blade");
          const strength=path.samples[base+7];
          if(swing<2&&swing!==i)assert.equal(strength,0,"guard blade does not slash");
          peak=Math.max(peak,strength);
        }
      }
      assert.ok(peak>.6,"moving blade generates energy");
    }
  }
  for(const legYaw of [-1.12,0,1.12]){
    const f={...run,legYaw};
    let previous;
    for(let i=0;i<=600;i++){
      const time=i/240;
      if(i%102===0&&i<=306){
        const swing=i/102;
        beginReaverCast(f,{slot:"a",swing,time,duration:swing===3?.34:.18});
      }
      f.stride=time*10;
      const m=move(f,time,0);
      checkGrip(m);
      if(time>.127&&time<2.2)assert.equal(m.hold,1,"stay drawn through the chain");
      if(time>2.45)assert.equal(m.hold,0,"back on belt");
      const tips=[1,2].map(j=>point(m.pose,(joints+j)*16,[0,0,.83]));
      if(previous)tips.forEach((v,j)=>assert.ok(dist(v,previous[j])<.31,"continuous blade path"));
      previous=tips;
    }
  }
  const f={...run};
  beginReaverCast(f,{slot:"a",duration:.18,swing:1,time:0});
  const mid=move(f,.12,0).pose.slice();
  beginReaverCast(f,{slot:"e",duration:.5,time:.12});
  assert.deepEqual(move(f,.12,0).pose,mid);
  for(let i=0;i<=120;i++)checkGrip(move(f,.12+i/120,0));
  for(let i=0;i<=90;i++)assert.ok(move({fallPhase:i/90},i/30,0).pose.every(Number.isFinite));
}
