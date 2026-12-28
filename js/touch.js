import {abilities,icons,paintedSkill,skillSheetReady} from "./hud.js";
import {stormMage} from "./combat-rules.js";
import {tempestForms,tempestForm,formCooldown} from "./tempest-forms.js";
const svg=id=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[id]}"/></svg>`;
import { sfx } from "./audio.js";

// Keep the browser's native first click for menus, fullscreen and chat.
// The sticks and abilities already act on pointerdown and need no extra click.
function guardGameGestures(input) {
  const active = {capture:true, passive:false};
  const ends = new WeakMap();
  const block = e => {
    if (e.cancelable && !e.target.closest("input,textarea")) e.preventDefault();
  };
  for (const surface of document.querySelectorAll(
    "#game, #touch, #outfit, #ready, #stats, #victory-actions, #chat, #modes, #records"
  )) {
    const scrollable = surface.matches("dialog");
    const direct = e => surface.id==="game" || e.target.closest(".stick,[data-action]");
    surface.addEventListener("touchstart", e => {
      if (direct(e)) block(e);
    },active);
    if (!scrollable) surface.addEventListener("touchmove",block,active);
    surface.addEventListener("touchend", e => {
      if (direct(e)) return block(e);
      const target=e.target.closest("button,td") || surface;
      const previous=ends.get(target);
      ends.set(target,e.timeStamp);
      if (e.timeStamp-previous<320) block(e);
    },active);
    for (const type of ["gesturestart","gesturechange","gestureend"]) {
      surface.addEventListener(type,block,active);
    }
    for (const type of ["dblclick","contextmenu","selectstart","dragstart"]) {
      surface.addEventListener(type,e=>{if(input.touch)block(e)},active);
    }
  }
}

// One pointer owns each stick. Button taps are latched until the next game tick.
export function installTouch(input, game, openChat) {
  const panel = document.createElement("section");
  panel.id = "touch";
  panel.hidden = true;
  panel.innerHTML = `

    <button data-ui="full" aria-label="Fullscreen">⛶</button>
    <div class="toolbar">
      <button data-ui="board">Scores</button><button data-ui="chat">Chat</button>
      <button data-ui="music" aria-label="Music">${svg("music")}</button>
    </div>
    <div class="sound" hidden><button data-ui="mute"></button>
      <input aria-label="Music volume" type="range" min="0" max="1" step=".05">
    </div>
    <div class="stick move"><span>MOVE</span></div>
    <div class="stick aim"><span>AIM</span></div>
    ${["dash","blade","hook","wall","bomb","hand","boots","heal","golden","blast","pierce"].map(id=>
      `<button hidden class="action ${id}" data-id="${id}" aria-label="${id}">${svg(id)}<canvas width="112" height="112"></canvas><b></b><small></small>${id==="dash"||id==="wall"?"<i></i><i></i>":""}</button>`).join("")}
    <button class="use" data-action="KeyE" hidden></button>
    <div class="loadout forms" hidden>
      ${tempestForms.map(form=>`<button data-action="Digit${form.id}" style="color:${form.arc}"
        aria-label="${form.name} · ${form.bonus}">${form.id}</button>`).join("")}
    </div>
    <div class="loadout"></div>`;
  document.body.append(panel);
  guardGameGestures(input);
  const find = selector => panel.querySelector(selector);
  const sound = find(".sound");
  const slider = find("input");
  const slots = find(".loadout:not(.forms)");
  const forms = find(".forms");
  const use = find(".use");
  const mute = find('[data-ui="mute"]');
  const score = find('[data-ui="board"]');
  const buttons = [...panel.querySelectorAll(".action")];
  skillSheetReady.then(()=>{for(const b of buttons)delete b.dataset.art});
  let lastAim=-Infinity;
  const lastAction=new WeakMap();
  const owners = new Map();
  const taps = new Set();
  const label = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  let signature = "";
  let activeSlot = -1;
  let board = false;

  function release(id) {
    const stick = owners.get(id);
    if (!stick) return;
    owners.delete(id);
    stick.firstElementChild.style.transform = "";
    if (stick.classList.contains("move")) pad.x = pad.y = 0;
    else {
      pad.firing = false;
      label(stick.firstElementChild,"AIM");
    }
  }

  function reset() {
    for (const id of owners.keys()) release(id);
    lastAim=-Infinity;
    taps.clear();
    board = false;
    sound.hidden = true;
    pad.angle = null;
  }

  function steer(e) {
    const stick = owners.get(e.pointerId);
    if (!stick) return;
    const rect = stick.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width/2;
    const y = e.clientY - rect.top - rect.height/2;
    const distance = Math.hypot(x,y);
    const scale = Math.min(1,rect.width*.31/(distance || 1));
    stick.firstElementChild.style.transform = `translate(${x*scale}px,${y*scale}px)`;
    const live = distance > rect.width*.085;
    if (stick.classList.contains("move")) {
      pad.x = live ? x/distance : 0;
      pad.y = live ? y/distance : 0;
    } else {
      if (live) pad.angle = Math.atan2(y,x);
    }
  }

  panel.addEventListener("pointerdown", e => {
    const stick = e.target.closest(".stick");
    const action = e.target.closest("[data-action]");
    if (action) {
      e.preventDefault();
      if(e.pointerType==="touch"){
        const previous=lastAction.get(action);
        if(e.timeStamp-previous<290)return;
        lastAction.set(action,e.timeStamp);
      }
      if(action.dataset.action==="shield"){
        game.setWall(!game.player?.wall);
      }else taps.add(action.dataset.action);
    } else if (stick) {
      e.preventDefault();
      if ([...owners.values()].includes(stick)) return;
      stick.setPointerCapture(e.pointerId);
      owners.set(e.pointerId,stick);
      steer(e);
      if(stick.classList.contains("aim")){
        // The dead zone only affects direction. A stationary thumb still fires.
        pad.angle ??= game.player?.angle ?? 0;
        pad.firing=true;
        if(e.timeStamp-lastAim<290){
          taps.add("Space");lastAim=-Infinity;
        }else lastAim=e.timeStamp;
      }
    }
  },{passive:false});
  panel.addEventListener("pointermove",steer);
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
    panel.addEventListener(type,e => release(e.pointerId));
  }
  panel.addEventListener("contextmenu",e => e.preventDefault());
  panel.addEventListener("click", e => {
    const button = e.target.closest("button");
    if (!button) return;
    if (button.dataset.slot) taps.add(button.dataset.slot);
    switch (button.dataset.ui) {
      case "full": {
        const root=document.documentElement;
        const exit=document.fullscreenElement||document.webkitFullscreenElement;
        const fn=exit?(document.exitFullscreen||document.webkitExitFullscreen):(root.requestFullscreen||root.webkitRequestFullscreen);
        const unavailable=()=>{label(button,"Fullscreen unavailable");setTimeout(()=>label(button,"⛶"),2000)};
        if(fn)Promise.resolve(fn.call(exit?document:root)).catch(unavailable);
        else unavailable();
        break;
      }
      case "chat": openChat(); break;
      case "board": if(game.phaseName==="hub")game.openBoard();else board = !board; break;
      case "music": sound.hidden = !sound.hidden; slider.value = sfx.musicVolume; break;
      case "mute": sfx.toggleMusic(); sfx.unlock(); break;
    }
  });
  slider.addEventListener("input",() => sfx.setMusicVolume(Number(slider.value)));

  const log = document.getElementById("mobile-log");
  let previousLine, expanded, expires = 0;
  function updateChat(hud) {
    const last = hud.chat.at(-1);
    if (last !== previousLine) expires = game.time + 6;
    if (!hud.chatOpen && game.time >= expires) {
      if (log.childElementCount) log.replaceChildren();
      expanded = false;
      return;
    }
    if (last === previousLine && expanded === hud.chatOpen) return;
    previousLine = last;
    expanded = hud.chatOpen;
    log.replaceChildren(...hud.chat.slice(expanded ? -6 : -2).map(row => {
      const line = document.createElement("div");
      const name = document.createElement("b");
      name.textContent = row.name + " ";
      line.append(name,row.text);
      return line;
    }));
    log.scrollTop = log.scrollHeight;
  }

  function render(hud) {
    updateChat(hud);
    panel.hidden=!!(hud.chatOpen||hud.frozen);
    if(panel.hidden){ reset(); return; }
    const f=hud.player;
    panel.classList.toggle("campaign",!!hud.port);
    label(mute,sfx.musicMuted ? "Unmute" : "Mute");
    score.hidden=hud.chase;
    label(score,hud.lounge?"Ranks":board?"Close":"Scores");
    use.hidden=hud.chase?f.lives!==0:!hud.prompt;
    if(!use.hidden)label(use,hud.chase?"NEXT":hud.prompt.replace("Press E to ","").toUpperCase());
    const list=abilities(hud);
    const aim=find(".aim span");
    label(aim,pad.firing&&list[0]?.action&&!list[0].unbound&&!f.monster&&!f.wall?"FIRE":"AIM");
    for(const b of buttons){
      const a=list.find(v=>!v.unbound&&v.id===b.dataset.id);
      if(b.hidden!==!a)b.hidden=!a;
      if(!a)continue;
      const art=f.look.key+":"+a.icon;
      if(b.dataset.action!==a.action||b.dataset.art!==art){
        b.dataset.art=art;
        b.dataset.action=a.action;
        b.querySelector("path").setAttribute("d",icons[a.icon||a.id]);
        const ctx=b.querySelector("canvas").getContext("2d");
        b.classList.toggle("painted",paintedSkill(ctx,f.look.key,list.indexOf(a)-1,0,0,112));
        b.setAttribute("aria-label",a.name||a.id);
      }
      b.classList.toggle("special",a.key==="E");
      b.classList.toggle("cooling",!!a.cd||!!a.locked);
      b.classList.toggle("live",!!a.on);
      b.classList.toggle("flash",a.flash);
      b.classList.toggle("charges",!!a.bars);
      b.style.setProperty("--charge",Math.round(a.fill*360)+"deg");
      label(b.querySelector("b"),a.timer||(a.locked?"—":""));
      label(b.querySelector("small"),a.recast||(b.classList.contains("painted")?a.key:a.name));

      if(a.bars)b.querySelectorAll("i").forEach((el,i)=>el.style.setProperty("--fill",100*a.bars[i]+"%"));
    }
    forms.hidden=hud.chase||!stormMage(f.look.key)||!f.hero;
    if(!forms.hidden){
      const active=tempestForm(f),left=formCooldown(f,hud.time);
      for(const form of tempestForms){
        const button=forms.children[form.id-1];
        button.classList.toggle("selected",form===active);
        button.setAttribute("aria-pressed",String(form===active));
        if(form===active)button.style.setProperty("--load",100*(1-left/2)+"%");
      }
    }
    slots.hidden=hud.chase||!hud.slots.length;
    if(slots.hidden)return;
    slots.classList.toggle("pickup",f.unlocked>0);
    const next = hud.slots.map(s => s.key+s.name).join("|");
    if (next !== signature) {
      signature = next;
      slots.replaceChildren(...hud.slots.map(s => {
        const button = document.createElement("button");
        button.dataset.slot = /^\d$/.test(s.label) ? "Digit"+s.label : "Key"+s.label;
        button.innerHTML=svg(s.kind)+"<small></small>";
        button.title=s.name;
        return button;
      }));
      activeSlot = -1;
    }
    hud.slots.forEach((s,i) => {
      const button = slots.children[i];
      const selected = s.key-1 === hud.slot;
      button.classList.toggle("selected",selected);
      label(button.lastElementChild,selected&&f.gold?"GOLD · 1":selected?"LV "+f.level+" · "+(s.detail||"∞")+(f.level>=10?" ✦":""):"");
      button.style.setProperty("--load",100*(selected?1-f.cooldown/(f.reloadTime||1):0)+"%");
      if (selected && activeSlot !== hud.slot) {
        slots.scrollLeft = button.offsetLeft - (slots.clientWidth-button.offsetWidth)/2;
        activeSlot = hud.slot;
      }
    });
  }

  const pad = {x:0,y:0,angle:null,firing:false,taps,reset,render,get board(){return board;}};
  function enable(on) {
    if (on === !!input.touch) return;
    input.clear();
    input.touch = on ? pad : null;
    document.body.classList.toggle("touch-mode",on);
    panel.hidden = !on || game.phase !== "play";
  }
  enable(matchMedia("(pointer: coarse)").matches);
  // Capture releases even when a game control consumes the pointer event.
  let primed = false;
  function activateAudio() {
    if (!primed) {
      try {
        if (navigator.audioSession) navigator.audioSession.type = "playback";
      } catch { /* Optional on mobile browsers. */ }
    }
    if (!primed || sfx.ctx?.state !== "running") sfx.unlock();
    const ctx = sfx.ctx;
    if (!ctx || primed) return;
    // Prime the Web Audio output in the gesture, before any MP3 has decoded.
    const source = ctx.createBufferSource();
    source.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    source.connect(ctx.destination);
    source.start();
    primed = true;
  }
  window.addEventListener("touchend",activateAudio,{capture:true,passive:true});
  window.addEventListener("pointerup",e=>{
    if(e.pointerType==="touch")activateAudio();
  },true);
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden && primed && sfx.ctx?.state!=="running")sfx.unlock();
  });
  window.addEventListener("pointerdown",e => {
    if (e.pointerType === "touch") enable(true);
    if (e.pointerType === "mouse" && !panel.contains(e.target)) enable(false);
  },true);
  window.addEventListener("resize",() => { reset(); activeSlot = -1; });
  document.addEventListener("visibilitychange",() => { if (document.hidden) input.clear(); });
}
