import {blend,multiply,rotate} from "./skin.js";

const clamp=u=>Math.max(0,Math.min(1,u));
const smooth=u=>{const x=clamp(u);return x*x*(3-2*x)};
const depth=.484,ground=-.95;

// Shortest arc between non-zero bone directions. The original pole travels
// with the ankle so a nearly straight leg keeps bending the same way.
function swing(out,x,y,z,X,Y,Z){
  const a=y*Z-z*Y,b=z*X-x*Z,c=x*Y-y*X;
  const d=Math.sqrt((x*x+y*y+z*z)*(X*X+Y*Y+Z*Z))+x*X+y*Y+z*Z;
  const len=Math.sqrt(a*a+b*b+c*c+d*d);
  if(len<1e-10){
    out[0]=out[1]=out[2]=0;out[3]=1;
  }else{
    out[0]=a/len;out[1]=b/len;out[2]=c/len;out[3]=d/len;
  }
}

// Two-bone IK in rig space. Change orientations, never bone lengths.
// Preserve the ankle/toe rotation and rebuild the whole lower subtree,
// including calf helpers and optional terminal toes on Mixamo exports.
function solveLeg(foot,pos,rot,parents,offsets,dx,dy,dz){
  const {hip,knee,ankle,toe,end,l,r,upper,pole,hipQ,kneeQ}=foot;
  const H=pos[hip],K=pos[knee],A=pos[ankle];
  const ax=A[0]-H[0],ay=A[1]-H[1],az=A[2]-H[2];
  const span=Math.sqrt((ax+dx)**2+(ay+dy)**2+(az+dz)**2);
  if(span<1e-6)return;
  const d=Math.min(l+r-.0001,Math.max(Math.abs(l-r)+.001,span));
  const x=(ax+dx)/span,y=(ay+dy)/span,z=(az+dz)/span;
  const along=(l*l-r*r+d*d)/(2*d);
  for(let j=0;j<3;j++)upper[j]=K[j]-H[j];
  swing(hipQ,ax,ay,az,x,y,z);
  rotate(hipQ,upper,pole);
  const projection=x*pole[0]+y*pole[1]+z*pole[2];
  let px=pole[0]-x*projection,py=pole[1]-y*projection,pz=pole[2]-z*projection;
  if(px*px+py*py+pz*pz<1e-10){
    px=x*y;py=y*y-1;pz=z*y;
  }
  const bend=Math.sqrt(Math.max(0,l*l-along*along)/Math.max(1e-12,px*px+py*py+pz*pz));
  const X=x*along+px*bend,Y=y*along+py*bend,Z=z*along+pz*bend;
  swing(hipQ,upper[0],upper[1],upper[2],X,Y,Z);
  swing(kneeQ,A[0]-K[0],A[1]-K[1],A[2]-K[2],x*d-X,y*d-Y,z*d-Z);
  multiply(rot[hip],hipQ,rot[hip]);multiply(rot[knee],kneeQ,rot[knee]);
  K[0]=H[0]+X;K[1]=H[1]+Y;K[2]=H[2]+Z;
  A[0]=H[0]+x*d;A[1]=H[1]+y*d;A[2]=H[2]+z*d;
  for(let b=toe;b<end;b++){
    const parent=parents[b],p=pos[b];
    rotate(rot[parent],offsets[b],p);
    for(let j=0;j<3;j++)p[j]+=pos[parent][j];
    if(parent===knee||parent===hip)multiply(rot[b],parent===knee?kneeQ:hipQ,rot[b]);
  }
}

// Contact history is per actor. Shadow and trail passes may resample the
// rig at the same time but must never advance the support state twice.
export function footAnchor(step,f,t,i,u,half,feather,weight,heading,x,y){
  const {scale,length,plants,travelX=0,travelY=0}=step;
  let plant=plants[i];
  if(plant&&(t<plant.t||t-plant.t>.12||u<plant.u-.12||Math.abs(u)>plant.half+feather))plant=null;
  if(weight<.003)plant=null;
  else if(!plant&&Math.abs(u)<half+feather){
    // Aim under the hip at mid-stance, then stay in deck space until toe-off.
    const span=u*length,c=Math.cos(heading),s=Math.sin(heading);
    // At a hard cut the next stride hasn't turned with the input yet.
    // Land under the turning hip instead of reaching across the other leg.
    const alignment=travelX*Math.cos(step.axis)+travelY*Math.sin(step.axis)/depth;
    const anticipate=clamp(alignment/Math.hypot(travelX,travelY/depth)||0);
    plant={x:f.x-span*travelX*anticipate+scale*(s*x-c*y),
      y:f.y-span*travelY*anticipate-scale*depth*(c*x+s*y),heading,half};
  }
  if(step.plantAt!==t){
    plants[i]=plant;
    if(plant){plant.u=u;plant.t=t}
  }
  return plant;
}

// Sole constraints in the same foreshortened deck plane as the skin shader.
// Walk/run mark left mid-stance as fractions of a loop, width is the
// lateral toe offset in bind units. Scratch belongs to the rig, whereas
// anchors belong to the actor: all players can share one copy of the GLB.
export function bootContacts(ids,bind,parents,offsets,{walk,run:fast,width,settleGuard=false}){
  const feet=[ids.LeftUpLeg,ids.RightUpLeg].map((hip,i)=>{
    const knee=hip+1,ankle=hip+2,toe=hip+3;
    let end=hip+1;
    while(parents[end]>=hip)end++;
    const l=Math.hypot(...offsets[knee]),r=Math.hypot(...offsets[ankle]);
    return {hip,knee,ankle,toe,end,sign:i?-1:1,l,r,reach:l+r,
      upper:[],pole:[],hipQ:[],kneeQ:[],advance:offsets[toe][1]-.045,
      pad:[0,-.045,ground-bind[toe][2]],heel:[0,.048,ground-bind[ankle][2]],
      front:[0,-.095,ground-bind[toe][2]]};
  });
  const q=[],ball=[],heel=[],tip=[],toeOffset=[];
  return function groundFeet(f,t,a,phase,weight,run,{pos,rot},grounded=1){
    if(!f.stormStep||f.previewRim)return 0;
    const step=f.stormStep,{scale,length,plants,travelX=0,travelY=0}=step;
    const commit=step.plantAt!==t;
    const c=Math.cos(a),s=Math.sin(a);
    const reverse=f.reverseStep?-1:1;
    const lateral=reverse*Math.sin(a-step.axis),forward=reverse*Math.cos(a-step.axis);
    const legYaw=(f.legYaw||0)*weight,sy=Math.sin(legYaw),cy=Math.cos(legYaw);
    // The projected stride is longer in depth. Shorten double support
    // there, not the stride clock or gameplay displacement.
    const center=walk+(fast-walk)*run;
    const span=length/scale*Math.hypot(travelX,travelY/depth);
    const half=Math.min(.185-.077*run,(.47-.06*run)/(span||1));
    const load=smooth(weight/.79);
    const feather=.105-.009*run;
    let floor=Infinity;
    if(weight<.003&&!settleGuard){
      if(commit){plants[0]=plants[1]=null;step.plantAt=t;step.soles=null}
      return 0;
    }
    if(!settleGuard){
      // In several exports the full vertical translation of a long sprint
      // is baked into the hips. Load the support knee at mid-stance, then
      // rise through toe-off. Keep some of the character's own heave.
      const beat=Math.cos(2*Math.PI*(phase-center));
      const height=bind[ids.Hips][2]-.106-.023*Math.abs(travelY)+
        (.031+.052*run)*(1-beat*beat);
      const captured=pos[ids.Hips][2]-(.095-.044*run+.02*Math.abs(travelY));
      const dz=weight*(captured+.78*(height-captured)-pos[ids.Hips][2]);
      const shift=.024*beat*weight;
      for(const p of pos){
        p[0]+=cy*shift;p[1]+=sy*shift;p[2]+=dz;
      }
    }
    for(let i=0;i<2;i++){
      const {hip,ankle,toe,sign,pad,heel:back,front,reach,advance}=feet[i];
      const H=pos[hip],A=pos[ankle];
      const phaseOffset=phase-center-i*.5;
      const u=reverse*(phaseOffset-Math.round(phaseOffset));
      const plant=footAnchor(step,f,t,i,u,half,feather,weight,a-legYaw,sign*(width+.028*(1-run)),advance);

      // Reorient the recovering boot along the current step, including
      // backpedals. Preserve the captured knee lift and toe flexion.
      const sweep=((A[1]-H[1])*cy-(A[0]-H[0])*sy)*weight;
      const distance=sweep*(.91-.075*run-.17*Math.abs(lateral));
      let dx=sweep*sy-distance*lateral,dy=distance*forward-sweep*cy;
      dx=sign*Math.max(.055,sign*(A[0]+dx))-A[0];
      let lock=0,tx=0,ty=0;
      if(plant){
        const X=(plant.x-f.x)/scale,Y=(f.y-plant.y)/(scale*depth);
        tx=s*X+c*Y;ty=-c*X+s*Y;
        // A reversal can put the previous support far beyond reach.
        // Transfer load rather than stretching the knee or dragging the hip.
        // Test reach at the ankle. The ball of a turned boot no longer
        // points along the torso's forward axis.
        const yaw=a-plant.heading,cosYaw=Math.cos(yaw),sinYaw=Math.sin(yaw);
        const residual=Math.hypot(tx-H[0]+sinYaw*advance,ty-H[1]-cosYaw*advance);
        // Compare both headings in the pelvis frame. Independent aiming
        // can turn the chest 85 degrees during a perfectly straight strafe.
        const pivot=smooth((cosYaw*cy+sinYaw*sy+.12)/.80)*smooth((cosYaw+.64)/.48);
        const duration=Math.min(plant.half,.185-.077*run);
        lock=load*smooth((duration+feather-Math.abs(u))/feather)*smooth((.98-residual)/.42)*pivot;
        q[0]=q[1]=0;q[2]=Math.sin(yaw*.5);q[3]=Math.cos(yaw*.5);
        blend(rot[toe],q,lock);
        // Roll over the ball as the heel rises. Both rotations are
        // absolute, so aim changes cannot twist a planted shoe.
        const roll=.48*smooth((u/duration-.54)/.84);
        const sn=Math.sin(roll*.5),cs=Math.cos(roll*.5);
        q[0]=q[3]*sn;q[1]=q[2]*sn;q[2]*=cs;q[3]*=cs;
        blend(rot[ankle],q,lock);
      }
      rotate(rot[ankle],offsets[toe],toeOffset);
      rotate(rot[ankle],back,heel);
      rotate(rot[toe],pad,ball);
      rotate(rot[toe],front,tip);
      for(let j=0;j<3;j++)ball[j]+=toeOffset[j];
      dx+=(tx-A[0]-ball[0]-dx)*lock;
      dy+=(ty-A[1]-ball[1]-dy)*lock;
      // Bound the sole at both edges, not only along its centreline.
      // During recovery let the toe clear the deck before it moves forward.
      const foot=rot[ankle],joint=rot[toe];
      const edge=.14*Math.abs(foot[0]*foot[2]-foot[3]*foot[1]);
      const toeEdge=.14*Math.abs(joint[0]*joint[2]-joint[3]*joint[1]);
      // Skin weights straddle the ankle/toe seam. Include the instep
      // when the two joints flex in opposite directions.
      const instep=heel[2]-.15*(foot[1]*foot[2]+foot[0]*foot[3])*2;
      const low=Math.min(heel[2]-edge,ball[2]-toeEdge,toeOffset[2]+tip[2]-toeEdge,
        .5*(instep+ball[2])-Math.max(edge,toeEdge));
      const swing=smooth((Math.abs(u)-(.245-.134*run))/.16);
      const release=smooth((Math.abs(u)-(plant?.half??half))/.08);
      const clearance=(.095*swing+.016*run*release)*load;
      let dz=(ground-low-A[2])*lock;
      // Bound the sliding speed of a releasing sole during a pivot.
      // Operate on the deck target, never on gameplay input or body yaw.
      // A repeated render at the same timestamp reuses the same prior data.
      if(weight>.003){
        const ballX=A[0]+dx+ball[0],ballY=A[1]+dy+ball[1];
        const wx=f.x+scale*(s*ballX-c*ballY),wy=f.y-scale*depth*(c*ballX+s*ballY);
        const previous=(step.soles??=[{},{}])[i];
        if(commit){
          previous.x=previous.nextX;previous.y=previous.nextY;previous.at=previous.time;
        }
        const dt=t-previous.at;
        if(dt>0&&dt<.09&&lock<.999){
          const ex=previous.x-wx,ey=previous.y-wy;
          const limit=dt*scale*(8+10*swing+6*(1-load));
          const k=clamp(1-limit/(Math.hypot(ex,ey)||1));
          dx+=k*(s*ex-c*ey/depth)/scale;dy-=k*(c*ex+s*ey/depth)/scale;
        }
        // Preserve the vertical target at the reach limit, leaving a little
        // knee flexion. Never stretch a bone or move the gameplay root.
        dz=Math.max(dz,(ground-low-A[2])*load+clearance);
        const x=A[0]+dx-H[0],y=A[1]+dy-H[1],z=A[2]+dz-H[2];
        const maxXY=Math.sqrt(Math.max(0,(reach-.002)**2-z*z));
        const k=Math.min(1,maxXY/(Math.hypot(x,y)||1));
        dx+=x*(k-1);dy+=y*(k-1);
        solveLeg(feet[i],pos,rot,parents,offsets,dx,dy,dz);
        if(commit){
          const bx=A[0]+ball[0],by=A[1]+ball[1];
          previous.time=t;
          previous.nextX=f.x+scale*(s*bx-c*by);
          previous.nextY=f.y-scale*depth*(c*bx+s*by);
        }
      }
      if(settleGuard&&grounded>0&&weight<.79){
        const correction=(ground-low-A[2])*(1-load)*grounded;
        if(Math.abs(correction)>.0001)solveLeg(feet[i],pos,rot,parents,offsets,0,0,correction);
      }
      floor=Math.min(floor,pos[ankle][2]+low);
    }
    // Guard is a wide asymmetric stance. Settle it on the lower sole,
    // allowing real flight between strides and all intentional air skills.
    step.plantAt=t;
    // The sole solver now owns support. Applying a second floor snap at
    // this point would jerk the pelvis every time the lifted toe dips.
    if(!settleGuard)return load;
    const settle=Math.max(-.075,Math.min(.075,ground-floor));
    const lift=settle*grounded*(settle>0?1:1-weight);
    if(lift)for(const p of pos)p[2]+=lift;
  };
}
