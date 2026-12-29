# Model Map materials

This directory keeps the original paintings. Fifteen sources measure
1254 × 1254. The crest measures 1448 × 1086 and the smuggler fence 1983 × 793.
Only Model Map uses the 4096 × 4096 WebP textures in `img/model-map`.
These are super-resolved images, not native 4K paintings. The existing
lobby portal uses its own mesh, animated procedural water and rune shaders.
It shares the admiralty atlas for surface detail on this map.

Run `node tools/bake_model_map.cjs` from the repository root with
`playwright-core` and Chrome available. Pass one or more asset names to
rebuild only those outputs. The bake matches opposite edges on repeating
materials, then learns two sets of prediction filters per image with an
intermediate lossless PNG. The combined 2048 × 2048 crest and smuggler
atlas uses one learned 2× pass. To rebuild both, pass `crest`. Material scale and thresholds are independent
of display resolution.

| Painting | Retained source region, px | Runtime image, px | Use |
| --- | --- | --- | --- |
| parquet | 1052 × 1049 | 4096 × 4096 | Indoor galleries and corner terraces |
| admiralty | 1254 × 1254 | 4096 × 4096 | Panel, lamp, cap, timber and stair atlas |
| cooper | 1254 × 1254 | 4096 × 4096 | Transparent cask |
| lumen | 1254 × 1254 | 4096 × 4096 | Transparent obelisk |
| marble | 1147 × 1024 | 4096 × 4096 | Blue courtyard slabs and brass inlay bed |
| slate | 1147 × 993 | 4096 × 4096 | Rough stone for the outer courtyards |
| garden | 1254 × 1254 | 4096 × 4096 | Moss, grass and cobbled rim |
| biomes | 1254 × 1254 | 4096 × 4096 | Green harbour, frost, autumn and amethyst |
| leaves | 1254 × 1254 | 4096 × 4096 | Ivy, flowers, planter and rope |
| orrery | 1254 × 1254 | 4096 × 4096 | Globe, pendant lantern and both inset arena friezes |
| crest + smuggler | 1448 × 1086 + 1983 × 793 | 4096 × 4096 | Pirate insignia and pennant fence |
| haven | 1254 × 1254 | 4096 × 4096 | Chart table, lantern ropes and two statues |
| basalt | 1148 × 1064 | 4096 × 4096 | Arena and exposed cliffs |
| salon | 1254 × 1254 | 4096 × 4096 | Terrace rugs |
| reefs | 1254 × 1254 | 4096 × 4096 | Two rocks, ferns and wildflowers |
| ocean | 1061 × 1148 | 4096 × 4096 | Two moving wave layers and shore foam |

The reefs, leaves and biomes atlases each have four 627 × 627 cells covering
2048 × 2048 pixels before UV padding. The admiralty atlas contains a
908 × 589 panel (2966 × 1925 in-game), a 163 × 586 lantern (532 × 1913),
a 148 × 124 cap (483 × 406) and a 1179 × 621 timber panel (3850 × 2028).
The orrery uses 418 × 745, 261 × 702, 1214 × 204 and 1214 × 189 regions
(1364 × 2433, 852 × 2294, 3965 × 668 and 3965 × 618). The two crest
atlas regions measure 2896 × 2172 and 3966 × 1586 in the game. Haven uses
627 × 598, 627 × 297 and two 627 × 656 regions (2048 × 1954, 2048 × 971
and two 2048 × 2142). Dimensions are rounded from UV bounds.

The renderer reads color in sRGB, shades in linear light and encodes once
for the display. Each texture has 13 mip levels and up to 8× anisotropy.
A worker compresses colour and cutout alpha to BC7 on compatible devices.
It prioritises coverage along cutout edges and alpha-weights the mip colours.
The fallback uses SRGB8_ALPHA8. The 16 textures total approximately
33.7 MiB on the wire and 341 MiB of GPU memory with BC7, including mipmaps.
The uncompressed GPU fallback needs about 1365 MiB. The F6 panel
can switch to grey geometry. No surface affects the physics or map data.
