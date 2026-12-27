# Dreadwake – Campaign, kust och norra vägskälet

Vägen från den norra trappan till båda kaptenslägren förblir öppen. Träd, rötter, statyer och lägertak sitter utanför stråket. Klippvalvet, de animerade vattenfallen och skummet följer kusten i den nya kartbilden. Huvudseglen har ett gemensamt guldtryck på böjd segelduk. Den spelbara terrängen, kameran, baserna, portalerna och lägren har samma koordinater som tidigare. Havsytan fortsätter 84 kartenheter längre ut på alla fyra sidor för att täcka bakgrunden bakom skeppen och längs kusten.

## Bildfiler och upplösning

Det inbyggda bildverktyget levererade de tre nya målningarna i 1254 × 1254. De nya materialfilerna är rekonstruerade med superupplösning. 4K avser hela arket med fyra oberoende 2K-ytor. 17 nya WebP-filer i [img/harbor](img/harbor) upptar tillsammans 15 443 632 byte.

| Filer | Original per ingångsbild | Färdig fil | Användning |
| --- | ---: | ---: | --- |
| quarry-sr.webp | 1254² | 4096² | Hällar, huggen sten, basalt och mossa, vardera 2048² |
| dockyard-sr.webp | 1254² | 4096² | Ek, skrov, hav och jord, vardera 2048² |
| standard.webp | 1254² | 2048² | Hela huvudseglet, samma motiv på alla fyra skepp |
| tidewatch.webp, smugglers.webp | 1254² | 2048² | Fyra transparenta motiv per ark |
| old-growth-sr.webp, headland-sr.webp, escarpment-sr.webp, windward-sr.webp | 1254² | 2048² | Äldre träd, klippor och ormbunkar med egna utsnitt |
| rigging-sr.webp | 1254² | 2048² | Mässing, rep, väv och skum i fyra rutor med skyddsmarginal |
| cut-slate-sr.webp, ruin-cut-sr.webp, ruin-rock-sr.webp | 1254² | 2048² | Väg och marksten |
| Forest_Ground-sr.webp, Dense_Moss-sr.webp, Mossy_Rock-sr.webp, Forest_Detail-sr.webp | 1254² | 2048² | Mark, mossa, mossig sten och små markdetaljer |

Den befintliga filen spire-cedars.webp behåller sina 1774 × 887. Mindre dekorationer återanvänder också befintliga källor.

### Läger vid kusten

Bilge Rats och Salt Dogs har varsin ankarplakett, palmer och ett varmare gräs. Black Sails, Admiral Keel och Blue Marauders använder en svalare gräsvariant. Violet Mutiny och Red Knives har mörk vågig sand. Maskerna följer lägrens kanter och lämnar stenläggningen fri.

| PNG-original i img/harbor | Källstorlek | WebP med superupplösning | I spelet |
| --- | ---: | ---: | --- |
| Black_Sand.png | 1254² | 2048² | Sand, 192 × 137 kartenheter per omtag |
| Bent_Grass.png | 1254² | 2048² | Gräs, 124 × 101 kartenheter per omtag |
| Emerald_Cove.png | 1254² | 2048² | Fyra utsnitt på 240² vardera med åtta texlars marginal i växtatlasen |

De tre tillkommande WebP-filerna upptar 2 450 650 byte. Kör exempelvis `node tools/bake_campaign_sr.cjs img/harbor Emerald_Cove` för att bygga om enbart växtarket. Använd respektive filnamn utan ändelse för gräs och sand.

### Emerald Corsair

| PNG-original i img/harbor | Källstorlek | WebP med superupplösning | I spelet |
| --- | ---: | ---: | --- |
| Corsair_Slate.png | 1254² | 2048² | Eget skifferlager för murar och portalsten, skilt från vägarnas skiffer |
| Corsair_Grass.png | 1254² | 2048² | 101 × 94 kartenheter i de två palmvikarna och 106 × 106 i fläckar mellan mossan |
| Emerald_Palms.png | 1254² | 2048² | Två böjda stammar, en blommande bladgrupp och hängande blad |
| Emerald_Reef.png | 1254² | 2048² | Klippvalv, palmrygg och två vattenfall med palmer |

De fyra WebP-filerna tar 4 136 632 byte. Palmerna delar en befintlig sida med kustmotiven från smugglers. Varje motiv på den sidan har 650² texlar med 16 texlars marginal. Stam och rot är förankrade i klippan medan bladverket följer vinden. Träden lämnar plats åt flaggorna.

De stora kustmotiven ersätter barrträden i tre 992²-rutor på sidan för tidewatch. Det mindre vattenfallet använder samma 650²-ruta som föregångaren på sidan för smugglers. Väktarstatyn har kvar sitt ursprungliga utsnitt. Skummet följer fötterna på klippvalvet och landningen under varje vattenfall. Vid de fyra kustlägren står repstolparna längs sidomuren. Flaggorna sitter vid murfoten i norr och på klipphyllan i söder.

Arbetstråden mäter avståndet till klippor och skrov. De första nio kartenheterna beräknas direkt från konturen. Två svep fyller sedan ut avståndsfältet till knappt 32 enheter i samma gröna kanal. Havet använder hela fältet för turkosa grund, skum och ljusbrytning. Markskuggan använder bara de första nio. Vågor och reflexer delar kustens befintliga material och lyktor.

### Bygg om material

Kör `node tools/bake_campaign_sr.cjs <katalog-med-original>` i projektroten med Chrome och `playwright-core` tillgängliga. Använd separata PNG-original med basnamnen flagstones, ashlar, cliff, moss, timber, hull, sea, soil, trim, foliage, old-growth, headland, escarpment, tidewatch, smugglers och standard. För mark och väg finns originalen i img/harbor. Källarkivet med de övriga målningarna förvaras separat. De färdiga WebP-filerna ingår i spelet.

Verktyget lär sig förhållandet mellan små bildutsnitt och deras halverade kopior i varje målning. Det anpassar filter efter åtta kantriktningar, tre kontrastnivåer och fyra delpixelpositioner. En lokal gräns för luminansen dämpar ljusa konturer. Korrigeringen av ljushet bevarar färgskillnader och lämnar halvtransparenta ytterkanter i fred. Först efter denna rekonstruktion från 1254² till 2508² görs nedsampling till 2048² och kodning i WebP med kvalitet 0,975.

### Texeldensitet och filtrering

- Huvudvägen har kvar sin UV-skala på 266 × 242 kartenheter per 2048²-ruta. Det motsvarar cirka 7,7 × 8,5 texlar per kartenhet före projektion. Arenans 432 × 326 enheter ger cirka 4,7 × 6,3 texlar per enhet. Nya källutsnitt följer originalens proportioner.
- Motorn delar de två 4K-arken i åtta lager med varsin mipkedja. Terrängen använder trilinjär filtrering och upp till 8× anisotropi. Mindre reliefkartor, råhet och AO för kustmaterialen delas i 512². Vägfärgen och dess relief ligger i två separata 2048²-lager.
- Seglet får en hel 2048²-sida. Övriga instansierade motiv delar fem sidor. De stora utsnitten får 992² och de mindre 480² med 16 texlars marginal per sida. Mipnivåerna 0–5 och upp till 2× anisotropi används på dessa ytor.
- Ultra tillåter en långsida på upp till 4096 pixlar inom spelets befintliga canvas. I testet var canvas 2970 × 1442 och världen 2974 × 1446 inklusive kantmarginal. Low gav 964 × 470 för världen.

### Grafikminne

Med `EXT_texture_compression_bptc` kodar motorn de tolv stora färglagren inklusive sand, gräs och murskiffer i BC7, läge 6. Mipnivåerna kommer från de okomprimerade målningarna. Lagren tar cirka 64 MiB inklusive mippar jämfört med 256 MiB i RGBA8. Reservvägen utan tillägget använder RGBA8. Genomskinliga bladkanter och materialdata ligger kvar i RGBA8.

De fem stora texturarrayerna tog före lägertillägget cirka 427 MiB med BC7 och cirka 555 MiB utan tillägget. Sand och gräs lägger till cirka 13,3 MiB med BC7 eller 45,3 MiB utan, inklusive de två nya 512²-lagren för normaler, råhet och AO. Palmerna och ankaret ryms i den befintliga växtatlasen. Detta avser texturlagring och utesluter exempelvis renderingsbuffertar, drivrutinens extra minne och CPU-kopior.

Emerald Corsair lägger därutöver till cirka 13,3 MiB med BC7 eller 45,3 MiB med RGBA8 för skiffer, smaragdgräs och deras reliefkartor. Växtatlaserna har kvar sex sidor och vattnet använder samma tvåkanaliga textur som tidigare.

## Verifiering

Chrome i bakgrunden med WebGL2 och ANGLE D3D11 på GeForce RTX 5070 Ti. Ultra, 1800 × 874 CSS-pixlar. Föreversionen var `caa91f7`. Samma lokala server, hjälte och kameravyer i ordningen före, efter, efter, före. Spelets uppdateringsloop kördes med låst mätposition per vy. Efter 30 uppvärmningsbilder mättes 360 bildintervall per vy och körning, totalt 2880 per version. FPS motsvarar antal intervall delat med sammanlagd tid. Inläsningen ingår inte.

| Vy | FPS före | FPS efter |
| --- | ---: | ---: |
| Nordvästra basen | 423,1 | 432,5 |
| Norra portalen | 431,9 | 439,0 |
| Passagen vid norra trappan | 335,4 | 350,1 |
| Kompassen | 480,5 | 500,0 |
| Samtliga intervall | 410,6 | 423,4 |

Mätningen beskriver ett lokalt test i Chrome utan synligt fönster. Resultatet varierar mellan körningar och med skärm, grafikkort och stridsbelastning. Inga WebGL-fel registrerades i mätserien. BC7 kontrollerades via det faktiska lagringsformatet på Ultra. Reservvägen testades med tillägget avstängt på Low.

Serverns navigering, gångbarhet och fria sikt testades på 16 tvärsnitt mot båda lägren. I klienten kontrollerades förflyttning i båda riktningarna, totalt 64 sträckor per grafikläge. Testerna i [test_harbor.py](test_harbor.py) och [tools/test_forest.mjs](tools/test_forest.mjs) bevakar bland annat passagen, dekorernas placering, UV-utrymmet och BC7-blockens ordning.

## Bildprompter för de nya motiven

### [tidewatch.webp](img/harbor/tidewatch.webp)

```text
Produce one exceptionally crisp high resolution SQUARE transparent 2x2 sprite atlas, exactly FOUR highly finished separated hand-painted environmental assets on true transparent background, four EQUAL square cells with generous empty gutters, centred with all silhouettes completely contained inside their own quadrant. No words, no numbers, no tile borders. Original premium stylized pirate fantasy MOBA environment art, like Dreadwake, oblique orthographic game camera looking down at 34 degrees onto the front of each asset, facing us. Weathered sharp-edged charcoal basalt in large angular split layers, warm grey highlights from top left, olive green moss following cracks, roots, deep rich greens, dark teal shadows, very crisp highlights, visible hand crafted painterly facets, detailed yet readable at small scale.
UPPER LEFT one massive WIDE freestanding natural sea arch on two rock feet, transparent large opening beneath, a single windswept low asymmetrical dark green pine grows from the arch's crest leaning left, with exposed spreading roots; a thin line of white ocean surf at each foot.
UPPER RIGHT one coastal cliff outcrop with a slim cascading turquoise-white waterfall spilling from between the basalt columns, translucent threads of white falling water, bright white foam only at base. A little cluster of three different height dark evergreen firs atop the cliff, dark olive tops.
LOWER LEFT one mysterious tall weathered grey STONE statue of a hooded guardian on its low plinth facing three quarters right, long folded cloak draped over shoulders, face hidden by shadow, hands resting on a sword pointing down. Chiselled edges, dark recesses, aged bronze trim, hints of moss. No human skin.
LOWER RIGHT one isolated group of three staggered windswept fir trees growing from ONE modest moss-covered black rock ridge, different heights, detailed tiered branches and trunks, deep green cool shadows and sparse golden olive highlights. No water.
No surrounding landscape, no sky, no large patches of water, no ground shadows, no backgrounds. All 4 cutouts MUST be distinct, no touching, alpha. Use 2048x2048 or maximum native quality.
```

### [smugglers.webp](img/harbor/smugglers.webp)

```text
Production game graphics, one SQUARE 2048x2048 (or best native quality) transparent atlas in precise 2 x 2 grid. Exactly 4 fully separated cutout environmental props for Dreadwake, polished hand painted stylized dark pirate fantasy MOBA seen from slightly above at a 35 degree downward angle. Consistent crisp carved details, bold stylised shapes, upper left soft natural highlights, deep charcoal ambient occlusion, sharp brush work. Fully isolated silhouettes. Leave transparent gutter and margins. No cast shadows on ground, no scene or UI.
TOP LEFT a compact asymmetrical old pirate camp shelter, a lean-to made of a weathered dark garnet triangular canvas canopy over 3 wooden poles, crossed ropes and brass caps. Tiny faded gold stylized octopus motif on cloth. Open below, one barrel, square wooden supply crate sitting below it. No large floor.
TOP RIGHT a broad low clump of flowing sharp arching leaves of dark olive sword grass growing at base of distinct pale amber wheat-like coastal reed plumes, a few slender purple foxglove florets above. One low tuft, just wild plants with no soil.
BOTTOM LEFT a wide charcoal cliff with vertical jagged basalt faces, three slim flowing pale teal-white waterfalls pouring down through natural stone gaps, one big fall at center and two little ones, lively white frothy splashes at feet. Low mossy rim above the falls, no trees or mountains, NO pool, isolated on transparency.
BOTTOM RIGHT one tall (not wide) twisted massive old tree ROOT wrapping around a narrow UPSTANDING dark slate rock column, a long sinewy S-shaped swoop of layered chunky woody roots from upper right down to lower left with a faint glimmer of turquoise through the inner cracks, olive moss ridge at the top. Only the column and gnarled roots, no leaves and NO branches.
No other objects. No words, no lines, no borders. Clean transparent negative spaces through the objects.
```

### [standard.webp](img/harbor/standard.webp)

```text
Create a single square high-resolution (2048x2048 or maximum native quality) orthographic hand-painted ALBEDO TEXTURE for the MAIN SAIL of an elite pirate ship in a stylized fantasy MOBA. Fill the image edge to edge with rich very dark petrol teal sailcloth (approximately #064451), with subtly visible tightly woven sail canvas, soft vertical tension wrinkles and narrow vertical panel seams. In the exact center of this cloth print a very elegant, instantly readable warm antique golden yellow OCTOPUS heraldic emblem, broad symmetrical maritime arabesque motif of eight long curling tentacles around a golden stylized octopus head with two narrow negative space eyes. Octopus is flat gold pigment with very subtle weathered streaks, gold highlights and dark sienna accents in narrow places. Dominates about 62 percent of the texture width, 72 percent height. Clean bold graphic gold silhouette, swirling line art, legible at distance, handcrafted flagship pirate icon. Slim double gold stitched pinstripes 4 percent from both left and right edge of image. Simple dark teal fabric behind the emblem. Consistent flat frontal diffuse illumination. No gradients or baked-in shadows, no drapery perspective, no actual boat or flag shape, no pole or rope, no letters, no frame, no ornament besides the gold emblem and side stitches. This is the entire uncut fabric surface to be UV mapped to the 3D sail.
```
