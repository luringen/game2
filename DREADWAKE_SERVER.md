# Dreadwake Server på Windows

## Starta och spela

1. Dubbelklicka på **Dreadwake Server** på skrivbordet. Ett nytt dubbelklick visar samma panel.
2. Vänta på **Online**. Panelen kontrollerar att https://dreadwake.cloud/storage svarar med rätt server och att konton är aktiva.
3. Klicka på **Kopiera länk** för att dela https://dreadwake.cloud/ med andra spelare. **Spela lokalt** öppnar samma värld via http://127.0.0.1:8736/ på värddatorn.

Krysset och **Minimera** döljer fönstret. Klicka på ankaret vid klockan för att visa panelen igen. Windows kan placera ankaret under pilen för dolda ikoner. **Stäng av servern** finns i panelen och på ikonens högerklicksmeny. Pågående matcher avbryts vid avstängning.

Låt datorn vara vaken och ansluten till internet. Undvik stora uppladdningar under matcher. Om **Tillåt spel via dreadwake.cloud** är avmarkerad körs bara den lokala anslutningen. Valet sparas till nästa start. **Starta minimerad** styr bara fönstret när du öppnar programmet.

## Spelare och drift

- **Anslutna** visar inloggade spelklienter varannan sekund. En gäst räknas när gästinloggningen har lyckats. Bottar, reserverade köplatser och frånkopplade spelare räknas inte. Två inloggningar i olika flikar kan ge två besök.
- **Historik** visar avslutade besök. Sök på namn, hjälte, gäst, konto, aktivitet, lokalt eller online. Markera en rad för att se anslutningstider, senaste gruppstorlek, antal matcher, matchtid, senaste nivå och guld samt de fem senaste aktiviteterna. Tiderna i aktivitetslistan räknas från anslutningen. Matchtid inkluderar laddning och resultat.
- Dagens siffror summerar sparade besök som började idag enligt värddatorns klocka. Historiken börjar när den nya serverversionen startas. Den sparas i `World/visits.json` i högst 30 dagar och omfattar de senaste 500 besöken. Pågående besök sparas med cirka 30 sekunders intervall och vid avstängning. Chatten, IP-adresser, lösenord och anslutningsnycklar ingår inte. Dela inte besöksfilen.
- **Pausa inloggning** blockerar nya gäst- och kontoinloggningar. Anslutna spelare kan fortsätta spela och återansluta till sin match. Klicka på **Öppna inloggning** för att släppa in nya spelare. Pausen gäller fram till nästa serverstart.
- **Starta om** är tillgänglig när inga spelare eller matcher är aktiva. Servern kontrollerar detta igen efter bekräftelsen. Vid koduppdateringar ska du fortfarande stänga av först och sedan starta med genvägen.

## Testa demonfasen

Öppna [testservern på port 8734](http://127.0.0.1:8734/) och välj **Play 4 FFA**. När matchen har laddat och du är på skeppet eller ön trycker du på **§**, skriver `demon` och trycker på **Enter**. Stäng konsolen med **Esc**. Kommandot fungerar även under nedräkningen på skeppet. Det gäller inte i Model Map eller Practice Range.

**Spela lokalt** öppnar onlinevärlden på port 8736. Tryck på **§** där och välj **Open local test server** för att öppna testservern i en ny flik. Om port 8734 inte svarar startar du `python -B server.py --local` i projektmappen. Testkommandon som påverkar matchen stänger av SR för den matchen.

## Redigera Model Map

**Spela lokalt** öppnar den delade världen på port 8736. Välj **F6 → Open local editor** i Model Map eller öppna [redigeringskartan](http://127.0.0.1:8734/#model-editor) direkt. Den öppnas som gäst i den separata utvecklingsservern. Om port 8734 inte svarar startar du `python -B server.py --local` i projektmappen.

Under **Walkability** väljer du **Block** för att spärra en yta eller **Open** för att göra en passage. Med **Rectangle** drar du mellan två motstående hörn. Med **Diagonal** ställer du in bredden med **Width** och drar längs mitten av muren eller passagen. Hela sträckan räknas som en zon. Högerklicka för att testa.

**Save** skriver till `model_zones.json`. Både **Dreadwake 4 FFA Hero Challenge** och **Model Map** läser de sparade zonerna när en ny match startar. Pågående matcher behåller sina kollisioner.

## Konton och ranking

När kön till **Play 4 FFA** når fyra platser öppnas hjältevalet. Bekräfta hjälte och skin med **Lock in**. När alla har valt startar laddningen direkt. Efter 30 sekunder använder servern det tidigare valet för den som inte har svarat. En frånkopplad spelare under hjältevalet ersätts när matchen startar.

Alla konton börjar orankade på den nya rankstegen. Första rankade matchen placerar spelaren på Guld med 25/100 SR. Varje steg från Bronze via Silver, Gold, Platinum och Diamond till Pirate King kräver 100 SR. Överskott följer med vid uppflyttning. Pirate King är den högsta ranken och visar intjänade SR över dess gräns. Servern sparar totalen för sortering och tillåter som lägst noll poäng i Bronze. Det gamla värdet i databasen finns kvar separat.

I FFA med fyra spelare får vinnaren 30 SR och tvåan 14 SR. Trean får mellan −4 och +8 SR. Två poäng per dödande, en per assist och tre för minst medelskada vid positiv medelskada ger chansen att gå plus. Varje död kostar en bonuspoäng. Bonusen begränsas till 0–12. Sista plats ger −10 SR. I match 2–10 ökar vinsterna med cirka 20 procent och förlusterna halveras. Gäster räknas vid placering men får ingen rank.

Varje rankad match ger 100 konto-XP, plus 25 vid vinst. Till och med nivå 70 kostar en nivå 100 XP. Därefter kostar varje ny nivå 175 XP. All tidigare matchhistorik räknas in.

FFA räknar alla fyra placeringar även med en enda ansluten spelare. Serverstyrda kaptener har egna profiler med sparad rank, K/D och rivalhistorik. De tio tidigare profilerna behåller sina startvärden. Ingen kan logga in på dem och de räknas inte som besökare. En ersättare efter avhopp får ingen egen rankändring för den matchen och spelarens konto tilldelas inga SR. K/D räknar dödanden mellan konton.

Lokala FFA-matcher på 8734 sparas i en separat lokal databas. Practice Range, Model Map, oavgjorda matcher, avbrutna matcher och lokala testvinster ger ingen SR. Kommandon som påverkar en pågående match stänger av rankningen för den matchen.

**Öppna data** visar mappen med `players.sqlite`. Vid start med en befintlig databas och vid dygnsskifte skapas högst en kontrollerad säkerhetskopia per dag i `Backups`. De sju senaste sparas. Förvara även en kopia från Backups på en annan säker disk. Databasen innehåller privata kontouppgifter. Dela den inte med spelare.

## Drift och uppdatering

- Hostinger är registrator. DNS hanteras hos Cloudflare. Domänen och www går via tunneln `dreadwake-game` till `http://127.0.0.1:8736`. Inga inkommande routerportar behöver öppnas.
- Vid gul status fungerar lokalt spel medan panelen försöker få kontakt med domänen. Kontrollera internetanslutningen, tunnelns status i Cloudflare och att rätt Windows-konto används. Vid röd status kan du försöka igen från panelen.
- Programmet använder spelet i projektmappen. Stäng av servern före en uppdatering av serverkoden och starta via genvägen igen. Om mappen flyttas eller panelens kod uppdateras, kör `tools\install-dreadwake-server.ps1` från den nya projektmappen med Python och cloudflared tillgängliga i PATH.
- Programmet och inställningarna ligger i `%LOCALAPPDATA%\Dreadwake`. Tunnelns nyckel i `tunnel.bin` är krypterad för Windows-användaren på den här datorn. Installationsskriptet bevarar filen och spelardata. Lämna aldrig ut nyckeln och lägg inte datamappen i Git.
