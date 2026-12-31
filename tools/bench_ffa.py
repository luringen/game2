"""Play complete isolated FFA rounds with three game bots and a scripted guest."""
import argparse
import asyncio
import gc
import random
import weakref
from bench_server import server, stats, patch, time


async def run(index, refs):
    room = server.fresh_room()
    p = server.new_player(room, "bench", "Guest", (0,0), look="jarl")
    room["players"]["bench"] = p
    now = 2000.
    with patch.object(server.time, "monotonic", lambda: now):
        server.begin_match(room, "hero", now)
        port, battle = room["portgame"], room["battle"]
        refs.append(weakref.ref(battle))
        assert len(room["players"]) == 4
        p["queue"] = server.Outbox(deflate=True)
        costs, stages, slow = [], [], []
        peak = 0
        for i in range(1, 36001):
            now = 2000+i*.05
            t = time.perf_counter()
            if i%5 == 0 and p["alive"] and not port.locked:
                battle.request_cast(p, ("a","s","a","q","s","e","a","r")[i//5%8], i*.02, 250, i*.02)
            server.update_match(room, .05, now)
            while not p["queue"].empty():
                p["queue"].get_nowait()
            ms = (time.perf_counter()-t)*1000
            costs.append(ms)
            if ms>20:slow.append((i,round(ms,2),port.phase))
            if not stages or stages[-1]!=port.phase:stages.append(port.phase)
            peak = max(peak,len(battle.shots))
            if room["phase"] in ("result","score"):
                break
        print(dict(round=index, phases=stages, phase=room["phase"], peak_shots=peak, steps=i,
                   gate=round(costs[399],3), over=sum(v>50 for v in costs), slow=slow[:8], ms=stats(costs)), flush=True)
        assert room["phase"] in ("score","result"), "No winner after 30 simulated minutes"


async def suite(rounds):
    refs=[]
    for i in range(rounds):
        random.seed(317+i)
        await run(i, refs)
        gc.collect()
        print("retained battles",sum(r() is not None for r in refs),flush=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--rounds",type=int,default=2)
    asyncio.run(suite(parser.parse_args().rounds))
