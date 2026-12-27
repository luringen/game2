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

1. Bildgenerera stiliserade, handmålade material i ortografiskt perspektiv och jämnt ljus. Lämna kastskuggor och riktade reflexer till motorn. Spara originalen i faktisk upplösning. Sikta på 2048 × 2048 per viktigt material och 4096 × 4096 där större ytor får synligt bättre detalj. Undvik uppskalning. Ange separat mått för original, atlas och enskild yta.
2. Använd transparenta 2,5D-lager för exempelvis bladverk, ormbunkar och buskar. Matcha perspektiv och silhuett, fäst lagren i terrängen och låt vinden påverka främst fria spetsar. Kontrollera djup, lokal belysning, kontakt och skymning på båda sidor om objektet.
3. Bevara importerade modeller. Skapa inga objekt i Blender utan uttryckligt uppdrag. Se [projektreglerna](AGENTS.md) och [inventeringen av miljögrafik](CAMPAIGN-ART.md). Behåll 3D för höjd, murar, trappor, terräng, kollision och dynamisk skymning. Ändra aldrig spelkameran eller gångytorna för att kompensera för ett materialproblem.
4. Använd målad färg som grund. Kodgenererade masker får styra övergångar, relief, rörelse och placering av fogar. Bevara RGB för växtlighet och sten. Packa linjära materialvärden separat och jämför kanterna i alla kanaler efter avkodning.
5. Återanvänd samma material mellan kartdelarna. Anpassa UV-skala efter världsytan, lägg varje repeterande ruta i en egen mipkedja och använd trilineär filtrering samt anisotropi där det finns stöd. Samla små detaljer i instansierade ritningar.

## Material i WebGL2

Tio original skapades med det inbyggda bildgenereringsverktyget. De levererades i 1254 × 1254, även när prompten angav 2048. Originalen har sparats separat. Spelet behöver bara de packade WebP-filerna under [img/harbor](img/harbor). Deras sammanlagda filstorlek är 2 052 804 byte.

| Fil | Mått | Innehåll i läsordning |
| --- | --- | --- |
| [quarry.webp](img/harbor/quarry.webp) | 2048 × 2048 | Fyra rutor à 1024 × 1024 för hällar, huggen skiffer, klippa och mossa |
| [dockyard.webp](img/harbor/dockyard.webp) | 2048 × 2048 | Fyra rutor à 1024 × 1024 för ek, skrov, vågor och jord |
| [rigging.webp](img/harbor/rigging.webp) | 1024 × 1024 | Fyra rutor à 512 × 512 för mässing, hampa, segelduk och skum |
| [windward.webp](img/harbor/windward.webp) | 1254 × 1254 | Två lager cedertall, en ormbunke och en buske med alfa |

Kör `node tools/pack_coast.mjs <katalog-med-original>` i projektroten med Chrome och `playwright-core` tillgängliga. Namnen i promptlistan är verktygets indata. Kontrollera beskärningen i `js/harbor-sprites.js` när växtbilder ändras. Kontrollera även att varje ruta innehåller rätt material och att inga kantpixlar har hämtats från en granne.

`js/forest-bake.js` förbereder lagren i en worker. `js/forest-pass.js` kan också bygga dem i huvudtråden. `js/coast-paint.js` beräknar normalens XY, råhet och lokal ocklusion från målad ljushet i olika skalor med materialspecifika vikter. Det är uppskattningar av relief och håligheter. I reliefens RGBA ligger XY i RG, råhet i B och ocklusion i A. Metallhalten sätts per material i shadern. Den nya färgarrayen har åtta lager à 1024². Den andra har tolv relieflager och fyra färglager à 512². Tillsammans upptar de 48 MiB före mipmaps och cirka 64 MiB med mipmaps i RGBA8. De ersätter tidigare texturer och delar på de befintliga 16 texturenheterna. Växtlagren har egna mipkedjor på 384². Huvudvägens sammansatta färg och relief är 2048².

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

## Bildprompter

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
