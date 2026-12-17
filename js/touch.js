import { sfx } from "./audio.js";

// One pointer owns each stick. Button taps are latched until the next game tick.
export function installTouch(input, game, openChat) {
  const panel = document.createElement("section");
  panel.id = "touch";
  panel.hidden = true;
  panel.innerHTML = `
    <div class="vitals"></div>
    <div class="toolbar">
      <button data-ui="board">Tavla</button><button data-ui="chat">Chatt</button>
      <button data-ui="music">Musik</button>
    </div>
    <div class="sound" hidden><button data-ui="mute"></button>
      <input aria-label="Musikvolym" type="range" min="0" max="1" step=".05">
    </div>
    <div class="stick move"><span>GÅ</span></div>
    <div class="stick aim"><span>SIKTA</span></div>
    <button class="action dash" data-action="Space" aria-describedby="dash-help">
      <svg width="23" height="13" viewBox="0 0 24 14" aria-hidden="true">
        <path d="M2 7h9M8 2l5 5-5 5M16 2l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      Dash
      <span class="charges"></span>
    </button>
    <div id="dash-help" hidden>Styr med vänster spak och tryck på Dash för att snabbt undvika skott.</div>
    <button class="action block" data-action="KeyF">Parad</button>
    <button class="action smoke" data-action="KeyG">Rök</button>
    <button class="action blade" data-action="KeyQ">Kniv</button>
    <button class="action hook" data-action="hook">Krok</button>
    <button class="use" data-action="KeyE" hidden></button>
    <div class="loadout"></div>`;
  document.body.append(panel);
  const find = selector => panel.querySelector(selector);
  const sound = find(".sound");
  const slider = find("input");
  const slots = find(".loadout");
  const use = find(".use");
  const vitals = find(".vitals");
  const mute = find('[data-ui="mute"]');
  const score = find('[data-ui="board"]');
  const dance = find(".smoke");
  const dash = find(".dash");
  const charges = find(".charges");
  const dashHelp = find("#dash-help");
  const buttons = [...panel.querySelectorAll(".action:not(.dash)")];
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
      label(stick.firstElementChild,"SIKTA");
    }
  }

  function reset() {
    for (const id of owners.keys()) release(id);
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
      pad.firing = distance > rect.width*.25;
      label(stick.firstElementChild,pad.firing ? "SKJUT" : "SIKTA");
    }
  }

  panel.addEventListener("pointerdown", e => {
    const stick = e.target.closest(".stick");
    const action = e.target.closest("[data-action]");
    if (action) {
      e.preventDefault();
      taps.add(action.dataset.action);
    } else if (stick) {
      e.preventDefault();
      if ([...owners.values()].includes(stick)) return;
      stick.setPointerCapture(e.pointerId);
      owners.set(e.pointerId,stick);
      steer(e);
    }
  });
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
      case "chat": openChat(); break;
      case "board": board = !board; break;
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
    if (panel.hidden !== hud.chatOpen) panel.hidden = hud.chatOpen;
    const f = hud.player;
    label(vitals,(hud.lounge ? "" : "LV "+f.level+"  ")+`♥ ${Math.ceil(f.hp)}   ◆ ${f.shield || 0}   ·   ${f.frags} frag`);
    label(mute,sfx.musicMuted ? "Slå på" : "Tysta");
    label(score,board ? "Stäng" : "Tavla");
    if (use.hidden !== !hud.prompt) use.hidden = !hud.prompt;
    if (!use.hidden) label(use,hud.prompt.replace("Tryck E för att ","").toUpperCase());
    const hub = game.place === "hub";
    const count = f.dodgeCharges ?? 2;
    dashHelp.hidden = !hub || game.playTime > 12 || !!hud.prompt || count < 2;
    dash.classList.toggle("cooling",count === 0);
    label(charges,count ? "●".repeat(count)+"○".repeat(2-count) : Math.ceil(f.dodgeCd || 0)+" s");
    dance.dataset.action = hub ? "KeyR" : "KeyG";
    const timers = [f.guardCd, hub ? 0 : f.smokeCd, 0, f.grappleCd];
    const names = ["Parad",hub ? "Dansa" : "Rök","Kniv","Krok"];
    buttons.forEach((button,i) => {
      const hide = hub && (i===0 || (i===1 && !!hud.prompt));
      if (button.hidden !== hide) button.hidden = hide;
      const cooling = timers[i] > 0;
      button.classList.toggle("cooling",cooling);
      label(button,cooling ? names[i]+"\n"+Math.ceil(timers[i])+" s" : names[i]);
    });
    const next = hud.slots.map(s => s.key+s.name).join("|");
    if (next !== signature) {
      signature = next;
      slots.replaceChildren(...hud.slots.map(s => {
        const button = document.createElement("button");
        button.dataset.slot = /^\d$/.test(s.label) ? "Digit"+s.label : "Key"+s.label;
        return button;
      }));
      activeSlot = -1;
    }
    hud.slots.forEach((s,i) => {
      const button = slots.children[i];
      const selected = s.key-1 === hud.slot;
      button.classList.toggle("selected",selected);
      label(button,s.name+(s.detail && s.detail!=="∞" ? " "+s.detail : ""));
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
  window.addEventListener("pointerdown",e => {
    if (e.pointerType === "touch") enable(true);
    if (e.pointerType === "mouse" && !panel.contains(e.target)) enable(false);
  },true);
  window.addEventListener("resize",() => { reset(); activeSlot = -1; });
  document.addEventListener("visibilitychange",() => { if (document.hidden) input.clear(); });
}
