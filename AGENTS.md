# Beach Brawl

Vid varje arbetspass med spelet ska du se till att det körs på localhost.
Kontrollera först om rätt spelserver redan svarar. Återanvänd den i så fall.
Annars startar du `python -B server.py --local` i bakgrunden. Kontrollera
att spelet svarar och ge användaren en klickbar länk med IP och port.

Efter varje färdig speländring i Codex ska du göra en kort relevant kontroll,
committa uppgiftens filer och pusha till origin/master utan att fråga igen.
Det gäller detta projekt på github.com/luringen/game2 när du arbetar på master.
Följ alltid användarens senaste instruktion om publicering.

- Publicera bara färdiga ändringar. Ta med nya filer som behövs för att köra spelet.
- Granska diffen och lämna orelaterade ändringar och hemligheter utanför committen.
- Använd vanlig push utan force. Om grenen har divergerat, bevara andras arbete.
- Uppdatera alltid onlineversionen på https://dreadwake.cloud/ efter varje
  färdig speländring. Följ DREADWAKE_SERVER.md för den lokala Windows-servern.
  Vid serverändringar, kontrollera att panelen visar noll spelare och noll
  matcher innan du startar om via panelen. Avbryt inga pågående matcher.
- Verifiera både att committen finns på GitHub och att ändringen fungerar
  på dreadwake.cloud. Rapportera separat om någon av kontrollerna återstår.

## Permanent grafikregel för Dreadwake

- Skapa inga egna objekt, modeller eller dekorationer i Blender, inte
  heller via skript, om användaren inte uttryckligen ber om det. Blender
  får användas för riggning, karaktärsanimation och tekniska justeringar
  av modeller som användaren själv har tillhandahållit. Bevara befintliga
  importer från Meshy och andra verktyg.
- Utgå från spelkameran och prioritera handmålade, transparenta 2,5D-bilder
  för statisk dekor där det ger bäst resultat. Det gäller bland annat träd,
  buskar, ormbunkar, rötter, murgröna, svampar, småsten, kristaller,
  tunnor och rekvisita. Undvik generiska lågpolygonmodeller. Använd
  mörkgrönt, svart, guld och turkos i Campaign.
- Behåll riktig 3D-geometri för terräng, trappor, höjdskillnader, väggar,
  kollisioner och dynamisk skymning. Anpassa perspektiv, fästpunkt,
  djupordning, kontaktskugga och lokalt ljus efter underlaget. Variera
  form och skala med bibehållna proportioner. Använd normalmappar där de
  förbättrar ljuset. Kontrollera sikten på båda sidor om varje typ av hinder.
- Använd i första hand shaders, sprite- och vertexanimation för vind i
  grenar, gräs, buskar och flaggor, ljuspulser i kristaller och svampar,
  fladdrande lyktor, vatten, fallande löv och magiska partiklar.
- Dela texturer och material via atlaser, mipmaps, komprimering och
  batchning. Granska hela berörda kartan från ordinarie spelkamera.
  Bevara layout, gångbredder, kamera och spelmekanik om användaren inte
  uttryckligen beställer en sådan förändring.

### Material och ljus

- Följ [Dreadwakes grafikstandard](DREADWAKE_ART_DIRECTION.md) för alla
  nya miljöassets. Stäm av mot målbilden av den nordvästra basen i
  ordinarie spelkamera. Kontrollera även övriga baser, kust, läger,
  portaler, vägar, trappor och arena i Campaign.
- Bildgenerera handmålade färgtexturer och transparenta växtlager.
  Sikta på äkta 2K och använd 4K där skillnaden syns i spel. Spara
  originalen och ange både källans och varje materials upplösning.
  För mindre original, använd detaljbevarande superupplösning och
  redovisa den separat. Enkel interpolation räcker inte. Undvik enkla
  procedurtexturer som slutmaterial.
- Håll skiffern neutral, vegetationen skogsgrön och havet mörkt petrol.
  Låt lokalt lyktljus, turkos magi och kontaktskuggor forma miljön.
  Separera sRGB-färg från linjära materialdata. Ljusberäkningen ska
  vara linjär med en enda sRGB-kodning vid visning.
- Jämför bilder från samma kameravy före och efter, justera och granska
  igen. Kontrollera sömmar, mipmaps, Low och Ultra samt renderingstid.
  Håll Campaigns tonkurva separat från övriga lägen och gränssnittet.
