import {diagnostics,installDiagnostics} from "./diagnostics.js";
import {training} from "./training.js";
import {editorEntry} from "./model-zones.js";
import {matchReport} from "./match-report.js";
import {graphics} from "./graphics.js";
import {movement} from "./movement.js";
import {challenges,isChallenge} from "./challenges.js";
import {preloadFfaChart} from "./voyage-loading.js";
import {harborClick,harborKey} from "./harbor-match.js";
import {isPotionKey} from "./potion.js";
import {animateTitle,shutters,still} from "./portraits.js";
import {loadSaloon} from "./grounded.js";
import {installCamera} from "./combat-camera.js";
import {quality} from "./helm.js";
import {crewRecords,showProgress} from "./rank-views.js";
import { installConsole } from "./console.js";
import { installTouch } from "./touch.js";
import { DM_H, nearbyMap, overGate } from "./map.js";
import { Game } from "./game.js";
import { sfx } from "./audio.js";
import { createShowcase } from "./picker.js";
import {socialMenu} from "./social.js";
import {portMenu,preparePort,showPortPanel} from "./port.js";
import {preferencesFor,mouseCode} from "./preferences.js";
import {resolveKey} from "./controls.js";
import { heroProtocol, versionError, authenticate, connectGame, logout } from "./net.js";
import { desktopSight, musicButtonRect, musicVolumeRect, LOOKS } from "./draw.js";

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
installDiagnostics();
if(["localhost","127.0.0.1","[::1]"].includes(location.hostname)&&location.hash==="#vfx")
  import("./vfx-lab.js").then(({attachLab})=>attachLab(game));
const preferences=document.getElementById("preferences");
installCamera(game,preferences);
const social=socialMenu(game,canvas);
const builds=training(game);
document.addEventListener("click",event=>{
  const button=event.target.closest("button");
  if(button && !button.matches("[data-pirate], [data-mode]") && button.closest("#lobby,dialog,#ready"))sfx.menuSound();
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
const updateSight=desktopSight(canvas);
const adapt=quality(game,document.getElementById("quality"));
installConsole(game, input, closeChat);
game.closeChat = closeChat;

function pointerPos(event) {
  // #game fills the viewport. Aim uses CSS pixels, independent of the
  // drawing buffer and UI scale. Avoid a layout read on every mouse move.
  input.mouse.cssX=event.clientX;
  input.mouse.cssY=event.clientY;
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
  return hitBox(point, musicButtonRect(point.h,game.uiScale));
}

function volumeFromPointer(event) {
  const point = pointerOnCanvas(event);
  const box = musicVolumeRect(point.h,game.uiScale);
  if (!hitBox(point, box) && !musicDrag) return null;
  return Math.max(0, Math.min(1, (point.x - box.x) / box.w));
}

const actionFor=physical=>resolveKey(game.player?.look.key,physical);
const modelMenu=document.getElementById("model-menu");
modelMenu.onclose=()=>{
  game.menuOpen=false;input.clear();canvas.focus();
};
document.getElementById("model-settings").onclick=()=>matchSettings();
document.getElementById("leave-game").onclick=()=>{
  if(game.port&&isChallenge(game.mode))game.net.send({t:"leave_harbor"});
  modelMenu.close();
};
function matchSettings(){
  game.menuOpen=true;
  input.clear();
  preferences.classList.add("in-match");
  preferences.addEventListener("close",()=>{
    preferences.classList.remove("in-match");
    game.menuOpen=modelMenu.open;input.clear();
    if(!game.menuOpen)canvas.focus();
  },{once:true});
  settings("general");
}
function release(physical){
  const action=actionFor(physical);
  if(action==="Mouse1")input.mouse.down=false;
  if(action==="Mouse2")input.mouse.right=false;
  input.keys.delete(action);
}
function press(code,event){
  if(!code||game.menuOpen||game.consoleOpen||game.chatOpen)return;
  if(code==="Escape"){
    if(event.defaultPrevented||event.repeat||game.invite)return;
    event.preventDefault();
    if(game.phaseName==="hub")port.pause();
    else if(game.phase==="play"&&game.port&&isChallenge(game.mode)){
      document.getElementById("model-menu-title").textContent=challenges[game.mode];
      game.menuOpen=true;input.clear();modelMenu.showModal();
    }
    else if(game.phase==="play")matchSettings();
    return;
  }
  if(code==="Mouse1"||code==="Mouse2"){
    if(event.repeat)return;
    const point=game.screenToWorld(input.mouse.cssX,input.mouse.cssY);
    if(code==="Mouse1"){
      input.mouse.down=input.mouse.shotTap=true;
      input.mouse.targetPoint=point;
    }else if(!game.player?.monster&&["hub","play"].includes(game.phaseName)){
      input.mouse.right=input.mouse.secondaryTap=true;
      input.mouse.secondaryPoint=point;
    }
    return;
  }
  if(game.port&&event.repeat&&(isPotionKey(code)||["KeyQ","KeyE","KeyR","KeyF"].includes(code)))return;
  if(game.port&&!event.repeat&&harborKey(game,code)){event.preventDefault();return}
  if(code==="KeyE"&&!event.repeat&&game.phaseName==="hub"&&game.player&&!game.invite&&nearbyMap(game.player)){
    event.preventDefault();game.tryUse(game.player);return;
  }
  if(["KeyF","KeyQ","KeyE","KeyR","ShiftLeft","Space","Digit1","Digit2","Digit3","Numpad1","Numpad2","Numpad3"].includes(code)&&!event.repeat){
    input.buffer??=new Set();input.buffer.add(code);
  }
  input.keys.add(code);
}
// Mouse events fire for each button even when another is already held.
let consumedClick=false;
canvas.addEventListener("mousedown",event=>{
  if(event.button===0&&consumedClick){consumedClick=false;return}
  if(input.touch||game.victory||game.player?.monster||game.phase==="title")return;
  pointerPos(event);
  press(actionFor(mouseCode(event.button)),event);
});
window.addEventListener("pointerdown",event=>{
  if(event.button===0)consumedClick=false;
  if(game.model?.editor?.down(event)){consumedClick=true;return}
  if(event.button!==0||event.target!==canvas||!game.port)return;
  pointerPos(event);
  if(harborClick(game,input.mouse.cssX,input.mouse.cssY)){
    consumedClick=true;
    event.preventDefault();event.stopImmediatePropagation();
  }
},true);
window.addEventListener("pointerdown", (event) => {
  if (event.target!==canvas||game.menuOpen || game.consoleOpen || game.victory || input.touch || event.pointerType === "touch") return;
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
      consumedClick=true;
      game.chooseMode(pad.id);
      return;
    }
  }
  if(event.button===0&&game.player?.wall)game.setWall(false);
  if (event.button === 0 && game.phase !== "title") {
    const amount = volumeFromPointer(event);
    if (amount != null) {
      consumedClick=true;
      musicDrag = true;
      sfx.setMusicVolume(amount);
      sfx.unlock();
      return;
    }
    if (overMusicButton(event)) {
      consumedClick=true;
      sfx.toggleMusic();
      sfx.unlock();
      return;
    }
  }
  sfx.unlock();
});
// Mouseup fires for individual buttons even during a two-button chord.
window.addEventListener("mouseup",event=>{
  release(mouseCode(event.button));
});
window.addEventListener("pointerup", (event) => {
  if (game.menuOpen || game.consoleOpen || game.victory || input.touch || event.pointerType === "touch") return;
  musicDrag = false;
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
  const channels=document.getElementById("chat-channel"),previous=channels.value;
  channels.replaceChildren(new Option(game.place==="hub"?"Practice Range":"Match","room"));
  if(game.player?.party?.length)channels.add(new Option("Party","party"));
  for(const f of game.fighters){
    if(f!==game.player&&!/^bot\d+$/.test(f.id))channels.add(new Option("To "+f.name,f.id));
  }
  if([...channels.options].some(o=>o.value===previous))channels.value=previous;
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
  if(preferences.open||modelMenu.open||port.open()||game.consoleOpen)return;
  if(event.code==="F7"&&!event.repeat&&!game.menuOpen&&!game.consoleOpen&&!game.chatOpen&&!game.victory){
    event.preventDefault();
    matchSettings();
    return;
  }
  if(game.mode==="model"&&game.model&&!game.chatOpen&&event.code==="F6"){
    event.preventDefault();
    if(!event.repeat)game.model.toggle();
    return;
  }
  if (game.victory) {
    if (event.code === "Enter" && !event.repeat && event.target!==recapButton) {
      event.preventDefault();
      advanceResult();
    }
    return;
  }
  if (event.code.startsWith("Control") || event.code.startsWith("Shift")) event.preventDefault();
  const typing = event.target?.matches?.("input,textarea,select");
  if (typing) return;
  if(builds.key(event)){event.preventDefault();return}
  if(event.code==="KeyL"&&game.port&&!game.chatOpen&&!game.consoleOpen&&!event.repeat){
    game.net.send({t:"leave_harbor"});return;
  }
  if (event.code === "Enter" && game.phase === "play") {
    event.preventDefault();
    openChat();
    return;
  }
  if(event.ctrlKey||event.metaKey||event.altKey)return;
  if(/^(Key|Arrow|Space|Tab|Digit)/.test(event.code))event.preventDefault();
  press(actionFor(event.code),event);
});
window.addEventListener("keyup", (event) => {
  release(event.code);
});
chatForm.querySelector("button").addEventListener("pointerdown",e => e.preventDefault());
chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (chatArmed) return;
  const text = chatInput.value;
  closeChat();
  game.say(text,document.getElementById("chat-channel").value);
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
document.getElementById("chat-channel").onchange=()=>chatInput.focus();
chatForm.addEventListener("focusout", e => {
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
  document.querySelector("#details").inert=busy;
  const play = document.getElementById("play");
  if (play) play.disabled = busy;
}

function enterMatch() {
  lobby.classList.add("hidden");
  canvas.inert=false;
  if (document.activeElement) document.activeElement.blur();
  canvas.focus();
}

// The welcome packet creates a fighter. Its first snapshot supplies the
// actual hero, HP and abilities. Present the complete deck in one swap.
async function firstDeckFrame(){
  const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  const until=performance.now()+1000;
  while(game.phaseName==="hub"&&!game.player?.hero&&performance.now()<until)await nextFrame();
  // Let the game draw with the snapshot, then yield for presentation.
  await nextFrame();
  await nextFrame();
}

async function enterDeck(){
  if(changing){
    try{await showcase.prepareCrew()}
    catch(err){setStatus(err.message||"Could not load fighter");return}
    game.net.send({t:"outfit",special:"hand",look:selected.key,skin:showcase.skin});
    Object.assign(game.player,{active:0,gold:false});
    setStatus("");
    finishChange();
    return;
  }
  game.calm=calmInput.checked;
  setBusy(true);
  setStatus("Connecting…",true);
  try {
    const [ready]=await Promise.all([game.prepareWorld(),saloon,showcase.prepareCrew()]);
    if(!ready)throw Error("Could not load the WebGL2 world. Please reload the game.");
    const net=await connectGame(game,{special:"hand",look:selected.key,skin:showcase.skin});
    if(directModel)game.net.send({t:"mode",mode:"model",direct:true});
    else if(game.phaseName==="hub")await firstDeckFrame();
    if(game.net!==net||game.phase!=="play"){setBusy(false);return}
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
};
const showcase=createShowcase(picker,lobby,calmInput,guide);
const settings=preferencesFor(game,preferences,choices,()=>showcase.refresh());
const port=portMenu(game,social,{
  chooseMatchHero,closeMatchPicker,returnToMenu:()=>port.back(),
  async matched(){
    // Install the stream decoder synchronously before the server's welcome.
    setBusy(true);
    game.calm=calmInput.checked;
    try{
      await connectGame(game,{matched:true});
      enterMatch();
    }catch{location.reload()}
  },
  pick:showPicker,changeHero,settings,looks:LOOKS,selectedHero:()=>selected.key,selectedSkin:()=>showcase.skin,
  records:()=>openRecords(false),
  update:data=>{if(records.open&&(data.rows||data.error)&&!(arcade&&guest))board.update(data)},
  signOut(live){logout();if(live)location.reload();else returnToLogin()},
  lost(){
    if(game.phase!=="title"||connecting)return;
    for(const dialog of document.querySelectorAll("dialog[open]"))dialog.close();
    returnToLogin();error.textContent="Connection lost. Please sign in again.";
  }
});
game.prepareRoster=keys=>showcase.prepareRoster(keys);
function selectLook(look) {
  selected=look;
  for(const button of choices)button.setAttribute("aria-pressed",button.dataset.pirate===look.key);
  showcase.select(look);
}

document.querySelector("#abilities").onclick=()=>guide.showModal();
document.querySelector("#fighter-settings").onclick=()=>settings();
// Clicking the scenery can leave focus on the document instead of a card.
window.addEventListener("keydown",event=>{
  if(picker.hidden||picker.inert||lobby.classList.contains("hidden")||event.repeat||
      event.defaultPrevented||document.querySelector("dialog[open]"))return;
  const id={Escape:"back-name",F1:"abilities",F2:"show-model",KeyI:"abilities"}[event.code];
  if(id){event.preventDefault();document.getElementById(id).click()}
});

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
document.querySelector("#settings").onclick=()=>settings();
document.querySelector("#quit").onclick=()=>document.querySelector("#exit-game").showModal();
document.querySelector("#confirm-quit").onclick=()=>{
  if(window.opener)window.close();
  else location.replace("about:blank");
};
for(const button of document.querySelectorAll(".sea-menu [data-close]")){
  button.onclick=()=>button.closest("dialog").close();
}

const saloon=loadSaloon();
Promise.all([fetch("/storage",{priority:"high",signal:AbortSignal.timeout(15000)}).then(r=>r.json()).catch(()=>null),
  preparePort(game,saloon)]).then(([data])=>{
  if(data?.heroProtocol!==heroProtocol||data.deckHeight!==DM_H){
    error.textContent=data?versionError:"Server unavailable. Check the connection and reload.";
    return;
  }
  error.textContent="";
  form.inert=false;
  accountsEnabled=!!data.accounts;
  if(accountsEnabled){
    restoreName();
    if(editorEntry(location))openEditor();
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
  if(editorEntry(location))openEditor();
});

async function openEditor(){
  form.inert=true;
  error.textContent="Opening local editor…";
  try{
    const name=await authenticate("","",false,true);
    guest=true;
    form.hidden=true;
    port.login(name,true,{skipMenu:true});
    showPicker(true);
    await playSelected();
  }catch(err){
    form.hidden=false;
    error.textContent=err.message;
  }finally{form.inert=false}
}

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
    adapt.profile(!guest&&remember.checked?name:null);
    if(!guest&&remember.checked)try{localStorage.setItem(storageKey,name)}catch{}
    if(create)registration.close();
    pass.value="";
    error.textContent=accountsEnabled?"":"Guest mode · Accounts unavailable";
    form.hidden=true;
    port.login(name,guest);
  }catch(e){message.textContent=e.message;return}
  finally{form.inert=signup.inert=false}
}
let directModel=false,pickOnly=false,matchPick=null;
function chooseMatchHero(seconds,submit){
  if(matchPick)return;
  const badge=document.getElementById("match-pick");
  const clock=badge.querySelector("time"),deadline=performance.now()+seconds*1000;
  if(game.phase==="play")selected=LOOKS[game.player.look.key];
  input.clear();game.menuOpen=true;canvas.inert=true;
  setBusy(false);setStatus("");
  lobby.classList.remove("hidden");
  badge.hidden=false;
  backName.hidden=true;
  picker.classList.add("matched");
  matchPick={submit,locked:false};
  showPicker("ffa");
  function tick(){
    const remaining=Math.max(0,deadline-performance.now());
    const value="0:"+String(Math.ceil(remaining/1000)).padStart(2,"0");
    if(clock.textContent!==value)clock.textContent=value;
    if(remaining<900)lockHero();
  }
  matchPick.timer=setInterval(tick,200);
  tick();
}
function lockHero(){
  if(!matchPick||matchPick.locked)return;
  matchPick.locked=true;
  matchPick.submit(selected.key,showcase.skin);
  document.getElementById("pirate-choice").inert=true;
  const play=document.getElementById("play");
  play.disabled=true;play.textContent="Locked in";
  play.setAttribute("aria-label",selected.name+" locked in");
  setStatus("Waiting for the other players…",true);
  showcase.warmSelected();
}
function closeMatchPicker(){
  if(!matchPick)return false;
  clearInterval(matchPick.timer);matchPick=null;
  document.getElementById("match-pick").hidden=true;
  document.getElementById("pirate-choice").inert=false;
  picker.classList.remove("matched");
  backName.hidden=false;
  setBusy(false);setStatus("");
  game.menuOpen=false;input.clear();enterMatch();
  return true;
}
function showPicker(model=false){
  directModel=model===true;
  pickOnly=model==="choose";
  document.querySelector("#play").textContent=matchPick?"Lock in":pickOnly?"Select hero":directModel?"Model Map":"Practice Range";
  picker.hidden=false;
  selectLook(selected);
  backName.setAttribute("aria-label","Back to main menu");
  lobby.classList.add("choosing");
  if(!still.matches&&!calmInput.checked){
    arrival=picker.animate([{opacity:0},{opacity:1}],{duration:320,easing:"ease-out"});
  }
  document.querySelector("#play").focus({preventScroll:true});
}
registration.oncancel=e=>{if(signup.inert)e.preventDefault()};
form.addEventListener("submit",signIn);
signup.addEventListener("submit",signIn);

let changing=false;
function changeHero(){
  changing=true;game.menuOpen=true;canvas.inert=true;
  input.clear();setBusy(false);
  document.querySelector("#play").textContent="Change hero";
  selected=LOOKS[game.player.look.key];
  selectLook(selected);
  backName.setAttribute("aria-label","Back");
  setStatus("");
  lobby.classList.remove("hidden");
  document.querySelector("#play").focus({preventScroll:true});
}
function finishChange(){
  changing=false;game.menuOpen=false;
  guide.close();skills.close();input.clear();enterMatch();
}
game.onLobbyLeft=()=>{
  game.leaveNet(true);
  game.player?.stopBeam?.();
  Object.assign(game,{phase:"title",phaseName:"",player:null,fighters:[],battle:null,invite:null});
  lobby.classList.remove("hidden","choosing");
  picker.hidden=true;
  setBusy(false);
  port.left();
  canvas.inert=true;
};
backName.addEventListener("click",()=>{
  if(matchPick)return;
  if(changing){finishChange();return}
  arrival?.cancel();
  picker.hidden=true;
  lobby.classList.remove("choosing");
  port.back();
});
function returnToLogin(){
  arrival?.cancel();
  adapt.profile();
  form.inert=false;
  if(accountsEnabled)restoreName();
  picker.hidden = true;
  lobby.classList.remove("choosing");
  form.hidden = false;
  setStatus("");
  nameInput.focus();
}
const skills=document.querySelector("#skills"),ready=document.querySelector("#ready"),records=document.querySelector("#records");
async function playSelected(){
  if(picker.inert)return;
  if(matchPick){lockHero();return}
  if(pickOnly&&!changing){
    pickOnly=false;
    backName.click();
    return;
  }
  picker.inert=true;
  setStatus("Loading game…",true);
  showcase.warmSelected();
  // Start the same cached world job while the shutters are closing.
  // enterDeck still awaits it before sending the join.
  if(!changing)game.prepareWorld();
  try{
    if(calmInput.checked)await enterDeck();
    else await shutters(document.body,enterDeck);
  }finally{
    picker.inert=false;
  }
}
document.querySelector("#play").onclick=playSelected;
for(const el of [ready,records]) el.onpointerdown=e=>e.stopPropagation();
const modes=document.getElementById("modes");
const modeNames={deck:"Deathmatch",trial:"The Demon’s Trial",harbor:"Campaign",...challenges};
modes.onpointerdown=e=>e.stopPropagation();
const modeCards=modes.querySelectorAll("[data-mode]:enabled");
for(const card of modeCards){
  card.onpointerenter=event=>{if(event.pointerType==="mouse")sfx.fighterHover()};
  card.onfocus=()=>{if(card.matches(":focus-visible"))sfx.fighterHover()};
}
modes.querySelector("header button").onclick=()=>modes.close();
modes.onclose=()=>{game.menuOpen=false;input.clear();canvas.focus()};
game.chooseMode=map=>{
  if(modes.open||game.invite||game.phaseName!=="hub")return;
  preloadFfaChart();
  game.menuOpen=true;
  input.clear();
  modes.showModal();
  modeCards.forEach(b=>b.onclick=()=>{
    sfx.fighterSelect();
    if(b.dataset.mode==="trial")game.prepareTrial?.().catch(error=>console.warn("Trial preload",error));
    if(b.dataset.mode==="hero")game.net.send({t:"search",mode:"hero"});
    else game.net.send({t:"mode",map,mode:b.dataset.mode,direct:b.dataset.mode==="model"});
    modes.close();
  });
};
ready.onclick=()=>game.net.send({t:"ready",mode:game.proposal});
let arcade=false;
game.openArcade=()=>openRecords(true);
game.openBoard=()=>openRecords(false);
records.onclose=()=>{game.menuOpen=port.live();input.clear();if(!port.open())canvas.focus()};
const board=crewRecords(records);
records.querySelector(".dismiss").onclick=()=>records.close();
records.querySelectorAll("nav button").forEach((b,i)=>b.onclick=()=>openRecords(i===1));
function openRecords(atMachine){
  arcade=atMachine;
  game.menuOpen=game.phase==="play";
  input.clear();
  refresh=performance.now()+15000;
  board.open(arcade,guest,accountsEnabled);
  if(!records.open)showPortPanel(records);
  if(accountsEnabled&&!(arcade&&guest)){
    if(game.phase==="title")port.records();
    else game.net.send({t:"stats"});
  }
}
game.records=data=>{
  if(port.live())port.update(data);
  if(records.open&&accountsEnabled&&!(arcade&&guest))board.update(data);
};

const continueButton=document.getElementById("continue-game");
const recapButton=document.getElementById("match-recap");
const report=document.getElementById("match-report");
const progression=document.getElementById("rank-result");
let reportView,reportedRating,showingProgress;
function advanceResult(){
  const v=game.victory;
  if(!v||(!v.report&&game.time-v.started<1.6))return;
  if(v.progress){
    if(!progression.hidden)game.continueToHub();
    return;
  }
  v.progress=true;
  sfx.menuSound();
}
recapButton.onclick=()=>{
  if(game.victory)game.victory.progress=false;
  sfx.menuSound();
  continueButton.focus();
};

function updateResults(v){
  const progress=!!v?.progress;
  const changed=v!==reportView||progress!==showingProgress;
  if(!changed&&v?.rating===reportedRating)return;
  if(!v?.report)report.replaceChildren();
  else if(!progress)matchReport(report,v,game.netId,guest);
  if(progress)showProgress(progression,v,game.netId,guest,game.player?.rating,accountsEnabled);
  if(changed){
    report.hidden=progress||!v?.report;
    progression.hidden=recapButton.hidden=!progress;
    continueButton.textContent=progress?"Continue":"Rank Progression";
    victoryActions.classList.toggle("report-view",!!v?.report&&!progress);
    victoryActions.classList.toggle("rank-view",progress);
    victoryActions.classList.toggle("calm",game.calm);
    victoryActions.scrollTop=0;
  }
  reportView=v;
  reportedRating=v?.rating;
  showingProgress=progress;
}
let refresh=0;

// The first pointer/key gesture unlocks audio, including on desktop.
lobby.classList.remove("hidden");
game.calm = calmInput.checked;
calmInput.addEventListener("change", () => { game.calm = calmInput.checked; });
if (!input.touch) nameInput.focus();

let last = performance.now();
function frame(now) {
  const trace=diagnostics.active;
  if(trace)diagnostics.begin(now);
  adapt((now-last)/1000);
  const dt = Math.max(0,Math.min(movement.frameLimit,(now-last)/1000));
  last = now;
  const v=game.victory;
  const reveal=!!v&&(v.report||game.time-v.started>=1.6);
  updateResults(reveal?v:null);
  if (victoryActions.hidden === reveal) {
    victoryActions.hidden = !reveal;
    document.body.classList.toggle("victory",reveal);
    if (reveal) {
      closeChat();
      musicDrag = false;
    }
  }
  const hub=game.phase==="play"&&game.phaseName==="hub"&&!game.victory;
  if(modelMenu.open&&(!game.port||!isChallenge(game.mode)||game.phase!=="play"||game.victory)){
    preferences.close();modelMenu.close();
  }
  port.frame(hub&&!changing&&!game.invite&&!game.chatOpen);
  social.update(hub&&!changing&&!game.chatOpen&&!game.consoleOpen&&!game.invite);
  if(changing&&(!hub||game.invite))finishChange();
  if(modes.open&&(!hub||game.invite))modes.close();
  const hideInvite=!hub||!game.invite;
  if(ready.hidden!==hideInvite)ready.hidden=hideInvite;
  if(!ready.hidden){
    if(records.open)records.close();ready.disabled=game.accepted;
    ready.textContent=modeNames[game.proposal]+" · "+(game.accepted?"READY ✓":input.touch?"TAP TO JOIN":"CLICK TO JOIN")+" · "+game.readyCount+"/"+Math.min(4,game.fighters.length)+" · "+Math.ceil(game.invite)+" s";
  }
  if(!hub&&records.open&&!port.open())records.close();
  if(hub&&records.open&&accountsEnabled&&!(arcade&&guest)&&now>refresh){refresh=now+15000;game.net.send({t:"stats"})}
  const simStart=trace?performance.now():0;
  game.update(dt);
  if(trace)diagnostics.sim=performance.now()-simStart;
  game.nativeSight=updateSight(game);
  input.mouse.shotTap=input.mouse.secondaryTap=false;
  input.touch?.taps.clear();input.buffer?.clear();
  // Don't paint the legacy title or a second set of captains under the menu.
  const drawStart=trace?performance.now():0;
  if(game.phase!=="title"&&!changing)game.draw();
  if(trace)diagnostics.draw=performance.now()-drawStart;
  builds.update();
  meter(now);
  placeChat();
  if(trace)diagnostics.end(game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
