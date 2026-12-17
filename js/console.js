export function installConsole(game, input, closeChat) {
  const panel = document.getElementById("owner-panel");
  const form = panel.querySelector("form");
  const command = form.querySelector("input");
  const status = panel.querySelector("output");

  function toggle() {
    input.clear();
    if (panel.open) {
      panel.close();
      return;
    }
    closeChat();
    game.consoleOpen = true;
    panel.showModal();
    status.textContent = "";
    command.focus();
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

  form.addEventListener("submit", event => {
    event.preventDefault();
    const name = command.value.trim().toLowerCase();
    command.value = "";
    if (name) game.net.send({t:"console_command",command:name});
  });
  game.consoleReply = msg => { status.textContent = msg.text; };
}
