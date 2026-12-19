# Rogue Seas rendering and simulation

## Baseline and engineering choices

The rollback reference is d3a6c94. It uses browser ES modules, Canvas 2D
sprites, cached deck canvases and a Python asyncio WebSocket server. The
server owns the lobby, scores, cooldown validation, bots, replay and match
phases. Human movement runs on the client and sends positions at 20 Hz.
Account storage and SR persistence are separate from drawing.

Keep the world coordinates and top-down hit shapes shared with the existing
maps. A full scene graph migration to Three.js or PixiJS would require a
second representation of the current path art, dynamic portrait layers and
replay effects. Instead the new renderer layers a WebGL2 water pass, baked
tangent-space normals for oak, contact and projected shadows, additive light
sprites, actors and a screen-space vignette beneath the native HUD. No new
production dependency, external asset host or server GPU is required.

1. Bake static materials at deck creation, including the idle warm-up path.
2. Integrate motion and dash by elapsed time. Resolve the 2D movement vector
   in steps of at most eight world units. Blend feet from world displacement
   projected on the aim basis. Apply the same pose sampling to replay.
3. Render the sea in world coordinates with a margin for camera movement.
   Reuse cached frames between water updates. Low and unsupported WebGL2
   contexts use the Canvas ocean. The graphics selector caps DPR at
   1 / 1.3 / 1.65 / 2. Auto samples three-second windows, drops a level below
   49 FPS and requires four consecutive windows above 58 FPS to step up.
4. Keep aim conversion on the exact camera used to draw. Apply presentation
   effects before the HUD so labels and hit confirmation remain crisp.
5. Advance server simulation at 50 ms intervals, at most two catch-up steps.
   Echo bounded state sequence numbers. Reconcile small corrections against
   a 32-entry send history. Use the acknowledgement interval, including
   snapshot wait, as a latency estimate for cosmetic projectiles only.
   Projectile range checks can use a matching contact from the previous
   140 ms of history, bounded by death, protection, shield and dash flags.
   This is not a full server simulation of human inputs.

## Local verification

Two guest browsers shared one local room with bots filling empty slots.
The test harness started each mode on the server and shortened rounds for
replay and end-screen checks. Both clients reached highlight, result, rank
progression and the lobby in all four modes. The separate latency pass
injected 65 ms delay on outbound WebSocket sends. Movement integration was
checked at 30, 60, 90, 120, 144 and 240 Hz. A portrait test used three touch
contacts for movement, held aim and grenade. Presets were checked at DPR 1
and 2.

Approximate requestAnimationFrame callbacks per second in short local
headless Chrome samples, 1280×720 desktop and 844×390 touch emulation.
The upgraded sample follows the water-cache optimization. Bot choices and
camera positions vary. These are throughput samples, not sustained display
FPS, frame-time percentiles or measurements on mobile hardware.

| Scene | Baseline desktop | Updated desktop | Baseline touch | Updated touch |
|---|---:|---:|---:|---:|
| Lobby | 444 | 430 | 455 | 437 |
| Deathmatch | 415 | 389 | 419 | 392 |
| Capture the Flag | 422 | 365 | 424 | 367 |
| King of the Hill | 434 | 417 | 436 | 421 |
| Monster Mode | 414 | 405 | 408 | 406 |

Remaining validation includes sustained 120 Hz and 60 Hz runs on real
hardware, iOS Safari, full-duration competitive matches and signed-in SR.
The test sessions used guest accounts and did not update live ranks.
