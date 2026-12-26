// Match controls, camera and world effects. Only the server grants loot or changes phase.
import {crew} from "./crew.js";
import {sfx} from "./audio.js";
import {paint} from "./harbor-sprites.js";
import {actorLight} from "./harbor-terrain.js";
import {bagDisplay} from "./campaign-feedback.js";

const gold="#ffdc8a",ice="#64fff3",tau=Math.PI*2;
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const mix=(x,y,n)=>x+(y-x)*n;
const distance=(f,x,y)=>Math.hypot(f.x-x,f.y-y);
const mine=(p,f)=>p.ships.find(a=>a.id===f.id);
const progress=p=>p.duration?Math.min(1,1-Math.max(0,p.left-(performance.now()-p.received)/1000)/p.duration):0;
function label(c,text,x,y,size,color=gold,width=1200){
  c.textAlign="center";c.textBaseline="middle";
  c.font="bold "+size+"px Georgia, serif";c.fillStyle=color;
  c.lineWidth=3.5;c.strokeStyle="#010810e6";c.strokeText(text,x,y,width);c.fillText(text,x,y,width);
}
function plate(c,x,y,w,h,edge="#986d3a",bg="#051421ed"){
  c.beginPath();c.roundRect(x,y,w,h,Math.min(7,h/2));
  c.fillStyle=bg;c.fill();c.strokeStyle=edge;c.lineWidth=1.5;c.stroke();
}
function oval(c,x,y,w,h,col){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=col;c.fill();
}
function flare(c,x,y,r,color){
  const grad=c.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,color+"bb");grad.addColorStop(1,color+"00");
  oval(c,x,y,r,r,grad);
}

export function portSync(g,p){
  const prev=g.port;
  if(prev?.phase==="islands"&&p?.phase!=="islands")g.releaseForest?.();
  if(!!prev!==!!p){
    g.campaignText=null;
    g.harborActors?.clear();
    for(const f of g.fighters){
      f.receipts=f.experience=f.bagGain=f.lootFlights=f.coinsWon=null;
      f.bountyGold=0;
      f.damageAt=-Infinity;
    }
  }
  if(!p){g.port=null;g.portBlocks=null;return}
  if(g.portBlocks&&prev?.stage!==p.stage)g.blocks=g.baseBlocks=g.portBlocks[p.stage];
  p.received=performance.now();
  if(p.phase!==prev?.phase){
    g.input.clear();
    g.harborHint=null;
    if(p.phase==="muster"){
      sfx.pulse(94,.8,.18);
      const voices=globalThis.speechSynthesis;
      if(voices&&!g.calm&&document.visibilityState==="visible"){
        const voice=new SpeechSynthesisUtterance("Pirates! Prepare for battle.");
        voice.lang="en-US";voice.pitch=.68;voice.volume=.6;voice.rate=1.12;
        voices.speak(voice);
      }
    }
    if(p.phase==="last")sfx.chime([294,220,147]);
    if(p.phase==="prize")sfx.chime([330,494,660]);
  }
  g.port=p;
}

function draftSize(w,h){return Math.min(1,(w-20)/964,(h-24)/486)}
function draftPoint(i){return -444+150*i}
function preview(g,key,lock){
  const p=g.port;
  if(p.order[0]!==g.netId||!key||Object.values(p.picks).includes(key))return;
  g.net.send({t:"harbor",action:"pick",look:key,lock});
}
const directions=["North","East","South","West"];
function nearPortal(world,f){
  return world.runes.findIndex(([x,y])=>distance(f,x,y)<=world.portalReach);
}
export function harborKey(g,key){
  const p=g.port;
  if(!p)return false;
  if(p.phase==="draft"){
    if(key==="Enter")preview(g,p.hover,true);
    else if(/^Digit[1-6]$/.test(key))preview(g,p.roster[+key[5]-1],false);
    else return false;
    return true;
  }
  if(key!=="KeyF")return false;
  const action=p.phase==="prize"?"claim":
    p.phase==="islands"&&g.player&&nearPortal(g.layout[7],g.player)>=0?"portal":"bank";
  g.net.send({t:"harbor",action,voyage:p.revision});
  return true;
}

function homeChest(g){
  const owner=mine(g.port,g.player);
  return owner&&g.layout[7].bases[owner.port].chest;
}

export function harborClick(g,x,y){
  const p=g.port,f=g.player;
  if(!p||!f||g.chatOpen||g.menuOpen||g.consoleOpen||g.victory)return false;
  if(p.phase==="draft"){
    const ratio=draftSize(g.cssW,g.cssH),u=(x-g.cssW/2)/ratio,v=(y-g.cssH/2)/ratio;
    if(v>=-92&&v<=74){
      for(const [i,key] of p.roster.entries())if(u>=draftPoint(i)&&u<=draftPoint(i)+138)preview(g,key,false);
    }else if(Math.abs(u)<=116&&v>=151&&v<=201)preview(g,p.hover,true);
    return true;
  }
  const pos=g.screenToWorld(x,y),rules=g.layout[7].rules;
  const send=(action,item)=>g.net.send({t:"harbor",action,item,voyage:p.revision});
  if(p.phase==="prize"){
    if(p.champion===g.netId&&(distance(pos,...rules.vault)<190||
        (Math.abs(x-g.cssW/2)<185&&Math.abs(y-g.cssH*.75)<28)))send("claim");
    return true;
  }
  if(p.locked||f.down)return true;
  const chest=homeChest(g);
  const unit=g.layout[7].scale;
  const world=g.layout[7];
  if(p.phase==="islands"&&world.runes.some(([u,v])=>
    distance(f,u,v)<=world.portalReach&&Math.hypot((pos.x-u)/32,(pos.y-v+unit*20)/46)<unit)){
    send("portal");return true;
  }
  if(!p.stage&&chest&&Math.abs(pos.x-chest[0])<17*unit&&Math.abs(pos.y-chest[1]+5*unit)<15*unit){
    if(distance(f,...chest)<=rules.bank)send("bank");
    else g.harborHint={text:"Move closer to your chest",end:g.time+1.3};
    return true;
  }
  let best=39,selected;
  for(const item of p.drops){
    const d=distance(pos,item[1],item[2]-10);
    if(d<best){best=d;selected=item}
  }
  if(!selected)return false;
  const [id,u,v]=selected;
  if(distance(f,u,v)>rules.reach)g.harborHint={text:"Move closer to collect",end:g.time+1.3};
  else {send("pickup",id);sfx.pulse(814,.12,.06)}
  return true;
}

export function draftHud(c,h,w,height,portrait){
  const p=h.port,turn=p.order[0],active=turn===h.player.id,who=id=>h.rows.find(r=>r.id===id)?.name||"Pirate";
  c.save();c.fillStyle="#0207119c";c.fillRect(0,0,w,height);
  c.translate(w/2,height/2);const k=draftSize(w,height);c.scale(k,k);
  plate(c,-481,-242,962,484,"#dfa44e","#03101bf7");
  plate(c,-473,-234,946,468,"#553e2d","#081d2a99");
  label(c,"C A M P A I G N",0,-200,20);
  label(c,active?"Choose your pirate":who(turn)+" is choosing",0,-151,32,"#fff4d6",670);
  label(c,Math.ceil(p.left)+" s",395,-151,25,ice);
  for(const [i,key] of p.roster.entries()){
    const x=draftPoint(i),owner=Object.keys(p.picks).find(id=>p.picks[id]===key),sel=p.hover===key;
    plate(c,x,-92,138,166,sel?ice:owner?"#534535":"#9d794d",sel?"#10404a":"#0b1724");
    c.save();if(owner)c.globalAlpha=.46;
    portrait(c,{look:crew[key]},x+69,-32,102);c.restore();
    label(c,crew[key].name,x+69,29,16,sel?ice:gold,125);
    label(c,owner?who(owner):sel?"SELECTED":"·  "+(i+1)+"  ·",x+69,55,13,owner?gold:ice,120);
  }
  const next=p.order.slice(1).map(who);
  label(c,next.length?"Up next    "+next.join("    /    "):"Last pick",0,111,17,"#d4e5e9",850);
  const ok=active&&p.hover;
  plate(c,-116,151,232,50,ok?gold:"#465363",ok?"#0c5559":"#101c29");
  label(c,active?"Lock in   ↵":"Waiting for pick",0,177,20,ok?"#fff1c8":"#97adbd");
  c.restore();
}

function destination(g,f){
  const p=g.port,base=mine(p,f),world=g.layout[7],k=progress(p);
  if(!base)return [f.x,f.y,0];
  const [mx,my]=world.rules.muster[base.port];
  let x=f.x,y=f.y,lift=0;
  if(p.phase==="lift"){
    const t=ease((k-.35)/.65);
    x=mix(x,mx,t);y=mix(y,my,t);lift=95*ease(k/.35);
  }else if(p.phase==="muster")lift=95*(1-ease(k*2))+13*Math.sin(k*Math.PI);
  else if(p.phase==="scatter"){
    x=mix(mx,x,ease(k));y=mix(my,y,ease(k));lift=Math.sin(k*Math.PI)*180;
  }else if(p.phase==="return"&&base.shore){
    const t=ease((k-.2)/.8);
    x=mix(mx,base.shore[0],t);y=mix(my,base.shore[1],t);lift=125*Math.sin(Math.PI*k);
  }
  return [x,y,lift];
}

export function harborView(g,scale){
  const p=g.port,w=g.cssW,h=g.cssH,f=g.player;
  const [,,width,,,height,,world]=g.layout;
  const full=Math.min(w/width,h/height),k=progress(p);
  const view=(camX,camY,scale)=>({camX,camY,scale});
  if(p.phase==="draft")return view(width/2,height/2,full);
  const campScale=Math.min(scale,w/(320*world.scale),h/(275*world.scale));
  if(p.phase==="tour"){
    if(g.calm)return view(width/2,height/2,full);
    const route=[[width/2,height/2,1],...world.camps.filter(a=>a.kind==="boss").map(({center:[x,y]})=>[x,y,2.5]),[width/2,height/2,1]];
    const [x,y]=world.bases[mine(p,f).port].chest;
    route.push([x,y,campScale/full]);
    const pos=k*(route.length-1),i=Math.min(route.length-2,Math.floor(pos)),t=ease(pos-i);
    const [u,v,z]=route[i].map((n,j)=>mix(n,route[i+1][j],t));
    return view(u,v,z*full);
  }
  if(p.phase==="gate"){
    const [x,y]=world.bases[mine(p,f).port].chest,t=ease((k-.83)/.17);
    return view(mix(x,f.x,t),mix(y,f.y,t),mix(campScale,scale,t));
  }
  if(p.locked){
    const target=p.phase==="prize"?g.fighters.find(q=>q.id===p.champion)||f:f;
    const [x,y]=destination(g,target);
    const wide=p.phase==="lift"||p.phase==="return";
    return view(x,y,wide&&!g.calm?mix(scale,full*2.35,Math.sin(Math.PI*k)**2):scale);
  }
  if(p.phase==="last"&&f.down){
    const alive=g.fighters.find(q=>!q.down&&q.hp>0);
    if(alive)return view(alive.x,alive.y,scale);
  }
  return null;
}

export function liftPirate(c,g,f){
  const [x,y,z]=destination(g,f);
  c.translate(x-f.x,y-f.y);
  if(z>1){
    oval(c,f.x,f.y+8,35,13,"#08061399");flare(c,f.x,f.y+5,57,"#6b44fc");
    c.strokeStyle="#8effec";c.lineWidth=2;
    c.beginPath();c.ellipse(f.x,f.y+6,30,10,0,0,tau);c.stroke();
    for(let i=0;i<18;i++){
      const a=i*2.4+g.time*2;
      oval(c,f.x+Math.sin(a)*39,f.y-z*((g.time*1.1+i*.36)%1),1.6,4,i%2?gold:ice);
    }
    c.translate(0,-z);
  }
}

export function backpack(c,g,f){
  const base=mine(g.port,f);
  if(!base||g.port.phase==="draft"||g.port.phase==="tour")return;
  const value=f.powerups+base.gems*g.layout[7].rules.gem;
  const size=Math.min(1,value/110);
  const dt=Math.max(0,g.time-(f.packAt??g.time));
  f.packSize=mix(f.packSize??size,size,1-Math.exp(-7.7*dt));
  f.packAt=g.time;
  const side=Math.cos(f.angle)<0?1:-1;
  if(f.lootFlights?.length){
    c.save();
    f.lootFlights=f.lootFlights.filter(b=>{
      const age=g.time-b.at;
      if(age<0||age>.72||b.revision!==g.port.revision)return false;
      const treasure=(b.gold?3:0)+(b.gems?1:0),count=treasure+(b.bonus?1:0);
      for(let i=0;i<count;i++){
        const t=(age-i*.045)/.52;
        if(t<0||t>=1)continue;
        const gem=b.gems&&i===treasure-1,arc=Math.sin(Math.PI*t),u=ease(t);
        const x=mix(b.x,f.x+side*32,u)+(i-1)*18*arc;
        const y=mix(b.y-10,f.y-57,u)-(62+i*9)*arc;
        if(i===treasure){
          const heal=b.bonus==="heal",col=heal?"#67ffa9":"#c19aff";
          flare(c,x,y,24,col);
          label(c,heal?"+":"»",x,y,25,col);
          continue;
        }
        flare(c,x,y,15,gem?ice:gold);
        if(gem)label(c,"♦",x,y,19,ice);
        else{
          const w=2+4*Math.abs(Math.cos(t*10));
          oval(c,x,y+1,w,6,"#a45312");
          oval(c,x,y-1,w,5,gold);
          oval(c,x,y-2,w*.55,3,"#fff4bf");
        }
      }
      return true;
    });
    c.restore();
  }
  c.save();c.translate(f.x+side*32,f.y-43+(f.moving?1.7*Math.sin(g.time*11):0));
  c.rotate(.1*side);c.scale(.7+.4*f.packSize,.72+.5*f.packSize);
  const leather=c.createLinearGradient(-17,0,16,0);
  leather.addColorStop(0,"#311b1b");leather.addColorStop(.4,"#9f5532");leather.addColorStop(1,"#432122");
  plate(c,-17,-15,34,36,"#261316",leather);
  if(value){
    for(let i=0;i<Math.min(8,1+Math.ceil(value/12));i++){
      oval(c,Math.sin(i*4.4)*10,-16-i*1.2,5,4,"#a4510a");oval(c,Math.sin(i*4.4)*10,-17-i*1.2,4,3,"#ffe066");
    }
    if(base.gems){flare(c,5,-21,14,"#43f2ff");label(c,"♦",6,-22,18,ice)}
  }
  plate(c,-17,-15,34,16,"#bf8149","#673227");
  for(const x of [-10,8]){c.fillStyle="#321c1b";c.fillRect(x,-15,4,34);c.fillStyle="#e1ad5f";c.fillRect(x,1,4,5)}
  label(c,"✦",0,-6,12);c.restore();
}

function gate(c,g,owner){
  const {chest:[x,y],side,approach}=g.layout[7].bases[owner.port];
  const unit=g.layout[7].scale;
  const raised=ease((progress(g.port)-.875)*8);
  // Two exits, each between the inner pillar and the low stone parapet.
  for(const [a,b,slope] of [[42,66,-.32],[87,43,-1.15]]){
    c.save();c.translate(x+side*a*unit,y+approach*b*unit);
    c.scale(unit/10,unit/10);
    c.transform(1.55,slope*side*approach,0,1.35,0,0);
    oval(c,0,9,147,24,"#0a0a13a2");
    for(const x of [-149,149]){
      plate(c,x-13,-145,26,154,"#93542b","#241814");
      for(const dy of [-134,-17])plate(c,x-17,dy,34,14,"#d4ab65","#633417");
      flare(c,x,-161,46,"#ffa83c");paint(c,"corsairs",8,x,-136,38,65);
    }
    c.globalAlpha=1-raised;c.translate(0,-153*raised);
    for(let n=-5;n<=5;n++){
      const u=n*24;
      plate(c,u-5,-126,10,128,"#101217","#323446");c.fillStyle="#a08f74";c.fillRect(u-4,-126,2,122);
      c.fillStyle="#b88548";c.beginPath();c.moveTo(u-7,1);c.lineTo(u+7,1);c.lineTo(u,15);c.fill();
    }
    for(const y of [-130,-34])plate(c,-138,y,276,12,"#bc8f55","#2e2230");
    c.restore();
  }
}

export function watchMark(c,g,f){
  if(f.respawn>0||f.down||f.hero?.hidden)return;
  const owner=mine(g.port,f);
  if(!owner)return;
  const color=g.layout[7].bases[owner.port].color;
  const light=actorLight(g,f);
  c.save();
  c.translate(f.x,f.y+32);
  if(light){
    const dx=light.x*38,dy=light.y*31;
    c.save();c.scale(1,.64);
    const shade=c.createRadialGradient(-dx,-dy,0,-dx,-dy,61);
    shade.addColorStop(0,"#00051c99");shade.addColorStop(1,"#01051800");
    c.fillStyle=shade;c.fillRect(-dx-61,-dy-61,122,122);
    c.globalCompositeOperation="lighter";
    const bounce=c.createRadialGradient(dx,dy,0,dx,dy,89);
    bounce.addColorStop(0,`rgb(${light.red},${light.green},${light.blue})`);
    bounce.addColorStop(1,"transparent");
    c.globalAlpha=.16+light.power*.16;
    c.fillStyle=bounce;c.fillRect(dx-89,dy-89,178,178);
    c.restore();
  }
  // Two short inlaid strokes read as affiliation, not an ability radius.
  for(const a of [0,Math.PI]){
    c.beginPath();c.ellipse(0,0,48,18,0,a-.75,a+.75);
    c.lineWidth=5;c.strokeStyle="#070918ba";c.stroke();
    c.lineWidth=2.8;c.strokeStyle=color;c.stroke();
  }
  c.restore();
  return light;
}

export function portObjects(c,g,view,halfW,halfH){
  const p=g.port,f=g.player,world=g.layout[7];
  c.save();
  if(p.locked&&p.phase!=="draft"&&p.phase!=="tour"&&p.phase!=="gate"){
    const k=progress(p),fade=p.phase==="lift"?ease(k*3):p.phase==="return"?1-ease(k):p.phase==="scatter"?1-ease(k):1;
    c.fillStyle="rgba(2,3,19,"+(.48*fade)+")";
    c.fillRect(view.camX-halfW,view.camY-halfH,2*halfW,2*halfH);
  }
  if(p.phase==="gate")for(const owner of p.ships)gate(c,g,owner);
  if(p.phase==="islands"){
    const [x,y]=homeChest(g);
    if(Math.abs(x-view.camX)<halfW+300&&Math.abs(y-view.camY)<halfH+330){
      const can=distance(f,x,y)<=world.rules.bank;
      if(!can)label(c,"HOME CHEST",x,y-28*world.scale,23);
      // Keep the proximity marker on the paving, clear of the lock and lid.
      c.strokeStyle=can?ice:"#ffe8a589";c.lineWidth=3;
      c.beginPath();c.ellipse(x,y+3*world.scale,18*world.scale,9*world.scale,0,-.34,Math.PI+.34);c.stroke();
    }
  }
  if(p.phase==="lift"||p.phase==="return"){c.restore();return}
  for(const [id,x,y,coins,gems] of p.drops){
    if(Math.abs(x-view.camX)>halfW+60||Math.abs(y-view.camY)>halfH+60)continue;
    const near=distance(f,x,y)<=world.rules.reach,phase=g.calm?0:g.time*3+id;
    const col=gems?ice:gold;
    oval(c,x,y,20,7,"#100e17ab");
    if(near){
      c.strokeStyle=col;c.lineWidth=1.6;c.beginPath();c.ellipse(x,y,23,10,0,0,tau);c.stroke();
    }
    const v=y-13+Math.sin(phase)*2;
    flare(c,x,v,32,col);
    if(coins){
      for(const [off,h] of [[-7,0],[6,2],[0,-5]]){
        oval(c,x+off,v+h,9,6,"#73360c");oval(c,x+off,v+h-3,9,5,"#ffd55f");
        oval(c,x+off,v+h-3,6,3,"#dc8622");oval(c,x+off-1,v+h-4,4,2,"#ffe384");
      }
    }
    if(gems)label(c,"♦",x,v-(coins?12:2),34,col);
    if(near)label(c,[coins?coins+"g":"",gems?gems+"♦":""].filter(Boolean).join(" "),x,y-46,14,col);
  }
  c.restore();
}

export function phaseHud(c,h,w,height){
  const p=h.port,world=h.layout[7],rules=world.rules,f=h.player,home=mine(p,f);
  const mid=w/2,seconds=Math.ceil(p.left);
  const name=h.rows.find(r=>r.id===p.champion)?.name||"Pirate";
  const hint=(line,color=gold,y=height*.22)=>{
    const span=Math.min(w-18,Math.max(260,line.length*11+38));
    plate(c,mid-span/2,y-19,span,38);
    label(c,line,mid,y+1,18,color,span-16);
  };
  if(p.phase==="tour"){
    hint("CAMPAIGN",gold,50);
    hint("First to bank "+rules.goal+" gold wins    ·    1 diamond = "+rules.gem+" gold",ice,height-56);
  }else if(p.phase==="gate"){
    hint(world.bases[home.port].name+"    ·    Gates open in "+seconds,gold,48);
    hint("Last hit wins the bounty    ·    F at your chest to bank",ice,height-90);
    hint("Hunt in rival territory for repeat bounties",gold,height-46);
  }else if(p.phase==="prize"){
    hint(name+" won the deck",gold);
    const win=p.champion===f.id;
    hint(win?"F    Claim "+rules.prize[0]+" gold + "+rules.prize[1]+" ♦    ·    "+seconds:"Captain’s Vault    ·    "+seconds,ice,height*.75);
  }else if(p.locked){
    const text={lift:"The sea calls you to battle",muster:"Prepare for battle",scatter:"To arms!",return:"Returning to shore"};
    if(text[p.phase])hint(text[p.phase]);
  }else{
    if(!home)return;
    const compact=w<970;
    const x=compact?10:17,y=compact?86:104;
    const width=compact?174:217;
    plate(c,x,y,width,54);
    label(c,"BANK    "+f.objective+" / "+rules.goal,x+width/2,y+15,15,gold);
    const bag=bagDisplay(f,h.time);
    label(c,"BAG    "+bag.value+" gold    "+home.gems+" ♦",x+width/2,y+38,15+bag.pulse*2,bag.pulse>.1?gold:ice,width-6);
    if(home.speed>0)label(c,"Speed  +20%    "+home.speed.toFixed(1),x+width/2,y+71,14,"#d1b3ff");
    const rune=p.phase==="islands"&&!f.down?nearPortal(world,f):-1;
    if(rune>=0){
      const wait=Math.max(0,home.portal-(performance.now()-p.received)/1000);
      hint(wait?"Portal ready in "+wait.toFixed(1)+" s":"F    Travel "+directions[world.links[rune]],
           rune%2?"#dfbaff":ice,85);
    }else if(p.phase==="last"){
      const line=f.down?"Eliminated   ·   Spectating":seconds?"Last pirate standing   ·   Curse in "+seconds:"The curse drains your life";
      hint(line,"#ffd5ba",83);
    }else if(h.harborHint?.end>h.time)hint(h.harborHint.text,gold,85);
    else if(p.phase==="islands"&&distance(f,...world.bases[home.port].chest)<=rules.bank){
      hint(f.powerups||home.gems?"F    Bank "+(f.powerups+home.gems*rules.gem)+" gold":"Your treasure is secure",ice,84);
    }
  }
}
