# Dreadwake · Strid, progression och kamera

## Så spelar du

**K** öppnar förmågepanelen i Campaign och på Practice Range. Klicka på plus eller använd **1–5** i ordningen **M1, Q, E, R, M2**. Stäng panelen med K eller Escape för att åter använda Tempests formbyten med siffertangenterna. Guldstrecken på ikonerna visar rank. En mörk ikon med ett plus betyder att förmågan går att lära sig. L och en siffra anger nivåkravet.

* Campaign börjar med M1 och M2 på rank 1, rörelseförmågorna och en fri poäng. Den kan användas före grindöppningen. Varje ny nivå ger ytterligare en poäng. Servern beräknar saldot från nivå och spenderade poäng och kontrollerar skickad rank och aktuell kartfas.
* M1 och M2 kan höjas vid nivå 3, 6 och 10. Q och E har fyra ranker vid 1, 3, 6 och 10. R har tre vid 5, 9 och 13. Vid nivå 15 har man totalt 15 val av 17 möjliga. Man kan spara poäng. Valen gäller under hela raiden, även efter död.
* XP-gränserna är 0, 35, 85, 145, 215, 295, 390, 495, 615, 750, 895, 1 055, 1 230, 1 420 och 1 630. Varje nivå bakom ledaren ger 8 % extra XP, högst 48 %. Skillnaden i nivå ger ingen direkt extra PvP-skada.
* Deathmatch och The Demon's Trial har alla förmågor på rank 1. I demonfasen får alla en tillfällig nivå 15. Vid återkomst återställs öns nivå, XP, väska, förmågor och återstående tid på cooldowns. Den fristående arenan har samma startvillkor.
* På Practice Range kan man höja och sänka rank utan kostnad. Panelen visar matchernas cooldowns. Träningen behåller fri användning av specialförmågor, ordinarie M1-rytm och rörelseanimationer. Öns bonus mot monster gäller bara ön.

## Hjältarna

[Gemensam stridstabell](js/combat-rules.js) är källan för HP, alla rankers styrka, cooldown och räckvidd samt projektilernas fart och radie. Varje förmåga innehåller i ordning styrka per rank, sekunder per rank och räckvidd i världsenheter. `a` är M1 och `s` är M2. Styrkan avser skada per träff, projektil eller puls. Noll anger en förmåga utan direkt skada. [Stridsregler](combat.py) läser samma data som [panelen](js/build.js).

| Hjälte | HP | Styrka och avvägning |
|---|---:|---|
| Tempest | 116 | Tre skott, precisa blixtar och styrbar stråle. E har en sekunds förvarning och låser kastaren. Q lyfter i 0,68 s. En blixt mot luftburet mål ger 10 extra. Vit form skjuter 0,05 s snabbare än blå och guld. Blå ger 5 HP var femte sekund, guld ger 10 % fart. |
| Bloodfang | 148 | Tre riktade svingar som träffar ger 20 % skadereduktion i fem sekunder. Kort räckvidd, två rusningar. E landar inom 450, träffradie 130. R tar 0,65 s, ger 10 mindre skada utanför halva radien och saktar ned med 35 % i 1,5 s. |
| Soulkeeper | 112 | Kroken drar in under 0,55 s och bedövar i 0,16 s. En träffad besättning som besegras inom två sekunder återställer kroken. Q har sju projektiler. Fängelset saktar ned med 40 % och utträde kostar 24 % av max-HP. |
| Inferna | 116 | AoE med fördröjning och en kon som desorienterar i högst 1,1 s. Ny skada bryter effekten. Under R låses M2, sista skottet i M1 blir en lans med 55 % av M2. |
| Dreadbeard | 116 | Shadowform i fem sekunder, 15 % fart, halverad M2-tid och två studsar mot monster. Vortex varnar i en sekund. R har 13 förvarnade nedslag. Shadowstep ger upp till två sekunders skydd och möjlighet att flytta upp till 720. |
| Phantom | 116 | Riktad bult efter 0,075 s. M2 laddar i 0,18 s och kopian gör 75 % av skadan mot samma riktpunkt. R går att undvika under anfallet. Q ger avstånd. |

Hård kontroll mot hjältar har ett skyddsfönster genom den första effektens längd och ytterligare 0,55 s. Ny skada kan fortfarande träffa. Förflyttning och kollisionskontroller använder befintlig terräng. Grundfart är 322,575 enheter/s enligt [rörelsereglerna](js/movement.js). [Hjältarnas simulering](heroes.py), [Phantom](rogue.py), [områdesattacker](arcana.py) och [förmågebeskrivningar](js/skillbook.js) innehåller de särskilda beteendena.

## Monster och ekonomi

[Campaign-tabellen](js/campaign-rules.js) innehåller nivåer, återhämtning, mål, priser och monsterattacker. [Harbor](harbor.py) definierar placeringar och grupper. De 96 platserna i 12 läger och 32 grupper använder de befintliga två monstermodellerna. Åtta närstridsmonster är eliter. Fyra skyttar är bossar med fem markerade skottlinjer.

| Monster | HP | Skada | Intervall / förvarning i s | XP | Guld hemma | Läkning | Återkomst i s |
|---|---:|---:|---:|---:|---:|---:|---:|
| Närstrid | 55 | 8 | 1,42 / 0,40 | 10 | 40 | 5,5 % | 23 |
| Skytt | 64 | 8 | 2,05 / 0,40 | 12 | 48 | 6 % | 23 |
| Elit | 96 | 12 | 1,42 / 0,40 | 25 | 88 | 9 % | 27 |
| Boss | 176 | 13 per skott | 2,60 / 0,72 | 52 | 192 | 14 % | 36 |

* Öns skadebonus mot monster är 1,2 % per nivå efter den första. M1 får dessutom 0, 12, 25 eller 42 % beroende på rank. Först efter en riktad träff kan Tempest, Soulkeeper, Inferna och Dreadbeard skada närliggande monster. Extra träffar får 36, 52 eller 68 % av grundskadan före nivåbonus. Phantom kräver mål längs skottlinjen och får ytterligare 26 procentenheter. Bloodfang får 16 extra enheter i räckvidd per steg på sina svingar. Dessa effekter gäller enbart monster.
* Sista träffen ger omedelbar läkning. Högst 22 % av max-HP under ett rullande tvåsekundersfönster. I fyra sekunder efter given eller mottagen PvP-skada får man 20 % av normal läkning, med taket 4 % under två sekunder. Utanför PvP finns 12 % chans till 12 % extra fart i tre sekunder. Varje monsterliv kan bara betalas ut en gång. Klienten slår ihop samtidiga siffror, visar högst sex gröna klot och begränsar ljuden per kategori.
* Främmande läger ger 30 % mer guld och 8 % chans till en ädelsten värd 25. PvP ger 160 guld och 35 grund-XP plus bonusar för underläge, svit och efterlysning. Upprepade dödar av samma spelare inom 22 s ger ingen ny direktbelöning. Assister ger 22 grund-XP.
* Död på ön tappar 55 % av obankat guld och alla ädelstenar. Banken, nivåer och ranker är säkra. Återkomst efter tre sekunder, 1,6 s skydd som släpper vid anfall. Final Stand och Sudden Death har fortsatt permanent utslagning. Deathmatch har 0,5 s återkomst och 1,15 s skydd.
* Treasure Hunt ger 1 000 guld och 65 grund-XP efter åtta sekunder i mitten. Demonpriset är 2 000 i väskan. Över 1 000 guld ger 20 % lägre fart. Först till 10 000 i banken vinner.

## Kamera

Spelvärlden förstoras 15 % från tidigare skala i alla lägen. HUD och menyer har egna mått. Ön och båda ingångarna till demonarenan delar skala, projektion, siktesomvandling och personlig följning. Kameran följer spelarens flygbana under förflyttningen till starthörnet. Utslagna i Final Stand och Sudden Death kan följa en överlevande. Vid prisutdelningen visas mästaren.

## Verifiering

Kör kommandona från projektroten. Verktyget använder den riktiga serversimuleringen i steg om 50 ms.

| Kommando | Mätning |
|---|---|
| `python -B tools/combat_lab.py` | 180 kombinationer med stilla eller sidoförflyttat mål, tidigt spel, alternativt förmågebygge och nivå 5 mot 11. Dessutom 54 M1-försök i tre lägertyper. |
| `python -B tools/combat_lab.py --json` | DPS, första sekundens skada, skada per attacktyp, tid, kvarvarande HP, monsterläkning, tid under kontroll, XP/min och guld/min. Minutvärden här är omräknade stridsintervall utan resor. |
| `python -B tools/combat_lab.py --duels` | 120 ömsesidiga dueller på nivå 5 och 15, avstånd 110 och 410. Båda startordningarna. |
| `python -B tools/combat_lab.py --camps` | M1 vid nivå 15, alla sex hjältar i alla läger. Summerar separata gruppstrider utan restid. |
| `python -B tools/combat_lab.py --raid` | Tre aktiva botar och en stillastående klient. Spelar fram till seger eller 20 minuter. Skriver nivå, XP, bank, väska och dödsfall per minut. |
| `python -B -m unittest`, `node tools/test_build.mjs`, `node tools/test_campaign_feedback.mjs` | Bland annat poängbudget, nätmeddelanden, återställning, belöningar, CC, kamera och riktning. |

### Uppmätta tider i sekunder

Kombinationerna har ett mål som står 100 enheter bort och inte skjuter tillbaka. Medianen gäller alla sex mål vid nivå 15. M1-kolumnerna gäller en grupp med fyra vanliga monster vid 80 % starthälsa. De kortaste tiderna förutsätter god träffsäkerhet.

| Hjälte | Kombination före | Kombination efter | M1 nivå 1 | M1 nivå 15 |
|---|---:|---:|---:|---:|
| Tempest | 1,00 | 1,00 | 7,35 | 2,70 |
| Bloodfang | 1,45 | 1,45 | 3,70 | 1,25 |
| Soulkeeper | 0,50 | 1,15 | 7,35 | 3,10 |
| Inferna | 1,00 | 1,00 | 7,35 | 3,10 |
| Dreadbeard | 1,00 | 1,00 | 7,35 | 2,70 |
| Phantom | 0,85 | 0,90 | 8,50 | 3,00 |

Den första omgången visade särskilt hög närskada från Soulkeeper och dubbel lans hos Inferna. Efter sänkt skada och en svagare slutprojektil för Inferna var kortaste uppmätta kombinationen 0,90 s. I de 120 duellerna med sex hjältar var medianerna 1,95 och 2,00 s på nivå 5 samt 1,65 och 1,45 s på nivå 15 för kort respektive långt avstånd.

Alla 72 kombinationer av hjälte och läger blev klara på nivå 15. Phantom klarade inte första elitgruppen på nivå 1 med enbart M1. I tre körningar av `raid(1200, seed)` med startvärden 23, 92 och 111 nåddes bankmålet efter 493,60, 468,50 respektive 530,00 s. Testerna omfattade övergången till och från demonfasen.

I Chrome visade två separata klienter i samma fristående demonmatch varsin kamera. Vid 1 920 × 1 080 gick spelarnas x-positioner från 396 och 2 948 till 737 och 2 608. Varje kameracentrum följde sin spelare. Skalan 1,08975 var samma som i Campaign. Ett separat test i Campaign med kortare fasväntan visade två samtidiga monsterbelöningar, en gemensam siffra på +29 HP och hälsa från 51 till 80.

### Kvar att utvärdera med spelare

Skriptens siktning och val av förmågor är förutsägbara. De kan missa värdet av undanmanövrer, fejkade attacker, klonbyten, gruppstrider och positionering. Soulkeeper vann ofta på långt avstånd och Phantom färre dueller än övriga i dessa skript. Följ särskilt de två och Bloodfangs snabba lägerrensning i mänskliga matcher. Tre botmatcher ger ett första mått på ekonomin. Verklig matchlängd, upplevd ljudbalans och mobilprestanda kräver separata speltester.
