import {animateTitle,shutters} from "./portraits.js";
import {loadSaloon} from "./grounded.js";
import {kits} from "./heroes.js";
import {quality} from "./helm.js";
import {rankLabel,rankOf,ranks} from "./ranks.js";
import { installConsole } from "./console.js";
import { installTouch } from "./touch.js";
import { DM_H, nearbyMap, overGate } from "./map.js";
import { Game } from "./game.js";
import { sfx } from "./audio.js";
import { icons } from "./hud.js";
import {available} from "./available.js";
import { heroProtocol, versionError, authenticate, connectGame, logout } from "./net.js";
import { musicButtonRect, musicVolumeRect, LOOKS } from "./draw.js";

const canvas = document.getElementById("game");
const chatForm = document.getElementById("chat");
const chatInput = document.getElementById("chat-text");
const lobby = document.getElementById("lobby");
const title = document.getElementById("title");
const form = document.getElementById("join");
const nameInput = document.getElementById("name");
const calmInput = document.getElementById("calm");
animateTitle(form,calmInput);
const statusEl = document.getElementById("status");


const input = {
  keys: new Set(),
  mouse: { cssX: window.innerWidth / 2, cssY: window.innerHeight / 2, down: false, right: false },
  clear() {
    this.touch?.reset();
    this.keys.clear();
    this.buffer?.clear();
    this.mouse.down = false;
    this.mouse.right = false;
    this.mouse.shotTap=this.mouse.pullTap=this.mouse.hookTap=false;
  },
};

const game = new Game(canvas, input);
document.addEventListener("click",event=>{
  const button=event.target.closest("button");
  if(button && button.closest("#lobby,dialog,#ready,#outfit,#stats"))sfx.menuSound();
},true);
document.addEventListener("keydown",()=>sfx.unlock(),{once:true});
document.addEventListener("pointerdown",()=>sfx.unlock(),{once:true});
game.resize();
let connecting = false;
const victoryActions = document.getElementById("victory-actions");
document.getElementById("continue-game").addEventListener("click", () => {
  advanceResult();
  canvas.focus();
});
installTouch(input, game, openChat);
const adapt=quality(game,document.getElementById("quality"));
installConsole(game, input, closeChat);
game.closeChat = closeChat;

function pointerPos(event) {
  const rect = canvas.getBoundingClientRect();
  input.mouse.cssX = event.clientX - rect.left;
  input.mouse.cssY = event.clientY - rect.top;
}

window.addEventListener("pointermove", (event) => {
  if (game.menuOpen || game.consoleOpen || game.victory || input.touch || event.pointerType === "touch") return;
  pointerPos(event);
  if (!musicDrag) return;
  const amount = volumeFromPointer(event);
  if (amount != null) sfx.setMusicVolume(amount);
});
function pointerOnCanvas(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top, h: rect.height };
}

function hitBox(point, box) {
  return point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h;
}

let musicDrag = false;

function overMusicButton(event) {
  const point = pointerOnCanvas(event);
  return hitBox(point, musicButtonRect(point.h));
}

function volumeFromPointer(event) {
  const point = pointerOnCanvas(event);
  const box = musicVolumeRect(point.h);
  if (!hitBox(point, box) && !musicDrag) return null;
  return Math.max(0, Math.min(1, (point.x - box.x) / box.w));
}

// mousedown also fires when the attack button is already held.
canvas.addEventListener("mousedown", event => {
  if(event.button !== 2 || !["play","hub"].includes(game.phaseName) || !game.player ||
     game.menuOpen || game.consoleOpen || game.chatOpen || game.victory || input.touch ||
     (game.chase && game.player.monster)) return;
  event.preventDefault();
  pointerPos(event);
  if(available.includes(game.player.look.key)&&game.player.hero&&!game.chase)input.mouse.pullTap=true;
  else input.mouse.hookTap = true;
});
// Mouse 5 remains an alternate hook binding.
for(const type of ["mousedown","mouseup","auxclick"]){
  window.addEventListener(type,event=>{
    if(event.button!==4 || !["play","hub"].includes(game.phaseName))return;
    event.preventDefault();
    if(type==="mousedown")input.mouse.hookTap=true;
  },true);
}
window.addEventListener("pointerdown", (event) => {
  if (game.menuOpen || game.consoleOpen || game.victory || input.touch || event.pointerType === "touch") return;
  pointerPos(event);
  if(game.chase&&game.player?.monster&&event.target===canvas&&(event.button===0||event.button===2)){
    if(game.chatOpen)return;
    if(event.button===2||(!overMusicButton(event)&&volumeFromPointer(event)==null)){
      event.preventDefault();
      game.net?.send({t:event.button===0?"bite":"slam"});
      sfx.unlock();
      return;
    }
  }
  if(event.button===0 && event.target===canvas && game.phaseName==="hub" && !game.invite && game.player){
    const pos=game.screenToWorld(event.clientX,event.clientY);
    const pad=nearbyMap(game.player);
    if(pad && overGate(pos,pad)){
      game.chooseMode(pad.id);
      return;
    }
  }
  if(event.button===0&&game.player?.wall)game.setWall(false);
  if (event.button === 0 && game.phase !== "title") {
    const amount = volumeFromPointer(event);
    if (amount != null) {
      musicDrag = true;
      sfx.setMusicVolume(amount);
      sfx.unlock();
      return;
    }
    if (overMusicButton(event)) {
      sfx.toggleMusic();
      sfx.unlock();
      return;
    }
  }
  if (event.button === 0) input.mouse.down = input.mouse.shotTap = true;
  sfx.unlock();
});
window.addEventListener("pointerup", (event) => {
  if (game.menuOpen || game.consoleOpen || game.victory || input.touch || event.pointerType === "touch") return;
  musicDrag = false;
  if (event.button === 0) input.mouse.down = false;
  if (event.button === 2) input.mouse.right = false;
});
window.addEventListener("blur", () => input.clear());
function placeChat() {
  if (chatForm.classList.contains("hidden")) return;
  if (input.touch) {
    chatForm.style.bottom = "auto";
    return;
  }
  const boxH = game.shareLink ? 46 : 30;
  let anchor = window.innerHeight - 192;
  if (game.roomCode) anchor = Math.min(anchor, window.innerHeight - 166 - boxH);
  chatForm.style.bottom = `${window.innerHeight - (anchor - 8)}px`;
}

let chatArmed = false;

function openChat() {
  if (game.phase !== "play" || game.chatOpen) return;
  chatForm.classList.remove("hidden");
  chatInput.value = "";
  input.clear();
  game.chatOpen = true;
  chatArmed = !input.touch;
  placeChat();
  chatInput.focus();
}

function closeChat() {
  if (chatForm.classList.contains("hidden")) return;
  chatForm.classList.add("hidden");
  game.chatOpen = false;
  canvas.focus();
}

window.addEventListener("keydown", (event) => {
  if (modes.open || records.open || !lobby.classList.contains("hidden")) return;
  if (game.victory) {
    if (event.code === "Enter" && !event.repeat) {
      event.preventDefault();
      advanceResult();
    }
    return;
  }
  if (event.code.startsWith("Control") || event.code.startsWith("Shift")) event.preventDefault();
  const typing = event.target && (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA");
  if (typing) return;
  if(event.code==="KeyL"&&game.port&&!game.chatOpen&&!game.consoleOpen&&!event.repeat){
    game.net.send({t:"leave_harbor"});return;
  }
  if(event.code==="Tab" && game.phaseName==="hub" && !game.invite && !game.menuOpen && !game.consoleOpen){
    event.preventDefault();
    if(!event.repeat)openRecords(false);
    return;
  }
  if(event.code==="KeyE" && !event.repeat && game.phaseName==="hub" && game.player &&
     !game.menuOpen && !game.invite && !game.consoleOpen && !game.chatOpen && nearbyMap(game.player)){
    event.preventDefault();
    game.tryUse(game.player);
    return;
  }
  if(event.code==="ShiftLeft"||event.code==="ShiftRight"){
    if(!event.repeat)game.setWall(true);
    return;
  }
  if (event.code === "Enter" && game.phase === "play") {
    event.preventDefault();
    openChat();
    return;
  }
  if(["KeyF","KeyQ","KeyE","KeyR","Digit1","Digit2","Digit3","Space"].includes(event.code)&&!event.repeat){
    input.buffer??=new Set();input.buffer.add(event.code);
  }
  if (event.code === "KeyW" || event.code === "KeyA" || event.code === "KeyS" || event.code === "KeyD" || event.code === "Space" || event.code === "KeyQ" || event.code === "KeyE" || event.code === "Tab" || event.code.startsWith("Digit")) {
    event.preventDefault();
  }
  input.keys.add(event.code);
});
window.addEventListener("keyup", (event) => {
  input.keys.delete(event.code);
});
chatForm.querySelector("button").addEventListener("pointerdown",e => e.preventDefault());
chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (chatArmed) return;
  const text = chatInput.value;
  closeChat();
  game.say(text);
});
chatInput.addEventListener("keyup", (event) => {
  if (event.code === "Enter") chatArmed = false;
});
chatInput.addEventListener("keydown", (event) => {
  if (event.code === "Escape") {
    event.preventDefault();
    chatArmed = false;
    closeChat();
  }
});
chatInput.addEventListener("blur", e => {
  if (!chatForm.contains(e.relatedTarget)) closeChat();
});
canvas.addEventListener("contextmenu", (event) => event.preventDefault());
window.addEventListener("resize", () => game.resize());

function setStatus(text, ok) {
  statusEl.textContent = text;
  statusEl.classList.toggle("ok", !!ok);
}

function setBusy(busy) {
  connecting = busy;
  roster.inert = busy;
  backName.disabled = busy;
  document.querySelector("#details").disabled=busy;
  const play = document.getElementById("play");
  if (play) play.disabled = busy;
}

function enterMatch() {
  lobby.classList.add("hidden");
  canvas.style.cursor = "none";
  if (document.activeElement) document.activeElement.blur();
  canvas.focus();
}

async function enterDeck(){
  if(changing){
    game.net.send({t:"outfit",special:"hand",look:selected.key});
    Object.assign(game.player,{active:0,gold:false});
    finishChange();
    return;
  }
  game.calm=calmInput.checked;
  setBusy(true);
  setStatus("Connecting...");
  try {
    await loadSaloon();
    await connectGame(game,{special:"hand",look:selected.key});
    setStatus("");
    enterMatch();
  } catch(err){
    setStatus(err.message || "Could not connect");
    setBusy(false);
  }
}

const picker = document.getElementById("picker");
const roster = document.getElementById("roster");
const backName = document.getElementById("back-name");
const guide = document.querySelector("#guide");
// Each illustration includes the selected hero and its four neighbours.
const pirates=["jarl","jet","astra","echo","tick","wick",
               "rook","hex","riptide","pearl","brine","dredge"];
const art=document.querySelector("#crew-art");
const ability=document.querySelector("#details");
const wrap=i=>pirates[(i+pirates.length)%pirates.length];
const rotation=pirates.filter(key=>available.includes(key));
const paused=pirates.filter(key=>!available.includes(key));
const asset=key=>"img/crew/"+LOOKS[key].name.toLowerCase()+".webp";
let selected=LOOKS[available[0]];
let requested=selected.key;
const cards=[15.2,29.6,43.45,57.4,71.75].map((left,i)=>{
  const tile=document.createElement("button");
  tile.style.setProperty("--card-x",left+"cqw");
  tile.setAttribute("aria-pressed",i===2);
  tile.onclick=()=>browse(tile.dataset.look);
  roster.insertBefore(tile,document.querySelector("#next-pirate"));
  return tile;
});

// Commit the artwork, click targets and playable character together.
let pendingArt;
function browse(key){
  pendingArt=loadPirate(key);
}
async function loadPirate(key){
  if(!available.includes(key))return;
  requested=key;
  if(key===selected.key)return;
  const next=new Image();
  next.src=asset(key);
  try{await next.decode()}
  catch{
    if(requested===key){
      requested=selected.key;
      setStatus("Could not load pirate. Please try again.");
    }
    return;
  }
  if(key!==requested||picker.inert||roster.inert||picker.hidden)return;
  setStatus("");
  selectLook(LOOKS[key]);
}
function step(delta){
  browse(rotation[(rotation.indexOf(requested)+delta+rotation.length)%rotation.length]);
}

function selectLook(look) {
  selected = look;
  guide.style.setProperty("--shot",look.body);
  guide.querySelector("h2").textContent=look.name;
  requested=look.key;
  const index=rotation.indexOf(look.key);
  const at=delta=>rotation[(index+delta+rotation.length)%rotation.length];
  const rowKeys=[paused[2*index],at(-1),look.key,at(1),paused[2*index+1]];
  art.src=asset(look.key);
  lobby.style.setProperty("--crew",'url("'+art.src+'")');
  picker.dataset.hero=look.key;
  cards.forEach((card,i)=>{
    // Each screen contains the full row. Sample the same column from the
    // illustration where this pirate naturally occupies it.
    const key=rowKeys[i]??wrap(pirates.indexOf(look.key)+i-2);
    const sheet=wrap(pirates.indexOf(key)+2-i);
    card.style.setProperty("--crew",'url("'+new URL(asset(sheet),document.baseURI).href+'")');
    card.dataset.look=key;
    card.disabled=!available.includes(key);
    card.setAttribute("aria-label",LOOKS[key].name+(card.disabled?" (locked)":""));
  });
  for(const delta of [-1,1]){
    const neighbour=new Image();
    neighbour.fetchPriority="low";
    neighbour.src=asset(at(delta));
  }
  const kit=kits[look.key],summary=document.querySelector("#hero-guide");
  const [name,detail,,,cooldown]=kit.skills[1];
  ability.setAttribute("aria-label",look.name+" - "+name+" "+cooldown+"s - "+detail);
  const correction={jet:"Sprint at high speed for 1 second.",tick:"Rewind yourself 3 seconds in time."}[look.key];
  ability.replaceChildren();
  if(correction){
    const text=document.createElement("span");
    text.textContent=correction;
    ability.append(text);
  }
  const entries=kit.primary?[
    ["Passive",[kit.passive,kit.trait,0,0,0,"curse"]],
    ["M1",kit.primary],["M2",kit.secondary],
    ...kit.skills.map((skill,i)=>["QER"[i],skill]),
    ["Space",["Dash","Dodge in your movement direction. Shift grapples to cover.",0,0,0,"dash"]]
  ]:[["E",kit.skills[1]]];
  summary.replaceChildren(...entries.map(([key,[spell,description,,,cd,symbol]])=>{
    const row=document.createElement("div"),title=document.createElement("strong"),body=document.createElement("span");
    title.textContent=key+"   "+spell+(cd?"  ·  "+cd+"s":"");
    body.textContent=description;
    const glyph=document.createElement("canvas");
    glyph.width=glyph.height=26;
    const pen=glyph.getContext("2d");
    pen.strokeStyle=kit.color;
    pen.lineWidth=2;
    pen.stroke(new Path2D(icons[symbol]));
    row.append(glyph,title,body);
    return row;
  }));
}

selectLook(selected);
document.querySelector("#prev-pirate").onclick=()=>step(-1);
document.querySelector("#next-pirate").onclick=()=>step(1);
picker.onkeydown=event=>{
  if(roster.inert)return;
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[event.key];
  if(delta){
    event.preventDefault();
    cards[2].focus({preventScroll:true});
    step(delta);
  }else if(event.key==="Escape")backName.click();
};
let swipe;
roster.onpointerdown=e=>{
  if(e.pointerType==="touch")swipe=e.clientX;
};
roster.onpointercancel=()=>{swipe=null};
roster.onpointerup=e=>{
  if(swipe==null)return;
  const dx=e.clientX-swipe;
  swipe=null;
  if(Math.abs(dx)<32)return;
  roster.addEventListener("click",cancel,true);
  function cancel(event){event.stopPropagation();clear()}
  function clear(){roster.removeEventListener("click",cancel,true)}
  setTimeout(clear,350);
  step(dx>0?-1:1);
};

const registration=document.querySelector("#registration");
const signup=document.querySelector("#signup");
const remember=document.querySelector("#remember");
const pass=document.querySelector("#pass");
const error=document.querySelector("#error");
const storageKey="dreadwake-username";
let guest=false,accountsEnabled=false;
function restoreName(){
  let saved="";
  try{saved=localStorage.getItem(storageKey)||""}catch{}
  nameInput.value=saved;
  remember.checked=!!saved;
}
remember.onchange=()=>{
  if(!remember.checked)try{localStorage.removeItem(storageKey)}catch{}
};
document.querySelector("#create").onclick=()=>{
  signup.elements.username.value=nameInput.value.trim();
  signup.querySelector("output").textContent="";
  registration.showModal();
};
registration.onclose=()=>signup.reset();
document.querySelector("#details").onclick=()=>guide.showModal();
document.querySelector("#settings").onclick=()=>document.querySelector("#preferences").showModal();
document.querySelector("#quit").onclick=()=>document.querySelector("#exit-game").showModal();
document.querySelector("#confirm-quit").onclick=()=>{
  if(window.opener)window.close();
  else location.replace("about:blank");
};
for(const button of document.querySelectorAll(".sea-menu [data-close]")){
  button.onclick=()=>button.closest("dialog").close();
}

fetch("/storage",{signal:AbortSignal.timeout(6000)}).then(r=>r.json()).catch(()=>null).then(data=>{
  if(data?.heroProtocol!==heroProtocol||data.deckHeight!==DM_H){
    error.textContent=data?versionError:"Server unavailable. Check the connection and reload.";
    return;
  }
  form.inert=false;
  accountsEnabled=!!data.accounts;
  if(accountsEnabled){
    restoreName();
    return;
  }
  for(const el of form.querySelectorAll("#pass,#create,#remember,#login"))el.disabled=true;
  nameInput.required=false;
  nameInput.minLength=0;
  nameInput.placeholder="Guest name (optional)";
  nameInput.autocomplete="off";
  error.textContent="Guest mode · Accounts unavailable";
});

async function signIn(event){
  event.preventDefault();
  if(form.inert)return;
  const create=event.currentTarget===signup;
  const message=create?signup.querySelector("output"):error;
  const asGuest=!accountsEnabled||event.submitter?.id==="guest";
  const user=create?signup.elements.username:nameInput;
  const secret=create?signup.elements.password:pass;
  form.inert=signup.inert=true;
  message.textContent="Connecting…";
  try{
    const name=await authenticate(user.value.trim(),asGuest?"":secret.value,create,asGuest);
    guest=asGuest;
    if(!guest&&remember.checked)try{localStorage.setItem(storageKey,name)}catch{}
    if(create)registration.close();
    pass.value="";
    if(accountsEnabled)error.textContent="";
  }catch(e){message.textContent=e.message;return}
  finally{form.inert=signup.inert=false}
  form.inert=true;
  await shutters(document.body,()=>{
    form.hidden=true;
    form.inert=false;
    picker.hidden=false;
    backName.setAttribute("aria-label",guest?"Back":"Back and sign out");
    picker.inert=true;
    lobby.classList.add("choosing");
  },()=>sfx.openSeal());
  picker.inert=false;
  roster.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
}
registration.oncancel=e=>{if(signup.inert)e.preventDefault()};
form.addEventListener("submit",signIn);
signup.addEventListener("submit",signIn);

const outfit=document.querySelector("#outfit");
let changing=false;
outfit.onpointerdown=e=>e.stopPropagation();
outfit.onclick=()=>{
  changing=true;game.menuOpen=true;
  input.clear();setBusy(false);
  selectLook(game.player.look);
  sfx.menuSound(true);
  backName.setAttribute("aria-label","Back");
  setStatus("");
  lobby.classList.remove("hidden");
  cards[2].focus({preventScroll:true});
};
function finishChange(){
  changing=false;game.menuOpen=false;
  skills.close();input.clear();enterMatch();
}
backName.addEventListener("click",()=>{
  requested=selected.key;
  if(changing){finishChange();return}
  logout();
  restoreName();
  picker.hidden = true;
  lobby.classList.remove("choosing");
  form.hidden = false;
  setStatus("");
  nameInput.focus();
});
const skills=document.querySelector("#skills"),ready=document.querySelector("#ready"),stats=document.querySelector("#stats"),records=document.querySelector("#records");
document.querySelector("#play").onclick=async()=>{
  if(picker.inert)return;
  if(requested!==selected.key){
    const target=requested;
    await pendingArt;
    if(target!==selected.key||picker.inert||picker.hidden||lobby.classList.contains("hidden"))return;
  }
  picker.inert=true;
  try{
    if(changing)await enterDeck();
    else await shutters(document.body,enterDeck,()=>sfx.openSeal());
  }finally{
    picker.inert=false;
  }
};
for(const el of [stats,ready,records]) el.onpointerdown=e=>e.stopPropagation();
const modes=document.getElementById("modes");
const modeNames={harbor:"Dead Man's Harbor",dm:"Deathmatch",hill:"King of the Hill",ctf:"Capture the Flag",monster:"Monster Mode"};
modes.onpointerdown=e=>e.stopPropagation();
modes.querySelector("header button").onclick=()=>modes.close();
modes.onclose=()=>{game.menuOpen=false;input.clear();canvas.focus()};
game.chooseMode=map=>{
  if(modes.open||game.invite||game.phaseName!=="hub")return;
  game.menuOpen=true;
  input.clear();
  modes.showModal();
  modes.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{
    game.net.send({t:"mode",map,mode:b.dataset.mode});
    modes.close();
  });
};
ready.onclick=()=>game.net.send({t:"ready",mode:game.proposal});
let arcade=false;
stats.onclick=()=>openRecords(false);
game.openArcade=()=>openRecords(true);
game.openBoard=()=>openRecords(false);
records.onclose=()=>{game.menuOpen=false;input.clear();canvas.focus()};
function openRecords(atMachine){
  arcade=atMachine;game.menuOpen=true;
  records.querySelector("h2").textContent="Crew records";
  records.querySelectorAll("nav button").forEach((b,i)=>{
    b.setAttribute("aria-pressed",String(Boolean(i)===arcade));
    b.onclick=()=>openRecords(Boolean(i));
  });
  input.clear();refresh=performance.now()+15000;
  records.querySelector("section").textContent="Loading results…";
  if(!records.open)records.showModal();
  if(!accountsEnabled||arcade&&guest){
    records.querySelector("section").textContent=accountsEnabled?"Sign in to track your rivals.":"Records are unavailable in guest-only mode.";
    return;
  }
  game.net.send({t:"stats"});
};
records.querySelector("button").onclick=()=>records.close();
let sort=7;
game.records=data=>{
  if(arcade && guest)return;
  const root=records.querySelector("section");
  root.replaceChildren();
  if(data.error){root.textContent=data.error;return;}
  const {rows,rivals,personal}=data;
  function add(tag,content){
    const el=document.createElement(tag);el.textContent=content;root.append(el);return el;
  }
  if(arcade){
    add("p","Most frequent rivals first. Only ranked encounters against other accounts count.");
    table("Rival history",rivals,[0,1,2,9,3,4,5,6]);
    return;
  }
  if(personal.length){
    const rating=personal[0][5],next=ranks[Math.floor(rating/500)+1];
    const title=add("h3",rankLabel(rating)+" · "+rating+" SR");
    title.style.color=rankOf(rating)[1];
    if(next){
      const progress=add("progress","");progress.max=500;progress.value=rating%500;
      add("small",(500-rating%500)+" SR to "+next[0]);
    }
  }else if(guest)add("h3","Guest · sign in to save points");
  add("p","Two human finishers required. Winners get 30 SR, others get 10 SR. Draws are unranked. K/D counts account duels.");
  function table(title,list,cols,global=false){
    add("h3",title);
    if(!list.length){add("p","No results yet.");return;}
    const table=add("table","");
    function row(dataRow,head=false){
      const tr=table.insertRow();
      for(const i of cols){
        const td=tr.insertCell();td.textContent=dataRow[i];
        if(!head&&i===8)td.style.color=rankOf(dataRow[7])[1];
        if(head&&global&&i>0&&i!==8){
          td.onclick=()=>{sort=i;game.records(data)};td.style.cursor="pointer";
          if(i===sort)td.append(" ↓");
        }
      }
    }
    row(["Name","Matches","Wins","Kills","Deaths","K/D","Win %","SR","Rank","Losses"],true);
    const entries=list.map(([n,g,w,k,d,r=0])=>[n,g,w,k,d,+(k/Math.max(1,d)).toFixed(2),g?Math.round(w*100/g)+"%":"–",r,rankLabel(r),g-w]);
    if(global)entries.sort((a,b)=>(parseFloat(b[sort])||0)-(parseFloat(a[sort])||0));
    entries.forEach(entry=>row(entry));
  }
  if(personal.length)table("Your stats",personal,[0,1,2,3,4,5,6]);
  table("Global top 100",rows,[0,8,7,1,2,3,4,5,6],true);
  if(rivals.length)table("Your duels",rivals,[0,3,4,5]);
};
const continueButton=document.getElementById("continue-game");
function advanceResult(){
  const v=game.victory;
  if(!v||game.time-v.started<1.6)return;
  if(v.progressAt!=null)return game.continueToHub();
  v.progressAt=game.time;
  v.guest=guest;
  continueButton.textContent="Continue";
}
let refresh=0;

// On touch devices create the audio context inside a real user gesture.
if (!input.touch) sfx.unlock();
title.classList.add("hidden");
lobby.classList.remove("hidden");
game.calm = calmInput.checked;
calmInput.addEventListener("change", () => { game.calm = calmInput.checked; });
if (!input.touch) nameInput.focus();

let last = performance.now();
function frame(now) {
  adapt((now-last)/1000);
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const reveal=!!game.victory&&game.time-game.victory.started>=1.6;
  if (victoryActions.hidden === reveal) {
    victoryActions.hidden = !reveal;
    document.body.classList.toggle("victory",!!game.victory);
    if (game.victory) {
      continueButton.textContent="Return to lobby";
      closeChat();
      musicDrag = false;
    }
  }
  const hub=game.phase==="play"&&game.phaseName==="hub"&&!game.victory;
  if(changing&&(!hub||game.invite))finishChange();
  outfit.hidden=!hub||game.chatOpen||!!game.invite||changing||game.consoleOpen;
  stats.hidden=changing||!accountsEnabled||!hub||game.chatOpen||!!game.invite;
  if(modes.open&&(!hub||game.invite))modes.close();
  ready.hidden=!hub||!game.invite;
  if(!ready.hidden){
    if(records.open)records.close();ready.disabled=game.accepted;
    ready.textContent=modeNames[game.proposal]+" · "+(game.accepted?"READY ✓":input.touch?"TAP TO JOIN":"CLICK TO JOIN")+" · "+game.readyCount+"/"+Math.min(4,game.fighters.length)+" · "+Math.ceil(game.invite)+" s";
  }
  if(!hub&&records.open)records.close();
  if(records.open&&accountsEnabled&&!(arcade&&guest)&&now>refresh){refresh=now+15000;game.net.send({t:"stats"})}
  game.update(dt);
  input.mouse.shotTap=input.mouse.pullTap=input.mouse.hookTap=false;
  input.touch?.taps.clear();input.buffer?.clear();
  game.draw();
  placeChat();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
