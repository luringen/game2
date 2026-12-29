import {matrix,turn,multiply,rotate} from "./skin.js";
import {rangerRig} from "./relic-motion.js";
import {swing} from "./void-stride.js";

const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
const rest=()=>[0,0,0,1];
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function pulse(t,d){
  return ease(t/.11)*(1-ease((t-d*.42)/(d*.58)));
}

// Orient each link in chest space so a bent elbow doesn't wind up the wrist.
function relative(out,parent,orientation){
  multiply(out,[-parent[0],-parent[1],-parent[2],parent[3]],orientation);
}

// Shadowgem has a separate imported rig. Varkos uses a continuous wing
// cycle even while stationary, independent of the ground stride clock.
export function legendRig(anchors,key,skeleton){
  if(key==="shadowgem")return rangerRig(anchors,skeleton);
  const bind=Object.values(anchors);
  const parents=[-1,0,1,1,3,4,1,6,7,0,9,10,0,12,13,1,15,1,17,0,19,8,6,3,0];
  const offsets=bind.map((v,i)=>i?sub(v,bind[parents[i]]):v);
  const pose=new Float32Array(bind.length*16),world=bind.map(rest),pos=[];
  return (f,t,a)=>{
    const g=f.gait||0,s=Math.sin(a),c=Math.cos(a);
    const flight=f.fallen||f.seat!=null?0:1;
    const phase=t*3.65,beat=Math.sin(phase),breath=Math.sin(t*2.15);
    const spell=t-(f.legendAt??-10),slot=f.legendSlot;
    const duration=slot==="r"?1.52:slot==="move"?.36:.56;
    const cast=pulse(spell,duration),shot=pulse(t-(f.firedAt??-10),.41);
    const power=Math.max(cast,shot),dash=slot==="move"?cast:0,strike=power-dash;
    const rot=bind.map(rest),root=bind[0].slice();
    const vx=f.trailX??f.walkX??f.voidStep?.x??0,vy=f.trailY??f.walkY??f.voidStep?.y??0;
    const side=s*vx-c*vy,forward=c*vx+s*vy;
    const drive=g*(.62+.38*forward),bank=.13*side*g+.054*(f.turnLean||0);
    const hover=flight*(.308+.032*Math.sin(phase-.9)+.009*breath+.055*dash);
    root[2]+=hover;
    const pitch=.052+flight*(.215+.31*drive+.12*dash)+.019*breath+.07*strike;
    const yaw=.033*breath-.21*strike;
    turn(rot[1],yaw,pitch,bank);
    turn(rot[2],-.64*yaw,-.78*pitch+.016*breath,-.6*bank);
    for(const k of [1,-1]){
      const arm=k>0?3:6,hip=k>0?9:12,wing=k>0?15:17;
      const drift=.046*Math.sin(phase-.6*k);
      // The thighs hang slightly staggered, with the shins and toes
      // streaming behind them. No planted ankle or alternating kick.
      turn(rot[hip],0,flight*(-.095+.34*drive+.13*k+drift),-.11*side*g);
      turn(rot[hip+1],0,flight*(.34+.09*drive-.045*k-.5*drift),0);
      turn(rot[hip+2],0,flight*(.19-.12*drive+.035*breath),0);
      // Loose shoulders, soft elbow, claws hanging just below the wrist.
      // Reach forward only for the strike, opening up during Wingbeat.
      const upper=swing(offsets[arm+1],[k*(.47+.26*dash),-.10+drift-1.08*strike,-1+.58*strike]);
      const lower=swing(offsets[arm+2],[k*.118,-.58+drift-.58*strike,-.94+.93*strike]);
      const hand=swing([k,-.14,-.05],[-k*.058,-.37+drift-.81*strike,-1+.97*strike]);
      rot[arm]=upper;
      relative(rot[arm+1],upper,lower);
      relative(rot[arm+2],lower,hand);
      // Delay the membrane tips relative to the shoulder stroke.
      turn(rot[wing],k*(.49+.15*drive-.18*beat-.24*dash),.065+.065*beat,
        -k*(.23+.085*beat+.08*power));
      turn(rot[wing+1],k*(.13+.12*Math.sin(phase-.68)),0,-k*(.09+.085*Math.sin(phase-.8)));
    }
    turn(rot[19],.19*Math.sin(2.4*t)-.24*side,.17+.16*drive,0);
    turn(rot[20],.31*Math.sin(2.4*t-1),.09*breath,0);
    for(let i=0;i<bind.length;i++){
      const p=parents[i];
      pos[i]=i?add(pos[p],rotate(world[p],offsets[i])):root;
      if(i&&i!==21)multiply(world[i],world[p],rot[i]);
      else world[i]=rot[i];
      if(i===23)pos[i][2]+=.026*Math.sin(t*4)+.093*cast;
      matrix(pose,i*16,world[i],bind[i],pos[i]);
    }
    function project([x,y,z]){
      return {x:37.44*(s*x-c*y),y:-9.6-37.44*(.484*(c*x+s*y)+.875*z)};
    }
    const hand=project(pos[8]),offhand=project(pos[5]);
    const tip=project(pos[2]);
    return {pose,power,glide:flight,hover,leap:0,raise:0,tip:{...tip,hand,offhand}};
  };
}
