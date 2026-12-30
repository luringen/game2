# Model Map materials

The [wall and coast catalogue](walls.md) records original sizes, source crops
and final atlas regions, including the corner walls,
ice walls, court, quayside, waterfalls, headlands and wrecks. The palms come from
`img/harbor/Emerald_Palms.png`. The other originals live here. The runtime
colour images in `img/model-map` use learned super-resolution to reach
4096 × 4096. The lobby portal retains its own mesh, animated procedural
water and rune shaders. Only Model Map adds the stone and gilt ornament.

Run `node tools/bake_model_map.cjs` from the repository root with
`playwright-core` and Chrome available. Pass one or more asset names to
rebuild only those outputs. The bake matches opposite edges on repeating
materials, then learns two sets of prediction filters per image with an
intermediate lossless PNG. The combined 2048 × 2048 masters use one
learned 2× pass. Pass `crest` for all five paintings in that atlas.
Use `cooper haven leaves lumen reefs orrery biomes crest` for the [district walls, ground and original prompts](walls.md).

The `slate` bake reads `flagstone.png` and also rebuilds `relief`. The latter
encodes tangent-space normal XY and roughness in RGB from three scales of
the stone. The previous slate and garden paintings remain archived.
The marble painting now supplies the arena floor through the haven atlas.
Run `node tools/model_routes.cjs` with Node 22.2+ to rebuild the path field.
RG stores the wrapped arc-length phase, B the transverse coordinate and
A the blended signed distance to the edges of the Catmull–Rom paths.
The fragment shader follows this field, blending back to the underlying
stone at junctions. The same distance field cuts through the four district
materials. Each district has two crystal fields, two walled camps and a
smaller patch around the freestanding wall. Paths end at a stair, a portal
or another lane. Both data maps use linear RGBA8 and bypass BC7.

| Painting | Retained source region, px | Runtime image, px | Use |
| --- | --- | --- | --- |
| parquet | 1052 × 1049 | 4096 × 4096 | Indoor galleries and corner terraces |
| admiralty | 1254 × 1254 | 4096 × 4096 | Panel, lamp, cap, timber and stair atlas |
| cooper | 1254 × 1254 | 4096 × 4096 | Cask, quay, fishing gear, slate shelves, springs, maple and amethyst panels |
| lumen | 1254 × 1254 | 4096 × 4096 | Obelisk, autumn walls, stair corners and headlands |
| routes (PNG) | 4096 × 4096 | 4096 × 4096 | Spline coordinates and width mask |
| slate (flagstone.png) | 1147 × 1074 | 4096 × 4096 | Roads, arena, courtyards and portal steps |
| relief | 4096 × 4096 | 4096 × 4096 | Normals and roughness from slate |
| glade + rime + loam + indigo | four 1254 × 1254 | 4096 × 4096 | Green harbour, frost, autumn and amethyst |
| leaves | 1254 × 1254 | 4096 × 4096 | Ivy, flowers, planter, rope, amethyst walls, helm statue, court lamps, reliefs and seals |
| orrery | 1254 × 1254 | 4096 × 4096 | Globe, pendant lantern, both wrecks, amethyst vein and mooring |
| crest + smuggler + portal + Emerald_Palms + sedge | 1448 × 1086 + 1983 × 793 + three 1254 × 1254 | 4096 × 4096 | Pirate insignia, pennant fence, portal fittings, palms and meadow grass |
| haven | 627 × 485 | 4096 × 4096 | Lantern ropes, nets, marble, anchors, frost and amethyst walls |
| basalt | 1148 × 1064 | 4096 × 4096 | Exposed cliffs |
| salon | 1254 × 1254 | 4096 × 4096 | Terrace rugs |
| reefs | two 627 × 627 | 4096 × 4096 | Coastal shelves, ferns, wildflowers, moss, capstone and wave crest |
| ocean | 1061 × 1148 | 4096 × 4096 | Two moving wave layers and shore foam |

Reefs keeps two 627 × 627 foliage cells and leaves keeps four. Each
occupies 1254 × 1254 pixels in-game. The biomes atlas uses a 2508 × 2508
master with four 1254 × 1254 paintings. A single learned pass produces
2048 × 2048 per district. The older round beds are archived in biomes.png.
The admiralty atlas contains a
908 × 589 panel (2966 × 1925 in-game), a 163 × 586 lantern (532 × 1913),
a 148 × 124 cap (483 × 406) and a 1179 × 621 timber panel (3850 × 2028).
The globe and lantern in orrery use 418 × 745 and 261 × 702 regions
(836 × 1490 and 522 × 1404 in-game). The crest
and fence measure 2896 × 2172 and 3966 × 1586 in the game. Each side
of the atlas holds four 268 × 268 cells before super-resolution and 536 × 536
each after. Each source crop is 627 × 627 except for the second right slot,
which uses the entire 1254 × 1254 sedge sheet. The cask and obelisk each occupy
2508 × 2508 pixels in their respective atlases. Haven retains a 627 × 297
pennant (1254 × 594 in-game).
Dimensions are rounded from UV bounds. Each of the 63 wall, coast and court
regions is listed separately in [walls.md](walls.md).

The renderer reads color in sRGB, shades in linear light and encodes once
for the display. Each texture has 13 mip levels and up to 8× anisotropy.
A worker compresses colour and cutout alpha to BC7 on compatible devices.
It prioritises coverage along cutout edges and alpha-weights the mip colours.
The fallback uses SRGB8_ALPHA8. The 16 textures total approximately
44.7 MiB on the wire and 469 MiB of GPU memory with BC7, including mipmaps.
The uncompressed GPU fallback needs about 1365 MiB. The F6 panel
can switch to grey geometry. No surface affects the physics or map data.
