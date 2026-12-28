import {training} from "./training.js";
import {matchReport} from "./match-report.js";
import {graphics} from "./graphics.js";
import {movement} from "./movement.js";
import {loadScenery} from "./harbor-sprites.js";
import {challenges,isChallenge} from "./challenges.js";
import {loadIslandMap} from "./voyage-loading.js";
import {harborClick,harborKey} from "./harbor-match.js";
import {animateTitle,shutters,still} from "./portraits.js";
import {loadSaloon} from "./grounded.js";
import {installCamera} from "./combat-camera.js";
import {quality} from "./helm.js";
import {rankLabel,rankOf,ranks} from "./ranks.js";
import { installConsole } from "./console.js";
import { installTouch } from "./touch.js";
import { DM_H, nearbyMap, overGate } from "./map.js";
import { Game } from "./game.js";
import { sfx } from "./audio.js";
import { createShowcase } from "./picker.js";
import {socialMenu} from "./social.js";
import { heroProtocol, versionError, authenticate, connectGame, logout } from "./net.js";
import { musicButtonRect, musicVolumeRect, LOOKS } from "./draw.js";

const canvas = document.getElementById("game");
const chatForm = document.getElementById("chat");
const chatInput = document.getElementById("chat-text");
const lobby = document.getElementById("lobby");
canvas.inert=true;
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
    this.mouse.shotTap=this.mouse.secondaryTap=false;
  },
};

const game = new Game(canvas, input);
const preferences=document.getElementById("preferences");
installCamera(game,preferences);
const social=socialMenu(game,canvas);
const builds=training(game);
document.addEventListener("click",event=>{
  const button=event.target.closest("button");
  if(button && !button.matches("[data-pirate], [data-mode]") && button.closest("#lobby,dialog,#ready,#outfit,#stats"))sfx.menuSound();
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
const meter=graphics(game);
const adapt=quality(game,document.getElementById("quality"));
installConsole(game, input, closeChat);
game.closeChat = closeChat;

function pointerPos(event) {
  const rect = canvas.getBoundingClientRect();
  input.mouse.cssX=(event.clientX-rect.left)*game.cssW/rect.width;
  input.mouse.cssY=(event.clientY-rect.top)*game.cssH/rect.height;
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

// A secondary click must also work while the primary button is held.
canvas.addEventListener("mousedown",event=>{
  if(event.button!==2||input.touch||game.menuOpen||game.chatOpen||game.consoleOpen||
     game.victory||game.player?.monster||!["hub","play"].includes(game.phaseName))return;
  pointerPos(event);
  input.mouse.secondaryTap=true;
  input.mouse.secondaryPoint=game.screenToWorld(input.mouse.cssX,input.mouse.cssY);
});
window.addEventListener("pointerdown",event=>{
  if(event.button!==0||event.target!==canvas||!game.port)return;
  pointerPos(event);
  if(harborClick(game,input.mouse.cssX,input.mouse.cssY)){
    event.preventDefault();event.stopImmediatePropagation();
  }
},true);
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
    const pos=game.screenToWorld(input.mouse.cssX,input.mouse.cssY);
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
  if(event.button===0 && event.target===canvas && !game.chatOpen){
    input.mouse.down=input.mouse.shotTap=true;
    input.mouse.targetPoint=game.screenToWorld(input.mouse.cssX,input.mouse.cssY);
  }
  sfx.unlock();
});
// Mouseup fires for individual buttons even during a two-button chord.
window.addEventListener("mouseup",event=>{
  if(event.button===0)input.mouse.down=false;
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
  if(preferences.open)return;
  if(event.code==="F7"&&!event.repeat&&!game.menuOpen&&!game.consoleOpen&&!game.chatOpen&&!game.victory){
    event.preventDefault();
    game.menuOpen=true;
    input.clear();
    preferences.addEventListener("close",()=>{
      game.menuOpen=false;input.clear();canvas.focus();
    },{once:true});
    preferences.showModal();
    return;
  }
  if(social.key(event))return;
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
  if(builds.key(event)){event.preventDefault();return}
  if(event.code==="KeyL"&&game.port&&!game.chatOpen&&!game.consoleOpen&&!event.repeat){
    game.net.send({t:"leave_harbor"});return;
  }
  if(game.port&&event.repeat&&["KeyQ","KeyE","KeyR","KeyF"].includes(event.code))return;
  if(game.port&&!game.chatOpen&&!game.consoleOpen&&!event.repeat&&harborKey(game,event.code)){
    event.preventDefault();return;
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
  if (event.code === "Enter" && game.phase === "play") {
    event.preventDefault();
    openChat();
    return;
  }
  if(["KeyF","KeyQ","KeyE","KeyR","ShiftLeft","ShiftRight","Space","Digit1","Digit2","Digit3","Numpad1","Numpad2","Numpad3"].includes(event.code)&&!event.repeat){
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
  backName.disabled = busy;
  document.querySelector("#details").disabled=busy;
  const play = document.getElementById("play");
  if (play) play.disabled = busy;
}

function enterMatch() {
  lobby.classList.add("hidden");
  canvas.inert=false;
  canvas.style.cursor = "none";
  if (document.activeElement) document.activeElement.blur();
  canvas.focus();
}

async function enterDeck(){
  if(changing){
    try{await showcase.prepareCrew()}
    catch(err){setStatus(err.message||"Could not load fighter");return}
    game.net.send({t:"outfit",special:"hand",look:selected.key});
    Object.assign(game.player,{active:0,gold:false});
    setStatus("");
    finishChange();
    return;
  }
  game.calm=calmInput.checked;
  setBusy(true);
  setStatus("Connecting…",true);
  try {
    const [ready]=await Promise.all([game.prepareWorld(),loadSaloon(),showcase.prepareCrew()]);
    if(!ready)throw Error("Could not load the WebGL2 world. Please reload the game.");
    await connectGame(game,{special:"hand",look:selected.key});
    setStatus("");
    enterMatch();
  } catch(err){
    setStatus(err.message || "Could not connect");
    setBusy(false);
  }
}

const picker = document.getElementById("picker");
const backName = document.getElementById("back-name");
const guide = document.querySelector("#guide");
let selected=LOOKS.jarl;
const choices=picker.querySelectorAll("[data-pirate]");
for(const button of choices)button.onclick=()=>{
  if(connecting)return;
  sfx.fighterSelect();
  selectLook(LOOKS[button.dataset.pirate]);
  showcase.warmSelected();
};
const showcase=createShowcase(picker,lobby,calmInput,guide);
game.prepareRoster=keys=>showcase.prepareRoster(keys);
function selectLook(look) {
  selected=look;
  for(const button of choices)button.setAttribute("aria-pressed",button.dataset.pirate===look.key);
  showcase.select(look);
}

document.querySelector("#abilities").onclick=()=>guide.showModal();
document.querySelector("#fighter-settings").onclick=()=>document.querySelector("#preferences").showModal();
picker.onkeydown=event=>{
  if(picker.querySelector("dialog[open]")||event.repeat)return;
  const id={Escape:"back-name",F1:"abilities",KeyI:"info"}[event.code];
  if(id){event.preventDefault();document.getElementById(id).click()}
};

const registration=document.querySelector("#registration");
const signup=document.querySelector("#signup");
const remember=document.querySelector("#remember");
const pass=document.querySelector("#pass");
const error=document.querySelector("#error");
const storageKey="dreadwake-username";
let guest=false,accountsEnabled=false,arrival;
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

fetch("/storage",{priority:"high",signal:AbortSignal.timeout(15000)}).then(r=>r.json()).catch(()=>null).then(data=>{
  if(data?.heroProtocol!==heroProtocol||data.deckHeight!==DM_H){
    error.textContent=data?versionError:"Server unavailable. Check the connection and reload.";
    return;
  }
  error.textContent="";
  form.inert=false;
  // Start after the login controls have painted. Lock In reuses this promise.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(!document.hidden)game.prepareWorld();
  }));
  accountsEnabled=!!data.accounts;
  if(accountsEnabled){
    restoreName();
    return;
  }
  form.classList.add("guest-only");
  // Leave Guest as the first submit button so Enter works without accounts.
  for(const el of form.querySelectorAll("#pass-label,#pass,#create,#save-name,#login"))el.remove();
  document.querySelector("#user-label").textContent="Guest name (optional)";
  nameInput.placeholder="Guest name (optional)";
  nameInput.required=false;
  nameInput.minLength=0;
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
    error.textContent=accountsEnabled?"":"Guest mode · Accounts unavailable";
  }catch(e){message.textContent=e.message;return}
  finally{form.inert=signup.inert=false}
  form.inert=true;
  picker.hidden=false;
  selectLook(selected);
  const gate=new Image();
  gate.src="img/entry/tide-gate.png";
  gate.decode().catch(()=>{});
  backName.setAttribute("aria-label",guest?"Back":"Back and sign out");
  lobby.classList.add("choosing");
  // Only the presentation fades. Input is live as soon as the server accepts us.
  const hideForm=()=>{if(!picker.hidden){form.hidden=true;form.inert=false}};
  if(still.matches||calmInput.checked)hideForm();
  else{
    arrival=picker.animate([{opacity:0},{opacity:1}],{duration:320,easing:"ease-out"});
    arrival.onfinish=hideForm;
  }
  document.querySelector("#play").focus({preventScroll:true});
}
registration.oncancel=e=>{if(signup.inert)e.preventDefault()};
form.addEventListener("submit",signIn);
signup.addEventListener("submit",signIn);

const outfit=document.querySelector("#outfit");
let changing=false;
outfit.onpointerdown=e=>e.stopPropagation();
outfit.onclick=()=>{
  changing=true;game.menuOpen=true;canvas.inert=true;
  input.clear();setBusy(false);
  selectLook(selected);
  backName.setAttribute("aria-label","Back");
  setStatus("");
  lobby.classList.remove("hidden");
  document.querySelector("#play").focus({preventScroll:true});
};
function finishChange(){
  changing=false;game.menuOpen=false;
  guide.close();skills.close();input.clear();enterMatch();
}
backName.addEventListener("click",()=>{
  if(changing){finishChange();return}
  logout();
  arrival?.cancel();
  form.inert=false;
  if(accountsEnabled)restoreName();
  picker.hidden = true;
  lobby.classList.remove("choosing");
  form.hidden = false;
  setStatus("");
  nameInput.focus();
});
const skills=document.querySelector("#skills"),ready=document.querySelector("#ready"),stats=document.querySelector("#stats"),records=document.querySelector("#records");
document.querySelector("#play").onclick=async()=>{
  if(picker.inert)return;
  picker.inert=true;
  setStatus("Loading lobby...",true);
  showcase.warmSelected();
  try{
    if(calmInput.checked)await enterDeck();
    else await shutters(document.body,enterDeck);
  }finally{
    picker.inert=false;
  }
};
for(const el of [stats,ready,records]) el.onpointerdown=e=>e.stopPropagation();
const modes=document.getElementById("modes");
const modeNames={deck:"Deathmatch",trial:"The Demon’s Trial",harbor:"Campaign",...challenges};
modes.onpointerdown=e=>e.stopPropagation();
const modeCards=modes.querySelectorAll("[data-mode]");
for(const card of modeCards){
  card.onpointerenter=event=>{if(event.pointerType==="mouse")sfx.fighterHover()};
  card.onfocus=()=>{if(card.matches(":focus-visible"))sfx.fighterHover()};
}
modes.querySelector("header button").onclick=()=>modes.close();
modes.onclose=()=>{game.menuOpen=false;input.clear();canvas.focus()};
game.chooseMode=map=>{
  if(modes.open||game.invite||game.phaseName!=="hub")return;
  game.menuOpen=true;
  input.clear();
  modes.showModal();
  modeCards.forEach(b=>b.onclick=()=>{
    sfx.fighterSelect();
    if(b.dataset.mode==="trial")game.prepareTrial?.().catch(error=>console.warn("Trial preload",error));
    if(isChallenge(b.dataset.mode)){loadIslandMap(b.dataset.mode);loadScenery();game.prepareForest?.()}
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
const report=document.getElementById("match-report");
let reportView,reportedRating;
function advanceResult(){
  const v=game.victory;
  if(v?.report)return game.continueToHub();
  if(!v||game.time-v.started<1.6)return;
  if(v.progressAt!=null)return game.continueToHub();
  v.progressAt=game.time;
  v.guest=guest;
  continueButton.textContent="Continue";
}
let refresh=0;

// On touch devices create the audio context inside a real user gesture.
if (!input.touch) sfx.unlock();
lobby.classList.remove("hidden");
game.calm = calmInput.checked;
calmInput.addEventListener("change", () => { game.calm = calmInput.checked; });
if (!input.touch) nameInput.focus();

let last = performance.now();
function frame(now) {
  adapt((now-last)/1000);
  const dt = Math.max(0,Math.min(movement.frameLimit,(now-last)/1000));
  last = now;
  const v=game.victory;
  const reveal=!!v&&(v.report||game.time-v.started>=1.6);
  if(v?.report&&(v!==reportView||v.rating!==reportedRating)){
    matchReport(report,v,game.netId,guest);
    reportView=v;reportedRating=v.rating;
  }
  if(reportView&&!v?.report){
    report.replaceChildren();
    reportView=reportedRating=null;
  }
  if (victoryActions.hidden === reveal) {
    victoryActions.classList.toggle("report-view",!!v?.report);
    victoryActions.classList.toggle("calm",game.calm);
    victoryActions.hidden = !reveal;
    if(v?.report)victoryActions.scrollTop=0;
    document.body.classList.toggle("victory",!!game.victory);
    if (game.victory) {
      continueButton.textContent="Return to lobby";
      closeChat();
      musicDrag = false;
    }
  }
  const hub=game.phase==="play"&&game.phaseName==="hub"&&!game.victory;
  social.update(hub&&!changing&&!game.chatOpen&&!game.consoleOpen&&!game.invite);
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
  input.mouse.shotTap=input.mouse.secondaryTap=false;
  input.touch?.taps.clear();input.buffer?.clear();
  // Don't paint the legacy title or a second set of captains under the menu.
  if(game.phase!=="title"&&!changing)game.draw();
  builds.update();
  meter(now);
  placeChat();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
