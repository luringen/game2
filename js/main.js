import {loadSaloon} from "./grounded.js";
import {kits} from "./heroes.js";
import {portraitSources} from "./crew.js";
import {quality} from "./helm.js";
import {rankLabel,rankOf,ranks} from "./ranks.js";
import { installConsole } from "./console.js";
import { installTouch } from "./touch.js";
import { DM_H, nearbyMap } from "./map.js";
import { Game } from "./game.js";
import { sfx } from "./audio.js";
import { icons } from "./hud.js";
import { heroProtocol, versionError, authenticate, connectGame, logout, requestLobbies } from "./net.js";
import { musicButtonRect, musicVolumeRect, LOOKS, drawCharacter } from "./draw.js";

const canvas = document.getElementById("game");
const chatForm = document.getElementById("chat");
const chatInput = document.getElementById("chat-text");
const lobby = document.getElementById("lobby");
const title = document.getElementById("title");
const form = document.getElementById("join");
const nameInput = document.getElementById("name");
const calmInput = document.getElementById("calm");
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
    this.mouse.shotTap=this.mouse.hookTap=false;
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
  input.mouse.hookTap = true;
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
    const reset=game.battle?.reset;
    if(reset&&Math.abs(pos.x-reset[0])<=91&&Math.abs(pos.y-reset[1])<=26&&
       Math.hypot(game.player.x-reset[0],game.player.y-reset[1])<245){
      game.net.send({t:"cast",slot:"reset"});return;
    }
    const pad=nearbyMap(game.player);
    if(pad && pos.x>=pad.x && pos.x<=pad.x+pad.w && pos.y>=pad.y && pos.y<=pad.y+pad.h){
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
  if(["KeyQ","KeyE","KeyR","Digit1","Digit2","Digit3","Space"].includes(event.code)&&!event.repeat){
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
  const play = document.getElementById("play");
  if (play) play.disabled = busy;
}

function enterMatch() {
  lobby.classList.add("hidden");
  canvas.style.cursor = "none";
  if (document.activeElement) document.activeElement.blur();
  canvas.focus();
}

const harbor=document.querySelector("#harbor"), roomList=document.querySelector("#room-list");
const roomStatus=harbor.querySelector("output");
const preferredRoom=new URLSearchParams(location.search).get("rum");
let chosenSkill,roomTimer;
function refreshRooms(){
  if(!harbor.open||connecting)return;
  requestLobbies(rows=>{
    if(!harbor.open)return;
    const stale=new Map([...roomList.children].map(b=>[b.dataset.code,b]));
    for(const {code,title,names,status} of rows){
      let button=stale.get(code);
      if(!button){
        button=document.createElement("button");
        button.dataset.code=code;
        button.innerHTML="<strong></strong><span></span><small></small><b></b>";
        button.onclick=()=>goOnline(code);
        roomList.append(button);
      }
      stale.delete(code);
      const [label,count,players,action]=button.children;
      label.textContent=title+(code==="02"?"  /  Moonlit Keep":"  /  Classic")+(code===preferredRoom?" · Invitation":"");
      count.textContent=names.length+"/4";
      players.textContent=names.join(" · ")||"Empty lobby";
      action.textContent=status||"Join ›";
      button.disabled=!!status;
    }
    for(const b of stale.values())b.remove();
  },message=>roomStatus.textContent=message);
}
function chooseLobby(id){
  if(changing){
    game.net.send({t:"outfit",special:id,look:selected.key});
    Object.assign(game.player,{active:0,gold:false});
    finishChange();
    return;
  }
  chosenSkill=id;
  skills.close();
  roomList.replaceChildren();
  roomStatus.textContent="";
  harbor.showModal();
  refreshRooms();
  roomTimer=setInterval(refreshRooms,2500);
}
harbor.oncancel=e=>{if(connecting)e.preventDefault()};
harbor.onclose=()=>{
  clearInterval(roomTimer);

};
document.querySelector("#back-skill").onclick=()=>harbor.close();

async function goOnline(room) {
  if (connecting) return;
  sfx.unlock();
  game.calm = !!(calmInput && calmInput.checked);
  setBusy(true);
  setStatus("Connecting...");
  try {
    harbor.inert=true;
    roomStatus.textContent="Connecting…";
    if(room==="02")await loadSaloon();
    await connectGame(game, { special:chosenSkill,look:selected.key,room });
    setStatus("Welcome aboard.", true);
    harbor.close(); enterMatch();
  } catch (err) {
    harbor.inert=false;
    roomStatus.textContent=err.message;
    setStatus(err.message || "Could not connect");
    setBusy(false);
    refreshRooms();
  }
}

const picker = document.getElementById("picker");
const roster = document.getElementById("roster");
const backName = document.getElementById("back-name");
const spotlight = document.querySelector("#spotlight canvas");
let selected = LOOKS.rook;

function portrait(canvas, look, time) {
  const c = canvas.getContext("2d");
  const size = canvas.width;
  c.clearRect(0,0,size,size);
  c.save();
  c.translate(size/2,size*.64);
  c.scale(size/79,size/79);
  drawCharacter(c,{x:0,y:0,angle:Math.PI/2,look,unarmed:true},time);
  c.restore();
}

function selectLook(look) {
  selected = look;
  picker.querySelector("#spotlight span").textContent=({brine:"Frost Mage · Control",dredge:"Bombardier · Siege",wick:"Gunslinger · Ranged DPS",rook:"Pirate King · Bruiser",hex:"Dark Mage · Control",hex2:"Dark Mage · Control",pearl:"Moonlit Assassin · Mobility"})[look.key]||look.effect.toUpperCase();
  picker.style.setProperty("--shot",look.body);
  picker.querySelector("strong").textContent = look.name;
  for (const tile of roster.children) tile.setAttribute("aria-pressed",tile.dataset.look === look.key);
  const kit=kits[look.key],summary=document.querySelector("#hero-guide");
  summary.replaceChildren();
  for(const [key,name,detail] of [["M1",kit.basic,kit.passive+" · "+kit.trait],...kit.skills.map(([name,detail],i)=>["QER"[i],name,detail])]){
    const row=document.createElement("div"),title=document.createElement("strong"),body=document.createElement("span");
    title.textContent=key+"   "+name;body.textContent=detail;
    if(key==="E"){
      const glyph=document.createElement("canvas");glyph.width=glyph.height=26;
      const pen=glyph.getContext("2d");pen.strokeStyle=kit.color;pen.lineWidth=2;
      pen.stroke(new Path2D(icons[kit.skills[1][5]]));glyph.style.float="right";row.append(glyph);
      title.textContent+=" · "+kit.skills[1][4]+"s";
    }
    row.append(title,body);summary.append(row);
  }
  portrait(spotlight,look,0);
}

function buildRoster() {
  const keys=Object.keys(kits).filter(key=>key!=="hex2");
  keys.splice(keys.indexOf("hex")+1,0,"hex2");
  for (const look of keys.map(key=>LOOKS[key]).sort((a,b)=>Number(b.fleet!=null)-Number(a.fleet!=null))) {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.dataset.look = look.key;
    tile.style.setProperty("--suit",look.body);
    const art = document.createElement("canvas");
    art.width = art.height = 180;
    portrait(art,look,0);
    tile.append(art,look.name);
    tile.addEventListener("click",()=>selectLook(look));
    roster.append(tile);
  }
  selectLook(selected);
  for(const image of portraitSources)if(!image.naturalWidth) image.addEventListener("load",()=>{
    for(const tile of roster.children) portrait(tile.firstChild,LOOKS[tile.dataset.look],0);
  },{once:true});
}

let guest=false,accountsEnabled=false;
form.inert=true;
fetch("/storage",{signal:AbortSignal.timeout(6000)}).then(r=>r.json()).catch(()=>null).then(data=>{
  if(data?.heroProtocol!==heroProtocol||data.deckHeight!==DM_H){
    document.getElementById("error").textContent=data?versionError:"Server unavailable. Check the connection and reload.";
    return;
  }
  form.inert=false;
  accountsEnabled=!!data.accounts;
  if(accountsEnabled){
    document.getElementById("guest").hidden=false;
    form.querySelector(".fine").textContent="2–16 letters, numbers, _ or - · Password: 8 characters minimum";
    return;
  }
  guest=true;
  for(const el of form.querySelectorAll("#pass,#create")){el.disabled=true;el.hidden=true}
  nameInput.required=false;nameInput.minLength=0;nameInput.placeholder="Your name";nameInput.autocomplete="off";
  form.querySelector(".sub").textContent="Guest mode";
  form.querySelector(".fine").textContent="Choose a name for this session. Stats will not be saved.";
  form.querySelector("button").textContent="Choose pirate";backName.textContent="‹ Change name";
  form.querySelector(".auth").classList.add("solo");
});
form.addEventListener("submit", async event => {
  event.preventDefault();
  if(form.inert)return;
  const pass=document.querySelector("#pass"),error=document.querySelector("#error");
  form.inert=true;error.textContent="Connecting…";
  try{
    guest=!accountsEnabled||event.submitter?.id==="guest";
    nameInput.value=await authenticate(nameInput.value.trim(),guest?"":pass.value,event.submitter?.id==="create",guest);
    backName.textContent=guest?"‹ Change name":"‹ Sign out";
    pass.value="";error.textContent="";
  }catch(e){error.textContent=e.message;return}
  finally{form.inert=false}
  nameInput.blur();
  if (!roster.children.length) buildRoster();
  form.hidden = true;
  picker.hidden = false;
  sfx.menuSound(true);
  lobby.classList.add("choosing");
  roster.querySelector('[aria-pressed="true"]').focus();
});
const outfit=document.querySelector("#outfit");
let changing=false;
outfit.onpointerdown=e=>e.stopPropagation();
outfit.onclick=()=>{
  changing=true;game.menuOpen=true;
  input.clear();setBusy(false);
  selectLook(game.player.look);
  sfx.menuSound(true);
  backName.textContent="‹ Cancel";
  setStatus("");
  lobby.classList.remove("hidden");
};
function finishChange(){
  changing=false;game.menuOpen=false;
  skills.close();input.clear();enterMatch();
}
backName.addEventListener("click",()=>{
  if(changing){finishChange();return}
  logout();
  picker.hidden = true;
  lobby.classList.remove("choosing");
  form.hidden = false;
  setStatus("");
  nameInput.focus();
});
const skills=document.querySelector("#skills"),ready=document.querySelector("#ready"),stats=document.querySelector("#stats"),records=document.querySelector("#records");
document.querySelector("#play").onclick=()=>chooseLobby("hand");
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
    ready.textContent=modeNames[game.proposal]+" · "+(game.accepted?"READY ✓":input.touch?"TAP TO JOIN":"CLICK TO JOIN")+" · "+game.readyCount+"/"+game.fighters.length+" · "+Math.ceil(game.invite)+" s";
  }
  if(!hub&&records.open)records.close();
  if(records.open&&accountsEnabled&&!(arcade&&guest)&&now>refresh){refresh=now+15000;game.net.send({t:"stats"})}
  game.update(dt);
  input.mouse.shotTap=input.mouse.hookTap=false;
  input.touch?.taps.clear();input.buffer?.clear();
  game.draw();
  if (!picker.hidden && !lobby.classList.contains("hidden") && !game.calm) {
    portrait(spotlight,selected,now/1000);
  }
  placeChat();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
