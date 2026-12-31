"""Network boundary and persistence for the Windows-hosted world."""
import asyncio
from collections import OrderedDict, deque
from contextlib import closing
from datetime import date
import ipaddress
import os
from pathlib import Path
import secrets
import sqlite3
import sys
import threading
import time

import accounts

DOMAIN = "dreadwake.cloud"
PORT = 8736
# A public boot id lets the tray verify the route, not just an HTTP 200.
INSTANCE = secrets.token_hex(12)
LOCAL = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}


def access(headers, websocket):
    """Return a status and client address. Never accept a forwarded local origin."""
    host = headers.get("host", "").lower()
    if host in LOCAL and not any(k in headers for k in ("cf-ray", "cf-connecting-ip", "x-forwarded-proto")):
        origin, address = "http://" + host, "127.0.0.1"
    elif host in (DOMAIN, "www." + DOMAIN):
        if headers.get("x-forwarded-proto") == "http" and not websocket:
            return 308, None
        if headers.get("x-forwarded-proto") != "https":
            return 403, None
        try:
            address = str(ipaddress.ip_address(headers["cf-connecting-ip"]))
        except (KeyError, ValueError):
            return 403, None
        origin = "https://" + host
    else:
        return 403, None
    if websocket and headers.get("origin", "").lower() != origin:
        return 403, None
    return 200, address


class Limit:
    """Bounded per-address window, shared across reconnects."""
    def __init__(self, burst, window):
        self.burst, self.window = burst, window
        self.buckets = OrderedDict()

    def allow(self, address):
        now = time.monotonic()
        if address not in self.buckets and len(self.buckets) >= 4096:
            self.buckets.popitem(last=False)
        bucket = self.buckets.setdefault(address, deque())
        self.buckets.move_to_end(address)
        while bucket and now - bucket[0] >= self.window:
            bucket.popleft()
        if len(bucket) >= self.burst:
            return False
        bucket.append(now)
        return True


connections = Limit(60, 60)
logins = Limit(15, 60)
registrations = Limit(8, 600)


def backup(directory):
    """At most one verified, consistent SQLite snapshot per calendar day."""
    directory = Path(directory)
    if not (directory / "players.sqlite").exists():
        return
    folder = directory / "Backups"
    folder.mkdir(exist_ok=True)
    target = folder / ("players-" + date.today().isoformat() + ".sqlite")
    if target.exists():
        return
    temporary = target.with_suffix(".tmp")
    with closing(sqlite3.connect(directory / "players.sqlite")) as db, closing(sqlite3.connect(temporary)) as dest:
        db.backup(dest)
        if dest.execute("PRAGMA quick_check").fetchone() != ("ok",):
            raise sqlite3.DatabaseError("Snapshot verification failed")
    temporary.replace(target)
    for old in sorted(folder.glob("players-????-??-??.sqlite"))[:-7]:
        old.unlink()


def prepare():
    # Keep public logins and scores isolated from console-enabled local play.
    base = Path(os.getenv("LOCALAPPDATA", Path.home())) / "Dreadwake" / "World"
    accounts.directory = Path(os.getenv("DREADWAKE_DATA", base))
    accounts.cloud = False
    accounts.url = accounts.api_key = accounts.token = ""
    backup(accounts.directory)
    with closing(accounts.database()) as db:
        db.execute("PRAGMA journal_mode=WAL")


async def monitor(rooms,menu_players):
    # Private pipe, no network management routes or credentials.
    last = date.today()
    while True:
        players = len(menu_players) + sum(not p.get("bot") for r in rooms.values()
                      for group in (r["players"],r.get("joining",{})) for p in group.values())
        matches = sum(r.get("place") == "arena" for r in rooms.values())
        print(f"DW_STATUS {INSTANCE} {players} {matches}", flush=True)
        await asyncio.sleep(2)
        if date.today() != last:
            last = date.today()
            try:
                await asyncio.to_thread(backup, accounts.directory)
            except (OSError, sqlite3.Error):
                print("DW_BACKUP_ERROR", flush=True)


async def wait_for_stop():
    # A blocking read on the default executor would keep the Python process
    # alive if the simulation failed. Only the owning panel writes this pipe.
    loop = asyncio.get_running_loop()
    stopped = asyncio.Event()

    def listen():
        try:
            while True:
                command = os.read(sys.stdin.fileno(), 64)
                if not command or command.strip() == b"stop":
                    break
        except OSError:
            pass
        if not loop.is_closed():
            loop.call_soon_threadsafe(stopped.set)

    threading.Thread(target=listen, name="server-panel", daemon=True).start()
    await stopped.wait()
