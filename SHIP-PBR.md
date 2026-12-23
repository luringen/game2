# Dreadwake · Skeppets PBR-rendering

Hela lobbyn använder en gemensam WebGL2-renderare. Golv, fasta föremål och hav har var sitt specialiserat shaderprogram med samma linjära GGX-beräkning, miljöljus, exponering och tonmappning. Skärmar, eld och portaler har egen emission. HUD, stridseffekter, karaktärer och spelvärldens koordinater följer fortfarande spelkameran. Övriga banor har kvar sin rendering.

[Öppna spelet lokalt](http://127.0.0.1:8745/). Versionen före migreringen finns i Git som `e54074c`. För en separat jämförelse kan du skapa ett fristående arbetsträd med `git worktree add --detach ../game2-before-ship e54074c`. Lobbyklienten kräver WebGL2. Den gamla grafikväxeln och det parallella Canvas-golvet är borttagna.

## Material

[Materialregistret](img/ship-materials.json) innehåller 39 grupper för föremål och hav samt en egen uppsättning för det sammanhängande däcket. [Geometrin](js/quay-geometry.js) märker skeppets delar under bygget. [Materialkopplingen](js/ship-materials.js) grupperar trianglarna efter yta och position en gång per uppladdning. Bara grupper inom synfältet skickas till grafikkortet. Hela däcket har en gemensam projektion utan överlappande golv vid dörröppningarna.

**Teak Deck 01** använder originalets tre PNG-kartor i 2048 × 2048. BaseColor läses i SRGB8_ALPHA8. Normal och ORM är linjära RGBA8 med OpenGL-normaler och AO, roughness och metallic i R, G respektive B. En repetition motsvarar 932 × 819 världsenheter med 16 plankrader. Bitangenten för teak pekar mot minskande världs-Y. Renderaren använder 12 mipnivåer, trilinjär filtrering, upp till 4× anisotropi och en skala på 0,68 för texturderivatorna.

**Övriga ytor** använder tills vidare procedurdetaljer, befintlig dekor och materialvärden. För att byta ut exempelvis väggträet kan du ange följande i `materials.wall`. Sökvägar är relativa till manifestet i `img/`. Filnamnen nedan är exempel.

```json
{
  "style": "wood",
  "projection": "upright",
  "repeat": [400, 156],
  "roughness": 0.60,
  "relief": 1.0,
  "maps": {
    "baseColor": "walnut/base.png",
    "normal": "walnut/normal.png",
    "orm": "walnut/orm.png"
  }
}
```

- Ogenomskinliga ytor kan också använda separata `ao`, `roughness` och `metallic` i röd kanal. Dessa har företräde över motsvarande ORM-kanal. Kartor i ett set bör ha samma proportioner. Använd sRGB för BaseColor och linjära data för övriga kanaler.
- `repeat` anger mått per repetition i världen. `alongX`, `alongY` och `upright` orienterar ådringen. `uv` följer modellens koordinater. `relief` styr normalstyrka. Ordinarie maxstorlek är 2048 per axel och budgeten för extra kartset är totalt 32 miljoner texlar.
- För statiska GLB-objekt används `node tools/pack-static.mjs prop.glb img/prop.json`. Lägg sedan in exempelvis `{"file":"prop.json","at":[2900,300,0],"scale":1,"yaw":0}` i `props`. X och Y följer spelvärlden, Z är höjd och yaw anges i radianer. Importen förutsätter statiska, opaka trianglar med normaler och UV0 samt inbäddade bilder. Objektet ändrar inga kollisioner.

## Ljus och stabilitet

[PBR-beräkningen](js/pbr-shading.js) kombinerar GGX, korrelerad Smith-visibility och Schlick-Fresnel med en förfiltrerad kubkarta och en BRDF-tabell. Miljöljuset baseras på hamnbilden och modellerad himmel. Rörliga karaktärer speglas inte i realtid. Kontaktskuggor, riktade skuggor och sex skuggvyer per lokal ljuskälla förbereds när skeppet laddas. Varje yta utvärderar upp till fyra av skeppets lokala ljus samt eventuellt projektiljus. Havet har egen våganimation, skum och reflekterat ljus i världsrummet.

**[Mystic Electric](js/mystic-electric.js)** styr palett i sRGB, ljusstyrkor, exponering, bloom och effekternas intensitet. Ladda om spelet för att kompilera om shaderprogrammen efter en ändring. Miljön använder en nattlig reflektionskarta, lokala [ljusfält och ljusstråk](js/ship-radiance.js) samt [urladdningar och partiklar](js/ship-sparks.js) i två instansierade ritomgångar. Ljusstråken approximerar volym i den fasta projektionen. Skum, färgade strömmar och reflektioner följer havets befintliga vågor.

[HDR-passet](js/ship-bloom.js) lagrar ljusstyrkor komprimerat i den multisamplade bildens RGB8-kanaler. Det isolerar högdagrar i linjärt ljus vid halv upplösning, samplar flera mipnivåer för ljusspridning och avslutar med tonmappning och sRGB. Karaktärer, attacker och HUD ritas därefter.

Tidigare flyttades WebGL:s samplingspunkter vid varje bråkdel av en kamerapixel. Både små geometridetaljer och hårt skärpt trä ändrade då kontrast från bild till bild. `shipRaster` förankrar nu rastret i världen med två pixlars steg så även GPU:ns 2 × 2-grupper för texturderivator följer samma ytor. Fyra extra pixlar per axel ger marginal för beskärning. Sammansättningen placerar bilden med den exakta fraktionella förskjutningen. Ingen avrundning görs i spelkameran eller i muskoordinaterna.

## Captain’s Vault

Kör `node tools/pack-static.mjs Dreadwake_Captains_Vault_01.glb img/ship/captains-vault-01.json Lid_Hinge` för att återskapa kistan. Importören läser en stel led med rotation runt X och linjär kvaternioninterpolering. Den sparar båda klippens nyckeltider och vinklar relativt klippets starttid.

Tryck F nära kistan för att växla mellan `Vault_Open` och `Vault_Close`. Viloläget är 19° på glänt. Servern delar öppningsläget i lobbyn och kistan återgår till viloläget när den som öppnade den går iväg. Bara kistans stomme har en kollisionsyta i `cabin.ship.vault`. Locket utesluts från de statiska skuggorna och kastar en mjuk, förenklad skugga på däcket utifrån gångjärnets rotation.

## Mätningar i Chrome

Chrome med ANGLE D3D11 på GeForce RTX 5070 Ti, High, 1557 × 922 CSS-pixlar, 2101 × 1244 i spelcanvas. Referensen är Git-versionen `e54074c`.

För varje yta flyttades kameran ¼ canvaspixel per axel och bild i 66 bilder med pausad tid. Tabellen visar medelvärdet av den absoluta andra differensen i grön kanal i en ruta på 270 × 170 pixlar. Lägre innebär mindre snabb variation. Måttet påverkas också av motivets kontrast och är inte ett procentmått på upplevt flimmer. Mittkolumnen isolerar rasterförankringen med ursprungliga material.

| Yta | Före | Enbart förankring | Slutversion |
| --- | ---: | ---: | ---: |
| Träningsgolv | 5,183 | 1,980 | 1,894 |
| Vägg | 2,401 | 0,850 | 0,793 |
| Soffa | 2,111 | 0,961 | 1,083 |
| Ytterdäck | 4,586 | 1,230 | 1,500 |
| Ratt | 4,575 | 1,742 | 1,943 |
| Kraken | 3,033 | 1,675 | 1,657 |

Med enbart förankring ändrades lokal kontrast mellan intilliggande pixlar mindre än 1 % på samtliga sex ytor. Nya material har annan kontrast. På träningsgolvet blev slutvärdet 17,78 jämfört med 18,41 före bytet. I ett separat test med en hel pixels rörelse och kompensation för förflyttningen var den genomsnittliga kvarvarande skillnaden högst 0,017 av 255 färgsteg på de sex provytorna.

För renderingstiden kördes sju omgångar à 120 bilder per vy efter uppvärmning. Kameran rörde sig och miljöanimationerna var aktiva. Tabellen visar medianen av omgångarnas genomsnittliga tid för miljöpasset inklusive överföring till spelcanvas, med synkron avläsning efter varje omgång. Spelsimulering, karaktärer och HUD ingår inte.

| Plats | Före, ms | Efter, ms |
| --- | ---: | ---: |
| Captain’s Lounge | 1,263 | 1,113 |
| Practice Range | 0,742 | 0,637 |
| Måltavlor | 0,839 | 0,729 |
| För | 0,735 | 0,613 |
| Akter | 0,670 | 0,616 |
| Reling och hav | 0,720 | 0,724 |

I samma körning tog förberedelsen av skeppet cirka 366 ms och den första bilden därefter 15 ms. Referensen tog 336 ms på första bilden med förberedelserna inräknade. Den nya versionen gör förberedelserna innan spelaren går in. Mätningarna gäller testdatorn.

## Regressionstester

- Kör `node tools/test_practice.mjs` för material, GGX-program, statisk import, trianglar och stabilt pixelraster. Kör `node tools/test_quay.mjs` för registrering mot spelplanen, öppningar, reling, portal och sittplatser.
- I speltestet kontrollerades inloggning, rörelse mellan rummen, fem öppningar, 112 relingssegment, portalens aktiveringszon, träffar med M1 och E, fyra bottar och återkomst efter utslagning utan XP. En kontinuerlig löpning längs relingen i 4,5 sekunder gav inga observerade stopp i kamerans förflyttning eller WebGL-fel.
- Ett separat renderartest använde tillfälliga texturkartor för väggar och pelare och växlade till två arenaprogram och tillbaka. Bildprovet av skeppet var identiskt efter återgången vid pausad tid.
