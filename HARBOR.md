# Dead Man’s Harbor

Första spelbara versionen. Starta från portalen i lobbyn och välj Dead Man’s Harbor. En till fyra spelare kan delta. Testmatcher påverkar inte rankingen.

## Kartan

Fyra färgkodade läger har varsin kista. Kartan är 6 270 × 6 270 spelvärldsenheter. Stigarna genom skogen ligger på ett enda plan och förbinder tolv piratläger. I varje fjärdedel av kartan finns ett läger med sju odöda pirater, ett med nio och ett med en amiral och nio följeslagare. De fyra runorna vid sjön är riktmärken.

Det enda skeppet ligger mitt i sjön och går bara att nå när matchen kallar till strid. Under striden används skeppets egna kollisionsytor i full skala. Skogens hinder och besättningar finns kvar när spelarna återvänder.

Håll **M** för att läsa kartan. Tryck **L** för att lämna matchen och återgå till lobbyn. Håll in en riktad förmåga på **Q**, **E** eller **R** med tangentbord för att se riktning och räckvidd. Släpp för att kasta eller avbryt med **Esc**. Hinder kan stoppa förmågan tidigare. Wick får tillbaka E om det krokade målet dör inom två sekunder.

## Regler för speltest

1. Turordningen lottas. Varje spelare har 30 sekunder att välja en ledig pirat med klick eller **1–6** och bekräfta med **Enter** eller **Lock in**. När tiden går ut låses den markerade piraten eller en slumpmässig ledig pirat.
2. Efter en tio sekunder lång kartvisning följer tio sekunder vid det egna lägret. När grindarna öppnas börjar matchen.
3. Besegra monster eller andra pirater. Klicka på byten i närheten för att ta dem. Hälsa ger upp till 24 HP och fart ger 20 procent högre hastighet i sex sekunder. Vanliga fiender kommer tillbaka efter 23 sekunder och bossar efter 55.
4. I flerspelarläget ger varje monster på egen mark bara en skattbelöning. På andras mark kan man ta upprepade belöningar och får 50 procent extra guld. I sololäget kan man fortsätta samla guld hemma.
5. Klicka på din egen kista eller tryck **F** i närheten. En diamant är värd 25 guld. Först till **300 säkrat guld** vinner. Om du dör i skogen tappar du allt i ryggsäcken. Säkrade skatter stannar i kistan.
6. Med minst två spelare dras alla till mittskeppet efter 60–180 sekunder. Tiden lottas på nytt varje gång skogsfasen börjar. Ryggsäcken följer med. Vid död ombord tappar du hälften av varje sort, avrundat uppåt. Byten ligger kvar högst 100 sekunder och kvarvarande byten på skeppet försvinner vid återfärden.
7. Under de första 90 sekunderna ombord återuppstår spelare efter fem sekunder. Den som redan väntar får återvända när slutstriden börjar. Därefter får utslagna spelare titta på. Efter 30 sekunder i slutstriden börjar en allt starkare förbannelse skada överlevande.
8. Sista piraten får åtta sekunder att hämta 50 guld och två diamanter med **F** eller klick. Vid lika utgång eller missat pris delas inget ut. Alla återvänder till sina tidigare platser i skogen. Priset måste fortfarande säkras i den egna kistan.

## Fortsatt balansering

Mät tiden till första bankning och hur ofta någon hinner säkra priset efter en omgång ombord. Justera vinstgräns, belöningar och tider i `harbor.py` efter speltest med fyra personer. Positioner och hinder i samma fil styr både spelservern och klientens karta. Kör `python -B -m unittest test_harbor` efter ändringar.
