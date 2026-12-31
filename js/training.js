import {combat,unlockLevel} from "./combat-rules.js";
import {slots,values} from "./build.js";
import {inPractice} from "./map.js";
import {abilities,skillArt} from "./hud.js";
import {kits} from "./heroes.js";
import {sfx} from "./audio.js";

// Non-modal so movement, aim, and casting keep working while choosing a build.
export function training(game){
  const root=document.createElement("aside");
  root.id="training";
  root.hidden=true;
  root.innerHTML=`<button id="build-toggle" aria-expanded="false" aria-controls="build-panel"></button>
    <section id="build-panel" hidden><header><strong></strong><button aria-label="Close">×</button></header>
    <div></div><footer></footer></section>`;
  document.body.append(root);
  const [toggle,close]=root.querySelectorAll("button"),panel=root.querySelector("section");
  const list=root.querySelector("section div");
  let signature="",practice=false;
  const show=open=>{
    panel.hidden=!open;
    toggle.setAttribute("aria-expanded",String(open));
    signature="";
  };
  toggle.onclick=()=>show(panel.hidden);
  close.onclick=()=>show(false);
  root.onpointerdown=e=>e.stopPropagation();
  function spend(i,step){
    const player=game.player,slot=slots[i],rank=player.hero.ranks[slot];
    game.net.send({t:"train",slot,rank,step,voyage:game.port?.revision});
  }
  function update(){
    const f=game.player,s=f?.hero,key=f?.look?.key;
    practice=game.phaseName==="hub"&&f&&inPractice(f.x,f.y);
    const active=practice||s?.learning&&["gate","islands"].includes(game.port?.phase);
    root.hidden=!active||!s?.ranks||!combat.kits[key]||game.menuOpen||game.chatOpen||game.consoleOpen||!!game.victory;
    if(root.hidden){
      if(!panel.hidden)show(false);
      return;
    }
    const reach=!!game.port?.carriedBank;
    const next=[key,practice,reach,f.level,s.points,s.tempestForm,!!s.shade,s.doubles?.length,...slots.map(k=>s.ranks[k])].join("/");
    if(next===signature)return;
    if(!panel.hidden&&signature&&!game.calm)sfx.feedback("gold",.45);
    signature=next;
    root.classList.toggle("earned",s.points>0);
    toggle.textContent=practice?"K  ·  Test ranks":reach?"K  ·  Abilities":s.points?"K  ·  "+s.points+" skill point"+(s.points===1?"":"s"):"K  ·  Build";
    if(panel.hidden)return;
    panel.querySelector("strong").textContent=practice?"Practice Range":reach?f.look.name+"  ·  Lv "+f.level:f.look.name+"  ·  "+s.points+" available";
    const order=["q","e","r","move"].sort((a,b)=>unlockLevel(key,a)-unlockLevel(key,b))
      .map(k=>(k==="move"?"Shift":k.toUpperCase())+" "+unlockLevel(key,k)).join("  ·  ");
    panel.querySelector("footer").textContent=practice?"Free ranks  ·  Cooldowns shown for matches":
      reach?order+"  ·  Lv 6  +5% speed":
      f.level<=combat.gates.r[0]?"Auto unlocks  ·  "+order:`1–${combat.profiles[key].primary===false?4:5} to invest  ·  Choices last this raid`;
    const moves=abilities({player:f,port:game.port,time:game.time,calm:true,lounge:practice});
    list.replaceChildren();
    for(const [i,slot] of slots.entries()){
      const a=moves[i],rank=s.ranks[slot],gates=combat.gates[slot],gate=rank?gates[rank]:unlockLevel(key,slot);
      if(a.unbound)continue;
      const row=document.createElement("div");
      row.innerHTML=`<canvas width="80" height="80"></canvas><div><b></b><small></small><em></em></div><button>−</button><button>+</button>`;
      row.title=a.desc;
      const [minus,plus]=row.querySelectorAll("button");
      const can=gate!=null&&(practice||s.points>0&&f.level>=gate);
      minus.hidden=!practice;
      minus.disabled=rank<=combat.start[slot];
      plus.hidden=reach;
      plus.disabled=!can;
      for(const b of [minus,plus])b.setAttribute("aria-label",b.textContent+" "+a.name);
      minus.onclick=()=>spend(i,-1);
      plus.onclick=()=>spend(i,1);
      const pen=row.querySelector("canvas").getContext("2d");
      skillArt(pen,a,i-1,40,40,key,kits[key].color);
      row.querySelector("b").textContent=reach?a.key+" · "+a.name:(list.childElementCount+1)+"  "+a.key+" · "+a.name+"   "+rank+"/"+gates.length;
      const stats=n=>values(key,slot,n,f.level,s).text;
      row.querySelector("small").textContent=rank?stats(rank):"Locked";
      row.querySelector("em").textContent=reach?(rank?"Ready at Lv "+unlockLevel(key,slot):"Unlocks at Lv "+gate):gate==null?"Max rank":
        (practice||f.level>=gate?"→ ":"Lv "+gate+"  ·  ")+stats(rank+1);
      list.append(row);
    }
  }
  function key(e){
    if(root.hidden||game.chatOpen||game.consoleOpen||game.menuOpen)return false;
    if(e.code==="KeyK"){if(!e.repeat)show(panel.hidden);return true}
    if(panel.hidden)return false;
    if(e.code==="Escape"){show(false);return true}
    if(!/^Digit[1-5]$/.test(e.code))return false;
    if(!e.repeat)list.children[Number(e.code.at(-1))-1]?.lastElementChild.click();
    return true;
  }
  return {update,key};
}
