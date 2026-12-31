"""Only the managed Windows host reads this log. No web routes or socket credentials."""
import json
from pathlib import Path
import time

HEROES = dict(jarl="Tempest", rift="Bloodfang", wick="Soulkeeper", ember="Inferna",
              king="Dreadbeard", rogue="Phantom", siren="Siren", shadowgem="Shadowgem", monk="Monk")
MODES = dict(hero="4 FFA", model="Model Map", trial="Demon's Trial", harbor="Campaign")
LIMIT = 500
DAYS = 30


class Visits:
    def __init__(self, directory):
        self.path = Path(directory) / "visits.json"
        self.live = {}
        self.history = []
        self.changed = True
        self.paused = False
        self.saved_at = 0
        self.read_error = False
        if self.path.is_file():
            try:
                rows = json.loads(self.path.read_text(encoding="utf-8"))
                self.history = [r for r in rows if r["end"] >= time.time()-DAYS*86400][:LIMIT]
            except (OSError, ValueError, TypeError, KeyError):
                self.read_error = True

    def close(self, writer):
        row = self.live.pop(writer, None)
        if row:
            self.history.insert(0, row)
            del self.history[LIMIT:]
            self.changed = True

    def observe(self, writer, session, rooms, menu, queue, now=None):
        if now is None:
            now = int(time.time())
        name = session.get("account")
        account = bool(session.get("user"))
        row = self.live.get(writer)
        if row and (row["name"] != name or row["account"] != account):
            self.close(writer)
            row = None
        if not name:
            return
        room = rooms.get(session.get("room"), {})
        pid = session.get("menu_id") or session.get("id")
        player = menu.get(pid) or room.get("players", {}).get(pid) or room.get("joining", {}).get(pid, {})
        if player.get("bot") or player.get("absent"):
            self.close(writer)
            return
        if row is None:
            row = self.live[writer] = dict(name=name, account=account, start=now, end=now,
                local=session.get("address")=="127.0.0.1", hero="", place="", transitions=[],
                rounds=0, played=0, arena=False)
        arena = room.get("place") == "arena"
        waiting = pid in queue
        if arena:
            mode = room.get("mode") or ""
            place = MODES.get(mode, mode.upper())
            if room.get("loading") or pid in room.get("joining", {}):
                place += " · laddar"
            elif room.get("phase") == "result":
                place += " · resultat"
            elif getattr(room.get("portgame"), "boarded", False):
                place += " · demoner"
            elif getattr(room.get("portgame"), "phase", "") == "gate":
                place += " · nedräkning"
            if not row["arena"]:
                row["rounds"] += 1
        elif waiting:
            place = "Söker 4 FFA"
        elif room:
            place = "Practice Range"
        else:
            place = "Hjälteval" if player.get("choosing") else "Huvudmeny"
        if row["arena"]:
            row["played"] += max(0, now-row["end"])
        look = player.get("lobby_look") or player.get("look")
        if look in HEROES:
            row["hero"] = HEROES[look]
        if place != row["place"]:
            row["transitions"].append([now, place])
            del row["transitions"][:-24]
        row.update(end=now, place=place, arena=arena, waiting=waiting,
                   party=max(1, len(player.get("party") or ())))
        if arena:
            row.update(level=int(player.get("level") or 1), gold=int(player.get("wallet") or 0),
                       humans=sum(not (p.get("bot") or p.get("absent")) for p in room["players"].values()))

    def sample(self, sessions, rooms, menu, queue):
        now = int(time.time())
        for writer, session in sessions.items():
            self.observe(writer, session, rooms, menu, queue, now)
        for writer in self.live.keys()-sessions.keys():
            self.close(writer)
        while self.history and self.history[-1]["end"] < now-DAYS*86400:
            self.history.pop()
            self.changed = True
        return sum(r.get("place")=="arena" for r in rooms.values())

    def packet(self, force=False):
        # Copy on the game thread. Serialize and persist on the monitor worker.
        rows = [dict(r, transitions=r["transitions"][:]) for r in self.live.values()]
        changed = self.changed
        save = self.changed or force or (rows and time.monotonic()-self.saved_at >= 30)
        self.changed = False
        if save:
            self.saved_at = time.monotonic()
        return rows, self.history[:], changed, bool(save)

    def publish(self, rows, history, changed, save):
        if changed:
            print("DW_HISTORY " + json.dumps(history, separators=(",",":")), flush=True)
        print("DW_LIVE " + json.dumps(rows, separators=(",",":")), flush=True)
        if self.read_error:
            print("DW_LOG_ERROR", flush=True)
        elif save:
            # Snapshot ongoing visits as of the last checkpoint, even on a power loss.
            data = sorted(rows + history,
                          key=lambda r:r["end"], reverse=True)[:LIMIT]
            tmp = self.path.with_suffix(".tmp")
            tmp.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
            tmp.replace(self.path)
