export function installConsole(game, input, closeChat) {
  const panel = document.getElementById("owner-panel");
  const file = panel.querySelector("[type=file]");
  const unlock = panel.querySelector("label");
  const form = panel.querySelector("form");
  const command = form.querySelector("input");
  const status = panel.querySelector("output");

  function setAuthorized(ok) {
    unlock.hidden = ok;
    form.hidden = !ok;
    if (ok && panel.open) command.focus();
  }

  function toggle() {
    input.clear();
    if (panel.open) {
      panel.close();
      return;
    }
    closeChat();
    game.consoleOpen = true;
    panel.showModal();
    if (!form.hidden) command.focus();
  }

  window.addEventListener("keydown", event => {
    const shortcut = event.key === "§" || event.code === "Backquote";
    if (shortcut && game.online && !game.chatOpen && !event.isComposing) {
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

  file.addEventListener("change", async () => {
    const selected = file.files[0];
    file.value = "";
    if (!selected) return;
    if (!window.isSecureContext) {
      status.textContent = "Öppna spelet via HTTPS eller localhost för att låsa upp.";
      return;
    }
    if (selected.size !== 43 || selected.name !== "Beach-Brawl-owner.key") {
      status.textContent = "Välj Beach-Brawl-owner.key från spelmappen.";
      return;
    }
    try {
      const key = await selected.text();
      if (!/^[\w-]{43}$/.test(key)) throw new Error();
      game.net.send({t:"owner_login",key});
    } catch {
      status.textContent = "Nyckelfilen kunde inte läsas.";
    }
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    const name = command.value.trim().toLowerCase();
    command.value = "";
    if (name && !form.hidden) game.net.send({t:"owner_command",command:name});
  });
  game.consoleReply = msg => {
    if (typeof msg.authorized === "boolean") {
      setAuthorized(msg.authorized);
      status.textContent = msg.authorized ? "Upplåst. Skriv lobby och tryck Enter för att starta om för alla." : "Åtkomst nekad. Kontrollera nyckelfilen.";
    } else status.textContent = msg.text;
  };
}
