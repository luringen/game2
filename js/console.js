export function installConsole(game, input, closeChat) {
  const panel = document.getElementById("owner-panel");
  const form = panel.querySelector("form");
  const command = form.querySelector("input");
  const status = panel.querySelector("output");

  const local = ["127.0.0.1","localhost","[::1]"].includes(location.hostname);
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
    status.textContent = local ? "bot0 – bot3   ·   god   ·   end (test win)   ·   Campaign only: demon, chest" : "";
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
  panel.querySelector("button").addEventListener("click", () => panel.close());

  form.addEventListener("submit", event => {
    event.preventDefault();
    const name = command.value.trim().toLowerCase();
    command.value = "";
    if (!name) return;
    if (game.online && game.net) {
      send(name);
    } else if (local && /^bot[0-3]$/.test(name)) {
      bots = name;
      status.textContent = "Next match: up to " + name[3] + " bots.";
    } else if (local && name === "god") {
      god = !god;
      status.textContent = "God mode on join: " + (god ? "ON" : "OFF");
    } else {
      status.textContent = name==="end" ? "End requires an active match." : "Join a Campaign match first.";
    }
  });
  game.consoleReply = msg => {
    status.textContent = msg.text;
    if (msg.close && panel.open) panel.close();
  };
}
