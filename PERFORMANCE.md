# Dreadwake performance log

Baseline is 78d4f89. The harnesses use guests, isolated rooms or synthetic ordered delivery. No production stress traffic. Preserve 20 Hz simulation, authority, content, settings and the native render loop.

## Investigation log

Input arrives in CSS pixels. A single main rAF caps local dt, runs predictive movement, follows the camera and draws the scene. The client sends numbered states at 20 Hz with a 32-entry history. The server validates movement and combat and sends shared JSON frames. Hosted connections can use per-peer streaming deflate. Each client consumes events and snapshots in order, compares acknowledgements against sent positions and plays remote positions with a short reserve. The hub, Model Map and matches share one asyncio scheduler.

|Priority|Evidence at baseline|Next measurement|
|---|---|---|
|High|Remote queue discards its whole path on the fourth pending sample. Reserve adapts for one class only.|Measure constant motion across refresh rates and ordered delivery bursts.|
|High|Reliable events break snapshot coalescing. Outbox and async reader chain have no hard limit.|Measure a stalled peer and verify ordering and disconnect recovery.|
|High|A 50 ms server step shares the event loop with serialization, AI and static serving.|Profile four live model captains and all camps.|
|High|Existing F9 shows a peak and FPS without attribution.|Capture rAF, draw, simulation, long tasks and network together.|
|Medium|Rendering spans Canvas and WebGL contexts.|Count work during warm motion and repeated transitions.|

## Budgets

Target a 50 ms server deadline with p99 below 10 ms for one four-player room on this host. Target no holds at constant delivery after startup and under 1% at moderate jitter. Limit additional playout delay to one server step. Frame budgets are 16.67, 8.33, 6.94, 6.06 and 4.17 ms for 60, 120, 144, 165 and 240 Hz. Track missed deadlines, tail latency and CPU costs separately. Headless results cannot certify physical presentation.

## Measured iterations

* Motion replay at 240 Hz and 240 units/s with sinusoidal jitter showed 3.85% holds and 1410.78 peak speed. The empty queue retained elapsed time as credit. Clamping that credit and adapting the reserve for all remote actors removed the holds. A first burst controller added too much delay (p95 248.57 ms for triples). Discounting only part of the batch and limiting extra reserve to 32 ms brought triples to 195.77 ms and jitter to 138.83 ms versus 120.83 ms originally. Local two-second displacement stayed 478.510 at every tested rate.
* Four captains, 112 mobs, 1200 steps, deflate included. Mean/p99 ms went from 1.480/4.908 and 1.419/4.838 to 1.284/4.507 and 1.278/4.544 after sharing idle detection circles per NPC pass and skipping stale A* entries. The first 200 steps dropped from 101115 profiler entries for targets to 36727. Invalidate eligibility on release, preserve personal pursuit and scoring. One direct-call terrain regression required a private patrol cache for single-guard calls. All 28 terrain tests then passed.
* Reusing the ordered list of static edges in frequently crossed cells reduced collision lookup time under profiling from 110 to 61 ms over 32268 calls. Sweep math, movement budgets and candidate order stay intact. Four-player mean/p99 reached 1.241/4.054 ms, eight-player 1.698/4.388 against 1.944/5.087. The path caches are owned by each map to release previous fields.
* Chrome headless, NVIDIA RTX 5070 Ti D3D11, 1600 × 900. On a 12 s warm movement loop, gradient construction fell from 31.171 to 0.170 per frame in the hub and 58.676 to 0.584 on Model Map. CPU draw mean/p99 in ms went from 0.506/0.8 to 0.493/0.8 and 1.021/1.6 to 0.908/1.4. Model frame p99 went from 4.1 to 4.0, p99.9 from 8 to 8.1. Large isolated gaps (54–64 ms) with no long-task entries still need investigation. No warm shader or texture creations recorded by these hooks.
* A stalled writer with an event barrier every tick queued 1200 entries and 7620000 bytes after 30 simulated seconds. Hard caps now isolate the affected peer. Plain uncompressed updates no longer require a promise chain.
* Windows Python 3.12 reported 15.625 ms monotonic resolution. An empty 120-step timer measured 33.08–69.61 ms, standard deviation 8.12 ms. A high-resolution clock alone still measured 7.82 ms deviation. A separate waitable timer plus high-resolution deadlines measured 49.56–50.45 ms, deviation 0.125 ms. No busy waiting or change in system timer resolution.

## Further passes and tradeoffs

Hardware for the local results was a Ryzen 7 9800X3D on Windows 11 with Python 3.12.10, Node 26 and Chrome on the RTX 5070 Ti. Accelerated tests run the same simulation without wall-clock sleeps. All timing units below are milliseconds unless otherwise noted. Percentiles use nearest rank.

* **Gate opening, high.** Even after the first AI fix, step 400 cost 44.93 / 46.63 / 40.24 in three full FFA runs. The first three bot routes needed 1062 neighbor queries and 7426 exact sweeps in the profiled run. The same static navigation links now warm in chunks of 48 grid cells per gate step, only with bots. The default chart adds about 16.6 MiB of Python allocations after warmup. Two saved chart variants are cached by validated zones and mode, built before accepting clients. Edits construct a separate chart. The first three matches still ended after 8617 / 9055 / 8018 steps. Four retests had gate costs 2.555 / 2.509 / 2.682 / 2.284, p99 2.201 / 2.376 / 1.920 / 2.254, maximum 8.347, zero overruns and zero retained battle objects after collection.
* **Long sessions, high.** One accelerated 18000-step Model Map run overlapped other profiling and saw one 97.276 step. Cause unresolved. Added thread and GC counters to report any step over 20. Two isolated repeats with 112 mobs each averaged 0.893 / 0.898, p99 1.409 / 1.496, p99.9 3.835 / 3.885, maximum 12.803 / 12.544, zero overruns. These were 15 simulated minutes each. Outbound traffic was about 14.4 kB/s per peer with deflate.
* **Local WebSockets, high.** Four real guest connections on loopback. Before, continuous peers measured p95 66.6 and p99 69.5–69.6 between snapshots. After, p95 50.6, p99 50.9–51.0, max 57.6 and median echo RTT 0.3–0.4. At eight peers p95 51.1–51.2 and p99 57, max 59.3. One guest disconnects for 850 ms and resumes the same slot. A harness error on intentional close was corrected and resume was rechecked. Snapshot acknowledgement includes the wait for the next tick. With aligned 20 Hz senders, median ack **increased** from 33.7–35 to 49.8–50, p99 decreased from 67.1–68 to 50.8–51. Vary sender phase to investigate this separately from RTT.
* **Ordered transport stress, high.** The 240 Hz triple-batch replay improved from 28.73% to zero holds. A second recovery pass kept at most five points and bounded the first collapsed segment after overflow. A 650 ms interruption still holds 5.46% of moving frames in this workload. Peak recovery speed dropped from 2889.6 to 967.73 units/s at a cost of 41.6 ms p95 lag vs the first pass. Simulated TCP blocking still holds 8.24% vs 11.70% originally, with p95 lag 229.17 vs 181.86. An 8 kB/s restriction for 300 ms every five seconds followed by 40 kB/s recovery gives 4.98% holds and 338.86 p95. No extrapolation through walls. A real network outage necessarily loses timely information.
* **Animation allocations, medium.** Chrome heap sampling including dead objects on a seven-second Model Map route (3461 then 3411 frames) attributed about 485 MB to rotate and 460 MB to grip, then 29 and 204 MB respectively. These are sample estimates of allocation traffic, not retained heap. Indexed quaternion and polygon access avoids iterator churn. Guard fingers reuse per-rig scratch space and immutable offsets. Packed data now decodes with native base64 or a typed loop, with direct int16 to float32 conversion. Four guard rig builds in Node took 32–39.1 before and 1.2–4.2 after. Compared 1000 poses per clan model against the baseline. Every matrix and muzzle position was identical.
* **GPU tail, open.** CDP recorded a 56.38 and later a 58.13 raster flush in Chrome's GPU process. In the latter trace, frame p99 was 4.1, p99.9 was 6, max 62, JS draw p99 was 1.3, major GC max 9.55 and no main-thread long task was reported. A control page with a WebGL layer and simple 2D composition also showed up to 48.58 in a raster flush but no warm frame longer than 24 in 13002 frames. A flush alone does not establish a driver or game cause. Keep GPU timing and rAF separate. Measure on a physical display with a second GPU and normal compositing before changing the render path.

## Client, rendering and delivery checks

* In a second loopback run with four staggered senders, median ack was 35.4–36.5, p99 51.4–51.5, median RTT 0.2–0.3. Peak socket buffer 176 B. The uncompressed local path used 256–260 kB/s per peer. Streaming deflate remains useful for the tunnel. It runs per peer after coalescing, with credentials and reliable events sent separately. The latency evidence supports retaining WebSocket and 20 Hz. This host has ample compute headroom in individual rooms. More ticks would multiply traffic and change the combat clock.
* Eight simulated players, 112 mobs and an extra ten projectiles per player per second through the real hit solver reached 86 simultaneous shots. Including deflate, mean 2.961, p99 7.586, max 18.432 with zero overruns in 1200 steps. This overload injection bypasses cooldowns only inside the isolated benchmark.
* Remaining allocations included partial wall silhouettes rebuilt for stationary actors. Model Map now reuses the precise list of inverse clip paths at identical feet coordinates, keyed weakly by actor. Moving by 0.001 units, material load and a new mesh invalidate the cache. An instrumented 12 s run after this pass gave draw mean/p99 0.836/1.4 and frame p99/p99.9 4.0/7.9. A first pass with just gradient caching measured 0.908/1.4. Spawn positions and aggro vary, so the difference cannot be credited to clipping alone. In particular a fully idle group used 0.18 instanced monster draws per frame at the existing 40 Hz atlas cadence, versus 1.88 while active. Bone rows use texSubImage2D on allocated storage. The atlas and contact masks remain full rate for combat. Low and Ultra routes produced p99 2.1 / 4.1 and maxima 6.1 / 59.9 on different runs.
* Seven actual Chrome guest rounds with held primary, repeated casts, movement, F10 toggles and six map reentries. In the trailing 2400 frames p99 stayed 4.1, p99.9 was 52.1 in the first round and 6.1–8 subsequently. No long-task event inside these measured active windows. After forced test-only collections the DOM had 1966–1967 nodes and 379 listeners. Heap bytes 21787612, 22509656, 22734580, 22780584, 22824800, 22930856, 22984052. Growth slowed but did not stop completely. No proof of indefinite stability. Export and subsequent removal of the overlay were exercised.
* Chrome 4× CPU throttle, three active windows, p99 27.9 / 16 / 14. Peak correction 4.90 units. The first window contained a 145.9 gap. The browser reported 140.3 for a slow animation frame with 9.2 in the main game callback and zero reported blocking duration. Later windows still reached 31.9–34 at p99.9. Faster unpacking solved a specific CPU cost but did not eliminate this cold tail. Loading and map transitions can still show long tasks. No guarantee of 240 Hz on this configuration.

## Architecture notes

The native cursor and CSS-pixel pointer path bypass per-move layout reads. Local motion uses integrated acceleration and a capped delta. Authoritative responses match the sent sequence, life and scene. Dedicated dash, portal, channel, knockback and spawn paths take precedence over normal prediction. No changes were made to client movement rates, server validation, damage, loot, AI scoring, sound triggers, combat rules or camera smoothing. The fixed step remains server-side. The existing camera, screen effects and local prediction still run at display cadence.

The client composites the WebGL terrain, actor atlases and transparent effects into a 2D canvas. Captain programs use KHR_parallel_shader_compile where available. Loading already prepares the roster and draws terrain behind the loading screen. There are synchronous startup shaders, separate worker rendering and async texture loads. The warm-path hooks found no recurring main-thread shader compilation in these routes. They cannot exclude worker stalls or cover every skin. No change to shader quality, resolution, materials, map data or display presets.

The asyncio loop owns all world mutations. Account requests, contacts, stats, result persistence, static reads and compression of static assets already use worker threads. Keep SQLite and backup policy unchanged. No production write or synthetic ranked workload was used. Deployment uses the Windows host and a Cloudflare Tunnel to loopback port 8736. A same-machine client routed via the public domain is a real tunnel measurement but cannot represent distant regions or production saturation.

## Diagnostics and reproduction

Press **F10** while playing to start or stop recording. F9 stays separate. **Ctrl+F10** downloads a local JSON trace. No new telemetry service. Screen statistics update twice per second. Inspect the 2400-frame window, 240 summaries, 1024 recent events and last eight automatic captures. Each capture takes up to 100 prior frames and approximately 300 ms of subsequent frames. Large corrections, long tasks or animation frames, rAF gaps, server misses, snapshot gaps and unusually high echo RTT can trigger captures. Hidden tabs reset gap tracking. Input time is event timestamp to next game callback, not click-to-photon. Lows are the reciprocal of the mean of the slowest 1% and 0.1% of durations. The trace's late field counts frames over 1.5 times the median.

Join frames, acknowledgement sequences and inbound events on the latest authoritative tick. Times are local performance milliseconds. The server offset is estimated by midpoint of the shortest round-trip probe. Add that offset to a local timestamp to compare to server monotonic milliseconds. The probe returns the last global tick, its work and lateness, cumulative overruns and skipped deadlines, last overrun metadata if present and that connection's queue depth. Server costs exclude work outside the step. Browser bytes are WebSocket payloads, excluding TLS and framing. GL calls exclude workers and 2D operations. GPU samples use disjoint timer queries when available, are asynchronous, and span main-thread contexts independently. Their sum is not total physical presentation time. JS heap reporting depends on browser support.

Use Python 3.12 and current Node with native WebSocket and Web Streams. Browser scripts require Chrome and playwright-core resolvable by Node. Use an otherwise idle machine. Never run synthetic stress against the public service. The real local socket tests temporarily populate the shared local test map.

```powershell
python -B -m unittest discover
node tools/test_motion.mjs
node tools/test_delivery.mjs
node tools/test_performance.mjs
node tools/test_watch_rig.mjs
node tools/bench_motion.mjs
node tools/bench_rig.mjs
python -B tools/bench_server.py --ticks 1200 --profile
python -B tools/bench_server.py --ticks 18000
python -B tools/bench_server.py --ticks 1800 --players 8 --volley 10
python -B tools/bench_ffa.py --rounds 4
```

With the local server running via `python -B server.py --local` on 127.0.0.1 port 8734, run each script separately.

```powershell
node tools/bench_peers.mjs 18 4
node tools/bench_peers.mjs 18 4 stagger
node tools/bench_peers.mjs 15 8
node tools/bench_browser.cjs 12
node tools/bench_session.cjs 7
```

* Motion rows are refresh rate, two-second local travel and a dictionary of hold percentage, RMS speed error, peak speed, p95 presentation delay and peak queue length. These are deterministic ordered arrivals. Artificial loss is modeled as TCP head-of-line delay. No real packets were dropped. For a numerical reference, pass a trusted checkout of 78d4f89 to `node tools/bench_rig.mjs` as its first argument.
* Server and browser timing arrays contain mean, p95, p99, p99.9 and maximum. Socket arrays are count, median, p95, p99 and maximum. Browser frame thresholds compare elapsed time against nominal budgets independent of the actual monitor. Set QUALITY to Low or Ultra, PROFILE to 1 for V8 sampling, TRACE to 1 for gradient callers, TIMELINE to 1 for CDP or GUARDS to 1 for batch samples. Use separate runs. Software rendering can be forced with the SOFTWARE environment variable. Session runs allow THROTTLE=4 for a CPU slowdown and COLLECT=1 to collect outside each active measurement. The test scripts own their temporary browser profiles.
* Use `node tools/bench_live.cjs` for one short passive lobby sample from the public origin. Optional `--pair` additionally runs two guest decoders sharing that lobby. No ranked joins or database writes. Live percentile arrays omit the count.
* Baseline checkpoints are Git revision 78d4f89 and this log. Use the same hardware, renderer, zone data, window size and loading state. Run the harnesses from the new revision alongside a separate reference checkout for compatible routes. Older servers lack diagnostic probes, and older clients lack the F10 interface. Avoid comparing profiled timing to uninstrumented timing.

## Release checks and remaining backlog

The final 12 s Chrome loop on this host had 6065 hub frames and 5910 Model Map frames. Frame p95/p99/p99.9/max were 2.1/2.1/4.1/54 in the hub and 2.1/4.0/8/56 in the map. One interval in each exceeded 16.67. Six and eighteen respectively exceeded 4.17. Draw CPU mean/p99 were 0.518/0.9 and 0.810/1.3. Hub draw is within run-to-run noise of the original 0.506/0.8. The stable improvement there is gradient churn. Software Vulkan via SwiftShader was exceptionally slow at the same default resolution, just 34 frames with p99 2130 and one long task of 4126. This is a fallback stress result with other tests running, not a second physical GPU. Hardware WebGL2 acceleration is required for these budgets.

Retested the synthetic 86-shot overload over 1800 steps. Total p99 was 7.156, peak 20.571 and no overruns. Two further complete FFA rounds reached score in the same step counts, gate costs 2.471 and 2.456. All 414 Python tests passed. Of 45 Node test modules, 43 passed. Existing failures were reproduced against 78d4f89 in isolation. The ghost aura fixture lacks the claw flag at the third strike (test_ghost_aura.mjs line 31). The satchel test expects a Monk pack attachment at test_satchel.mjs line 60. These are tracked separately and their assertions were not relaxed. Targeted socket tests also exercised reliable event order, button transitions under congestion, overflow and compressed Unicode.

|Priority and status|Evidence and change|Next check|
|---|---|---|
|High, mitigated|Windows timer jitter, NPC navigation and gate spike improved in repeated runs. Catch-up caps at two steps. The clock uses one pending sleep on Windows.|Monitor skipped steps, active rooms and lastOverrun on a busy host. One isolated accelerated 97 ms sample has not repeated.|
|High, mitigated|Ordered delivery burst holds fell substantially. Plain frames bypass the decoder queue. Outbox caps at 512 entries or 4 MiB. A stalled transport is aborted after 10 s of blocked drain. Client decode caps at 512 waiting entries or 8 MiB. Redundant state thins above 32 KiB and the client closes above 1 MiB to resync.|Check real cross-region jitter and outage resumes. Queue limits are safety bounds. They cannot restore packets during a physical outage.|
|High, open|Intermittent long GPU flushes and cold combat gaps persist despite lower CPU work. No repeatable recurring warm shader compile in the traced paths.|Compare F10 and system presentation traces on a second physical GPU and fixed refresh monitor. Isolate compositing, driver scheduling and worker GL under the same spawn and action sequence. Never infer input-to-photon timing from rAF alone.|
|Medium, open|DOM and listener counts stayed stable in repeated transitions. Heap trended up by 1.2 MB in seven rounds including first-use caches.|Run a multihour browser soak and compare retained paths and GPU memory after the caches settle. Repeat with all hero variants and real WAN peers.|
|Medium, open|Two pre-existing animation-related test failures and no exhaustive visual diff for every effect.|Check the intended fixture and attachment contract separately. Retain the exact rig and occlusion tests.|

Production recommendation is hardware-accelerated WebGL2, normal display scheduling, existing visual presets, Python 3.12 on this Windows host, 20 Hz and negotiated streaming deflate. Leave F10 off except while sampling. Keep static asset serving, rank storage and the tunnel on their existing paths. Capacity for concurrent full rooms, remote-region routing, all cosmetic variants and physical monitor latency have not been certified.

## Public release verification

Gameplay revision 86d0b9ee33fee1557ba3cf86a3ae73bafcf56156 was confirmed at origin/master. The Windows panel showed zero players and zero matches before restart and Online afterwards. The public instance matched port 8736, the local test service responded at 127.0.0.1 port 8734 and all 18 changed JS modules matched local bytes through the public import map.

|Real public lobby via Chrome|Updates|Median gap|p95|p99|Maximum|
|---|---:|---:|---:|---:|---:|
|Single guest before|189|49.5|67.5|71.1|74.0|
|Single guest after|190|50.0|51.6|56.5|57.5|
|Two simultaneous guests after, first|192|50.0|52.4|54.1|54.4|
|Two simultaneous guests after, second|192|49.9|51.5|54.1|54.3|

Each sample lasted about 9.5 seconds. The guests in the pair each received 192 binary frames and saw each other through the production decoder. Nine echo probes in the single-guest run gave median RTT 6.3 and maximum 10.9. Sampled server work had median 0.13 and max 0.25. An additional visit through the real menu verified F10 opening, receipt of live tick 1629, zero cumulative overruns or skipped steps at that point, and clean overlay removal. No public stress test or competitive game was started. Do not extrapolate these short lobby measurements to distant players or a busy match.

## 2K lobby and Practice Range

The four shared ship finishes now use 2048 × 2048 with full mip chains. The other decks upload their teak arrays on first use. Portal lettering and stable overhead plates reuse native-resolution canvas tiles. Health transitions, flashes and other animated overlays still paint live.

Local Chrome 159 on NVIDIA, High, 1920 × 1080 viewport, 2592 × 1458 drawing buffer. Each run sampled 12 seconds of camera movement after warmup, with M1 held in the range. Baseline was ab5f4a7. Run `node tools/bench_lounge.cjs updated 12 <output-directory>` with playwright-core available and the local server running.

|Scene|FPS before|FPS after|p95 frame gap before|p95 frame gap after|
|---|---:|---:|---:|---:|
|Lobby|495.3|496.4|2.1 ms|2.1 ms|
|Practice Range|429.6|488.7|4.0 ms|2.1 ms|

These rates measure headless Chrome animation callbacks. Actual display refresh and other hardware will differ. A materials-only run measured 423.7 FPS in the range. The improvement came with HUD caching. A separate cold Model Map combat run with `tools/bench_pacing.cjs` still had a 108 ms gap.

## Cold lobby and island combat at 2K

A Chrome GPU trace placed the longest gaps in command buffer flushes during 2D rasterization. The client now exercises the HUD, damage flash, dash and combat effects on a temporary canvas during loading. The lobby waits for the hero snapshot and first draw before revealing the deck. A missing snapshot has a one-second fallback. Direct Model Map entry keeps its existing loading flow.

Projectiles share up to 16 light textures, keyed by color, radius and tail. Pickup flights share three light textures. The animation, position, lighting blend and game rules are unchanged. Palette conversions run on temporary CPU canvases. The main canvas, WebGL settings, environment textures and resolution budgets are unchanged.

At 1×, 1.35×, 1.65× and 2.4× scale, the mean absolute difference per affected RGB channel against the previous canvas painters was 0.33/255 for a hero projectile, 0.35/255 for a projectile with a tail and 0.94/255 for a pickup flight. Maximum channel differences were 2, 27 and 6 respectively. Cached light textures are resampled when drawn.

Run with a local server, Chrome and playwright-core on NODE_PATH.

```powershell
$env:COLD_START="1"
$env:CASTS="1"
$env:PACE_TRACE="1"
node tools/bench_pacing.cjs 30 hub model
```

Local Chrome 159, NVIDIA RTX 5070 Ti, 1600 × 900 viewport. Each scene starts in a fresh browser, moving in a square with M1 held and Q, E, R and Space in sequence. The timer starts on entry to play, excluding menu and loading time. Measurements use the gap between actual animation callbacks. Both versions use 2K.

|Scene and drawing buffer|Build|Seconds|Mean callbacks/s|p99 ms|Max ms|Over 40 ms|
|---|---|---:|---:|---:|---:|---:|
|Lobby High, 2160 × 1215|2360297|18.15|491|2.5|102.2|2|
|Lobby High, 2160 × 1215|Updated|30.19|498|2.6|10.2|0|
|Model Map Medium, 1600 × 900|2360297|18.16|430|4.2|66.8|3|
|Model Map Medium, 1600 × 900|Updated|30.24|438|4.1|24.6|0|

The baseline used the same local game with the previous JS files served to the test page from Git. The updated Model Map run earned 424 gold and had one callback gap over 16.7 ms. The two builds saw different encounters in the shared instance. An earlier intermediate lobby run still had an isolated 108.6 ms pause. These are sample maxima and headless browser callback rates. They do not establish physical display latency, a sustained FPS gain or a guarantee of zero stalls on every machine. Model Map uses the FFA renderer. No four-player match was measured.

## Hero selection and first-use stalls after 2137bcf

Use a disposable local instance. Run the same script against the previous checkout and the candidate. Keep the two servers and the Chrome jobs separate. This uses installed Chrome and requires playwright-core on NODE_PATH. Output JSON stays in the working directory.

```powershell
$env:TRACE='1'
$env:DIAG='1'
$env:SECONDS_PER_SCENE=30
node tools/bench_stability.cjs http://127.0.0.1:8734 baseline picker hub model
$env:TRACE=''
$env:DIAG=''
$env:SECONDS_PER_SCENE=45
node tools/bench_stability.cjs http://127.0.0.1:8734 plain hub model
```

Chrome 159 headless, ANGLE D3D11, RTX 5070 Ti, 1600 × 900 viewport, default High Practice Range and Medium Model Map. The harness injects timing hooks into the test page only. Each scene uses a fresh browser context with request interception. The initial ten choices include the first roster lap and some revisits. Preview latency ends when the UI has drawn a frame and cleared aria-busy, polled every 6 ms. The rapid lap instead counts previews ready by the next selection, spaced about 85 ms apart. The worker cache uses a device-dependent estimate, up to 9 rigs and 960 MiB on the test PC and 4 rigs and 320 MiB on the conservative path. These figures are approximate and exclude untracked GPU allocations. Exiting selection releases the worker.

|Profiled load or interaction|Before|After|
|---|---:|---:|
|Initial roster, mean ms|529.12|471.29|
|20 revisits, mean ms|175.16|7.59|
|Preview worker restarts during revisits|7|0|
|Rapid previews ready by next click|2/60|60/60|
|28 skin changes, mean ms|11.62|11.46|
|10 guide cycles, max interval ms|33.8|32.3|
|Practice entry, tasks ≥50 ms|3|1|
|Map entry, tasks ≥50 ms|10|1|
|Map entry, max frame interval ms|2167.8|68.1|

On entry the old terrain link immediately queried the driver. The renderer now starts its programs together and defers layout upload. The longest interval is the worst individual gap during loading. The full map still takes seconds to prepare. During play the first dodge triggered an extra 46–58 ms GPU raster task. Moving Space to the first input moved the task with it. Preparing the actual ribbon and crystal painters before play removed that task from the next trace. The first draw of a cold hero or skin can still stall the GPU process.

|Profiled play|Mean ms|p95|p99|p99.9|Max ms|1% low|0.1% low|>16.67 ms|CPU mean ms|GPU sample mean ms|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|Practice before|2.033|2.1|2.2|6.7|222.4|159.2|39.2|3|0.609|0.755|
|Practice after|2.017|2.1|2.2|6.8|31.9|217.2|111.5|1|0.650|0.772|
|Map before|2.248|3.3|4.0|8.5|13.3|165.5|107.1|0|0.891|0.957|
|Map after|2.313|3.6|4.1|8.1|25.0|155.2|91.5|1|0.943|1.002|

Lows use the reciprocal of the mean of the slowest intervals. CPU measures the game callback. GPU samples are asynchronous per WebGL context and exclude compositor time. Input measures event timestamp to callback end. Headless frames do not measure display scanout. No play segment above recorded a main-thread long task. The untraced control had **more** gaps over 16.67 ms in the candidate (Practice 1 → 19, map 1 → 22). Many appeared about one second apart outside the game callback. A separate blank-page control also recorded the same pair of long gaps as a subsequent soak run, including a 154.2 ms interval. This does not establish a cause for the periodic gaps. Scene contents vary between runs. There is no demonstrated steady-state FPS gain.

For the CPU allocation check run `node tools/bench_rig.mjs <previous-checkout>` before profiling. All 4,000 guard palettes and arrow sockets matched exactly. A separate paired V8 allocation sample (including collected objects) estimated 1,399 MB over 5,098 map frames before and 602 MB over 5,176 frames after. This is roughly 274 → 116 MB per thousand frames. Most of the old cost came from temporary pose, wrist and weapon transforms. Only callers that consume the result immediately reuse world-pose storage. The allocation result does not imply a corresponding reduction in live memory or GC pauses.

|Profiled play|Input p95 ms|Snapshot jitter p95 ms|GC events ≥0.5 ms|GC p95 ms|JS heap MB start/end/peak|GL draw calls p95|
|---|---:|---:|---:|---:|---|---:|
|Practice before|2.5|1.8|33|4.51|30/31/50|47|
|Practice after|2.7|2.2|28|5.03|22/32/50|47|
|Map before|3.9|5.4|41|7.36|52/60/64|17|
|Map after|3.6|4.7|56|7.43|44/56/61|17|

Jitter here is the absolute change between consecutive local snapshot intervals. The GC sample covers the renderer main thread. The heap figures exclude VRAM. A separate four-cycle map and Practice test measured 24.84 / 25.47 / 25.66 / 25.77 MB after forced GC, with 389 / 390 / 390 / 390 event listeners. This does not exclude long-session leaks.

Two roughly 100-second runs recorded 49,658 Practice frames (8 gaps over 16.67 ms, maximum 154.2 ms, heap 35 → 34 MB) and 44,753 map frames (23 gaps, maximum 137.4 ms, heap 58 → 70 MB). The map run used one browser and three network peers with synthetic delay and dropped position updates. It saw up to 112 mobs and six shots. No main-thread long tasks were observed during these play blocks.

Five simulated FFA games reached results, with one tick of 51.61 ms in a scripted four-slot run. A separate server volley test with four players and up to 85 shots had a p99 of 11.49 ms over 1,500 ticks. Four WebSocket peers with synthetic delay and 0–4% dropped replaceable outgoing updates measured median RTTs of 29, 80, 129 and 200 ms. This simulates missing state updates at application level. Physical packet loss and a full four-human online match remain untested. No server tick, prediction, input, interpolation, gameplay or graphics quality settings changed.

### Untraced controls and remaining risks

A second control reversed the order and intercepted the changed modules for both builds on the same local server. It used the same 45 input steps per scene as the first control. Values below run from the old to the new code regardless of test order.

|Run|Mean ms|p99 ms|p99.9 ms|Max ms|Gaps >16.67 ms|
|---|---|---|---|---|---|
|Practice, original first|2.013 → 2.042|2.2 → 2.2|6.5 → 15.2|47.9 → 35.3|1 → 19|
|Practice, new first|2.028 → 2.038|2.2 → 2.2|7.0 → 8.1|54.1 → 87.2|10 → 17|
|Map, original first|2.103 → 2.139|3.6 → 3.9|7.4 → 17.5|18.9 → 33.3|1 → 22|
|Map, new first|2.197 → 2.232|4.0 → 4.0|12.4 → 7.2|34.4 → 29.1|16 → 2|

The reverse run reproduced the map entry improvement (2,190.5 → 72.5 ms worst gap). It also recorded a 679.7 ms Practice entry gap on the new build versus 126.7 ms on the old one. That outlier was absent in the other default Practice runs. The recurring second-spaced gaps also occurred in the old build. Both untraced comparisons recorded more gaps during Practice on the new build. This remains a regression risk. A visible Chrome run with GPU and compositor presentation timestamps on the affected display would help distinguish dropped presentations from delayed callbacks.

A subsequent 48-step Chrome GPU and compositor trace recorded 11 Practice play gaps over 16.67 ms (maximum 31.7 ms) with a 3.2 ms maximum game callback. Only four stall marks survived the trace buffer. None overlapped a recorded task longer than 9.5 ms in that window. This limited sample cannot rule out driver or compositor delays.
