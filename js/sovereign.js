// Tempest uses the actual local Meshy rotations, with the bind orientations
// removed at export. Only the root translates. All 52 pivots stay connected.
const tau=2*Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const pulse=(t,peak,end)=>ease(t/peak)*(1-ease((t-peak)/(end-peak)));
const mix=(a,b,k)=>a+(b-a)*k;
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=v=>{const h=Math.hypot(...v)||1;return v.map(x=>x/h)};

function multiply(out,[x,y,z,w],[a,b,c,d]){
  out[0]=w*a+x*d+y*c-z*b;out[1]=w*b+y*d+z*a-x*c;
  out[2]=w*c+z*d+x*b-y*a;out[3]=w*d-x*a-y*b-z*c;
}

function turn(q,yaw,pitch,roll){
  const y=yaw*.5,p=pitch*.5,r=roll*.5;
  multiply(q,[0,Math.sin(r),0,Math.cos(r)],q);
  multiply(q,[Math.sin(p),0,0,Math.cos(p)],q);
  multiply(q,[0,0,Math.sin(y),Math.cos(y)],q);
}

function rotate([x,y,z,w],[a,b,c]){
  const i=2*(y*c-z*b),j=2*(z*a-x*c),k=2*(x*b-y*a);
  return [a+w*i+y*k-z*j,b+w*j+z*i-x*k,c+w*k+x*j-y*i];
}

// Swing a bone without discarding the twist from the source performance.
function direct(q,segment,target,weight){
  if(weight<=0)return;
  const [x,y,z]=unit(rotate(q,segment)),[a,b,c]=unit(target);
  const delta=unit([y*c-z*b,z*a-x*c,x*b-y*a,1+x*a+y*b+z*c]);
  delta[3]=mix(1,delta[3],weight);
  for(let i=0;i<3;i++)delta[i]*=weight;
  multiply(q,unit(delta),q);
}

function decode(encoded,count){
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const frames=[],stride=12+8*count;
  for(let offset=0;offset<bytes.length;offset+=stride){
    const root=new Float32Array(bytes.buffer,offset,3);
    const packed=new Int16Array(bytes.buffer,offset+12,count*4);
    frames.push({root,rot:Float32Array.from(packed,v=>v/32767)});
  }
  return frames;
}

// Blend local rotations in a common quaternion hemisphere. This avoids
// matrix shear in the elbows and shoulders and keeps the loop seam smooth.
function sample(out,clip,phase,weight){
  if(weight<=0)return;
  const u=(phase-Math.floor(phase))*(clip.length-1),index=Math.min(clip.length-2,Math.floor(u));
  const a=clip[index],b=clip[index+1],k=u-index;
  for(let j=0;j<3;j++)out.root[j]=mix(out.root[j],mix(a.root[j],b.root[j],k),weight);
  const A=a.rot,B=b.rot;
  for(let i=0;i<A.length;i+=4){
    const d=A[i]*B[i]+A[i+1]*B[i+1]+A[i+2]*B[i+2]+A[i+3]*B[i+3]<0?-k:k;
    const q=out.rot[i/4];
    let x=A[i]*(1-k)+B[i]*d,y=A[i+1]*(1-k)+B[i+1]*d;
    let z=A[i+2]*(1-k)+B[i+2]*d,w=A[i+3]*(1-k)+B[i+3]*d;
    if(weight<1){
      const m=x*q[0]+y*q[1]+z*q[2]+w*q[3]<0?-weight:weight;
      x=q[0]*(1-weight)+x*m;y=q[1]*(1-weight)+y*m;
      z=q[2]*(1-weight)+z*m;w=q[3]*(1-weight)+w*m;
    }
    const inv=1/Math.sqrt(x*x+y*y+z*z+w*w);
    q[0]=x*inv;q[1]=y*inv;q[2]=z*inv;q[3]=w*inv;
  }
}

function matrix(out,i,[x,y,z,w],[a,b,c],p){
  out[i]=1-2*(y*y+z*z);out[i+1]=2*(x*y+z*w);out[i+2]=2*(x*z-y*w);
  out[i+4]=2*(x*y-z*w);out[i+5]=1-2*(x*x+z*z);out[i+6]=2*(y*z+x*w);
  out[i+8]=2*(x*z+y*w);out[i+9]=2*(y*z-x*w);out[i+10]=1-2*(x*x+y*y);
  for(let j=0;j<3;j++)out[i+12+j]=p[j]-a*out[i+j]-b*out[i+4+j]-c*out[i+8+j];
  out[i+15]=1;
}

export function sovereignRig(anchors,{parents,clips}){
  const names=Object.keys(anchors),bind=Object.values(anchors),count=names.length;
  const ids=Object.fromEntries(names.map((name,i)=>[name,i]));
  const offsets=bind.map((v,i)=>i?sub(v,bind[parents[i]]):v);
  const position=names.map(()=>[0,0,0]),rot=names.map(()=>[0,0,0,1]);
  const buffers={root:[0,0,0],rot},pose=new Float32Array(16*count);
  const cycles=Object.fromEntries(Object.entries(clips).map(([k,v])=>[k,decode(v,count)]));
  const limbs=["Right","Left"].map((side,i)=>({
    sign:i?1:-1,arm:ids[side+"Arm"],fore:ids[side+"ForeArm"],hand:ids[side+"Hand"],
    finger:ids[side+"HandMiddle1"],thigh:ids[side+"UpLeg"],shin:ids[side+"Leg"],
    foot:ids[side+"Foot"],toe:ids[side+"ToeBase"]
  }));
  function resolve(i){
    const p=parents[i],v=rotate(rot[p],offsets[i]);
    for(let j=0;j<3;j++)position[i][j]=position[p][j]+v[j];
  }
  return (f,t,a)=>{
    const clock=t+((String(f.id??"").at(-1)?.charCodeAt(0)||0)%13)*.39;
    const c=Math.cos(a),s=Math.sin(a),x=f.walkX||0,y=f.walkY||0;
    const forward=c*x+s*y,side=s*x-c*y;
    const age=t-(f.firedAt??-10),active=f.castHand??0;
    const sweep=pulse(t-(f.galeAt??-10),.135,.65),fall=t-(f.fallAt??-10);
    const gather=ease(fall/.34)*(1-ease((fall-.82)/.19)),slam=pulse(fall-.83,.18,.5);
    const beam=t-(f.beamAt??-10);
    const brace=f.hero?.wrath?ease(beam/.23):1-ease((t-(f.beamRelease??-10))/.25);
    const flight=f.hero?.flight?ease((2-f.hero.flight)/.19)*ease(f.hero.flight/.25):0;
    // Consecutive rounds can arrive only 75 ms apart. Preserve the previous
    // extension as the next one starts, even on a second cast by the same hand.
    const strokes=[0,0],release=[0,0];
    let guard=0;
    function stroke(hand,elapsed,heavy){
      strokes[hand]=Math.max(strokes[hand],pulse(elapsed,heavy?.09:.063,heavy?.34:.215));
      release[hand]=Math.max(release[hand],pulse(elapsed-.048,.069,.29));
      guard=Math.max(guard,ease(elapsed/.085)*(1-ease((elapsed-.42)/.44)));
    }
    if(f.launches?.length){
      for(const m of f.launches)stroke(m.hand,t-m.at,m.slot==="r");
    }else stroke(active,age,f.gunSlot==="r");
    const power=Math.max(...strokes,gather,slam,sweep,brace);
    const gait=clamp(f.gait||0)*(1-Math.max(flight,brace)),run=clamp(f.runWeight||0);
    const phase=(f.stride||0)/tau,dash=f.dashLean||0;
    const ready=Math.max(guard,gather,sweep,slam,brace);
    sample(buffers,cycles.idle,clock/2,1);
    // The four-second ready take contains a punch mid-clip. Only use
    // the breathing lead-in to keep unprompted attacks out of the idle.
    sample(buffers,cycles.ready,.062+.06*Math.sin(clock*2.7),.62*ready*(1-gait));
    sample(buffers,cycles.walk,phase,gait);
    sample(buffers,cycles.run,phase,gait*run);
    sample(buffers,cycles.dash,phase+.13,.68*dash);
    const hover=.06*flight+.026*brace;
    position[0][0]=buffers.root[0];position[0][1]=buffers.root[1];
    position[0][2]=buffers.root[2]-.95+hover+.039*(1-gait)+.01*gait;
    const lean=.045+.215*forward+.5*dash+.105*(f.drive||0)+.16*slam-.13*gather+.095*brace;
    const tilt=.105*side+.09*(f.bank||0)+.065*(f.turnLean||0);
    const hip=.34*side-.44*(f.hipTrail||0);
    const twist=.31*sweep-.09*slam;
    turn(rot[0],hip,0,0);
    for(let i=1;i<count;i++){
      resolve(i);
      multiply(rot[i],rot[parents[i]],rot[i]);
      if(i===ids.Spine)turn(rot[i],twist-hip*.8,lean,tilt);
      if(i===ids.Neck)turn(rot[i],-twist*.7,-.15-.63*lean,-.58*tilt);
    }
    const energy=[];
    const hands=limbs.map(({sign,arm,fore,hand,finger,thigh,shin,foot,toe},index)=>{
      // Redirect the ankle trajectory, rather than turning a casting torso
      // away from the mouse. Keep the two feet on opposite sides in a strafe.
      const redirect=gait*ease((1-forward)/.6);
      if(redirect>.001){
        const leg=sub(position[foot],position[thigh]);
        const travel=leg[1]-.08;
        const spread=-side*travel;
        const target=[mix(leg[0],sign*.04+spread*(sign*spread<0?.21:.73),redirect),
          mix(leg[1],.06+travel*forward,redirect),leg[2]];
        // A backstep does not fold the heel up behind the belt like a
        // sprint. Keep the ankle below the hip so the knee cannot flip.
        target[2]-=redirect*.71*Math.max(0,leg[2]+.57);
        // Keep the sampled boot height and pitch. Solve for a bent knee
        // inside reach rather than rotating the toe down through the deck.
        const upper=Math.hypot(...offsets[shin]),lower=Math.hypot(...offsets[foot]);
        const reach=Math.sqrt(Math.max(0,(upper+lower)**2-target[2]**2));
        const ratio=Math.min(1,reach/(Math.hypot(target[0],target[1])||1));
        target[0]*=ratio;target[1]*=ratio;
        const axis=unit(target),d=Math.hypot(...target);
        const along=(upper*upper-lower*lower+d*d)/(2*Math.max(d,.001));
        const bend=Math.sqrt(Math.max(0,upper*upper-along*along));
        const knee=sub(position[shin],position[thigh]);
        const pole=[mix(knee[0],.09*sign,redirect),mix(knee[1],-.35,redirect),knee[2]*(1-redirect)];
        const depth=dot(axis,pole);
        const normal=unit(pole.map((v,j)=>v-axis[j]*depth));
        const joint=axis.map((v,j)=>v*along+normal[j]*bend);
        direct(rot[thigh],offsets[shin],joint,1);
        direct(rot[shin],offsets[foot],sub(target,joint),1);
        resolve(shin);resolve(foot);resolve(toe);
      }

      const channel=brace*ease((beam-.19)/.2);
      const raise=gather+.44*(brace-channel);
      const push=Math.max(strokes[index],channel,slam);
      const weight=1-(1-Math.max(push,raise,sweep))*(1-Math.max(.73*ready,.45*flight,.21*(1-gait)));
      energy.push(Math.max(push,.58*release[index],gather,sweep,brace));
      if(weight>.001){
        // A separate stroke per accepted shot lets the second arm start
        // extending while the first is still recovering from a burst.
        const [qx,qy,qz,qw]=rot[hand],change=[];
        const out=sign*(.39+.74*sweep-.27*push);
        const drive=Math.sqrt(push);
        direct(rot[arm],offsets[fore],[out,-.19-.69*drive-.48*raise+.42*flight,
          -.92+.84*drive+1.57*raise+.54*sweep-.24*slam],weight);
        resolve(fore);
        direct(rot[fore],offsets[hand],[-sign*(.21+.16*channel),-.85+.52*raise,
          .32+.72*raise-.26*push-.68*slam+.25*release[index]],weight);
        resolve(hand);
        direct(rot[hand],offsets[finger],[.04*sign,-1+.65*raise,.22+.76*raise-.52*slam],weight);
        // Carry the entire hand, including the authored finger tracks.
        multiply(change,rot[hand],[-qx,-qy,-qz,qw]);
        for(let i=hand+1;i<count&&parents[i]>=hand;i++){
          resolve(i);multiply(rot[i],change,rot[i]);
        }
      }
      const p=position[hand].map((v,j)=>mix(v,position[finger][j],.69));
      const [u,v,w]=p;
      return {p,x:31.2*(s*u-c*v),y:-31.2*(.484*(c*u+s*v)+.875*w)-8,
        depth:.484*w-.875*(u*c+v*s)};
    });
    for(let i=0;i<count;i++)matrix(pose,16*i,rot[i],bind[i],position[i]);
    const palm=hands[active];
    return {pose,leap:0,power,hover,hands,energy,clock,active,brace,gather,sweep,socket:palm.p,
      tip:{x:palm.x*1.2,y:palm.y*1.2}};
  };
}
