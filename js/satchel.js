import {campaign} from "./campaign-rules.js";

// Client-only pose state. The wallet and gem count always come from the
// same fighter and ship as the overhead HUD, including remote captains.
const clamp=x=>Math.min(1,Math.max(0,x));
const approach=(a,b,k)=>a+(b-a)*k;
export function carryTreasure(f,port,time,calm=false){
  const ship=port?.ships.find(row=>row.id===f.id);
  if(!ship||port.phase==="draft"||port.phase==="tour"||f.echo||f.hero?.hidden){
    f.pack=null;return;
  }
  const coins=Math.max(0,f.hero?.wallet??f.powerups??0),fill=clamp(coins/campaign.satchel.fullGold);
  const gems=Math.min(3,Math.max(0,ship.gems|0));
  let p=f.pack;
  if(!p||p.hero!==f.look.key||p.revision!==port.revision){
    p=f.pack={hero:f.look.key,revision:port.revision,time,coins,gems,fill,stones:gems,
      lifted:0,sway:0,turn:0,angle:f.visualAim??f.angle,launch:0,bump:-10,land:-10};
  }
  const dt=Math.max(0,time-p.time);
  const angle=f.archonFacing??f.visualAim??f.angle;
  const delta=angle-p.angle;
  const dash=clamp(Math.max(f.dashLean||0,f.lunge||0,f.hero?.flight>0?1:0));
  const air=!!(f.airborne||f.leap||f.air>0||dash>.36);
  if(coins>p.coins||gems>p.gems)p.bump=time;
  if(!air&&p.air)p.land=time;
  p.fill=approach(p.fill,fill,1-Math.exp(-dt*(fill>p.fill?10:7.8)));
  p.stones=approach(p.stones,gems,1-Math.exp(-dt*17));
  const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
  p.turn=clamp(.5+(p.turn+.32*turn)*Math.exp(-dt*9))-.5;
  p.sway=approach(p.sway,p.turn,1-Math.exp(-dt*19));
  const phase=f.stride||0,gait=clamp(f.gait||0);
  p.launch=approach(p.launch,dash,1-Math.exp(-dt*11));
  function bounce(age){return age<1?Math.sin(17*age)*Math.exp(-8*age):0}
  p.roll=calm?0:.19*p.sway+.038*gait*Math.sin(phase-.76);
  p.lifted=calm?0:.012*gait*Math.sin(2*phase-.73)-.046*bounce(time-p.land)+.014*p.launch;
  p.pitch=calm?0:.10*p.launch+.027*gait*Math.cos(2*phase-.5)+.043*bounce(time-p.land);
  p.inflate=calm?0:.082*bounce(time-p.bump);
  p.angle=angle;p.air=air;p.gems=gems;p.coins=coins;p.time=time;
  p.target=null;
  return p;
}

// Bind-space measurements at collar, sternum, ribs and back. X is lateral,
// Y increases away from the back and Z is up. Radius includes clothing.
//                                      back  lip   scale  neck  shoulder   chest  ribs   waist
const tailoring={
  tempest: [.235,.425,1.04,.167,.689,.265,.245,.173],
  ghoststep:[.18,.374,.94,.145,.565,.182,.199,.135],
  wick:    [.414,.341,1.06,.205,.604,.302,.345,.033],
  ember:   [.088,.397,.91,.139,.558,.242,.181,.151],
  runeshell:[.419,.48,.8,.205,.797,.405,.292,.19],
  lyra:    [.167,.321,.81,.128,.479,.173,.16,.093],
  shadowgem:[.214,.365,.84,.143,.54,.205,.18,.12],
  samurai: [.212,.4,.92,.16,.565,.228,.222,.1],
  kalestra:[.183,.35,.85,.138,.482,.197,.191,.078],
  aelthira:[.225,.351,.83,.145,.506,.19,.207,.069],
  drake:   [.26,.316,.94,.18,.482,.235,.249,.037],
  amora:   [.151,.364,.84,.13,.517,.181,.177,.104],
  magma:   [.255,.365,1.1,.19,.542,.247,.257,.069],
  siren:   [.197,.41,.92,.161,.531,.199,.206,.109],
  shadowform:[.14,.36,1,.173,.538,.259,.221,.1],
  king:    [.336,.327,1.1,.217,.535,.298,.306,.05],
  rogue:   [.077,.333,.84,.115,.543,.194,.155,.145],
  corsair: [.123,.291,.83,.117,.485,.184,.16,.062],
};
export function packFrame(hero,anchors){
  const fit=tailoring[hero];
  if(!fit)return;
  const [back,lip,size,neck,top,chest,ribs,waist]=fit;
  const keys=Object.keys(anchors);
  const spine=keys.indexOf("Spine2")>=0?"Spine2":anchors.Chest?"Chest":"Spine";
  const bone=name=>Math.max(0,keys.indexOf(anchors[name]?name:spine))*16;
  const socket=bone(spine),mid=bone("Spine1"),cx=anchors[spine][0];
  const box=new Float32Array(16),guides=new Float32Array(22*3);
  const straps=[];
  for(const s of [-1,1]){
    const x=u=>cx+s*u;
    const shoulder=bone(s>0?"LeftShoulder":"RightShoulder");
    const arm=bone(s>0?"LeftArm":"RightArm");
    straps.push([
      null,
      [x(neck),back*.82,lip+.067,shoulder,.26],
      [x(neck+.013),back*.43,top-.021,shoulder,.54],
      [x(neck+.014),-.035,top,shoulder,.65],
      [x(neck+.002),-chest*.76,top-.087,arm,.135],
      [x(neck-.02),-chest,lip-.012,mid,.13],
      [x(neck+.002),-chest*.91,waist+.10,mid,.58],
      [x(ribs*.93),-chest*.59,waist+.005,mid,.75],
      [x(ribs),.002,waist,mid,.8],
      [x(ribs*.93),back*.71,waist-.027,mid,.88],
      null
    ]);
  }
  const at=(m,j,k,x,y,z)=>m[j+k+12]+x*m[j+k]+y*m[j+k+4]+z*m[j+k+8];
  function update(pose,p,draw=0){
    const fill=p.fill,scale=size*(1+p.inflate);
    // Bloodfang's diagonal shaft runs between the spine and the inner
    // panel. Let the pack settle against his coat once the hammer is out.
    const depth=hero==="ghoststep"?back+.17*(1-draw):back;
    // The full mesh already doubles in depth. Broaden and lengthen the
    // body as it fills, leaving the collar and strap widths independent.
    const width=scale*(1+.30*fill),height=scale*(1+.35*fill);
    const c=Math.cos(p.roll),s=Math.sin(p.roll),a=Math.cos(p.pitch),b=Math.sin(p.pitch);
    for(let k=0;k<3;k++){
      const i=socket+k,X=pose[i],Y=pose[i+4],Z=pose[i+8];
      box[k]=(c*X-s*Z)*width;
      box[k+4]=(a*Y+b*(s*X+c*Z))*scale;
      box[k+8]=(-b*Y+a*(s*X+c*Z))*height;
      // Anchor the upper inside edge. Extra volume grows down and out.
      box[k+12]=at(pose,socket,k,cx,depth,lip-.04*fill+p.lifted);
    }
    box[15]=1;
    for(let side=0;side<2;side++)for(let i=0;i<11;i++){
      const guide=straps[side][i],s=side?1:-1;
      for(let k=0;k<3;k++){
        let v;
        if(guide){
          const [x,y,z,other,w]=guide;
          v=approach(at(pose,socket,k,x,y,z),at(pose,other,k,x,y,z),w);
        }else{
          v=i?at(box,0,k,s*(.151+.064*fill),.059+.024*fill,-.254-.044*fill)
             :at(box,0,k,s*(.12+.043*fill),.044+.058*fill,-.032);
        }
        guides[3*(side*11+i)+k]=v;
      }
    }
    return {box,guides};
  }
  return update;
}
