# Campaign – Pacific Rift

Välj Campaign i lobbyn. Varje match har fyra deltagare. Lediga platser fylls med botar. Vid ett kort nätavbrott tar en bot över spelarens plats medan klienten försöker återansluta i upp till 20 sekunder. Den som lämnar frivilligt med **L** återvänder till lobbyn och lämnar sin plats till en bot.

## På ön

- Laddskärmen visar de fyra hörnbaserna. Servern inväntar varje klients bekräftelse på att laddningen är klar. Om laddningen tar mer än 120 sekunder avbryts starten.
- Under de första 20 sekunderna kan du röra dig i basen. Matchklockan börjar när spjuten sänks.
- Säkra **10 000 guld** före de andra. Klicka på din egen kista eller tryck **F** i närheten. En diamant är värd 25 guld. Håll **M** för att se kartan.
- Besegra monster och andra pirater. Ett monster på någon annans mark ger 50 procent extra guld. Du får 120 guld för varje motståndare du besegrar på ön.
- Vid död tappar du innehållet i ryggsäcken och återuppstår i basen efter fem sekunder. Pengar på banken är säkra. Klicka på tappade skatter i närheten för att ta dem.
- Ryggsäcken når sin största storlek vid 1 000 guld. Över den gränsen rör du dig 20 procent långsammare.
- Efter 75 sekunder dyker en kista upp i mitten. Stanna i cirkeln i åtta sekunder i sträck. Den första som lyckas får 1 000 guld i ryggsäcken. Nästa kista dyker upp 75 sekunder efter att föregående öppnats.

## The Demon’s Trial

Välj **The Demon’s Trial** i lobbyns **Start Game** för en fristående match. Lediga platser fylls med botar. Efter laddningen samlas spelarna direkt i arenan. Striden följer steg 1–3 nedan. Vinnaren utses till Demon’s Champion och matchen avslutas med resultat och återgång till lobbyn. Guld och steg 4 gäller bara i Campaign.

Två minuter efter att baserna öppnats pausas ön en gång. Alla fyra börjar på nivå 15 i en separat demonarena med varsin startplats i hörnen. Sex vinklade murar och fyra runpelare ger skydd. Det står två gröna hälsodrycker på vardera sidan. Gå över en dryck för att läka upp till 45 HP. Vid full hälsa ligger drycken kvar. Den som tar en dryck förbrukar den för alla i 15 sekunder.

1. De första 60 sekunderna återuppstår döda spelare på avstånd från motståndarna.
2. Under 30 sekunders Final Stand får utslagna spelare följa de överlevande. Den sista överlevande vinner direkt.
3. Finns flera kvar tar de ökande skada under högst tolv sekunders Sudden Death. Vid tidsgränsen avgör kvarvarande hälsa. Vid lika hälsa eller samtidiga elimineringar avgör utdelad skada, sedan antal dödade och slutligen en förlottad ordning.
4. Alla återvänder till sina platser och får tillbaka sina värden från ön. Vinnaren får 2 000 guld i ryggsäcken när spelet återupptas. Återkomstskyddet varar i 2,5 sekunder.

## Utveckling

Balansvärden för tider, belöningar och ryggsäck finns i `js/campaign-rules.js` under `rift` och `satchel`. Python och webbläsaren läser samma värden. Servern i `harbor.py` styr fasbyten och utbetalningar. Skattjakten pågår parallellt med övrigt spel på ön och använder samma pausbara klocka.

Laddskärmen använder en rendering av Campaign i 6 144 × 6 144 pixlar, komprimerad till 1 536 × 1 536 i `img/harbor/pacific.webp`. Domaren använder den transparenta originalbilden `img/harbor/abyssal-judge.png` i 1 254 × 1 254 pixlar med separata animerade ljus och partikeleffekter.

Demonarenans gräns, murar, pelare, startplatser och drycker anges i `js/trial-layout.js`. Varje bildpunkt motsvarar två spelenheter. I `img/harbor/trial-atlas.webp` (1 672 × 1 136) ligger spelplanen (1 672 × 941) ovanför murarnas och pelarnas texturer från referensbilden i samma upplösning. Hälsodrycken i `img/harbor/trial-potion.webp` har minskats från 1 254 × 1 254 till 160 × 160.

Kör `python -B -m unittest test_harbor`, `node tools/test_harbor_collision.mjs` och `node tools/test_satchel.mjs` efter ändringar. Tryck **F8** för att visa kollisionsytorna.
