# Campaign – Pacific Rift

Välj Campaign i lobbyn. Som standard fylls lediga platser med botar så att ni blir fyra. Vid ett kort nätavbrott styr en bot spelarens karaktär medan klienten försöker återansluta i upp till 20 sekunder. Tryck **L** för att återvända till lobbyn.

## Campaign 2 – Maelstrom Reach

Välj **Campaign 2** för en mindre ö med fyra hörnbaser, fyra portaler och två trappor till den nedsänkta mittarenan. Varje läger består av tre närstridsmonster och två skyttar. De tolv grupperna återkommer 60 sekunder efter att deras sista monster dött. Ingen lägertimer visas.

- Ryggsäcken är banken. Först till 10 000 guld vinner direkt, även under The Demon’s Trial. Om det är själva vinstbelöningen som tar dig över gränsen visas segern efter återresan. Ädelstenar växlas direkt till guld. Du behöver aldrig lämna in bytet.
- Varje död kostar 10 % av saldot, avrundat till närmaste hela mynt med halva mynt uppåt. Den som får sista träffen får hela beloppet. Om ett monster eller miljön dödar dig försvinner beloppet.
- Nivå 6 är max och ger 5 % högre rörelsehastighet. Q, E, Shift och R låses upp på nivå 2–5. Tryck **K** för att se förmågorna.
- Under demonfasen används tillfälligt nivå 6 med alla förmågor. När du återvänder till ön får du tillbaka din tidigare nivå och behåller ditt nya saldo.

## På ön i Pacific Rift

- Laddskärmen visar de fyra hörnbaserna. Servern inväntar varje klients bekräftelse på att laddningen är klar. Om laddningen tar mer än 120 sekunder avbryts starten.
- Under de första 20 sekunderna kan du röra dig i basen. Matchklockan högst upp i mitten börjar gå när spjuten sänks. Den visar aktiv tid på ön och står stilla under demonfasen.
- Alla börjar på nivå 1 med M2. Distanspirater skjuter samma skott med vänster- och högerklick. Bloodfang svingar hammaren med vänsterklick. På nivå 2 får du Q, på nivå 3 E, på nivå 4 Shift och på nivå 5 R. Space är tillgänglig från start och har fyra sekunders nedkylning.
- Säkra **10 000 guld** före de andra. När du står nära din egen kista töms ryggsäcken automatiskt med **500 guld per sekund**. En diamant är värd 25 guld. Om du går därifrån stannar insättningen. En träff pausar den i två sekunder från senaste träffen. Det som redan hunnit in i kistan är säkert.
- Ön har **24 grupper** med två närstridsmonster och två skyttar i varje. Hela gruppen återkommer **60 sekunder** efter att det fjärde monstret har dött. Ingen lägertimer visas. Tiden står stilla under demonfasen. Monster på någon annans mark ger 20 procent extra guld.
- Den som sätter sista träffen på en annan spelare får allt obankat guld från dennes ryggsäck. Bonusen på 140 guld har 35 sekunders spärr mot samma motståndare. Du tappar ädelstenarna när du dör. Dör du utan att en annan spelare får sista träffen tappar du även 45 procent av det obankade guldet på marken. Klicka på tappade skatter i närheten för att ta dem.
- Ön har 16 röda hälsodrycker. Gå över en dryck för att läka 30 % av max-HP, högst upp till full hälsa. En använd dryck återkommer efter 20 sekunders speltid på ön.
- Du återuppstår i basen efter 0,5 sekunder. Ryggsäcken når sin största storlek vid 1 000 guld. Mängden guld påverkar inte farten.
- Vid **09:30** syns och hörs en varning. Vid **10:00** dyker kistan upp i mitten. Stanna i cirkeln i åtta sekunder i sträck. Den första som lyckas får 1 000 guld i ryggsäcken. En ny kista dyker upp tio spelminuter efter att föregående öppnats.

## The Demon’s Trial

Välj **The Demon’s Trial** i lobbyns **Start Game** för en fristående match. Lediga platser fylls med botar. Efter laddningen samlas spelarna direkt i arenan. Striden följer steg 1–3 nedan. Vinnaren utses till Demon’s Champion och matchen avslutas med resultat och återgång till lobbyn. Guld och steg 4 gäller bara i Campaign.

I båda Campaign-lägena pausas ön vid **05:00**. Du kan röra dig i motvind i fem sekunder. Sedan bedövas du och lyfts upp. Ett pentagram tänds under dig. Du slår i marken och dras ner genom sigillet direkt till arenan. Efter fem sekunders ritual kastar domaren ut spelarna till varsitt hörn och striden börjar.

I arenan börjar alla på maxnivå, 6 i Campaign 2 och 15 i övriga lägen. Sex vinklade murar och fyra runpelare ger skydd. Det står två gröna hälsodrycker på vardera sidan. Gå över en dryck för att läka upp till 30 HP. Vid full hälsa ligger drycken kvar. Den som tar en dryck förbrukar den för alla i 20 sekunder.

1. De första 60 sekunderna återuppstår döda spelare efter 0,5 sekunder på avstånd från motståndarna.
2. Under 30 sekunders Final Stand får utslagna spelare följa de överlevande. Den sista överlevande vinner direkt.
3. Finns flera kvar tar de ökande skada under högst tolv sekunders Sudden Death. Vid tidsgränsen avgör kvarvarande hälsa. Vid lika hälsa eller samtidiga elimineringar avgör utdelad skada, sedan antal dödade och slutligen en förlottad ordning.
4. Vinnaren får 2 000 guld i ryggsäcken under tre sekunder. Alla reser sedan tillbaka genom pentagram till platsen där de bedövades. De får tillbaka sin tidigare nivå och hälsa. Återkomstskyddet varar i 2,5 sekunder.

## Lokal testkonsol

Starta med `python -B server.py --local` och tryck **§** eller tangenten till vänster om 1. Skriv ett kommando och tryck Enter. Esc stänger konsolen. Servern avvisar konsolkommandon i publika matcher.

| Kommando | Effekt |
| --- | --- |
| `bot0`, `bot1`, `bot2`, `bot3` | Välj antal botar redan i startmenyn, i lobbyn eller direkt i matchen. Inställningen följer med till nästa match. Mänskliga spelare har förtur till de fyra platserna. |
| `god` | Slå på eller av odödlighet för din egen pirat. Du kan också förbereda den i startmenyn. |
| `demon` | Starta hela demonförloppet på Campaign-ön direkt. Kommandot ersätter den automatiska starten och kan upprepas när du är tillbaka på ön. |
| `chest` | Starta en ny 30-sekundersnedräkning för kistan på Campaign-ön. Den ersätter den pågående skattjakten. |

Om du använder `demon` eller `chest` under förberedelserna öppnas grindarna direkt.

## Utveckling

Balansvärden för tider, belöningar och ryggsäck finns i `js/campaign-rules.js` under `rift` och `satchel`. Python och webbläsaren läser samma värden. Servern i `harbor.py` styr fasbyten och utbetalningar. Skattjakten pågår parallellt med övrigt spel på ön och använder samma pausbara klocka.

Laddskärmen använder en rendering av Campaign i 6 144 × 6 144 pixlar, komprimerad till 1 536 × 1 536 i `img/harbor/pacific.webp`. Domaren använder den transparenta originalbilden `img/harbor/abyssal-judge.png` i 1 254 × 1 254 pixlar med separata animerade ljus och partikeleffekter.

Demonarenans gräns, murar, pelare, startplatser och drycker anges i `js/trial-layout.js`. Varje bildpunkt motsvarar två spelenheter. I `img/harbor/trial-atlas.webp` (1 672 × 1 136) ligger spelplanen (1 672 × 941) ovanför murarnas och pelarnas texturer från referensbilden i samma upplösning. Hälsodrycken i `img/harbor/trial-potion.webp` har minskats från 1 254 × 1 254 till 160 × 160.

Kör `python -B -m unittest test_harbor`, `node tools/test_harbor_collision.mjs` och `node tools/test_satchel.mjs` efter ändringar. Tryck **F8** för att visa kollisionsytorna.
