# Dreadwake · Strid, progression och speltester

**Speltips.** Håll M1 för att sätta press med pirater som har en grundattack. Tempest använder M2 som grundattack. M2 avfyras direkt vid högerklick mot punkten du siktar på. Mätaren under piraten visar när M2 är redo. Du ser nedkylningen för Space längst till höger i förmågeraden.

**K** öppnar förmågepanelen i Campaign och på Practice Range. Klicka på plus eller använd **1–5** för M1, Q, E, R och M2. Tempest använder **1–4** för Q, E, R och M2. När panelen är stängd kan Tempest växla form med siffertangenterna. **F7** öppnar kamerainställningarna. Den vanliga förmågeraden ligger längst ned och XP syns under hälsan. Varje spelare har egen följkamera även i The Demon's Trial.

## Vad som styr striden

Alla sex pirater har **118 HP**. M2 laddas om på **2 sekunder** och Space på **4 sekunder**. En lyckad undanmanöver visar *Perfect Dodge* och behåller den vanliga nedkylningen. På fri mark tar Space dig cirka 289 spelenheter på 0,17 sekunder.

Tempests M2 gör **50 skada**. Bloodfang, Soulkeeper, Inferna och Dreadbeard gör **25 skada med M2**. Deras grundskada per träff är fast före försvar. Phantom har kvar procentbaserad M2 mot spelare, 25–28 procent av målets max-HP beroende på rank. Träffar visas separat även när flera projektiler träffar samma mål.

## De sex hjältarna

| Hjälte | Angrepp och kombinationer |
| --- | --- |
| Tempest | M1 är avstängd. M2 träffar upp till tre olika monster för 50 vardera från nivå 1. Q lyfter och bedövar i 0,95 sekunder utan skada. E gör 25 och kan användas i rörelse. R ger 10 var 0,2 sekund, upp till 120 skada. Shift fördubblar farten i två sekunder. |
| Bloodfang | Håll M1 för att svinga mot siktet utan omladdning. Varje slag gör 3 skada i en 160° sektor med 165 i grundräckvidd. M2 har samma hastighet och räckvidd som Tempests M2. Q ger 25 i en svepande attack. E har ingen skada. R ger 65 i den inre cirkeln och 40 i den yttre. |
| Soulkeeper | M1 skjuter tre målsökande kulor för 3 skada vardera. E drar in och bedövar utan skada. Q knuffar bort alla träffade, gör 25 och bedövar vid väggträff. Följ upp med M2 för totalt 50. R ger 25 per sekund i buren. Utpassage ger 25 och sänker farten 20 procent i 1,5 sekunder. |
| Inferna | M1 skjuter tre målsökande kulor för 3 skada vardera. E bedövar i 0,85 sekunder och markerar träffade mål. Q gör 25 och nästa meteor mot ett markerat mål gör 5 extra. R är en eldstråle med 25 skada per sekund. |
| Dreadbeard | M1 skjuter rakt och ger 3 per kula. Q skickar en våg av händer längs marken för 25. E suger in och bedövar utan skada. R avfyrar tre genomträngande skott i varje salva vid 0,22, 0,40 och 0,96 sekunder. Varje träff ger 35. |
| Phantom | E skapar en kopia som upprepar M2 med 75 procents effekt och tillåter platsbyte. Kombinera M2 och R inom tre sekunder för 7 extra skada. Q skapar avstånd och Shift stannar vid skydd. |
## Pacific Rift

* M2 och Space är tillgängliga från start. Alla utom Tempest har även M1. Q, E, Shift och R öppnas automatiskt på nivå 2, 3, 4 respektive 5. Från nivå 6 får du en poäng per nivå. M1, M2, Q och E kan höjas vid nivå 6, 7 och 10. R kan höjas vid 9 och 13. Dina val överlever dödsfall.
* Från **nivå 2** studsar varje M1-projektil som träffar ett monster vidare till högst ett annat levande monster. Studsen väljer närmaste mål med fri sikt inom 280 enheter och ger full M1-skada. Spelare och spelarbotar kan varken utlösa eller träffas av studsen. Bloodfang behåller sin svepande närstridsattack.
* Nivågränserna är 0, 170, 356, 558, 776, 1 010, 1 260, 1 526, 1 808, 2 106, 2 420, 2 750, 3 096, 3 458 och 3 836 XP. Den som ligger efter får 11 procent extra XP per nivå bakom ledaren upp till 44 procent.

| Fiende | HP | Skada | Intervall / förvarning i s | XP | Guld hemma | Läkning | Återkomst i s |
|---|---:|---:|---:|---:|---:|---:|---:|
| Närstrid | 55 | 6 | 1,60 / 0,50 | 10 | 40 | 5,5 % | 120 |
| Skytt | 64 | 6 | 2,20 / 0,50 | 12 | 48 | 6 % | 120 |

Varje grupp har två av varje sort. Gruppen återkommer två minuter efter sista dödsfallet. Läkning begränsas till 22 % under två sekunder. I fyra sekunder efter PvP får man 20 % av vanlig lägerläkning med ett tak på 4 % under två sekunder. Främmande läger ger 20 % mer guld.

Sista träffen mot en spelare på ön ger allt guld i motståndarens ryggsäck. Bonusen på 140 guld har en spärr på 35 sekunder per motståndare. Guldet påverkar inte farten. Den egna kistan tar emot 250 guld per sekund och pausar i två sekunder vid träff. Se [reglerna för insättning och tappade skatter](HARBOR.md).

**Skattjakten** annonseras vid 09:30 med röst, nedräkning, kartmarkering och en ring i världen. Första kistan dyker upp vid 10:00. Stanna i cirkeln i åtta sekunder för 1 000 guld i väskan och 100 grund-XP. Nästa kista kommer tio minuter efter erövring.

**The Demon’s Trial** börjar vid 05:00 och pausar öns klocka. Alla går in på nivå 15 med rank 1 på förmågorna. Hälsodrycker ger 30 HP och återkommer efter 20 sekunder. Läs mer om [demonfasen och lokala testkommandon](HARBOR.md).

## Verifiering och mätresultat

### Tid till utslagning

Mätningen använder `tools.combat_lab.run` med standardordningen `asqer` mot en stillastående Tempest på 100 enheters avstånd. Tabellen visar sekunder till utslagning. Avståndet gynnar attacker som kan träffa med flera projektiler och Bloodfangs inre cirkel. En rörlig motståndare kan undvika skott, bryta siktlinjen eller använda Space.

| Angripare | Campaign nivå 5 | Campaign nivå 15 | Trial |
|---|---:|---:|---:|
| Tempest | 2,10 | 2,10 | 2,10 |
| Bloodfang | 2,05 | 2,05 | 2,05 |
| Soulkeeper | 2,45 | 2,35 | 2,45 |
| Inferna | 3,00 | 3,00 | 3,00 |
| Dreadbeard | 1,15 | 1,15 | 1,15 |
| Phantom | 3,20 | 2,35 | 2,35 |
### Kör igen

* [Stridsregler](js/combat-rules.js) och [Campaign-regler](js/campaign-rules.js) läses av både server och webbläsare. [combat.py](combat.py) räknar på spelarens liv och ranker. [heroes.py](heroes.py) hanterar attacker och [harbor.py](harbor.py) matchfaser, läger och bank.
* `python -B tools/balance_matrix.py --full` kör jämförelsen. Lägg till `--json` för rådata eller använd `--read resultat.json` för att sammanfatta en sparad körning. [Mätprogrammet](tools/balance_matrix.py) använder [combat_lab.py](tools/combat_lab.py), som även kan köras med `--duels`, `--raid` eller `--camps`. Det sistnämnda testar M2 för Tempest och M1 för övriga pirater.
* `python -B -m unittest` kör servertesterna. Kör även `node tools/test_campaign_feedback.mjs`, `node tools/test_build.mjs`, `node tools/test_combat_camera.mjs` och övriga `tools/test*.mjs` för klienten.
