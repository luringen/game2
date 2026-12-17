export function connectGame(game, { name, room, look }) {
  return new Promise((resolve, reject) => {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${location.host}/ws`);
    let settled = false;
    const net = {
      ws,
      id: "",
      room: "",
      send(obj) {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
      },
      close() {
        try { ws.close(); } catch { /* already closing */ }
      },
    };

    const fail = (message) => {
      if (settled) return;
      settled = true;
      net.close();
      reject(new Error(message));
    };

    ws.addEventListener("open", () => {
      net.send({ t: "hello", name, look, room: room || "" });
    });
    ws.addEventListener("error", () => fail("Kunde inte ansluta"));
    ws.addEventListener("close", () => {
      if (!settled) fail("Anslutningen stängdes");
      else if (game.net === net) game.onNet({ t: "closed" });
    });
    ws.addEventListener("message", (event) => {
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      if (!settled) {
        if (msg.t === "welcome") {
          net.id = msg.id;
          net.room = msg.room;
          game.beginOnline(msg, net);
          settled = true;
          resolve(net);
        } else if (msg.t === "error") {
          fail(msg.msg || "Kunde inte gå med");
        }
        return;
      }
      game.onNet(msg);
    });
  });
}
