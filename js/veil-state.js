// Cast timestamps are local to the render clock. A snapshot can restore
// an in-progress cast or an existing double for a newly connected observer.
function snap(g,f,x,y){
  f.x=f.tx=f.frameX=x;f.y=f.ty=f.frameY=y;
  f.segment=f.tow=f.grapple=f.seat=null;
  f.dodgeT=f.dashIntent=f.hookIntent=f.paceX=f.paceY=0;
  if(f.isPlayer)g.sentStates.length=0;
}

function start(f,cue,at){
  f.veilCast={...cue,at};
  if(f.double&&cue.echo!=null){
    f.double.angle=cue.echo;
    f.double.veilCast={...cue,at,a:cue.echo};
  }
}

export function syncVeil(g,f,p,prev){
  const h=p.hero;
  if(!p.hp||!prev||prev.veilStep==null){
    f.veilCast=f.double=f.veilPalm=f.queuedVeil=f.sunBlink=null;
  }
  if(h.veilStep!==prev?.veilStep&&prev?.veilStep!=null)snap(g,f,p.x,p.y);
  if(h.double){
    const [x,y,a,left]=h.double;
    if(!f.double)f.double={echo:true,born:g.time-(8-left)};
    if(!f.isPlayer||f.double.angle==null)f.double.angle=a;
    Object.assign(f.double,{x,y,until:g.time+left});
  }else f.double=null;
  if(h.veil){
    const at=g.time-h.veil.age;
    if(f.veilCast?.slot!==h.veil.slot||Math.abs(at-f.veilCast.at)>.09)start(f,h.veil,at);
  }
  if(p.stun||!p.hp)f.veilCast=f.queuedVeil=null;
}

export function veilEvent(g,f,m){
  const at=g.time;
  if(m.kind==="veilCancel"){
    if(f){f.veilCast=null;if(f.double)f.double.veilCast=null}
    return;
  }
  if(m.kind==="veilCast"){
    if(f)start(f,m,at);
    return;
  }
  const fx={...m,at,solar:f?.skin==="suncoil"};
  if(f){
    if(m.kind==="veilHit"&&m.slot==="r"&&f.veilCast?.slot==="r"){
      // Reconcile the landing of all three figures with the same impact.
      const cue=f.veilCast;
      if(m.hit)cue.focus=[m.x,m.y];
      cue.at=Math.min(cue.at,at-cue.wind-cue.travel);
    }
    if(m.kind==="veilCopy"){
      start(f,{slot:"e",a:m.a,wind:.14,travel:0},at);
      f.double={echo:true,x:m.x,y:m.y,angle:m.a,born:at,until:at+8,veilCast:f.veilCast};
    }
    if(m.kind==="veilFade"){
      fx.ghost=f.double;
      f.double=null;
    }
    if(m.kind==="veilBlink"){
      if(fx.solar)f.sunBlink={at};
      fx.ghost={echo:true,x:m.x,y:m.y,angle:f.visualAim??m.a,stride:f.stride,
        gait:f.gait,runWeight:f.runWeight,legYaw:f.legYaw};
      f.veilCast=f.veilPalm=f.queuedVeil=null;
      snap(g,f,m.tx,m.ty);
    }
    if(m.kind==="veilFire"){
      const source=m.echo?f.double:f;
      if(source){
        fx.origin=source.veilPalm;
        if(m.echo)source.angle=m.a;
      }
    }
  }
  if(fx.ghost)fx.ghost.skin=f?.skin;
  const events=g.veils??=[];
  if(events.length>=72)events.shift();
  events.push(fx);
}

// Render between authoritative samples, then leave control to the server's
// final position. A cancelled jump never keeps animating to its old landing.
export function travelOffset(ctx,f,time){
  const cue=f.veilCast;
  if(!cue?.travel)return;
  const u=(time-cue.at-cue.wind)/cue.travel;
  if(u<0||u>=1||!f.root)return;
  const k=u*u*(3-2*u);
  const x=cue.x+(cue.tx-cue.x)*k,y=cue.y+(cue.ty-cue.y)*k;
  if(Math.hypot(x-f.x,y-f.y)<90)ctx.translate(x-f.x,y-f.y);
}
