import { installConsole } from "./console.js";
import { installTouch } from "./touch.js";
import { Game } from "./game.js";
import { sfx } from "./audio.js";
import { connectGame } from "./net.js";
import { musicButtonRect, musicVolumeRect } from "./draw.js";

const canvas = document.getElementById("game");
const chatForm = document.getElementById("chat");
const chatInput = document.getElementById("chat-text");
const lobby = document.getElementById("lobby");
const title = document.getElementById("title");
const form = document.getElementById("join");
const nameInput = document.getElementById("name");
const calmInput = document.getElementById("calm");
const statusEl = document.getElementById("status");
const addressEl = document.getElementById("address");

const input = {
  keys: new Set(),
  mouse: { cssX: window.innerWidth / 2, cssY: window.innerHeight / 2, down: false, right: false },
  clear() {
    this.touch?.reset();
    this.keys.clear();
    this.mouse.down = false;
    this.mouse.right = false;
  },
};

const game = new Game(canvas, input);
game.resize();
let connecting = false;
const victoryActions = document.getElementById("victory-actions");
const victoryMusic = document.getElementById("victory-music");
document.getElementById("continue-game").addEventListener("click", () => {
  game.continueToHub();
  canvas.focus();
});
victoryMusic.addEventListener("click", () => {
  sfx.toggleMusic();
  victoryMusic.textContent = sfx.musicMuted ? "Slå på" : "Tysta";
});
installTouch(input, game, openChat);
installConsole(game, input, closeChat);
game.closeChat = closeChat;

function pointerPos(event) {
  const rect = canvas.getBoundingClientRect();
  input.mouse.cssX = event.clientX - rect.left;
  input.mouse.cssY = event.clientY - rect.top;
}

window.addEventListener("pointermove", (event) => {
  if (game.consoleOpen || game.victory || input.touch || event.pointerType === "touch") return;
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

window.addEventListener("pointerdown", (event) => {
  if (game.consoleOpen || game.victory || input.touch || event.pointerType === "touch") return;
  pointerPos(event);
  if (event.button === 2) {
    event.preventDefault();
    input.mouse.right = true;
  }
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
  if (event.button === 0) input.mouse.down = true;
  sfx.unlock();
});
window.addEventListener("pointerup", (event) => {
  if (game.consoleOpen || game.victory || input.touch || event.pointerType === "touch") return;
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
  if (game.victory) {
    if (event.code === "Enter" && !event.repeat && event.target !== victoryMusic) {
      event.preventDefault();
      game.continueToHub();
    }
    return;
  }
  const typing = event.target && (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA");
  if (typing) return;
  if (event.code === "Enter" && game.phase === "play") {
    event.preventDefault();
    openChat();
    return;
  }
  if (event.code === "KeyW" || event.code === "KeyA" || event.code === "KeyS" || event.code === "KeyD" || event.code === "Space" || event.code === "KeyQ" || event.code === "KeyF" || event.code === "KeyE" || event.code === "KeyG" || event.code === "Tab" || event.code.startsWith("Digit")) {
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
  const play = document.getElementById("play");
  if (play) play.disabled = busy;
}

function enterMatch() {
  lobby.classList.add("hidden");
  canvas.style.cursor = "none";
  if (document.activeElement) document.activeElement.blur();
  canvas.focus();
}

async function goOnline() {
  if (connecting) return;
  sfx.unlock();
  sfx.prepareVictory();
  game.calm = !!(calmInput && calmInput.checked);
  setBusy(true);
  setStatus("Ansluter...");
  try {
    await connectGame(game, { name: nameInput.value, room: "" });
    setStatus("Du är i command centret.", true);
    enterMatch();
  } catch (err) {
    setStatus(err.message || "Kunde inte ansluta");
    setBusy(false);
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  goOnline();
});

sfx.unlock();
title.classList.add("hidden");
lobby.classList.remove("hidden");
game.calm = calmInput.checked;
calmInput.addEventListener("change", () => { game.calm = calmInput.checked; });
if (!input.touch) nameInput.focus();

fetch("/whoami")
  .then((res) => res.json())
  .then((info) => {
    if (info.url) addressEl.textContent = info.url;
  })
  .catch(() => {
    addressEl.textContent = location.origin + "/";
  });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (victoryActions.hidden === !!game.victory) {
    victoryActions.hidden = !game.victory;
    document.body.classList.toggle("victory",!!game.victory);
    victoryMusic.textContent = sfx.musicMuted ? "Slå på" : "Tysta";
    if (game.victory) {
      closeChat();
      musicDrag = false;
    }
  }
  game.update(dt);
  input.touch?.taps.clear();
  game.draw();
  placeChat();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
