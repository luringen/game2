# Dreadwake – grafikstandard för Campaign

Utgå från målbilden av den nordvästra hamnen med skeppet bakom grinden. I den ordinarie spelkameran ska man kunna urskilja fibrerna i landgången, mörka plankor bakom mässingen, skifferfogarna under lyktorna och de enskilda lagren i tallens krona. Hjälten, projektiler och gångbara ytor ska vara lätta att läsa även i skugga. Använd samma materialfamiljer på hela ön.

## Material och ljus

| Yta | Kontroll från spelkameran |
| --- | --- |
| Golv och trappor | Neutral kolgrå skiffer med fina sprickor och matta stenytor. Låt de stora hällarna rama in kistan. Bevara huvudvägens rektangulära förband och arenans radiella fogar. Varje sättsteg ska gå att urskilja. |
| Väggar och kust | Skilj huggen sten från bruten basalt. Låt mossa följa uppåtvända ytor och fukt följa vattenkontakten. Undvik en jämnt lysande blå rand. |
| Trä | Mörk tjärad bordläggning och något ljusare ek på gångytor. Rikta ådringen längs respektive bräda. Visa slitage på kanter och skugga under rep, last och räcken. |
| Beslag och textil | Mässing med djupa infattningar och smala varma reflexer. Bevara läsbarheten hos repets tvinnade fibrer och seglets petrolfärgade väv. |
| Skog och läger | Djupa skogsgröna skuggor, olivgröna bladspetsar, dämpad jord. Bryt upp upprepningar med olika skalor för mossa, jord, småsten och löv. Håll mitten av stridsytan lugn. |
| Vatten | Mörk petrol med små korsande vågor. Låt skummet följa strandens och skrovets kontur. Bryt reflekterat lyktljus över rörliga vågtoppar. |

Använd lokal gyllene belysning från lanternor och ett kort turkost ljusfall kring kristaller och portaler. Bevara mörka skrymslen mellan stenar, under trädkronor och vid väggfötter. Kontrollera att skuggdetaljer går att se och att ljusa kanter inte flyter ihop. Undvik en generell färgslöja.

## Nya miljöbilder

1. Bildgenerera stiliserade, handmålade material i ortografiskt perspektiv och jämnt ljus. Lämna kastskuggor och riktade reflexer till motorn. Spara originalen i faktisk upplösning. Använd 2048 × 2048 per viktigt material och 4096 × 4096 där större ytor får synligt bättre detalj. Om originalet är mindre, använd detaljbevarande superupplösning som lär sig materialets strukturer. Enkel interpolation räcker inte. Ange separat mått för original, atlas och enskild yta.
2. Använd transparenta 2,5D-lager för exempelvis bladverk, ormbunkar och buskar. Matcha perspektiv och silhuett, fäst lagren i terrängen och låt vinden påverka främst fria spetsar. Kontrollera djup, lokal belysning, kontakt och skymning på båda sidor om objektet.
3. Bevara importerade modeller. Skapa inga objekt i Blender utan uttryckligt uppdrag. Se [projektreglerna](AGENTS.md) och [inventeringen av miljögrafik](CAMPAIGN-ART.md). Behåll 3D för höjd, murar, trappor, terräng, kollision och dynamisk skymning. Ändra aldrig spelkameran eller gångytorna för att kompensera för ett materialproblem.
4. Använd målad färg som grund. Kodgenererade masker får styra övergångar, relief, rörelse och placering av fogar. Bevara RGB för växtlighet och sten. Packa linjära materialvärden separat och jämför kanterna i alla kanaler efter avkodning.
5. Återanvänd samma material mellan kartdelarna. Anpassa UV-skala efter världsytan, lägg varje repeterande ruta i en egen mipkedja och använd trilineär filtrering samt anisotropi där det finns stöd. Samla små detaljer i instansierade ritningar.

## Material i WebGL2

Se [aktuella material, texeldensitet, bildprompter och FPS-mätningar](DREADWAKE-TIDEWATCH.md). Bygg dagens texturer med `tools/bake_campaign_sr.cjs`. Spelet läser de färdiga filerna i [img/harbor](img/harbor).

### Corsair Foundry

Det inbyggda bildverktyget skapade [originalet](img/harbor/Corsair_Foundry.png) i 1254 × 1254 med användarens bild av skiffermuren som referens. [Spelfilen](img/harbor/Corsair_Foundry-sr.webp) är en transparent WebP på 605 524 byte. Den har fått 2048 × 2048 pixlar genom kantanpassad superupplösning. Bygg om den med `node tools/bake_campaign_sr.cjs img/harbor Corsair_Foundry`.

| Del | Originalutsnitt | Utsnitt efter superupplösning | Texturyta i WebGL2 |
| --- | ---: | ---: | ---: |
| Krönsten med profillist | 604 × 293 | 986 × 479 | 317 × 317 |
| Infälld skiffer | 488 × 570 | 797 × 931 | 317 × 317 |
| Ankare | 361 × 572 | 590 × 934 | 240 × 240 |
| Hänglykta med krok | 278 × 601 | 454 × 982 | 317 × 317 |

Krönsten och infällning följer 3D-murens ytor. Ankaret och lyktan följer pelaren som separata bildlager. De delar sex befintliga textursidor på 2048 × 2048 med övrig dekor. Varje utsnitt har egen marginal för mipmaps. Filtreringen använder upp till 2× anisotropi när drivrutinen stöder det.

<details>
<summary>Bildprompt för Corsair Foundry</summary>

```text
Create a single square 2048 by 2048 high resolution game texture atlas with four separate isolated hand-painted modular building elements from the attached small concept for Dreadwake. True transparent background. Match these exact visual motifs, proportions, dark values, restrained warm glints, edge quality, sculpted depth and brushwork, like premium handpainted 3D pirate action RPG architecture. Repaint in high definition with finely controlled edges and luminous polished highlights. The four objects must be separate, one centered in each quadrant of a precise equal 2 by 2 grid. Each object fills as much of its own quadrant as possible with a little transparent margin all around. Never connect them. No lines between cells.
UPPER LEFT: The wide horizontal rectangular projecting capstone from above the anchor, viewed as in reference. 1.8 times as wide as high. A broad bare graphite slate top surface with chipped angled corners and diagonal stone grain, very subtle hairline crack, carefully bevelled narrow aged golden bronze metal around its four edges with little triangular bronze corner details, polished edge catching light, slightly projecting golden lip over deep shadowed stepped mouldings at the very bottom. No plants.
UPPER RIGHT: The large central rectangular inset slate stone surface from the middle of the reference. Nearly square, slightly taller than wide. Straight-on flat orthographic texture with very narrow recessed warm antique bronze border and delicate gold shoe corners. Important: large empty smooth charcoal slate center with a small number of beautiful angular natural diagonal stone veins and a single long branching fine crack crossing from the lower left up towards the top right. No emblem, no foliage. No perspective.
LOWER LEFT: The vertical rectangular anchor relief panel from the bottom center of the reference. Front view. Rich golden bronze stock anchor with ring, straight crossbar and two curved flukes in relief on a recessed, nearly black charcoal slate field, elegant stepped rectangular bronze moulding with small gold corner curls, deep contact shadows. Framed anchor panel only. Tall rectangle, height 1.4 times the width.
LOWER RIGHT: Only the single illuminated hanging pirate lantern and integrated curled ornate scroll hook from the bottom right corner of the reference. The hook begins on the left side, curls around itself in a tight gold spiral, the lantern hangs directly beneath. A 3/4 view from slightly above. Pointed bronze hat, sculpted finial loop, thin dark bronze vertical cage ribs around radiant warm amber glass, warm yellow-white flame core and orange glass shadows, stepped bronze base with small pointed finial. No outer glow on the transparent background, light stays inside the glass.
All rectangles aligned perfectly to the horizontal and vertical axes with straight parallel sides, no rotation, never isometric. No backgrounds, no text, no shadows outside the objects, no watermarks, no vegetation, no structures beyond these four exact parts.
```

</details>

### Tidigare grundpaket

De första tio originalen skapades med det inbyggda bildgenereringsverktyget. De levererades i 1254 × 1254, även när prompten angav 2048. Originalen har sparats separat. Följande två tabeller dokumenterar det tidigare paketet och dess utsnitt.

| Fil | Mått | Innehåll i läsordning |
| --- | --- | --- |
| [quarry.webp](img/harbor/quarry.webp) | 2048 × 2048 | Fyra rutor à 1024 × 1024 för hällar, huggen skiffer, klippa och mossa |
| [dockyard.webp](img/harbor/dockyard.webp) | 2048 × 2048 | Fyra rutor à 1024 × 1024 för ek, skrov, vågor och jord |
| [rigging.webp](img/harbor/rigging.webp) | 1024 × 1024 | Fyra rutor à 512 × 512 för mässing, hampa, segelduk och skum |
| [windward.webp](img/harbor/windward.webp) | 1254 × 1254 | Ormbunke och buske med alfa. De två äldre kronlagren används inte längre |

Kör `node tools/pack_coast.mjs <katalog-med-original>` i projektroten med Chrome och `playwright-core` tillgängliga. Namnen i promptlistan är verktygets indata. Kontrollera beskärningen i `js/harbor-sprites.js` när växtbilder ändras. Kontrollera även att varje ruta innehåller rätt material och att inga kantpixlar har hämtats från en granne.

### Träd och klippfronter

Ytterligare fyra original med transparent bakgrund skapades i det inbyggda bildverktyget med hamnen som referens. Spara dem i PNG med samma basnamn som i tabellen. Kör `node tools/pack_coast.mjs <katalog-med-original> --groves` för att koda dem i WebP med kvalitet 0,98 och bibehållna mått. De fyra filerna upptar 2 345 510 byte.

| Fil | Original och WebP | Utsnitt i pixlar |
| --- | --- | --- |
| [old-growth.webp](img/harbor/old-growth.webp) | 1254 × 1254 | Fyra kustträd, 630 × 487, 616 × 516, 573 × 533 och 664 × 490 |
| [escarpment.webp](img/harbor/escarpment.webp) | 1254 × 1254 | Fyra klippfronter, 581 × 316, 588 × 444, 538 × 526 och 592 × 528 |
| [headland.webp](img/harbor/headland.webp) | 1254 × 1254 | Klippor på 595 × 463 och 608 × 381, ormbunkar på 577 × 468 och 509 × 317 |
| [spire-cedars.webp](img/harbor/spire-cedars.webp) | 1774 × 887 | Två träd med rötter längs sten, 868 × 878 och 869 × 881 |

Varje träd har en sammanhängande silhuett. Anpassa fästpunkt och proportioner i `forest-cedar.js` efter klippans höjd och bredd. Bilden följer ett böjt rutnät i djupet. Rötterna sitter fast och kronans rörelse ökar mot spetsarna. Låt skuggans höjd följa bladverket även när bilden börjar nere vid marken. För dessa transparenta ytor uppskattar shadern lokala normaler med ljushetsgradienter. Den använder bladfärg, höjd och ljushet för att skilja bark, blad, mossa och sten.

### Materialdata och filtrering

`js/forest-bake.js` förbereder lagren i en worker. `js/forest-pass.js` kan också bygga dem i huvudtråden. `js/coast-paint.js` beräknar normalens XY, råhet och lokal ocklusion från målad ljushet i olika skalor med materialspecifika vikter. Det är uppskattningar av relief och håligheter. I reliefens RGBA ligger XY i RG, råhet i B och ocklusion i A. Metallhalten sätts per material i shadern.

Åtta färglager på 2048² delar texturarray med separata mipkedjor för varje yta. Motorn använder BC7 där det stöds och RGBA8 i övriga fall. Tolv relieflager och fyra mindre detaljfärger ligger i en separat array på 512². Huvudvägens sammansatta färg och relief är 2048². Terrängens repeterande texturer använder trilinjär filtrering och upp till 8× anisotropi. De instansierade dekorationerna och segelduken delar sex sidor på 2048² med upp till 2× anisotropi och mipnivåerna 0–5.

`js/forest-materials.js` och `js/jade-floor.js` använder samma ytor och ljus. Färgvärden i sRGB avkodas inför linjär ljusberäkning med GGX, omgivningsljus och lokala skuggor. Normaler, råhet, metallhalt och AO är linjära data. `js/ship-bloom.js` tonmappar Campaign separat efter en begränsad mängd bloom. Gör en enda omvandling till sRGB för visning. Håll gränssnitt, lobby och Deathmatch utanför Campaigns färgjustering.

## Kontroll vid ändringar

- Ta före- och efterbilder med samma vy, skärmstorlek, detaljinställning och hjälte. Kontrollera först nordvästra basen. Jämför skrov, landgång, lyktljus, mörkaste sten, klippfot och vegetation. Justera material eller ljus lokalt och ta om bilderna.
- Granska sedan alla tolv läger, fyra portaler, fyra baser, båda trapporna, mitten och kusten på Low och Ultra. Kontrollera även vägskäl, spelarsilhuetter, texturupprepning, skum i rörelse och reservvägen utan worker.
- Kör `node tools/test_forest.mjs`, `node tools/test_quay.mjs`, `node tools/test_harbor_motion.mjs`, `node tools/test_campaign_feedback.mjs` och `python -B -m unittest test_harbor test_heroes`. Kontrollera WebGL-fel och jämför renderingstid i samma miljö.

### Jämförelse med 32dda61

Efter den första bildjämförelsen justerades bland annat träets ådring, vågornas reflexer och lyktornas spridning. Nästa jämförelse ledde till ljusare sättsteg och dämpade ormbunkar. Kantkontrollen vid uppladdning visade en skillnad i AO. Efter korrigering var största avvikelsen mellan motstående ytterpixlar noll i samtliga fyra kanaler för alla 24 nya materiallager på basnivån.

Det lokala testet kördes i Chrome med WebGL2, ANGLE D3D11 och RTX 5070 Ti på Ultra i 1800 × 874. Ordningen var gammal, ny, ny, gammal i samma webbläsare. Varje vy fick tre uppvärmningsbilder och 32 mätningar per körning. Tabellen visar medelvärde i millisekunder för `g.draw()` inklusive synkron avläsning av en nedskalad bild, totalt 256 mätningar per version. Resultaten gäller lokal rendering efter laddning. Nätverksfördröjning, inläsning och fullständiga matchbildtider ingår inte.

| Plats | Före | Efter |
| --- | ---: | ---: |
| Nordvästra basen | 4,46 | 3,61 |
| Norra portalen | 3,64 | 3,33 |
| Vägskäl | 3,31 | 3,38 |
| Trappan | 3,19 | 3,04 |
| Genomsnitt | 3,65 | 3,34 |

### Jämförelse med 32092ba

Kontrollen började vid Home Chest. De första klippfronterna upprepades för tätt, och de breda rötterna nådde ut över gångytan vid portalerna. Två extra kustfronter, två lodräta rotpartier och justerad skugghöjd löste de tydligaste problemen. Granskningen omfattade sedan 24 platser på både Low och Ultra, inklusive reservvägen utan worker.

Vid 1800 × 874 var bildytan på Ultra 2970 × 1442 med kantutjämning. WebGL-bufferten mätte 2974 × 1446 inklusive skyddskant. Spelbilden förminskades vid visning. Den tidigare filtreringen av dekoren valde närmaste texel inom varje mipnivå. Nu interpoleras både inom och mellan nivåer för de målade utsnitten och materialens kornstruktur. En liten negativ mipförskjutning bevarar bladkanter. Campaign har även snävare bloom och begränsad lokal skärpa på Ultra.

Samma mätmetod som ovan gav följande medelvärden i millisekunder. Skillnaden i snitt ligger inom spridningen mellan körningarna. WebGL rapporterade inga fel och de 24 repeterande lagrens kanter stämde överens i samtliga kanaler.

| Plats | Före | Efter |
| --- | ---: | ---: |
| Nordvästra basen | 3,65 | 3,62 |
| Norra portalen | 3,33 | 3,35 |
| Vägskäl | 3,33 | 3,37 |
| Trappan | 3,04 | 3,11 |
| Genomsnitt | 3,34 | 3,36 |

## Bildprompter för grundmaterialen

För de första nio originalen används följande gemensamma inledning följd av respektive beskrivning. Den sista bilden har en fristående prompt och transparent bakgrund.

A single seamless repeating square 2048x2048 production albedo texture for a premium hand-painted stylized fantasy pirate action RPG. Perfect frontal orthographic texture scan, exactly square, edge to edge, perfectly tileable in X and Y. Flat diffuse neutral lighting, no baked dramatic light, no cast shadows, no highlights from a light source, no vignette. Confident sharp brushwork, subtly faceted bevels, bold forms and crisp restrained surface detail that reads at gameplay scale, clean uncluttered, no grainy noise. No text, borders, scene or objects.

**flagstones.png**

Dockside pavement made of large irregular POLYGONAL charcoal grey slate flagstones tightly fitted together like a puzzle, 4 to 5 across by 5 high. Faces are dark neutral graphite, silky broad slate plains with subtle wispy mineral bands, a few hairline fractures and short angular chips. Very narrow dark incised joints, almost no mortar, slim worn chamfers, no plants, no rectangular grid or pebbles.

**ashlar.png**

A single continuous flat smooth dark grey neutral charcoal slate stone, like the face of one large smooth worn stone block for a coastal fortress, with a handful of fine sharp crooked branching short dark hairline cracks with a few chipped thin edges. Restrained broad planar details and fine paint strokes, no individual tiles, clean smooth understated, uniform.

**cliff.png**

Dense dark basalt rock face. Several broad broken angled facets of charcoal grey stone, angular strata, subtle branching cracks, chiseled planes, sparse traces of dark olive lichen. Fitted natural bedrock, not stacked masonry, no grass, no loose rubble, no ground or skyline.

**moss.png**

Forest floor. Very dense lush emerald-dark green moss breaking up into subtle broad dark brown organic loam soil shapes with few tiny olive clumps catching the eye, some subtle blades of grass and tiny spore tufts, low contrast soft undulations, dark green dominant, not busy, no large leaves, sticks or rocks.

**timber.png**

Closeup of rich aged smoked oak planking. Exactly eight evenly spaced horizontal planks extending off both sides of the image with thin dark grooves at the joints. Graceful flowing grain contours with rich dark chocolate brown lowlights, caramel ridges and sparse knots, slight chips and scratches along softly chamfered board edges. No vertical joins, nails or metal.

**hull.png**

Close section of a single piece of very dark tarred walnut timber from the side of a pirate ship. Continuous long thin horizontal sweeping wood grain lines, directional relief, subtle scratches, worn and aged subtle muted cocoa ridges on dark espresso and nearly charcoal brown. No seams, no panels, no planks, no nails, just one long continuous even pattern of fine dark wood fibres, crisp hand-painted striations.

**sea.png**

Dark deep PETROL BLUE ocean surface viewed from straight overhead. Tight lively horizontal, overlapping wavelets and short irregular silver teal reflections painted like very thin strokes over inky broken crests, turquoise ripple lines. No sky, land, light shafts or sun disk. No white foam. Seamless horizontal flow.

**soil.png**

A dark low contrast damp forest trail surface of rich worn umber brown earth with small shaded patches of deep green moss and tiny ochre leaf fragments. Broad smooth worn ground planes, subtle broken layers and flecks, restrained stylized game texture detail, no large rocks, no clumps of leaves.

**trim.png**

A 2 by 2 square MATERIAL ATLAS, four different swatches, each fills exactly one quadrant up to its edge, no borders or labels. TOP LEFT authentic antique golden yellow brass metal with warm ochre scuffs, subtle distressed dark oxidation and small scratches, NO decoration. TOP RIGHT continuous golden honey hemp rope fibres tightly twisted in regular narrow diagonal rows like eight adjacent braided sailor ropes. BOTTOM LEFT deep dark teal woven sailcloth, subtle vertical folds in heavy matte fabric, elegant. BOTTOM RIGHT sea foam, very thin intricate sea spray and white froth islands in a filigree of fine white bubble clusters on a dark black background. No text.

**foliage.png**

Production sprite atlas for a premium hand painted fantasy pirate game, true TRANSPARENT BACKGROUND, square 2048x2048, exactly four separate cutouts, each centered inside its own quadrant, two rows two columns, clean empty transparent margin all around and between each, no labels, shadows on ground, borders, soil or props. Orthographic camera looking slightly down at a 40 degree angle. TOP LEFT and TOP RIGHT are two variations of an isolated low, broad, horizontal tier of cedar pine foliage seen on a fantasy windswept pine, wide flattened umbrella of dense little overlapping pointed olive and jade green leaves clustered in little bunches, dark shadowy green undersides below bright olive tips. Each about twice as wide as high. No trunks or branches. BOTTOM LEFT a whole leafy low jungle fern with fresh lime olive tips, layered spreading feathery patterned fronds growing out from one base. BOTTOM RIGHT a small dense rounded bush of tapered dark forest green glossy leaves with sage green accents and a few tiny ochre buds. Lush rich round volumes, deep shadows under leaves, painterly controlled highlights, beautifully sharp stylized game art.

## Bildprompter för träd, klippor och ormbunkar

**old-growth.png**

From the supplied game image extract and reillustrate the windswept coastal tree to the right of the ship's gate, creating a production game asset sheet on true transparent alpha. ONE SQUARE CANVAS maximum resolution, 2x2 sprite sheet of FOUR ISOLATED complete trees in this exact same premium hand-painted 2.5D style. Each quadrant contains one wide, low coastal cedar with its full majestic canopy, sculptural dark brown grooved wood trunk and long exposed spreading roots that finish in tapered points. NO ground, NO base, NO pedestal, NO rocks at all. Clean transparent negative space between branches and around each freestanding tree, thin empty margin between the four cutouts, nothing overlapping. Same gameplay perspective gently looking down as reference, no horizon. The top left tree is a faithful detailed replica of the reference tree with the lovely S-curved thick twisting trunk bending up and right, roots cascading left, elongated branches reaching out to the left, bright olive leaf tips over incredibly dark green, almost black jade shadows, dense expressive groups of pointed tiny stylized leaflets. Match its layered pads and strong asymmetry, width about 1.6 times height. Top right variation with stout leaning opposite trunk, broad tiers, exposed roots. Bottom left a compact slightly more vertical forked cedar. Bottom right a richly windswept lower angular canopy with distinct layered sprays. Keep roots and canopies clearly visible. All matching art direction, soft directional highlights from top left, deep shadow in the leaf clusters, clean painterly edges and carving. NO text, UI, characters, people, frames, shadows on ground, pots, sky or environment. Just FOUR isolated leafy full trees with transparent background.

**escarpment.png**

Produce a beautiful, ultra clean transparent production game sprite sheet for the supplied top-down fantasy pirate game. Reillustrate the dark coastal cliff formation visible under the tree and also along the left edge of the reference. EXACTLY FOUR DIFFERENT fully isolated rocky outcrops in a precise 2 by 2 square grid with generous 6% transparent gutters. All on true transparent background, no labels, shadows on ground, borders, soil, UI, characters, water, sky or structures. One SQUARE canvas maximum resolution. Match extremely polished hand painted slightly graphic style of the original concept. Each sprite is a contiguous outcrop of fractured dark charcoal basalt with 3-5 heavy angular slanted rock buttresses joined at their base, sharp layered cleavage planes, handpainted narrow chipped edge accents and fine natural deep vertical cracks, dark internal fissures. Sparse sharp olive green cushion moss grows along ridges and cracks and a few tiny ferns peeking from crevices. Very dark neutral cool charcoal near-black faces at base, medium charcoal tops, muted leaf-green highlights, no blurry moss spots. Strong bold and readable at small scale. Not piles of rounded boulders, NO pebbles, no low-poly look. Orthographic camera looking down at 40° as in reference with top and front faces visible. TOP LEFT a wide, low coastal rock shelf with a sloping dark face angled to the left. TOP RIGHT a broad skewed outcrop of dark columnar basalt with a split rising to the right. BOTTOM LEFT a taller, nearly square vertical crag with deep clefts and green moss on the upper edge. BOTTOM RIGHT a stepped irregular outcrop with a steep exposed cliff at its front. Irregular silhouettes and distinct angles on all, standing on same invisible plane. Leave empty margins, NO CUT OFF edges, no overlap. Do not depict anything except the four bedrock formations.

**headland.png**

Use this exact fantasy pirate game artwork as style reference. Repaint the dark rocks on the left of the wooden gate and to the right BELOW the tree and the FERNS sprouting out of them, as isolated assets on TRUE TRANSPARENT background. Square canvas divided into a TWO BY TWO sprite sheet with four totally isolated objects with empty transparent margins around all of them. No frame or labels. TOP LEFT a single bulky slate cliff ledge, front-facing angular charcoal basalt with a broad flat top of velvety green moss cut through by a deep crack, 2 sharply chiseled dark front faces, vertical fissures, hand painted chipped edges, top edge slopes left. TOP RIGHT a different jet black slate rock ledge, a wide irregular coastal buttress, low and scalloped with 3 strong distinct vertical planar rock faces, deep black crevices, soft narrow golden reflected light, lush sharp small moss and few tufts of fern growing in the cracks. Both rocks are a little wider than tall. Massive and grounded, sculptural vertical facets, NO steps or diagonal slabs, NO piles of pebbles, no ground or water. BOTTOM LEFT a lush isolated small COASTAL FERN with 14 broad, tapering, bright olive-green and deep jade striped painterly leaves in a fountain-like spray as in reference. BOTTOM RIGHT a SECOND fern, different variation, shorter darker leaves curled outwards with dramatic shadows and vivid yellow tips. ONLY the plants in bottom row, no rocks there. Looking down on the 4 objects from exactly the same camera angle as reference, 40 degrees down. Same contrast and rich painted shadows, elegant crisp hand-painted confident brushwork and highest quality detailed foliage and stone as original concept. NO ground plane, shadows outside objects, scenery, trees, UI, text or borders. Each quadrant has a safe padding and the whole object fits inside the quadrant with no clipping.

**spire-cedars.png**

From the supplied top-down fantasy pirate game artwork reillustrate the leafy windswept tree on the right, with its supporting rock. Deliver two highly finished isolated props, TWO separate different tall compact coastal cedars each with roots tightly wrapped around a narrow upright rock spur, side by side on TRANSPARENT background. Wide landscape canvas, 2 columns, one complete tree in each column, generous empty transparent gutter, no overlap, no cut-off, safe padding on all four sides. Both sprites are taller than wide. Both should look like they belong to the supplied game, done in exactly the same lush hand painted style and perspective. Keep the wide layered dark green and olive-gold canopy at the TOP HALF, slightly asymmetric heavy twisted dark brown bark, and a single steep narrow (half canopy width) roughly rectangular dark basalt crag in the LOWER half with long gnarled roots running DOWN ITS VERTICAL FACE in chiseled fissures until they disappear into rock. No dangling roots or airborne floating sticks. Rock ends at same level at the bottom, flush with invisible ground, a few wild emerald fern leaves and patches of moss ON the stone, not around it. Dark charcoal, clean distinct angular facets, same style as the rocks in the reference. First tree twists to left and curves back into its layered crown reaching to right, like a low powerful Japanese black pine with dense clusters of small tapered jade leaves. Second tree is distinctly different, asymmetrical, forked trunk, sloping to one side with strong sweeping limbs. Rich crisp detail and controlled high contrast from above. Keep the upper foliage lush, windswept and broad. NO UI, no environment, no labels, no borders, no soil, no surrounding ground or shadows on ground, no urns, no water. Just the TWO isolated trees tightly rooted over two steep vertical rock spurs.
