import {collections} from "./legendary.js";
import {sovereigns,archerPortrait} from "./sovereign-colors.js";
import {captainAsset} from "./captains.js";
import {fighterFX} from "./fighter-fx.js";
import {sfx} from "./audio.js";
import {abilities,skillArt,skillSheetReady} from "./hud.js";
import {kits} from "./heroes.js";
import {tempestReady} from "./graphics.js";
import {tempestForms} from "./tempest-forms.js";
import {legends} from "./legends.js";
import {monkReady} from "./monk.js";
import {monkMoves} from "./monk-motion.js";
import {legendModels,loadKing,amoraReady,sirenReady,rogueReady,emberReady,wickReady,riftReady,suncoilFace} from "./rift.js";
import {stormIconsReady} from "./storm-assets.js";
import {menuLoop,still} from "./portraits.js";
import {eclipseFang} from "./eclipse-fang.js";
export {eclipseFang};
const skinsByHero={
  ...collections,
  shadowgem:[
    {id:"netherwing",name:"Netherwing",accent:"#20ff8a",rim:[.13,1,.48],face:archerPortrait("netherwing")},
    {id:"emerald_sovereign",name:"Emerald Sovereign",accent:"#00e5c3",rim:[.06,.87,.75],face:archerPortrait("emerald")},
    ...sovereigns
  ],
  rift:[eclipseFang,
    {id:"celestial_bronze",name:"Celestial Bronze",accent:"#ffbf5d",rim:[1,.69,.32],face:"img/celestial-face.webp"}
  ],
  rogue:[{id:"suncoil",name:"Suncoil",accent:"#ffb637",rim:[1,.73,.32],face:suncoilFace}]
};
const storage={monk:"sea-monk-skin",wick:"sea-soulkeeper-skin",siren:"sea-siren-skin",ember:"sea-inferna-skin",
  shadowgem:"sea-shadowgem-skin",rift:"sea-bloodfang-skin",rogue:"sea-phantom-skin"};
const outfit=(key,id)=>skinsByHero[key]?.find(item=>item.id===id);

// Same rigs, equipment, ability art and idle states as in the match. These
// offsets register each rig's support plane to the platform, in preview pixels.
const profiles={
  ...Object.fromEntries(Object.entries(legends).map(([key,l])=>[key,{...l,
    ready:legendModels[key].ready,face:key,scale:6.95,ground:26,angle:1.52} ])),
  jarl:{ready:()=>tempestReady(),face:"tempest",accent:"#40eabb",rim:"#56defc",scale:6.67,ground:30,angle:1.08},
  rift:{ready:()=>riftReady(),face:"moonclaw",accent:"#59caff",rim:"#5db9ff",scale:4.94,ground:32,angle:.70},
  wick:{ready:()=>wickReady(),face:"wick",portrait:"juggernaut",accent:"#00d9a2",rim:"#45ffad",scale:5.85,ground:30,angle:.99},
  ember:{ready:()=>emberReady(),face:"ember",accent:"#f07932",rim:"#f2b688",scale:7.94,ground:28,angle:1.4},
  monk:{ready:monkReady,face:"monk",accent:"#22e59a",rim:"#57ffc3",scale:7.45,ground:26,angle:1.32},
  rogue:{ready:rogueReady,face:"rogue",accent:"#b45aff",rim:"#68eedf",scale:7.18,ground:26,angle:1.45},
  amora:{ready:amoraReady,face:"amora",accent:"#ff548c",rim:"#ffc187",scale:7.55,ground:29,angle:1.55},
  siren:{ready:sirenReady,face:"siren",accent:"#22dbea",rim:"#38eaff",scale:6.95,ground:26,angle:1.55},
  king:{ready:loadKing,face:"shadowform",accent:"#39e7a9",rim:"#62d6ab",scale:7.48,ground:26,angle:1.54}
};

// Art direction for the close crops. X/Y are the image's focal position
// within the portrait window. Zoom is a percentage of the window height.
const artwork={
  jarl:["tempest",54,1,362],rift:["bloodfang",80,9,244],
  wick:["soulkeeper",53,5,275],ember:["inferna",51,1,326],
  monk:["monk",50,0,295],king:["dreadbeard",64,0,351],rogue:["phantom",55,1,322],
  siren:["siren",52,1,336],shadowgem:["shadowgem",47,0,325]
};
const illustration=key=>captainAsset(profiles[key].face,"entry/citadel/"+artwork[key][0]+".webp");

export function captainFace(key,skin){
  if(key==="monk"&&!skin)return "img/entry/citadel/monk-face.webp";
  const option=outfit(key,skin);
  if(option)return option.face;
  const p=profiles[key]??profiles.jarl;
  return captainAsset(p.face,(p.portrait??p.face)+"-face.png");
}

const roles={
  jarl:"Storm mage · Control",rift:"Brawler · Dive",wick:"Warden · Control",
  ember:"Fire mage · Burst",king:"Shadow mage · Burst",rogue:"Assassin · Illusion",
  monk:"Martial artist · Control",siren:"Tide mage · Mobility",shadowgem:"Archer · Precision"
};
function paintSkills(f,details,guide){
  const look=f.look,summary=guide.querySelector("#hero-guide");
  const tip=document.getElementById("skill-tip");
  tip.hidden=true;
  details.replaceChildren();
  summary.replaceChildren();
  guide.querySelector("h2").textContent=look.name;
  details.setAttribute("aria-label",look.name+" · Show ability details");
  const moves=abilities({player:f,calm:true,time:0});
  for(const [i,a] of moves.entries()){
    if(a.name==="Locked"||a.name==="Unbound")continue;
    const slot=document.createElement("button"),glyph=document.createElement("canvas");
    glyph.width=152;glyph.height=144;
    const pen=glyph.getContext("2d");
    pen.scale(2,2);
    const color=i<3?kits[look.key].color:i<5?"#ffda79":"#55ffe1";
    const kingInk=i===0||i===4?"#bc56ff":i<6?"#ccd0f6":color;
    skillArt(pen,a,i-1,38,36,look.key,look.key==="king"?kingInk:color,f.skin);
    const key=a.binding??a.key;
    const label=key+" · "+a.name;
    slot.setAttribute("aria-label",label+" · "+a.desc);
    slot.setAttribute("aria-haspopup","dialog");
    const cap=document.createElement("kbd"),name=document.createElement("small");
    cap.textContent=key;
    name.textContent=a.name.replace(/(Thunder|Storm|Ship|Star|Shadow|Hell|Blood|Night|Ground|Cinder|Soul|Tide|Flame)(?=[a-z])/gi,"$1\u200b");
    slot.append(glyph,cap,name);details.append(slot);
    slot.hidden=a.action==="Space"||a.action==="Mouse1";
    const row=document.createElement("div"),title=document.createElement("strong"),body=document.createElement("span");
    const icon=glyph.cloneNode();
    icon.getContext("2d").drawImage(glyph,0,0);
    const seconds=i>=5?a.max:null;
    title.textContent=label+(seconds?" · "+seconds+"s":"");
    body.textContent=a.desc;
    function show(){
      tip.replaceChildren(title.cloneNode(true),body.cloneNode(true));
      tip.hidden=false;
    }
    slot.onpointerenter=slot.onfocus=show;
    slot.onpointerleave=slot.onblur=()=>{tip.hidden=true};
    slot.onclick=()=>{tip.hidden=true;guide.showModal()};
    row.append(icon,title,body);summary.append(row);
  }
}

// Localized pools, contact and slow airborne particles. Weapon effects and
// spectral flames are drawn by the hero pass at its animated hand sockets.
function stage(c,key,accent,t,quiet){
  function pool(x,y,w,h,ink){
    c.save();c.translate(x,y);c.scale(w,h);
    const light=c.createRadialGradient(0,0,0,0,0,1);
    light.addColorStop(0,ink);light.addColorStop(1,ink.slice(0,7)+"00");
    c.fillStyle=light;c.fillRect(-1,-1,2,2);c.restore();
  }
  pool(500,710,259,43,"#010712e3");
  c.save();
  c.globalCompositeOperation="lighter";
  pool(495,682,296,85,accent+"3d");
  pool(488,420,386,360,accent+(key==="king"?"44":"24"));
  // Backlight silhouettes in the same local space as the preview rig.
  const beat=quiet?0:t;
  for(const sign of [-1,1]){
    const x=500+sign*116;
    pool(x,410,111,200,accent+"32");
    if(key==="jarl"){
      const pulse=(.84*beat+(sign>0?.51:0))%1;
      const seed=Math.floor(beat*.84+(sign>0?.51:0));
      c.globalAlpha=quiet?.38:.17+.77*(1-pulse)**3;
      c.beginPath();
      for(let j=0;j<=18;j++){
        const px=x+sign*(4*j+9*Math.sin(13*j+seed)),py=350-8*j+6*Math.cos(j*2.7+seed);
        c.lineTo(px,py);
        if(j===9){c.lineTo(px+sign*27,py-5);c.lineTo(px+sign*44,py-28);c.moveTo(px,py)}
      }
      c.lineWidth=4;c.strokeStyle="#00cbe977";c.stroke();
      c.lineWidth=1.3;c.strokeStyle="#95ffff";c.stroke();
    }
    if(key==="rift"||key==="rogue"||key==="shadowgem"){
      c.strokeStyle=accent;c.lineWidth=1.4;
      for(let j=0;j<3;j++){
        c.globalAlpha=.27+.18*Math.sin(beat*2+j);
        const y=520-j*10+12*Math.sin(beat+j);
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+sign*97,y-79,x+sign*78,y-150);c.stroke();
      }
    }
    c.globalAlpha=1;
  }
  if(!quiet){
    for(let i=0;i<(key==="ember"?29:16);i++){
      const u=(t*(.09+.032*(i%4))+.618*i)%1;
      const a=i*23.41+u*.88;
      const x=500+(196+91*Math.sin(i*42))*Math.cos(a);
      const y=710-497*u+12*Math.sin(a);
      c.globalAlpha=Math.sin(Math.PI*u)*.73;
      if(key==="king"||key==="wick"&&i%2){
        pool(x,y,60,28,accent+"4b");
      }else{
        pool(x,y,10,10,accent+"91");
        if(key==="siren"){
          c.strokeStyle="#71f6ffaa";c.lineWidth=.8;
          c.beginPath();c.arc(x,y,2+i%4,0,Math.PI*2);c.stroke();
        }
        c.fillStyle=i%4?accent:"#ffebcd";
        c.fillRect(x-1,y,2.4,key==="ember"?6:2.4);
      }
    }
  }
  c.restore();
}

export function createShowcase(picker,lobby,calm,guide){
  const grid=picker.querySelector("nav"),choices=[...grid.querySelectorAll("[data-pirate]")];
  const details=picker.querySelector("#details"),canvas=picker.querySelector("#preview");
  const ctx=canvas.getContext("2d");
  let density=1;
  function fit(){
    // Cap the intermediate bitmap on 4K. Full-resolution material rendering
    // still happens in the rig's own framebuffer.
    const next=canvas.clientHeight*devicePixelRatio>1060?1.5:1;
    if(next===density)return;
    density=next;
    canvas.width=1000*density;canvas.height=800*density;
    ctx.setTransform(density,0,0,density,0,0);
  }
  const hero=picker.querySelector("#hero-art"),toggle=picker.querySelector("#show-model");
  let model=false,missingArt;
  const skins=picker.querySelector("#fang-skins");
  const original=skins.querySelector("#fang-original"),legendary=skins.querySelector("#fang-skin");
  // Keep the choice in memory as well, even with site storage disabled.
  const chosen={rift:eclipseFang.id,rogue:"",shadowgem:""};
  for(const [key,item] of Object.entries(storage)){
    try{chosen[key]=localStorage.getItem(item)??chosen[key]??""}catch{}
  }
  const buttons=[legendary];
  const count=Math.max(...Object.values(skinsByHero).map(list=>list.length));
  while(buttons.length<count){
    const button=legendary.cloneNode(true);
    button.id=buttons.length===1?"legendary-skin":"outfit-"+buttons.length;
    skins.append(button);
    buttons.push(button);
  }
  const accentFor=()=>outfit(f.look.key,f.skin)?.accent??profiles[f.look.key].accent;
  function setPortrait(button,key,skin){
    if(!skin&&(key==="monk"||key==="jarl"||key==="shadowgem"||key==="king"))skin={face:captainFace(key),accent:profiles[key].accent};
    const [,x,y,size]=artwork[key];
    const face=button.querySelector(".portrait");
    face.style.backgroundImage='url("'+(skin?.face??illustration(key))+'")';
    face.style.backgroundSize=skin?"auto 111%":"auto "+size+"%";
    face.style.backgroundPosition=skin?"57% 0":x+"% "+y+"%";
    button.style.setProperty("--gem",skin?.accent??profiles[key].accent);
  }
  function dress(id){
    const key=f.look.key,profile=profiles[key];
    const options=skinsByHero[key];
    const skin=outfit(key,id);
    f.skin=skin?.id||"";
    picker.dataset.skin=f.skin;
    skins.hidden=!options;
    if(options){
      skins.setAttribute("aria-label",f.look.name+" skins");
      original.querySelector("span").lastChild.nodeValue=f.look.name;
      const base=original.querySelector("img"),src=captainFace(key);
      if(base.getAttribute("src")!==src)base.src=src;
      buttons.forEach((button,index)=>{
        const option=options[index];
        button.hidden=!option;
        if(!option)return;
        button.dataset.outfit=option.id;
        if(option.palette){
          button.style.setProperty("--edge",option.accent);
          button.style.setProperty("--tone",option.palette[1]);
        }else{
          button.style.removeProperty("--edge");button.style.removeProperty("--tone");
        }
        button.querySelector("span").lastChild.nodeValue=option.name;
        const image=button.querySelector("img");
        if(image.getAttribute("src")!==option.face)image.src=option.face;
        button.setAttribute("aria-pressed",String(skin===option));
        button.onclick=()=>equip(option.id);
      });
      if(key==="rogue"||key==="shadowgem"||collections[key]){
        f.previewPitch=skin||key==="wick"?[.981,.19]:undefined;
        f.angle=skin?1.32:profile.angle;
      }
      original.setAttribute("aria-pressed",String(!skin));
      setPortrait(grid.querySelector('[data-pirate="'+key+'"]'),key,skin);
      f.previewRim=skin?.rim??profile.rim.match(/[a-f0-9]{2}/gi).map(v=>parseInt(v,16)/255);
    }
    activate(key);
    picker.style.setProperty("--aura",skin?.accent??profile.accent);
  }
  function equip(id){
    if(!f||!skinsByHero[f.look.key]||f.skin===id||picker.inert||picker.querySelector("#play").disabled)return;
    chosen[f.look.key]=id;
    try{localStorage.setItem(storage[f.look.key],id)}catch{}
    dress(id);
    paintSkills(f,details,guide);
    sfx.fighterSelect();
    if(id==="netherwing")sfx.playEffect("slipstream",.52,{rate:.82,fadeAt:.73});
    present();
  }
  original.onclick=()=>equip("");
  for(const button of choices){
    const key=button.dataset.pirate;
    const label=document.createElement("span"),face=document.createElement("i");
    label.textContent=button.textContent;
    face.className="portrait";
    button.replaceChildren(face,label);
    setPortrait(button,key,outfit(key,chosen[key]));
    button.onpointerenter=e=>{
      if(e.pointerType==="mouse"&&button.getAttribute("aria-pressed")!=="true")sfx.fighterHover();
    };
  }
  const activate=fighterFX(grid,lobby,calm);
  grid.addEventListener("keydown",event=>{
    const i=choices.indexOf(event.target);
    if(i<0||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"].includes(event.key))return;
    event.preventDefault();
    const next=event.key==="Home"?0:event.key==="End"?choices.length-1:
      (i+({ArrowRight:1,ArrowLeft:-1,ArrowUp:-3,ArrowDown:3})[event.key]+choices.length)%choices.length;
    choices[next].focus();choices[next].click();
  });

  let f,render,stop,fade,entrance;
  let worker,pending=0,selection=0;
  let threaded=!!(window.Worker&&window.OffscreenCanvas&&window.createImageBitmap);
  function release(){
    worker?.terminate();
    worker=null;
    pending=0;
  }
  async function fallback(){
    release();
    threaded=false;
    const current=f;
    const id=selection;
    const ready=await profiles[current.look.key].ready().catch(()=>null);
    if(id!==selection||!model)return;
    if(current.skin)await ready?.prepareSkin?.(current.skin);
    if(id!==selection||!model)return;
    if(!ready){
      // The lobby is still usable if WebGL cannot allocate a preview context.
      if(missingArt!==current.look.key&&!toggle.hidden){
        model=false;
        present();
      }else{
        picker.querySelector(".preview-loading").textContent="Preview unavailable";
      }
      return;
    }
    render=ready;
    reveal();
    sync();
  }
  // A static cutout stays at the device pixel density. The transparent
  // canvas animates light, motes and ground contact independently of it.
  const moves=picker.querySelector("#monk-moves");
  for(const [i,name] of monkMoves.entries()){
    const label=({Monk_JadeCyclone:"Q Jade Cyclone",Monk_Q_Tranquility:"M2 Tranquility",
      Monk_BreakerSlam:"Shift Breaker Kick"})[name]??name.replace(/^Monk_/,"").replaceAll("_"," ").replace(/([a-z])([A-Z])/g,"$1 $2");
    moves.add(new Option(String(i+1).padStart(2,"0")+"  ·  "+label,name));
  }
  moves.onchange=()=>{
    if(!model||f?.look.key!=="monk")return;
    f.previewClip=moves.selectedIndex?moves.value:null;
    f.previewStart=performance.now()/1000;
    sync();
  };
  function present(){
    toggle.hidden=!!f.skin&&!outfit(f.look.key,f.skin)?.art;
    if(toggle.hidden)model=true;
    moves.hidden=!model||f.look.key!=="monk";
    if(!moves.hidden)moves.value=f.previewClip||monkMoves[0];
    const id=++selection;
    stop?.();
    fade?.cancel();
    entrance?.cancel();
    picker.querySelector(".preview-loading").textContent="Loading hero…";
    hero.hidden=true;
    canvas.setAttribute("aria-busy","true");
    toggle.setAttribute("aria-pressed",String(model));
    toggle.querySelector("span").textContent=model?"Artwork":"3D model";
    render=undefined;
    canvas.style.setProperty("--center",model?({rift:52.55,wick:50,jarl:51.5})[f.look.key]??51:50);
    if(model){
      if(threaded)sync();
      else fallback();
      return;
    }
    release();
    missingArt=null;
    hero.src=outfit(f.look.key,f.skin)?.art??illustration(f.look.key);
    hero.decode().then(()=>{
      if(id!==selection)return;
      hero.hidden=false;
      if(visible()&&!still.matches&&!calm.checked){
        entrance=hero.animate([{opacity:.12,translate:"0 -1.5%"},{opacity:1,translate:"0 0"}],
          {duration:230,easing:"ease-out"});
      }
      reveal();
      sync();
    }).catch(()=>{
      if(id!==selection)return;
      missingArt=f.look.key;
      model=true;
      present();
    });
  }
  toggle.onclick=()=>{
    if(!f||picker.querySelector("#play").disabled)return;
    model=!model;
    sfx.fighterSelect();
    present();
  };
  function reveal(){
    if(canvas.getAttribute("aria-busy")!=="true")return;
    canvas.setAttribute("aria-busy","false");
    if(visible()&&!still.matches&&!calm.checked){
      fade=canvas.animate([{opacity:0,translate:"0 1.3%"},{opacity:1,translate:"0 0"}],
        {duration:300,easing:"ease-out"});
    }
  }
  function preview(t,quiet){
    if(pending===selection)return;
    fit();
    const {face,ground}=profiles[f.look.key],scale=previewScale();
    try{
      if(!worker){
        worker=new Worker(new URL("./crew-worker.js?v=corsairenigma1",import.meta.url),{type:"module"});
        const owner=worker;
        worker.onerror=()=>{if(worker===owner)fallback()};
        worker.onmessage=({data})=>{
          if(worker!==owner||data.id!==selection){data.frame?.close();return}
          pending=0;
          if(data.error){console.warn(data.error);fallback();return}
          if(visible()){
            ctx.clearRect(0,0,canvas.width,canvas.height);
            stage(ctx,f.look.key,accentFor(),data.t,data.quiet);
            ctx.drawImage(data.frame,150,0,700,800);
            reveal();
          }
          data.frame.close();
        };
      }
      pending=selection;
      worker.postMessage({id:selection,hero:face,f:{...f,look:{key:f.look.key}},t,quiet,scale,ground,density});
    }catch{fallback()}
  }
  function visible(){
    return !picker.hidden&&!picker.inert&&!document.querySelector("#preferences[open],#guide[open]")&&!lobby.classList.contains("hidden")&&!document.hidden;
  }
  function previewScale(){
    return profiles[f.look.key].scale;
  }
  function paint(t,quiet){
    fit();
    const key=f.look.key,{ground}=profiles[key],scale=previewScale();
    ctx.clearRect(0,0,canvas.width,canvas.height);
    stage(ctx,key,accentFor(),t,quiet);
    if(!model)return;
    ctx.save();
    ctx.translate(500,715-ground*scale);
    ctx.scale(scale,scale);
    if(render)render(ctx,f,t,null,0);

    ctx.restore();
  }
  function sync(){
    stop?.();
    if(picker.hidden||lobby.classList.contains("hidden")){
      release();
      return;
    }
    if(visible()&&f&&(!model||threaded||render!==undefined)){
      const quiet=still.matches||calm.checked;
      const draw=model&&threaded?preview:paint;
      stop=menuLoop(t=>draw(quiet?0:t,quiet),quiet,model?30:24);
    }
  }
  const observer=new MutationObserver(sync);
  observer.observe(lobby,{attributes:true,attributeFilter:["class"]});
  observer.observe(picker,{attributes:true,attributeFilter:["hidden","inert"]});
  for(const d of [guide,document.getElementById("preferences")])observer.observe(d,{attributes:true,attributeFilter:["open"]});
  document.addEventListener("visibilitychange",sync);
  still.addEventListener("change",sync);
  calm.addEventListener("change",sync);
  Promise.all([stormIconsReady,skillSheetReady]).then(()=>{if(f)paintSkills(f,details,guide)});

  // Prepare the selected rig first, including heroes normally loaded on demand.
  return {get skin(){return f?.skin||""},refresh(){if(f)paintSkills(f,details,guide)},warmSelected(){
    // Once confirmed, keep the last painted frame but stop outstanding
    // preview jobs before the real rig starts competing for the GPU.
    if(picker.inert){stop?.();release()}
    const current=f;
    requestAnimationFrame(()=>{if(f===current)profiles[current.look.key].ready()});
  },async prepareRoster(keys){
    await Promise.all([...new Set(keys)].map(key=>profiles[key]?.ready()));
  },async prepareCrew(){
    release();
    const render=await profiles[f.look.key].ready();
    if(f.skin)await render?.prepareSkin?.(f.skin);
  },async select(look){
    picker.querySelector("#play").setAttribute("aria-label",picker.querySelector("#play").textContent+" · "+look.name);
    if(f?.look===look){sync();return}
    const profile=profiles[look.key];
    const current=f={look,level:1,x:0,y:0,walkX:0,walkY:0,stride:0,gait:0,runWeight:0,
      firedAt:-20,grappleCd:0,angle:profile.angle,
      previewRim:look.key==="shadowgem"?[.76,.76,.76]:profile.rim.match(/[a-f0-9]{2}/gi).map(v=>parseInt(v,16)/255)};
    // Lower the lens on the three broad-shouldered fighters. The same
    // projection is used for lightning sockets and boot contacts.
    if(["jarl","rift","wick"].includes(look.key))current.previewPitch=[.982,.189];
    if(look.key==="jarl"){
      current.previewForm=tempestForms[0];
      model=true;
    }
    picker.querySelector("h1").textContent=look.name;
    const [role,type]=roles[look.key].split(" · "),slash=document.createElement("b");
    slash.textContent=" / ";
    picker.querySelector("#hero-style").replaceChildren(role,slash,type);
    picker.dataset.active=look.key;
    dress(chosen[look.key]);
    paintSkills(current,details,guide);
    present();
  }};
}
