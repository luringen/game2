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
- Verifiera att committen finns på GitHub och rapportera resultatet. Skilj på
  lyckad push och bekräftad publicering på Render.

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
