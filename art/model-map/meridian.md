# Model Map • graphite paving and basalt walls

This catalogue gives the dimensions of the 4K offline masters. Model Map
and FFA use [2K runtime files](README.md) with half the width and height
of each listed world region. The normalized UV coordinates stay the same.

The server supplies the rails, posts, wings and collision footprints.
Two flat stair approaches serve the central arena. The four outer
staircases retain their slopes. The client subdivides the walls into
courses and maps individual stones onto the resulting faces.

The supplied 1536 × 1024 study `basalt-wall.png` and placement studies
02–05 guide the design. The wall shader samples no crops of those images.
For the lighter kit run `node tools/bake_model_basalt.cjs` with Node 22.2+
and Playwright Core with Chrome. The baker draws the courses, reliefs, iron,
jewels, leaves, frost and stair light directly on 4096 × 4096 planes. The
two original ImageGen paintings `cleft-basalt.png` and `silver-slate.png`
are each 1254 × 1254. Their overlapping brush impressions use one source
pixel per texel. The shader adds broader facets from the same fields.

Each row below occupies a full 2048 × 2048 RGBA8 layer of the route array.
Layer zero remains the lane field. The order follows `wallLayers` in
[the shader](../../js/model-materials.js). Decode the PNGs with straight
alpha and no colour conversion to preserve the independent channels.

| Runtime PNG | R | G | B | A |
| --- | --- | --- | --- | --- |
| basalt-blocks | Ashlar | Plinth | Plain pier | Coping edge |
| basalt-crowns | Rail top | Pier top | Step | Icicle |
| basalt-carving | Frieze | Pier relief | Leaves | Frost |
| basalt-mineral | Cleft basalt | Silver slate | Iron setting | Jewel facets |
| basalt-lantern | Red | Green | Blue | Coverage |

All four decorated pier faces combine the same full-size relief, stone,
iron and gem fields with region-specific light and tint. The tops combine
the cap, stone and leaf or frost fields. Only the eight lights at the
base steps use the new lantern. Deck fittings keep their original art.
The shader decodes the final pigment into linear light before shading.

The five original ImageGen paintings in this folder are 1254 × 1254 pixels. The 4096 × 4096 WebP masters use the learned filters in `tools/bake_campaign_sr.cjs`. The two passes for `causeway.png` produce a lossless 2508 × 2508 intermediate and then `slate.webp`. Atlas sheets start at 2048 × 2048 with gutters and use one 2× pass. The table gives pixel sizes before packing and in the 4K master. [The atlas definition](../../js/model-wall-atlas.js) contains the crop origins, masks and destinations.

```sh
node tools/bake_model_map.cjs slate cooper leaves reefs orrery lumen haven routes
node tools/pack_model_2k.cjs
node tools/test_model_map.mjs
python -B -m unittest test_model_terrain
```

The baker derives `relief.webp` from the 4K slate. The linear channels store normal XY and roughness. The 4K route field is calculated directly from the lane plan. Metallic response, occlusion and light emission use the painted colours, face coordinates, geometry and analytic masks in [the material shader](../../js/model-materials.js). There are no separate metallic, AO or emission textures. The linear GGX pass samples sRGB colour and converts to display space once.

| Atlas | Region | Source | Full source | Crop | Master |
| --- | --- | --- | --- | --- | --- |
| reefs | quayCliff | harborbank.png | 1254 × 1254 | 338 × 1254 | 332 × 1232 |
| reefs | fern | reefs.png | 1254 × 1254 | 627 × 627 | 1254 × 1254 |
| reefs | flowers | reefs.png | 1254 × 1254 | 627 × 627 | 1254 × 1254 |
| reefs | mapleRim | mapletide.png | 1254 × 1254 | 221 × 1224 | 442 × 2448 |
| reefs | mapleShelf | mapletide.png | 1254 × 1254 | 817 × 180 | 1634 × 360 |
| reefs | mapleShoal | mapletide.png | 1254 × 1254 | 844 × 182 | 1688 × 364 |
| reefs | lilacRim | lilactide.png | 1254 × 1254 | 243 × 1248 | 468 × 2404 |
| reefs | lilacShelf | lilactide.png | 1254 × 1254 | 837 × 290 | 1674 × 580 |
| reefs | lilacShoal | lilactide.png | 1254 × 1254 | 842 × 280 | 1684 × 560 |
| reefs | iceRim | frosttide.png | 1254 × 1254 | 228 × 1245 | 456 × 2490 |
| reefs | iceSpur | frosttide.png | 1254 × 1254 | 259 × 1245 | 518 × 2490 |
| reefs | iceShelf | frosttide.png | 1254 × 1254 | 804 × 434 | 1454 × 784 |
| reefs | iceShoal | frosttide.png | 1254 × 1254 | 835 × 300 | 1478 × 532 |
| leaves | wisp | gemgarden.png | 1254 × 1254 | 359 × 196 | 718 × 392 |
| leaves | plume | gemgarden.png | 1254 × 1254 | 428 × 218 | 856 × 436 |
| leaves | bud | gemgarden.png | 1254 × 1254 | 312 × 186 | 624 × 372 |
| cooper | spring | greenbank.png | 1254 × 1254 | 473 × 670 | 730 × 1040 |
| cooper | fernBank | greenbank.png | 1254 × 1254 | 575 × 543 | 768 × 726 |
| cooper | flatBank | greenbank.png | 1254 × 1254 | 624 × 382 | 768 × 470 |
| cooper | lilyBank | greenbank.png | 1254 × 1254 | 698 × 530 | 768 × 584 |
| cooper | geode | geode.png | 1122 × 1402 | 1122 × 1402 | 730 × 912 |
| haven | arena | marble.png | 1254 × 1254 | 1254 × 1254 | 1740 × 1740 |
| haven | elder | starbloom.png | 1254 × 1254 | 610 × 374 | 1220 × 748 |
| haven | aster | starbloom.png | 1254 × 1254 | 613 × 343 | 1226 × 686 |
| haven | cluster | starbloom.png | 1254 × 1254 | 599 × 405 | 1198 × 810 |
| haven | bluefern | starbloom.png | 1254 × 1254 | 624 × 362 | 1248 × 724 |
| haven | pitAnchor | nightcourt.png | 1254 × 1254 | 267 × 663 | 226 × 560 |
| haven | gemWall | gemwall.png | 1254 × 1254 | 1170 × 362 | 1600 × 500 |
| lumen | lava | skerries.png | 1254 × 1254 | 712 × 355 | 1424 × 710 |
| lumen | basaltVein | skerries.png | 1254 × 1254 | 700 × 342 | 1400 × 684 |
| lumen | iceTeeth | skerries.png | 1254 × 1254 | 705 × 332 | 1410 × 664 |
| lumen | snowberry | skerries.png | 1254 × 1254 | 536 × 503 | 1072 × 1006 |
| lumen | maple | skerries.png | 1254 × 1254 | 584 × 473 | 1168 × 946 |
| lumen | chimney | vent.png | 1254 × 1254 | 351 × 387 | 702 × 774 |
| lumen | smoke | vent.png | 1254 × 1254 | 430 × 569 | 860 × 1138 |
| lumen | flame | vent.png | 1254 × 1254 | 253 × 551 | 506 × 1102 |
| lumen | sconce | vent.png | 1254 × 1254 | 310 × 495 | 620 × 990 |
| lumen | snowLedge | headland.png | 1024 × 1536 | 914 × 680 | 920 × 688 |
| lumen | bloomLedge | headland.png | 1024 × 1536 | 982 × 806 | 920 × 780 |
| orrery | anchorWreck | anchorwreck.png | 1024 × 1536 | 838 × 1536 | 1484 × 2476 |
| orrery | dragon | dragon.png | 1536 × 1024 | 1536 × 1024 | 2304 × 1536 |
| orrery | mooring | battery.png | 1536 × 1024 | 1302 × 470 | 1728 × 700 |

## Painting prompts

The target sizes in the prompts are requests. The dimensions above come from the source PNG headers.

### rampart.png (archived)

> Repaint the bronze and stone architecture in the LEFT HAND inset in the supplied concept for our pirate action RPG as a square 4096x4096 material sheet. This is a UV texture to wrap onto real 3D geometry. EDGE TO EDGE, straight on orthographic front elevation only, NO perspective, NO environment, no background, no separators, no text, NO TOP SURFACES or visible sides. Very richly hand-painted high fidelity, clean decisive bevels with painterly highlights, no noise. Refinedwarm reddish burnished bronze and champagne gold, deep muted midnight blue stone. SQUARE image. The LEFT TWO THIRDS of this square is divided into two horizontally continuous landscape texture strips stacked vertically at y=50%. TOP LEFT rectangle: a complete seamless dark blue slate castle wall front with thick top and bottom gilded bronze horizontal cornice mouldings, tiny rivets, 3 very dark blue smooth large rectangular recessed slate blocks below a subtle horizontal bronze art deco wave molding. No icons, no pillars, no text, no foliage. BOTTOM LEFT rectangle is a flat top view COPING STONE. One rectangular polished dusty blue slate slab bordered all four sides with simple narrow layered brushed bronze gold bevels. The RIGHT THIRD of the square is filled with a single complete tall symmetrical art deco gate post FRONT. Richly detailed thick fluted bronze column extending from base to cornice with ONE centrally recessed very bright warm amber lamp, slender vertical honey yellow illuminated glass in a fluted caged metal frame, warm orange light on the metal. Heavy bronze square pediment cap and flared embossed base block. Fills entire height of image. No other objects, no cutouts. Everything aligned perfectly to axes.

### starbloom.png

> Use only the vegetation, rocks and mood in the TOP LEFT inset of the reference. Generate a beautiful square 4096 x 4096 transparent SPRITE atlas for this premium hand painted fantasy game. Orthographic camera looking down softly at 40 degrees. A PRECISE TWO BY TWO GRID, transparent alpha background, exactly four fully isolated cutouts centered within each quadrant with 7% margin. Handpainted sculptural thick brushstrokes, very clean and color controlled. TOP LEFT a rounded rich purple-leaved spreading coastal elder shrub in bloom, fluffy tiers of lavender and plum leaves tinged with moonlight on top, black navy shadows under the layers, fine branches barely visible. TOP RIGHT a low spreading tiered shrub with dark blue-green teal leaves, small clumps of dusty blue petals, just a few tiny pale ivory star flowers. BOTTOM LEFT a small crag of angular dark midnight slate with clusters of glowing large faceted teal and tiny purple crystal shards growing out of it and little desaturated blue fern leaves at the base. BOTTOM RIGHT a small clump of feathery indigo ferns and aqua flowers flowing to the right in a cascade. All four compact and low, sideways, wider than tall, no trunks or trees. No ground or cast shadows. No characters, no scene, no wall, no UI.

### skerries.png

> Create a SQUARE 4096x4096 professional hand-painted 2.5D game sprite sheet for the supplied top-down fantasy game. Exactly FIVE disconnected detailed standalone cutouts with TRANSPARENT negative space. ONLY assets, no map. On the LEFT half stretching across the full width of this left half are exactly THREE different WIDE LOW COASTAL ROCK SHELVES for the south shoreline facing the viewer as in the reference. Each width : height 2:1, viewed from elevated 40 degree angle. TOP LEFT a very dark jagged navy basalt rock ledge with orange-red lava glowing from cracks and a few tiny autumn scarlet maple shrubs. MIDDLE LEFT volcanic jagged dark amethyst sea cliff with fine violet glowing veins and a few small purple crystal points and purple leaves, BOTTOM LEFT jagged wintry blue rocky ridge with striking bright blue ice blades jutting from its top like the reference in the north east side. Each contiguous wide rock formation is fully isolated with transparent padding. Tiny white foam kisses their bottom edges, no ground or surrounding water. RIGHT HALF contains TWO objects: TOP RIGHT a standalone broad lush bouquet of snow-laden blue frosted leaves and white flowers. BOTTOM RIGHT a full lush rounded crimson red maple shrub with tiers of tiny vivid red leaves and shadowy dark maroon underneath. Clear separate objects, well separated, with empty gutters. No text, no lines, no backdrop. Very high contrast with crisp, masterful hand painted brushwork.

### causeway.png

> Repaint a closeup of just the evenly spaced, luxurious pale blue grey flagstone path from the latest fantasy pirate battle game reference, as a square 4096x4096 seamless PBR albedo texture swatch for a real 3D floor. Orthographic, view looking directly DOWN on the tiles. Exactly FOUR BY FOUR equal-sized SQUARE tiles of smooth polished extremely subtly mottled desaturated periwinkle-grey blue slate in a PERFECT SQUARE GRID, COVERING THE ENTIRE IMAGE. Tiles are AXIS ALIGNED horizontal and vertical, do not rotate, do not stagger. Each tile has slightly different detail but the same overall mid-tone luminance. Minimal slate veins, tiny nicks on fine, very thin softly worn beveled edge highlights and narrow hairline dark joints. Velvety broad simple painted brush strokes and subdued values read well from distance, crisp and tidy at game scale. No dirt, no light sources, no border stones, no props, no ornament, no gold. Edge to edge. No background. No text. Avoid chunky cracks, off-grid tiles or uneven paths.

### vent.png

> Transparent sprite sheet for the same top-down fantasy game as the supplied reference. Exactly FOUR fully isolated props in strict 2 by 2 grid each fitting within its own quadrant, equal margins between, square canvas 4096x4096. Masterful painterly polished high contrast game asset cutouts, orthographic camera looking down slightly at 40 degree angle just as in the reference image. TOP LEFT one short squat cylindrical brass steam vent barrel from the reference, dark walnut staves with glossy strips of ornate antique bronze, a bright rim, wide domed brass lid with a bundle of slats at top allowing steam out. Single isolated short object, no visible smoke. TOP RIGHT one separate small plume of soft whispery translucent silver blue-white STEAM rising in wisps from a single concentrated point at the base, widening near the top and turning fully transparent with feathered edges, isolated, NO vent or props beneath this steam. BOTTOM LEFT one fantasy ornate brass teal lantern finial as seen on the tops of pillars, a bright turquoise diamond flame glowing above its short socketed rounded gold base. BOTTOM RIGHT one individual bright warm glowing amber lantern sconce as seen next to the stone paths with glass panels and intricate warm bronze metal and yellow golden orange bulb, compact and striking. Background fully transparent, no ground plane, no environment, no labels, shadows, text, UI, borders, no cut off, no repeats, four items only.
