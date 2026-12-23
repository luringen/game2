# Dreadwake · Teak Deck 01

## Omfattning och återställning

Practice Range använder teaken som standard i WebGL2. Golvet följer rummets befintliga däckstrianglar. Avgränsningen hämtas från `cabin.range` och klipps i samma kamera som resten av skeppet. Enbart golvytan innanför avgränsningen får den nya ljusberäkningen. Övriga ytor, spelarnas utseende, kamera och simulering är oförändrade.

- Öppna [spelet lokalt](http://127.0.0.1:8745/) och gå åt höger längs mattan.
- Öppna [referensversionen](http://127.0.0.1:8745/?practice=legacy) för att hoppa över PBR-resurserna. Ta bort parametern för att återgå till teaken. Vid fel på en obligatorisk karta eller shader återgår klienten till det ursprungliga golvet och skriver en varning i konsolen.
- Git-referensen före uppgraderingen är `f289546` på den lokala grenen `codex/checkpoint-before-practice-pbr-f289546`.

## Material och ljus

Manifestet [materials.json](img/practice/materials.json) väljer golvprogrammet i [practice-shaders.js](js/practice-shaders.js). Tre PNG-filer från originalpaketet laddas i 2048 × 2048. Ingen extra höjd-, normal- eller färgbehandling av träet görs från den äldre atlasen.

| Karta | GPU-format | Tolkning |
| --- | --- | --- |
| BaseColor | SRGB8_ALPHA8 | En sRGB-avkodning vid sampling |
| Normal | RGBA8 | Linjär OpenGL +Y, normaliserad TBN, styrka 1 |
| ORM | RGBA8 | Linjär R för material-AO, G för roughness, B för metallic |

Ett varv i världsrymden är 932 × 819 enheter med 16 plankrader. Bitangenten pekar mot minskande världs-Y. Texturerna använder REPEAT, 12 mipnivåer, trilinjär filtrering och upp till 4× anisotropi. Derivatorna för mipvalet skalas med 0,45 för att behålla ådringen vid omsampling av spelbilden. Detta kan ge mer flimmer vid låg upplösning.

Direktljuset beräknas linjärt med GGX, korrelerad Smith-visibility och Schlick-Fresnel. Materialets AO dämpar indirekt ljus. Kontaktskuggor och skuggor från de 25 lokala ljusen beräknas när skeppsgeometrin laddas. Befintliga projektiler kan lysa upp golvet. Exponering, mjuk kompression av högdagrar och sRGB-kodning sker i golvprogrammet.

Miljöljuset använder en statisk kubkarta med GGX-filtrering, diffus irradians och en integrerad BRDF-tabell. Kubkartan byggs av spelets hamnbild och modellerat ljus från öppningarna. Den saknar realtidsreflektioner av rörliga figurer. Träets relief och de små järnnitarna kommer från normal- och materialkartorna. Fogarna och nitarna ändrar ingen geometri.

## Mätning

Lokal Chrome med ANGLE D3D11 och GeForce RTX 5070 Ti, High, 1557 × 922 CSS-pixlar, världspass 2048 × 1212. Median av sju växlande serier per version efter uppvärmning. Tabellen visar millisekunder per bild för miljörendering inklusive kopiering till spelduken, 120 bilder per serie, mot `f289546`. En pixel lästes tillbaka i slutet av varje serie.

| Kameracentrum | Före | Efter |
| --- | ---: | ---: |
| Lounge (1820, 462) | 1,243 | 1,241 |
| Practice Range (3180, 505) | 0,712 | 0,753 |
| Vid måltavlan (2980, 445) | 0,810 | 0,853 |
| Fördäck (4530, 610) | 0,728 | 0,727 |

För hela `game.draw()` med fyra träningsbottar, karaktärer och HUD blev medianen **2,707 → 2,820 ms** vid samma spelposition i träningsrummet. Den mätningen växlade golvprogram i samma pausade spelsession, sju serier med 55 uppritningar per läge. Simulering, nätverk, inläsning och väntan på skärmuppdatering ingår inte. Resultaten gäller denna dator.

WebGL-anropens format, dimensioner och mipnivåer ger **76,74 MiB** ytterligare lagring för de permanenta texturerna. De tre kartorna står för 64 MiB. Resten är lokala skuggor, kontaktkarta, miljökarta och BRDF-tabell. Tillfällig djuptextur för kontaktkartan kräver 2,5 MiB. Drivrutinens faktiska totala minnesförbrukning kan avvika.

## Kontroller

- `node tools/test_practice.mjs` kontrollerar format, kanaler, mippning, statisk GLB-import och placeringsgränser.
- `node tools/test_quay.mjs` kontrollerar bland annat skeppsgeometri, ljus, sittplatser, portalen och träningsområdet.
- I Chrome laddades en gäst med Ghoststep. Spelaren rörde sig genom passagen, använde M1 och Q och återvände till salongen. Alla fyra träningsbottar fanns kvar. Inga WebGL-fel registrerades.
- Tre separata testbyten till konstanta texturer ändrade var för sig de avlästa pixlarna. En simulerad HTTP 404 för ORM gav referensgolvet. Separata jämförelser av miljön i salongen och vid fören gav inga kanalavvikelser över ett 8-bitarssteg.
- Före- och efterbilderna togs i samma frysta spelögonblick med kamera (3131,80, 518,36), skala 1,01123 och High. Utsnittet på 1557 × 922 kommer från en 2080 × 922-vy för att matcha konceptbildens komposition.

## Förberett för nästa materialtest

Det separata testläget för statiska objekt och fristående materialkartor är vilande medan `floorOnly` är valt. Inga rekvisitaobjekt har lagts till. `node tools/pack-static.mjs lantern.glb img/practice/lantern.json` konverterar en statisk GLB 2.0 med opaka trianglar, normaler, UV0 och inbäddade bilder. Skinnade modeller, komprimerad geometri och animerade material ingår inte. Testytan för importerade objekt begränsas till X 2680–3300, Y 188–790 och Z 0–345. Testa framtida inplaceringar i en separat kopia av manifestet innan standardläget ändras.
