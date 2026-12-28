import {lyraRig} from "./lyra-motion.js";
import {matrix,turn,multiply,rotate} from "./skin.js";
import {shellRig,rangerRig} from "./relic-motion.js";
import {voidStride,swing} from "./void-stride.js";

const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
const rest=()=>[0,0,0,1];
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function pulse(t,d){
  return ease(t/.11)*(1-ease((t-d*.42)/(d*.58)));
}

// Anchors and weights are in the same model space as the packed vertices.
// Solve feet from actual travel, then layer upper-body casts without restarting gait.
export function legendRig(anchors,key,skeleton){
  if(key==="runeshell")return shellRig(anchors,skeleton);
  if(key==="lyra")return lyraRig(anchors,skeleton);
  if(key==="shadowgem")return rangerRig(anchors,skeleton);
  const bind=Object.values(anchors),id=Object.fromEntries(Object.keys(anchors).map((k,i)=>[k,i]));
  const parents=[-1,0,1,1,3,4,1,6,7,0,9,10,0,12,13,1,15,1,17,0,19,8,6,3,0];
  const offsets=bind.map((v,i)=>i?sub(v,bind[parents[i]]):v);
  const dragon=key==="drake",ronin=key==="samurai",floating=!dragon&&!ronin;
  const stride=floating?null:voidStride(bind,id,offsets,true);
  const pose=new Float32Array(bind.length*16),world=bind.map(rest),pos=[];
  return (f,t,a)=>{
    const g=f.gait||0,s=Math.sin(a),c=Math.cos(a),cycle=f.stride||0;
    const breath=Math.sin(t*2.7),beat=Math.sin(cycle)*g;
    const spell=t-(f.legendAt??-10),slot=f.legendSlot;
    const duration=slot==="r"?1.52:slot==="move"?.36:.56;
    const cast=pulse(spell,duration),shot=pulse(t-(f.firedAt??-10),.41);
    const power=Math.max(cast,shot),strike=power*(cast>0&&slot==="move"?-.4:1);
    const rot=bind.map(rest),root=bind[0].slice();
    const vx=f.trailX??f.walkX??0,vy=f.trailY??f.walkY??0;
    const side=s*vx-c*vy,forward=c*vx+s*vy;
    const yaw=.033*breath-.115*beat;
    if(floating){
      root[2]+=.047+.033*breath+.071*g+.07*cast;
      turn(rot[0],.035*Math.sin(t*2),0,0);
      turn(rot[1],yaw*.45-.15*strike,.032+.08*g*forward-.10*strike,.075*g*side);
      turn(rot[2],.085*strike,.055*strike+.028*breath,0);
      turn(rot[24],.10*side*g+.047*Math.sin(2*t-1),.072+.25*g*forward+.025*breath,-.18*side*g);
      if(key==="aelthira"){
        turn(rot[3],-.09*strike,.038*breath-.28*strike,-.11*strike);
        turn(rot[6],.36*strike,.08-.88*strike,.12*strike);
      }else{
        turn(rot[3],-.76*strike,.024*breath-.38*strike,-.16*strike);
        turn(rot[6],.20*strike,-.23*cast-.066*breath,.05*breath);
        turn(rot[22],-.09*breath,.09*breath,.13*cast);
        turn(rot[23],t*2.2,0,0);
      }
    }else{
      stride({root,rot},f,cycle/(2*Math.PI),g,f.runWeight||0,c,s);
      turn(rot[1],yaw+(ronin?.59:-.21)*strike,.048+.02*breath+.12*g*forward+.08*strike,.07*side*g);
      turn(rot[2],-.64*yaw-.24*strike,.02*breath-.046*g,0);
      for(const i of [3,6]){
        const sign=i===3?1:-1;
        const pump=sign*beat*(.42*forward+.2*side*side)*(1-power);
        const drive=(i===6||dragon?1:.32)*strike;
        const upper=swing(offsets[i+1],[sign*(dragon?.54:.3),.07-pump-1.07*drive,-.92+.52*drive]);
        const lower=swing(offsets[i+2],[sign*.12,-.64-.2*g-.41*drive,-.55+.47*g+.66*pump+.75*drive]);
        rot[i]=upper;
        multiply(rot[i+1],[-upper[0],-upper[1],-upper[2],upper[3]],lower);
      }
      if(ronin){
        // Keep the katana clear of the legs while the right hand pumps.
        const sweep=power*Math.sin(10*(shot>cast?t-f.firedAt:spell)-1);
        turn(rot[21],-.54+1.25*sweep,-.46-.31*beat-.24*strike,0);
      }else{
        const flap=.10*breath+.13*beat+.39*power;
        for(const [j,k] of [[15,1],[17,-1]]){
          turn(rot[j],k*(.55+.32*g-flap),.12+.09*beat,-k*(.13+flap));
          turn(rot[j+1],k*(.13+.14*Math.sin(t*2.7-.7)),0,k*.06);
        }
        turn(rot[19],.23*Math.sin(3*t)+.18*beat,.11+.11*g,0);
        turn(rot[20],.32*Math.sin(3*t-1),.09*breath,0);
      }
    }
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
    const tip=project(dragon?pos[2]:ronin?pos[8]:pos[key==="kalestra"?23:5]);
    return {pose,power,leap:0,raise:0,tip:{...tip,hand,offhand}};
  };
}
