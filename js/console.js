export function installConsole(game, input, closeChat) {
  const panel = document.getElementById("owner-panel");
  const form = panel.querySelector("form");
  const command = form.querySelector("input");
  const status = panel.querySelector("output");

  const local = ["127.0.0.1","localhost","[::1]"].includes(location.hostname);
  // The Windows panel also opens a loopback URL, but it shares live matches.
  const shared = local && ["8735", "8736"].includes(location.port);
  const islandHelp = "Choose Play 4 FFA, then use demon or chest on the ship or island.";
  if (shared) {
    form.hidden = true;
    status.textContent = "You're on the live server. Open the local test server to use commands. " + islandHelp;
    const openTests = document.createElement("button");
    openTests.type = "button";
    openTests.textContent = "Open local test server · 127.0.0.1:8734";
    openTests.onclick = () => window.open("http://127.0.0.1:8734/", "_blank", "noopener,noreferrer");
    form.after(openTests);
  }
  let bots = null, god = false;
  const send = name => game.net.send({t:"console_command",command:name});
  game.flushConsole = () => {
    if (bots) send(bots);
    if (god) send("god");
    bots = null;
    god = false;
  };

  function toggle() {
    input.clear();
    if (panel.open) {
      panel.close();
      return;
    }
    closeChat();
    game.consoleOpen = true;
    panel.showModal();
    if (shared) return;
    status.textContent = "bot0 – bot3   ·   god   ·   end (test win)   ·   4 FFA island: demon, chest";
    command.focus();
  }

  window.addEventListener("keydown", event => {
    const shortcut = event.key === "§" || event.code === "Backquote";
    if (shortcut && local && !game.chatOpen && !event.isComposing) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) toggle();
    } else if (panel.open) {
      event.stopImmediatePropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        panel.close();
      }
    }
  }, true);
  panel.addEventListener("close", () => {
    game.consoleOpen = false;
    command.value = "";
    input.clear();
  });
  panel.querySelector("header button").addEventListener("click", () => panel.close());

  form.addEventListener("submit", event => {
    event.preventDefault();
    const name = command.value.trim().toLowerCase();
    command.value = "";
    if (!name || shared) return;
    if ((name === "demon" || name === "chest") && (!game.port || game.mode === "model" || game.mode === "trial")) {
      status.textContent = islandHelp;
      return;
    }
    if (game.online && game.net) {
      send(name);
    } else if (local && /^bot[0-3]$/.test(name)) {
      bots = name;
      status.textContent = "Next match: up to " + name[3] + " bots.";
    } else if (local && name === "god") {
      god = !god;
      status.textContent = "God mode on join: " + (god ? "ON" : "OFF");
    } else {
      status.textContent = name==="end" ? "End requires an active match." : "Join a game first.";
    }
  });
  game.consoleReply = msg => {
    status.textContent = msg.text;
    if (msg.close && panel.open) panel.close();
  };
}
