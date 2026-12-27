# Miljögrafik i Campaign

Granskningen omfattar de fyra baserna och kusten, samtliga tolv läger, skogspartierna, de fyra portalerna, centralarenan och övergången till skeppsdäcket. Källorna är verktygen i `tools/`, bildfilerna i `img/harbor/` och referenserna från klientens renderare. En bild utan sparad källhistorik kan inte säkert tillskrivas ett visst verktyg.

## Spårbara Blender-källor

| Verktyg och resultat | Ursprung och användning |
| --- | --- |
| `harbor_camps.py` → `watch-north.webp`, `watch-south.webp` | Äldre programskapade läger med kullersten, cirkulär stenläggning, murar, kantsten, lyktor på pelare, förtöjningsstolpar med beslag, rep och ormbunkar. Ingen av dessa två bilder laddas av den nuvarande kartan. |
| `harbor_paths.py` → `moonstone.webp` | Äldre procedurbyggd vägsten. Ingen aktuell referens i spelet. |
| `harbor_camps.py` → `watch-vault.webp` | Bildserie av den befintliga skattkistan från `ship-materials.json` med dess egna material och öppningsanimation. Kistan och dess skuggavtryck finns kvar. |
| `harbor_crew.py` | Fem äldre animerade pirater används som reserv om Tidebound saknas. De är stridande figurer. |
| `pack_tidebound.py`, `pack_arena.py` och övriga modellverktyg | Paketering, riggning eller bearbetning av importerade modeller och karaktärer. Tidebound och andra importer har lämnats intakta. |

Inga aktiva fristående Blender-genererade dekormodeller kunde beläggas med dessa källor. De äldre verktygen är endast historik. Följ regeln i [AGENTS.md](AGENTS.md) innan Blender används.

## Aktiva miljödelar

| Område | Grafik och val av teknik |
| --- | --- |
| Skog och passager | `forest-cedar.js` förankrar fyra hela trädsilhuetter från `old-growth.webp` på breda klippor. Två varianter från `spire-cedars.webp` har rötter längs smalare klippväggar. Vind i shadern påverkar kronorna medan rötterna stannar på plats. |
| Klippfronter | `escarpment.webp` och `headland.webp` innehåller sex skiktade klippfronter och två ormbunkar. De följer befintlig 3D-terräng med djupkontroll och kontaktskugga. |
| Ruiner och läger | `windward.webp` ger ormbunkar och buskar. `greenwake.webp` innehåller bland annat svampar och undervegetation. `salvage.png` innehåller bland annat tunnor, gods och flaggor. `moongrove.png` och `isle-crags.png` används till statyer och vrak. Ny murgröna, hängande rötter, turkosa kristaller och små mossiga klippor ersätter eller kompletterar enklare WebGL-detaljer. |
| Kust och baser | `watch-reef.js`, `watch-dock.js`, `forest-vault.js` och `watch-carving.js` bygger strand, skepp, grind och landgång. Formerna som följer skrov, däck, kaj och skumkant behåller sitt djup, inklusive last på däcket. WebGL2 animerar vågor, skum och reflexer i `forest-materials.js`. `harbor-water.js` ritar reservvyn i 2D. |
| Portaler | `harbor-shrines.js` och `tidal-surface.js` delar en roterbar båge, bassäng och vattenvirvel. Bevarade fästen och ljus runt portalen. |
| Centralarena | `forest-court.js` bygger trappsteg, stödmurar och tre terrasser med arenan på mellannivån. Hindren, deras belysning och växtlighet följer golvet. `jade-floor.js` förankrar kompassen i kartans koordinater. |
| Skeppsdäck och översiktskarta | Befintlig däcksrendering och kartans förenklade 2D-vy behålls. Höjdmodellen gäller i WebGL2 under spel på ön. |

## Material och höjd

[Grafikstandarden](DREADWAKE_ART_DIRECTION.md) beskriver material, ljus, upplösningar och visuell kontroll. `quarry.webp` och `dockyard.webp` innehåller varsin uppsättning med fyra målade ytor. `rigging.webp` ger mässing, rep, duk och skum. I `coast-paint.js` får varje material ett eget lager för normalens XY, råhet och lokal ocklusion. Den äldre `faultstone.webp` används inte längre i Campaigns terrängshader. Den separata atlasen `ruin-garden.webp` är 1254 × 1254 i generatorns originalupplösning. Lager för små detaljer laddas med separata mipkedjor på 512 × 512. De delar en instansierad ritning, med enklare geometri på låg detaljnivå.

Den ortografiska kameran visar en 3D-punkt som `(x, y − 0.86 z)`. För en kartpunkt `(u, v)` på höjden `z` använder terrängen därför `(u, v + 0.86 z, z)`. Detta håller muspekare, områdeseffekter, projektiler, skuggor och fötter registrerade mot samma träffytor. Visuellt djup och ljus beräknas i 3D. Serverns förflyttning och kollisioner förblir tvådimensionella.

Från söder till norr går spelaren upp 20 kartenheter till arenan och sedan ytterligare 20 till norra vägen. Båda trapporna har tio steg med sättstegen vända mot söder. Norr är höjdens nollpunkt. Arenan och sidoportalerna ligger på −20 och de södra baserna på −40. Sidovägarna stiger över längre sträckor. Terräng, figurer, projektilbelysning och skuggor använder samma höjdkurva. Material och vind beräknas relativt varje objekts underlag.

Kör `node tools/test_forest.mjs` och `python -B -m unittest test_harbor` från projektroten för att kontrollera geometri och passager.
