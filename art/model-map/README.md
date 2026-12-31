# Model Map and FFA materials

Both modes load 23 materials at 2048 × 2048 on every preset. After
rebuilding the masters, run `node tools/pack_model_2k.cjs` from the root
with Node 22.2+, Chrome and playwright-core, then `node tools/test_model_map.mjs`.
Ship the 21 generated files in `img/model-map/2k`. The two existing portal
images already have the right size. Only the offline tool reads the 4K
masters. It halves each axis and filters each packed PNG channel independently
to preserve geometry data even where the fourth channel is zero.

### Source art and offline masters

The [atlas catalogue](meridian.md) records the packed regions for the
arena, walls and coast. The [previous catalogue](walls.md)
documents the earlier district paintings. The palms come from
`img/harbor/Emerald_Palms.png`. The other originals live here. The master
colour images in `img/model-map` use learned super-resolution to reach
4096 × 4096 for world materials and 2048 × 2048 for portal layers.
Model Map draws the hand-painted gates in a separate pass and shares
the animated water shader with the lobby. The lobby keeps its own mesh.

For the basalt kit, run `node tools/bake_model_basalt.cjs` from the root.
The [channel table](meridian.md) lists the native 4096 × 4096 drawings
and the 1254 × 1254 brush sources. No super-resolution pass is applied
to the new wall materials.

Run `node tools/bake_model_map.cjs` from the repository root with
`playwright-core` and Chrome available. Pass one or more asset names to
rebuild only those outputs. The bake matches opposite edges on repeating
materials, then learns two sets of prediction filters per image with an
intermediate lossless PNG. The combined 2048 × 2048 masters use one
learned 2× pass. Pass `crest` for all five paintings in that atlas.
See [the bake instructions](meridian.md) for a selective rebuild.

Run `node tools/bake_model_map.cjs tidalArch tidalSill lumen`
to rebuild the gates and coastal planting. The four PNG originals are
1254 × 1254. Each gate painting uses one learned pass to reach 2048 × 2048.
The two coastal paintings share the existing 2048 × 2048 lumen master.
The tables give the master sizes after reconstruction. Divide world
region dimensions by two for the game. Portal region sizes are unchanged.

| Original | Layer | Source region, px | Master region, px |
| --- | --- | --- | --- |
| tidalArch | North arch | 1254 × 1254 | 2048 × 2048 |
| tidalSill | Side and south coping and inlay | 1254 × 1254 | 2048 × 2048 |
| westbank | emberBank | 405 × 1254 | 610 × 1888 |
| westbank | tidalGarden | 716 × 972 | 1432 × 1944 |
| southbank | emberShelf | 1254 × 275 | 840 × 184 |
| southbank | quartzShelf | 1254 × 258 | 840 × 172 |
| southbank | southGarden | 1254 × 490 | 840 × 328 |

### Graphite paving

Run `node tools/bake_model_map.cjs slate` to build both stone maps from the
original 1254 × 1254 `flagstone.png`. The bake blends the edges of the
1147 × 1074 repeat, squares it to 1148 × 1148 and uses learned reconstruction
at 2296 × 2296 and 4096 × 4096. The earlier brass road painting
(`causeway.png`) remains archived. The linear relief map encodes tangent-space
normal XY and roughness in RGB from three scales of the finished stone.
The arena also samples the marble painting through the haven atlas.
Run `node tools/model_routes.cjs` with Node 22.2+ to rebuild the path field.
RG encodes the paving joint phase along the nearest bevel and B the edge
orientation. A stores the distance to the perimeter of the expanded path
network. Its midpoint defines the kerb. A narrow stone bevel, the contact
shadow and the fade from mist to clear paving all follow this field.
Each district has a diamond court, two walled camps and planted beds.
Paths end at a stair, a portal or another lane. Both data maps use linear RGBA8 and bypass BC7.

| Painting | Retained source region, px | Master image, px | Use |
| --- | --- | --- | --- |
| parquet | 1052 × 1049 | 4096 × 4096 | Indoor galleries and corner terraces |
| admiralty | 1254 × 1254 | 4096 × 4096 | Panel, lamp, cap, timber and stair atlas |
| cooper | 1254 × 1254 | 4096 × 4096 | Cask, slate shelves and springs |
| lumen | 1254 × 1254 | 4096 × 4096 | Vents, foliage, glowing shores, fires and headlands |
| routes (PNG) | 4096 × 4096 | 4096 × 4096 | Bevelled path field |
| slate (flagstone.png) | 1147 × 1074 | 4096 × 4096 | Roads, arena, courtyards and outcrops |
| relief | 4096 × 4096 | 4096 × 4096 | Normals and roughness from slate |
| glade + rime + loam + indigo | four 1254 × 1254 | 4096 × 4096 | Indigo harbour, frost, autumn and amethyst |
| leaves | 1254 × 1254 | 4096 × 4096 | Ivy, flowers, planter, rope and amethyst foliage |
| orrery | 1254 × 1254 | 4096 × 4096 | Globe, pendant lantern, both wrecks and mooring |
| crest + windrose + portal + Emerald_Palms + sedge | 1448 × 1086 + 2206 × 713 + three 1254 × 1254 | 4096 × 4096 | Pirate insignia, compass drape, portal fittings, palms and meadow grass |
| haven | 627 × 485 + painted cells | 4096 × 4096 | Lantern ropes, foliage, marble and anchors |
| basalt-blocks, basalt-crowns, basalt-carving | 4096 × 4096 per channel | 4096 × 4096 each | Courses, piers, coping, steps, scrolls and weathering |
| basalt-mineral | 2 × 1254 × 1254 brushes and 4096 × 4096 drawings | 4096 × 4096 | Native-scale stone, fasteners and crystals |
| basalt-lantern | 4096 × 4096 | 4096 × 4096 | Black iron lantern with amber glass at the base steps |
| basalt | 1148 × 1064 | 4096 × 4096 | Exposed cliffs |
| salon | 1254 × 1254 | 4096 × 4096 | Terrace rugs |
| reefs | two 627 × 627 | 4096 × 4096 | Coastal shelves, ferns and wildflowers |
| ocean | 1061 × 1148 | 4096 × 4096 | Two moving wave layers and shore foam |

Reefs keeps two 627 × 627 foliage cells and leaves keeps four. Each
occupies 1254 × 1254 pixels in the master. The biomes atlas uses a 2508 × 2508
master with four 1254 × 1254 paintings. A single learned pass produces
2048 × 2048 per district. The older round beds are archived in biomes.png.
The admiralty atlas contains a
908 × 589 panel (2966 × 1925 in the master), a 163 × 586 lantern (532 × 1913),
a 148 × 124 cap (483 × 406) and a 1179 × 621 timber panel (3850 × 2028).
The globe and lantern in orrery use 418 × 745 and 261 × 702 regions
(836 × 1490 and 522 × 1404 in the master). The crest
and compass drape measure 2896 × 2172 and 4096 × 1324 in the master.
The two northern bases share the transparent [windrose painting](windrose.png)
generated from the player's reference. The bake packs it at 2048 × 662
before the learned 2× reconstruction. Each side
of the atlas holds four 268 × 268 cells before super-resolution and 536 × 536
each after. Each source crop is 627 × 627 except for the second right slot,
which uses the entire 1254 × 1254 sedge sheet. The cask occupies
2508 × 2508 pixels in cooper. The same atlas holds two pieces of the
[1774 × 887 tidefire painting](tidefire.png). The 920 × 636 brazier and
712 × 562 relief occupy 1840 × 1272 and 1424 × 1124 pixels after the
same 2× reconstruction. Haven retains a 627 × 297
pennant (1254 × 594 in the master).
Dimensions are rounded from UV bounds. The packed wall, coast and court
regions are listed in [meridian.md](meridian.md).

### Runtime cost

The renderer reads color in sRGB, shades in linear light and encodes once
for the display. All textures have 12 mip levels and support up to 8× anisotropy.
A worker compresses colour and cutout alpha to BC7 on compatible devices.
It prioritises coverage along cutout edges and alpha-weights the mip colours.
The fallback uses SRGB8_ALPHA8. The 23 files total 27.6 MiB, down from
83.1 MiB. The six packed PNG layers and linear relief map bypass BC7.
Including all mip levels, these 23 textures need about 235 MiB with BC7
or 491 MiB without it, down from 907 MiB or 1835 MiB respectively.
This estimate excludes framebuffers and driver overhead. The F6 panel
can switch to grey geometry. No surface affects the physics or map data.

### Lighting and comparison view

Model Map bakes a 2048 × 2048 R8 coverage mask from the textured island
mesh on upload. Its mip levels guide the moving shore foam and mist in
world space. The HDR pass uses the scene alpha for water coverage and
resolves highlights before characters, attacks and the HUD. Campaign and
the lobby retain their own colour transform.

For the variant A comparison, upload `harbor.layout(chart=harbor.model_chart({}))`
to `ModelRenderer`, wait for materials, leave the hunt inactive and
freeze the render clock at 7250 ms. Capture the bare canvas with
`render(1254, 1254, -186.584532, -201.889154, 6799.844776, 6808.952768)`.
The compass centre projects to (612, 617) and the four team diamonds to
columns 277 and 947 on rows 287 and 941. The normal zoom checks use
1280 × 720, scale 0.726503226 and pitch 0.91. These are capture parameters
only. The match camera continues to follow the player.
