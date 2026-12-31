"""Accelerated isolated model match. No listener, accounts or persistence."""
import argparse
import asyncio
import cProfile
import gc
import json
import math
import pstats
import random
import sys
import time
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


def stats(times):
    ordered = sorted(times)
    return [round(sum(times)/len(times), 3)] + [
        round(ordered[math.ceil(q*len(times))-1], 3) for q in (.95, .99, .999, 1)]


async def bench(args):
    random.seed(317)
    hub = server.below_deck()
    group = []
    async def send(p, t, **kw):
        await server.handle_message(p["session"], None, None, json.dumps(dict(t=t, **kw)))

    for index in range(args.players):
        pid = f"guest{index}"
        look = ("siren", "rift", "jarl", "ember")[index % 4]
        p = server.new_player(hub, pid, pid, (2300, 420), look=look)
        p.update(session=dict(id=pid, room=server.HUB_CODE), special="hand")
        hub["players"][pid] = p
        await send(p, "mode", mode="model", direct=True)
        await send(p, "assets_ready", token=p["model_ticket"])
        p["queue"] = server.Outbox(deflate=not args.plain)
        group.append(p)
    room = server.rooms[server.MODEL_CODE]
    battle = room["battle"]
    start = room["started"]
    sim, costs, size = [], [], 0
    peak = backlog = 0
    stalls = []
    def observe(phase, _):
        nonlocal gc_start, gc_ms
        if phase=="start":
            gc_start=time.perf_counter()
        else:
            gc_ms+=1000*(time.perf_counter()-gc_start)
    gc_ms=gc_start=0
    gc.callbacks.append(observe)
    profile = cProfile.Profile()
    if args.profile:
        profile.enable()
    with patch.object(server.time, "monotonic", lambda: now):
        for i in range(1, args.ticks+1):
            now = start+i*.05
            gc_ms = 0
            cpu = time.thread_time()
            t = time.perf_counter()
            if args.volley and i%20 == 1:
                # Synthetic projectile spike, independent of player cooldowns.
                # Normal sweeps, hit detection, snapshots and deflate still run.
                for p in group:
                    if p["alive"]:
                        for k in range(args.volley):
                            battle.projectile(p, k*math.tau/args.volley, "a", 1, 600, 700, 8)
            for j, p in enumerate(group):
                angle = (i//24 + j)*math.pi/2
                await send(p, "state", seq=i, life=p.get("life"), voyage=room["portgame"].revision,
                           x=p["x"]+11*math.cos(angle), y=p["y"]+11*math.sin(angle), a=angle)
                if i%4 == 0:
                    await send(p, "cast", slot=("a","s","a","q","s","e","a","r")[i//4%8], a=angle, d=255)
            server.update_match(room, .05, now)
            sim.append(1000*(time.perf_counter()-t))
            for p in group:
                q = p["queue"]
                backlog = max(backlog, q.qsize())
                while not q.empty():
                    size += len(q.get_nowait())
            costs.append(1000*(time.perf_counter()-t))
            if costs[-1]>20:
                stalls.append((i,round(costs[-1],2),round((time.thread_time()-cpu)*1000,2),
                               round(gc_ms,2),room["portgame"].phase))
            peak = max(peak, len(battle.shots))
    gc.callbacks.remove(observe)
    if args.profile:
        profile.disable()
        pstats.Stats(profile).strip_dirs().sort_stats("tottime").print_stats(18)
    print(dict(players=len(group), units=len(battle.units), shots=peak, queue=backlog,
               ticks=len(costs), sim_ms=stats(sim), total_ms=stats(costs),
               overruns=sum(n>50 for n in costs), stalls=stalls[:10],
               bytes_s_peer=round(size*20/args.ticks/len(group))))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--ticks", type=int, default=1200)
    parser.add_argument("--players", type=int, default=4)
    parser.add_argument("--profile", action="store_true")
    parser.add_argument("--plain", action="store_true")
    parser.add_argument("--volley", type=int, default=0, help="extra test shots per player per second")
    asyncio.run(bench(parser.parse_args()))
