# Dreadwake · Strid, progression och speltester

**Speltips.** Håll M1 för att sätta press. Vänta in en öppning för M2. En romb vid motståndaren visar vilken knapp som fullföljer din kombination. Spara Space till motståndarens uppladdning. Om ett skott faktiskt passerar genom din undanmanöver återfår du 1,5 sekunder av nedkylningen.

**K** öppnar förmågepanelen i Campaign och på Practice Range. Klicka på plus eller använd **1–5** för M1, Q, E, R och M2. När panelen är stängd kan Tempest växla form med siffertangenterna. **F7** öppnar kamerainställningarna. Den vanliga förmågeraden ligger längst ned och XP syns under hälsan. Varje spelare har egen följkamera även i The Demon's Trial.

## Vad som styr striden

De gamla skadevärdena räckte för att tömma 116 HP under en enda öppning med alla sex hjältar. Skott, överlappande områden och flera angripare kunde träffa innan spelaren hann svara. Samma skada behövdes fortfarande för att rensa läger. Därför räknar servern ut skadan per måltyp och samlar belastningen på den som träffas.

* Varje hjälte har en egen faktor per attack mot spelare. Under en kort följd av träffar går skada upp till 23 % av max-HP igenom till fullt värde. Överskjutande skada räknas till 36 %. Utrymmet för full skada återhämtas med 4,3 % av max-HP per sekund. Bråktal följer med till nästa träff, även mellan hagel och enskilda pulser.
* Om fler än en fiende har träffat under de senaste 1,25 sekunderna skalas den aktuella träffen till 75 % före ovanstående beräkning. Efter hård kontroll har hjälten ett skyddsfönster på ytterligare 1,25 sekunder mot ny hård kontroll. Avstånd, linje till målet och täckning spelar fortfarande roll.
* M2 laddas normalt i 0,20 s. En turkos linje visar den egna riktningen och en röd linje varnar för motståndaren. Phantom har sin egen markering och 0,22 s laddning. Att undvika eller bli avbruten under en vanlig M2 kostar skottets cooldown. Väggar och pelare i Campaign och Trial stoppar även precisionsskott.
* Återhämtning efter en attack begränsar nästa anfall utan att låsa vanlig rörelse. M1 har 0,14 s och kan avlösas av en specialförmåga. M2 har 0,38 s, Q 0,31 s, E 0,30 s och R 0,40 s med undantag för bland annat förstärkningar och klonbyten. Servern kan spara ett manuellt tryck under de sista 0,24 sekunderna och kontrollerar villkoren igen vid avfyrning.
* Alla har gemensam acceleration, inbromsning och grundfart på 322,575 enheter/s före klassfaktorn. Nivån ger ingen permanent fartökning. Space har 7 s cooldown och 0,17 s undanmanöver. Bonusen för perfekt undanmanöver gäller en gång per Space mot en annan hjältes direkta projektil. Ett skott som träffade någon annan först ger ingen bonus.
* Klienten visar möjlig PvP-skada per projektil eller puls före försvaret och visar separata lägervärden. Träffar ger kort återkoppling med ljud. Vid död visas angriparens namn och den avgörande attacken när den går att identifiera. En seger med högst 10 % HP ger texten *Last Breath*.

## De sex hjältarna

Träffa samma fiende med båda förmågorna inom tre sekunder. Markeringen tillhör den som gjorde första träffen och förbrukas en gång. Bonusen gäller före försvar. Stjärnorna anger uppskattad svårighetsgrad för en ny spelare.

| Hjälte | HP | Fart | Kombinationsbonus | Spelstil och motspel |
|---|---:|---:|---|---|
| Tempest ★★ | 116 | 100 % | E → M2, +6 | Växla mellan snabbare M1, läkning och 5 % fart. Q lyfter, E varnar i en sekund och binder kastaren i 0,45 s. Gå i sidled eller ta skydd mot den styrbara strålen. Shift ger 35 % fart. |
| Bloodfang ★★ | 134 | 105 % | M2 → E, +6 | Hindra flykt med chockvågen och landa nära målet. Tre träffade svingar ger 20 % skydd i tre sekunder. Spara en av två rusningar. Undvik mitten av R under dess 0,65 s uppladdning och skapa avstånd när rusningarna är slut. |
| Soulkeeper ★★ | 112 | 102 % | E → Q, +5 | Dra in med kroken och sprid sju skott på kort håll. En krokad besättning som besegras inom två sekunder återställer kroken. Ta skydd eller lämna R tidigt om du har råd med utträdesskadan. Shift använder terrängen. |
| Inferna ★ | 116 | 100 % | E → Q, +7 | E desorienterar i upp till 0,85 s. Skada bryter effekten. Förutse var fienden lämnar konen och placera Q där. Under R ersätts M2 av en svagare lans i slutet av M1. Spring ur de sökande virvlarna och utnyttja att Shift nu ger 35 % fart. |
| Dreadbeard ★★★ | 116 | 100 % | E → M2, +5 | Q ger snabbare salvor, 8 % fart, halverad M2-tid och två studsar mot monster. Lämna virveln före indragningen och gå mellan R-markeringarna. Vänta ut första delen av Shadowstep innan du riktar nästa skott. |
| Phantom ★★★ | 116 | 104 % | M2 → R, +7 | E skapar en kopia som upprepar M2 med 75 % effekt och tillåter platsbyte. Q skapar avstånd och Shift stannar vid skydd. Vänta på anfallsmarkeringen och använd Space för att undvika R. |

## Pacific Rift

* Campaign börjar med M1 och M2 på rank 1, rörelseförmågorna och en fri poäng. Varje nivå ger en poäng. M1 och M2 kan höjas vid nivå 3, 6 och 10. Q och E har ranker vid 1, 3, 6 och 10. R öppnas vid 5 och kan höjas vid 9 och 13. Vid nivå 15 får du välja 15 av 17 möjliga steg. Dina val överlever dödsfall. Practice Range tillåter fria val och kortare väntetider.
* Nivågränserna är 0, 85, 178, 279, 388, 505, 630, 763, 904, 1 053, 1 210, 1 375, 1 548, 1 729 och 1 918 XP. Den som ligger efter får 11 % extra XP per nivå bakom ledaren upp till 44 %. Varje nivå efter den första ger 0,9 % extra skada mot monster. I PvP kommer nivåfördelen från valda ranker.
* M1 mot monster får 0, 7, 14 eller 23 % extra skada. Från rank 2 får de fyra salvoskyttarna spridning på närliggande mål, Phantom genomborrning i skottlinjen och Bloodfang längre räckvidd. Utbetalning och läkning sker en gång per monsterliv.

| Fiende | HP | Skada | Intervall / förvarning i s | XP | Guld hemma | Läkning | Återkomst i s |
|---|---:|---:|---:|---:|---:|---:|---:|
| Närstrid | 55 | 6 | 1,60 / 0,50 | 10 | 40 | 5,5 % | 90 / 110 / 130 |
| Skytt | 64 | 6 | 2,20 / 0,50 | 12 | 48 | 6 % | 90 / 110 / 130 |
| Elit | 110 | 10 | 1,60 / 0,50 | 25 | 88 | 9 % | 120 |
| Boss | 220 | 12 per skott | 2,60 / 0,72 | 52 | 192 | 14 % | 150 |

Vanliga fiender kommer tillbaka efter 90, 110 eller 130 sekunder beroende på läger. Läkning begränsas till 22 % under två sekunder. I fyra sekunder efter PvP får man 20 % av vanlig lägerläkning med ett tak på 4 % under två sekunder. Främmande läger ger 20 % mer guld. En spelarseger ger 140 guld med 35 sekunders spärr mot upprepad belöning på samma offer. Vid död tappar man 45 % av obankat guld och ädelstenarna. Banken är säker.

**Skattjakten** annonseras med ljud, HUD, karta och en ring i världen när det är 30 sekunder kvar på öns klocka. Första varningen kommer vid 45 s och första kistan vid 75 s efter grindöppning. Stanna i cirkeln åtta sekunder för 1 000 guld i väskan och 100 grund-XP. Nästa kista kommer 75 s efter erövring. Serverklockan pausas i demonfasen. Nätfördröjning kan förskjuta första synliga bildrutan.

**The Demon's Trial** börjar med lika villkor på nivå 15 med rank 1. Skada mot spelare multipliceras med 1,30 innan skyddet mot koncentrerad skada. Hälsodrycker ger 30 HP och återkommer efter 20 s. Efter 60 s med återkomst följer 30 s Final Stand utan återkomst och vid behov Sudden Death. Ön återupptas med sparade ranker, tider och väska. Mästaren bär hem 2 000 extra guld. Över 1 000 guld i väskan sänker farten med 20 %. Först till 10 000 i banken vinner.

## Verifiering och mätresultat

Jämförelsen utgår från den lokala återställningspunkten `before-gameplay-overhaul-20261228` vid `f9b6d8c`. Samma mätprogram kördes mot den versionens serverregler och de nya reglerna. Simuleringen använder riktiga serveranrop och 50 ms steg. Kampanjen och arenan testades också med Chrome. Tiderna nedan är simulerade sekunder.

### Dueller

Alla 36 ordnade par inklusive spegelmatcher spelades på fyra nivåer och två startavstånd, 110 och 410 enheter. Båda deltagarna rör sig, siktar och använder förmågor. Hjältarna följer fasta prioriteringar med automatisk poängfördelning på vald nivå. Spegelmatcherna exkluderas i tabellen. Vid samtidig död räknas matchen som oavgjord.

| Nivå | Median före | Median efter | Inom 15–25 s | Kortast–längst efter |
|---|---:|---:|---:|---:|
| 1 | 2,40 | 19,10 | 57/60 | 17,35–27,85 |
| 5 | 1,90 | 17,80 | 59/60 | 15,80–34,40 |
| 10 | 1,65 | 16,80 | 57/60 | 14,05–21,25 |
| 15 | 1,55 | 16,20 | 50/60 | 13,05–19,65 |

Medianen över 240 dueller gick från 1,95 till 17,53 s. 223 av 240 hamnade i målintervallet. Bloodfang vann 20 av 40 från kort håll och 21 av 40 från långt håll. Botens avståndsmål sänktes från 290 till 96 enheter och poängordningen prioriterar M2 och M1 tidigare. I de sista körningarna ändrades även motståndarnas ordning.

Vid 410 enheters startavstånd vann en sida som medvetet siktade fel ibland och avstod från framförhållning 2/30, en stillastående sida 3/30, defensiv användning av Space 13/30 och nivå 8 mot 10 vann 10/30. Testet av Space mäter skyddsfönstret med förenklad sidoförflyttning. Det simulerar inte en människas reaktionstid.

### Skada, kontroll och precision

Öppningarna provades mot en stillastående Tempest på 116 HP från 100 enheter vid nivå 15. Alla 120 prioriteringsordningar per hjälte kördes i tre sekunder, med högst en aktivering av vardera M1, M2, Q, E och R. Det blir 720 försök. Den starkaste observerade öppningen var tidigare dödlig för samtliga hjältar. Tabellen visar största observerade skadan efter ändringen och högsta sammanlagda kontrolltid under tre sekunder. Kolumnerna för första sekunden och DPS gäller en separat kontinuerlig rotation. M1-kolumnen mäter träffkontakter per avfyrad projektil eller påbörjad sving under åtta sekunder mot ett sidledes rörligt mål. Skott i luften vid slutet ingår i nämnaren.

| Hjälte | Högsta öppning | Kontroll i s | Skada första s | DPS före → efter | M1-kontakter | Vinster i rörliga dueller |
|---|---:|---:|---:|---:|---:|---:|
| Tempest | 45 HP · 39 % | 0,70 | 27 | 116 → 10,0 | 20/42 | 41/80 |
| Bloodfang | 38 HP · 33 % | 1,05 | 11 | 80 → 8,1 | 20/22 | 41/80 |
| Soulkeeper | 35 HP · 30 % | 0,75 | 16 | 100,9 → 9,0 | 17/36 | 38/80 |
| Inferna | 38 HP · 33 % | 0,80 | 27 | 116 → 10,2 | 17/36 | 49/80 |
| Dreadbeard | 34 HP · 29 % | 0,80 | 15 | 116 → 9,4 | 20/42 | 37/80 |
| Phantom | 37 HP · 32 % | 0,55 | 31 | 128,9 → 9,2 | 12/20 | 31/80 |

Detta är uppmätta öppningar med en viss uppgradering, startposition och rangordning. Andra avstånd, flera M1, förberedda områdesattacker, olika ranker och kombinationer med Shift kan ge andra värden. Resultaten sätter ingen hård gräns för skada.

### Läger och ekonomi

Varje kolumn summerar tiden mot den första gruppen i ett litet läger, ett elitläger och ett bossläger. Varje försök börjar med 80 % HP och tillgängliga förmågor vid lägret. Alla 72 grupper klarades. Avstånd mellan läger, bankresor, spelardöd och tävlan om skatt ingår separat i matchtesterna.

| Hjälte | Nivå 1 | Nivå 5 | Nivå 10 | Nivå 15 | Nivå 15 före |
|---|---:|---:|---:|---:|---:|
| Tempest | 16,3 | 11,2 | 8,4 | 11,7 | 7,8 |
| Bloodfang | 15,9 | 11,8 | 8,1 | 8,2 | 5,8 |
| Soulkeeper | 16,4 | 12,4 | 9,2 | 10,6 | 6,8 |
| Inferna | 13,9 | 11,2 | 8,8 | 7,8 | 5,4 |
| Dreadbeard | 16,2 | 11,2 | 12,3 | 7,7 | 3,9 |
| Phantom | 14,6 | 11,6 | 10,2 | 8,7 | 8,7 |

Tre hela Campaign-matcher med tre aktiva botar och en passiv plats använde startvärdena 23, 92 och 111. Vid en minut var botarna i första matchen på nivå 2–3 jämfört med 5–6 tidigare. Efter fem minuter var de på nivå 6 jämfört med 11–12. Ingen nådde maxnivån i de två kortaste matcherna. I den tredje nåddes nivå 15 vid 623,65, 631,25 och 677,70 s. Tidigare nådde samtliga nio den vid 374,65–450,65 s. XP per minut mäts på slutlig XP och påverkas av nivåtaken. Nettoguld per minut räknar bank och väska efter förluster.

| Startvärde | Till bankmål före → efter | XP/min efter | Nettoguld/min efter | Varning / kista på ön |
|---|---:|---:|---:|---:|
| 23 | 493,6 → 602,7 | 158–182 | 458–1 064 | 45 / 75 |
| 92 | 468,5 → 616,9 | 170–185 | 578–989 | 45 / 75 |
| 111 | 530,0 → 707,7 | 163 | 726–899 | 45 / 75 |

### Arena och verkliga klienter

I sex 90-sekundersmatcher med fyra aktiva botar kom första dödsfallet efter 17,10–24,85 s och antalet dödsfall låg på 7–10. Tidigare var motsvarande 1,90–4,30 s och 21–23 dödsfall. I ett separat test anföll tre hjältar samma stillastående mål på nära håll. Tiden till första död gick från 0,35–1,00 s till 6,30–8,95 s. Det är en pressad situation utan flykt eller skydd.

Fyra automatiserade Chrome-klienter spelade tillsammans med egna kameror, rörelser, sikte, nedkylningar, WebGL2 och träffar. Ett separat klienttest med påskyndade fasbyten kontrollerade Practice Range, poängfördelning, belöning, varning, aktiv kista, Trial och återgång med öns ranker. Ett syntetiskt dödsmeddelande kontrollerade att klienten visar spelare och M2. Servertesterna täcker även ogiltiga val, matchversion, kollision med skydd, status, avbrott, återkomst, kombinationer, belöningar och pausad ötid.

### Kör igen

* [Stridsregler](js/combat-rules.js) och [Campaign-regler](js/campaign-rules.js) läses av både server och webbläsare. [combat.py](combat.py) räknar på spelarens liv och ranker. [heroes.py](heroes.py) hanterar attacker och [harbor.py](harbor.py) matchfaser, läger och bank.
* `python -B tools/balance_matrix.py --full` kör jämförelsen. Lägg till `--json` för rådata eller använd `--read resultat.json` för att sammanfatta en sparad körning. [Mätprogrammet](tools/balance_matrix.py) använder [combat_lab.py](tools/combat_lab.py), som även kan köras med `--duels`, `--raid` eller `--camps`. Det sistnämnda isolerar M1 och ger andra tider än tabellen.
* `python -B -m unittest` kör servertesterna. Kör även `node tools/test_campaign_feedback.mjs`, `node tools/test_build.mjs`, `node tools/test_combat_camera.mjs` och övriga `tools/test*.mjs` för klienten.

### Kvar för mänskliga speltester

1. Byt sida mellan lika skickliga spelare. Följ Infernas zonkontroll och Phantoms sena dueller. Skriptet utnyttjar inte avsiktliga klonbyten, bluffar eller varierad framförhållning fullt ut. Prova Dreadbeards svaga öppning på nivå 1.
2. Jämför samma lägerrutt med Tempest, Soulkeeper och Bloodfang. Kontrollera varför vissa fasta rotationer tar längre tid på nivå 15 än 10. Mät särskilt hur ofta Bloodfang tappar guld på hemvägen. Hans lägertider var konkurrenskraftiga men nettoguldet blev lågt i båda hans matcher.
3. Prova fyra människor med normal nätfördröjning. Bedöm om M2-varningen, ljudnivån, kameran, perfekta undanmanövrer och möjligheten att vända en strid med lite HP fungerar även i trängsel. Bedöm om nivå 15 hinner ge en meningsfull fördel och om matchrytmen motiverar en ny match.
