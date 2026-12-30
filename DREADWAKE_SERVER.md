# Dreadwake Server på Windows

## Starta och spela

1. Dubbelklicka på **Dreadwake Server** på skrivbordet. Ett nytt dubbelklick visar samma panel.
2. Vänta på **Online**. Panelen kontrollerar att https://dreadwake.cloud/storage svarar med rätt server och att konton är aktiva.
3. Klicka på **Kopiera länk** för att dela https://dreadwake.cloud/ med andra spelare. **Spela lokalt** öppnar samma värld via http://127.0.0.1:8736/ på värddatorn.

Krysset och **Minimera** döljer fönstret. Klicka på ankaret vid klockan för att visa panelen igen. Windows kan placera ankaret under pilen för dolda ikoner. **Stäng av servern** finns i panelen och på ikonens högerklicksmeny. Pågående matcher avbryts vid avstängning.

Låt datorn vara vaken och ansluten till internet. Undvik stora uppladdningar under matcher. Om **Tillåt spel via dreadwake.cloud** är avmarkerad körs bara den lokala anslutningen. Valet sparas till nästa start. **Starta minimerad** styr bara fönstret när du öppnar programmet.

## Redigera Model Map

**Spela lokalt** öppnar den delade världen på port 8736. Välj **F6 → Open local editor** i Model Map eller öppna [redigeringskartan](http://127.0.0.1:8734/#model-editor) direkt. Den öppnas som gäst i den separata utvecklingsservern. Om port 8734 inte svarar startar du `python -B server.py --local` i projektmappen.

Under **Walkability** väljer du **Block** eller **Open** och drar en rektangel. Högerklicka för att testa. **Save** skriver till `model_zones.json`. Både **Dreadwake 4 FFA Hero Challenge** och **Model Map** läser de sparade zonerna när en ny match startar. Pågående matcher behåller sina kollisioner.

## Konton och ranking

Spelare skapar sitt konto i inloggningsrutan och börjar på Silver med 500 SR. Tidigare intjänade poäng läggs ovanpå startvärdet. Var och en av de tre första rankade matcherna ger 50 SR. Därefter får segrare 30 SR och övriga 10 SR. Minst två mänskliga deltagare måste slutföra matchen. Gäster sparar inga poäng. Oavgjorda matcher ger inga poäng. Spel på den separata utvecklingsservern på port 8734 påverkar aldrig världens ranking. K/D räknar dödanden mellan konton.

**Öppna data** visar mappen med `players.sqlite`. Vid start med en befintlig databas och vid dygnsskifte skapas högst en kontrollerad säkerhetskopia per dag i `Backups`. De sju senaste sparas. Förvara även en kopia från Backups på en annan säker disk. Databasen innehåller privata kontouppgifter. Dela den inte med spelare.

## Drift och uppdatering

- Hostinger är registrator. DNS hanteras hos Cloudflare. Domänen och www går via tunneln `dreadwake-game` till `http://127.0.0.1:8736`. Inga inkommande routerportar behöver öppnas.
- Vid gul status fungerar lokalt spel medan panelen försöker få kontakt med domänen. Kontrollera internetanslutningen, tunnelns status i Cloudflare och att rätt Windows-konto används. Vid röd status kan du försöka igen från panelen.
- Programmet använder spelet i projektmappen. Stäng av servern före en uppdatering av serverkoden och starta via genvägen igen. Om mappen flyttas eller panelens kod uppdateras, kör `tools\install-dreadwake-server.ps1` från den nya projektmappen med Python och cloudflared tillgängliga i PATH.
- Programmet och inställningarna ligger i `%LOCALAPPDATA%\Dreadwake`. Tunnelns nyckel i `tunnel.bin` är krypterad för Windows-användaren på den här datorn. Installationsskriptet bevarar filen och spelardata. Lämna aldrig ut nyckeln och lägg inte datamappen i Git.
