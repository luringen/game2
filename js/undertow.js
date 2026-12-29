import {combat} from "./combat-rules.js";

const {step,interval}=combat.undertow;
const duration=combat.kits.king.q[2]*interval/step;
const clamp=x=>Math.min(1,Math.max(0,x));

// A contact needs a damage confirmation. Do not infer it from overlapping
// sprites. NPC impacts include their position, player hurt events use the
// rendered victim position rather than a second round-trip for coordinates.
export function grip(g,id,x,y,a){
  const list=g.grips??=[];
  if(list.length>=16)list.shift();
  list.push({id,x,y,a,room:g.room,at:g.time});
}

export function prepareUndertow(g,view){
  const state=g.matter,t=g.time;
  const tracks=state.crests??=new Map();
  const waves=state.waves??=[],hits=state.grips??=[];
  waves.length=hits.length=0;
  const visible=(x,y,r)=>!view||Math.abs(x-view.camX)<=view.halfW+r&&Math.abs(y-view.camY)<=view.halfH+r;
  function illuminate(x,y,dir,power,radius){
    if(!g.calm&&g.detail>0)state.lights.push({x,y,vx:Math.cos(dir),vy:Math.sin(dir),
      weapon:"element",color:"#a455ff",power,radius});
  }

  // The server advances a mask of 15 lanes every 75 ms. Interpolate the
  // leading lip locally but never reopen a blocked lane. Occlusion, damage
  // and maximum reach remain entirely server-owned.
  const dt=Math.max(0,Math.min(interval,t-(g.battleAt??t)));
  for(const z of g.battle.zones||[]){
    if(z[1]!=="undertow")continue;
    const [owner,,x,y,r,left,dir,mask,lanes]=z;
    const dx=Math.cos(dir),dy=Math.sin(dir);
    const snapshotAge=Math.max(0,duration-left+dt);
    // left is quantized to 10 ms. Reconstruct the step from position after
    // the first sample, so rounding across a 75 ms boundary cannot rewind it.
    const startStep=Math.floor((duration-left+.001)/interval);
    const w=tracks.get(owner)??{ox:x-dx*startStep*step,oy:y-dy*startStep*step};
    const travelled=Math.round(((x-w.ox)*dx+(y-w.oy)*dy)/step)*step;
    const frame=w.at==null?0:t-w.at;
    const age=w.at==null?snapshotAge:Math.max(w.age,Math.min(snapshotAge+.018,
      w.age+frame+.12*(snapshotAge-w.age-frame)));
    // A render frame can cross the next step before its snapshot arrives.
    // Include that sub-frame in the bound to avoid briefly stopping the lip.
    const along=Math.min(travelled+step*(1+dt/interval),Math.min(duration,age)*step/interval);
    const advance=Math.max(0,along-travelled);
    Object.assign(w,{undertow:true,owner,r,dir,mask,lanes,age,at:t,fade:1,
      a:0,extent:184,seed:Math.abs(dir*7.31),enemy:owner!==g.netId&&g.place!=="hub"&&
        !(g.player?.team&&g.fighters.find(f=>f.id===owner)?.team===g.player.team),
      x:x+dx*advance,y:y+dy*advance,length:Math.min(along+12,184)});
    tracks.set(owner,w);
  }
  for(const [id,w] of tracks){
    const elapsed=t-w.at;
    if(elapsed<0||elapsed>.18){tracks.delete(id);continue}
    const fade=(1-elapsed/.18)*clamp(w.age/interval);
    const back=w.length*.39;
    const x=w.x-Math.cos(w.dir)*back,y=w.y-Math.sin(w.dir)*back-37;
    if(!visible(x,y,w.extent))continue;
    waves.push({...w,x,y,age:w.age+elapsed,fade,back});
    illuminate(w.x,w.y,w.dir,.58*fade,176);
  }
  const list=g.grips;
  if(!list?.length)return;
  for(let i=list.length-1;i>=0;i--){
    const hit=list[i],age=t-hit.at;
    if(hit.room!==g.room||age<0||age>=.36){list.splice(i,1);continue}
    if(!visible(hit.x,hit.y,112))continue;
    const dir=hit.a??tracks.get(hit.id)?.dir??0;
    hits.push({undertow:true,hit:true,x:hit.x,y:hit.y-37,dir,age,a:0,extent:112,
      fade:1-age/.36,seed:Math.abs(hit.x*.047+hit.y*.013)%57});
    illuminate(hit.x,hit.y,dir,.92*(1-age/.36)**2,148);
  }
}

// Bridge the actual posed palms to the advancing surface. Submit this in
// the same foreground batch as confirmed grips, after this frame's skinning.
export function connectUndertow(g){
  const {waves,grips}=g.matter;
  for(const w of waves){
    if(w.age>=.21)continue;
    const hands=g.fighters.find(f=>f.id===w.owner)?.undertowHands;
    if(hands?.at!==g.time)continue;
    const x=w.x+Math.cos(w.dir)*w.back*.55,y=w.y+Math.sin(w.dir)*w.back*.55+22;
    grips.push({undertow:true,hands,x,y,age:w.age,fade:w.fade*clamp((.21-w.age)/.09),
      a:0,dir:w.dir,extent:178,seed:w.seed});
  }
}

// During context restoration retain the open-lane information without
// ever painting a solid rectangular placeholder.
export function fallbackUndertow(c,waves){
  for(const w of waves){
    c.save();c.translate(w.x,w.y+37);c.rotate(w.dir);
    c.globalAlpha*=clamp(w.fade);
    for(let i=0;i<w.lanes;i++)if(w.mask&(1<<i)){
      const u=(i+.5)*2/w.lanes-1;
      c.beginPath();c.ellipse(w.back-17-19*u*u,u*w.r,19,10,0,0,Math.PI*2);
      c.fillStyle="#1d0935df";c.fill();
      c.strokeStyle="#bb72ff";c.stroke();
    }
    c.restore();
  }
}
