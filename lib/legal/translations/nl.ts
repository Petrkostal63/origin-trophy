import type { LegalTranslation } from "./types.ts";

export const nl:LegalTranslation={
notice:"Dit is een vertaling ter informatie. Alleen de Tsjechische en de Engelse versie zijn bindend; bij verschillen gaat de Tsjechische voor.",
termsNotice:"Dit is een vertaling ter informatie. Alleen de Engelse versie is bindend, en die wordt aanvaard bij het indienen van een aanvraag.",
original:"Bindende versie lezen",
privacy:String.raw`
# Privacybeleid

Geldig vanaf 26 oktober 2026. Dit is een vertaling; de Tsjechische versie gaat voor.

## 1. Verwerkingsverantwoordelijke

1.1. Verwerkingsverantwoordelijke is **Petr Košťál**, eenmanszaak ingeschreven volgens de Tsjechische wet op de bedrijfsvoering, identificatienummer (IČO) **09724184**, vestigingsadres **Kněžská 28, 580 01 Šlapanov, Tsjechië** („wij”). Contact voor vragen over persoonsgegevens: **office@origintrophy.com**.

1.2. We hebben geen functionaris voor gegevensbescherming aangesteld, omdat we daartoe niet verplicht zijn.

1.3. Dit beleid legt uit welke gegevens we over je verwerken, waarom, op welke rechtsgrond, aan wie we ze verstrekken en welke rechten je hebt. We volgen Verordening (EU) 2016/679 (AVG) en de Tsjechische wet nr. 110/2019 over de verwerking van persoonsgegevens.

## 2. Welke gegevens we verwerken en waarom

| Doel | Gegevens | Rechtsgrond | Bewaartermijn |
|---|---|---|---|
| Account en inloggen, e-mailverificatie, beveiliging | e-mail, wachtwoordhash, verificatiegegevens, beveiligingslogs (bijvoorbeeld mislukte inlogpogingen) | uitvoering van de overeenkomst; gerechtvaardigd belang (beveiliging) | zolang het account bestaat en 30 dagen na sluiting; beveiligingslogs maximaal 12 maanden |
| Bedrijfsaanvraag en beoordeling | bedrijfsnaam en -gegevens, land, sector, officiële website, naam en functie van de vertegenwoordiger, verificatie van domein of werk-e-mail, goedgekeurd logo, versie van de aanvaarde voorwaarden | uitvoering van de overeenkomst (precontractuele stappen); gerechtvaardigd belang (echtheid controleren, misbruik voorkomen) | tijdens de vermelding en 3 jaar na het einde ervan |
| Betalingen | bedrag, datum, betaalstatus, Stripe-kenmerken, prijsniveau, terugbetalingen en geschillen, factuurgegevens; **we slaan geen kaartnummers op, Stripe verwerkt ze** | uitvoering van de overeenkomst; wettelijke verplichting (boekhouding, belastingen) | fiscale en boekhoudkundige stukken 10 jaar |
| Rangschikking en audittrail | steun, herberekeningen van de rangschikking, beslissingen van de operator | gerechtvaardigd belang (transparantie, fraudepreventie); wettelijke verplichting | 10 jaar na de betaling waarop het gegeven betrekking heeft |
| Support en terugbetalingen | inhoud van het bericht, e-mail, details van het verzoek | uitvoering van de overeenkomst; gerechtvaardigd belang | 3 jaar na afhandeling |
| Service-e-mails (verificatie, betalingen, beveiliging, status van de aanvraag) | e-mail, inhoud van het bericht, afleverstatus | uitvoering van de overeenkomst; gerechtvaardigd belang | met het account; afleverregistraties maximaal 12 maanden |
| Ranglijstmeldingen aan bedrijfsleden (ingehaald, top drie, eerste plaats) | e-mail, bedrijfsnaam, positie, afleverstatus | uitvoering van de overeenkomst (informatie over de betaalde dienst); uit te zetten in de accountinstellingen | met het account; afleverinformatie hoogstens 12 maanden |
| Melding aan het eigen domein van het bedrijf na automatische goedkeuring | bedrijfsnaam, domein, datum | gerechtvaardigd belang (voorkomen van imitatie) | met het aanvraagdossier |
| Vermeldingen van personen in de ranglijst | openbare naam (vaak een pseudoniem), land, vakgebied, bevestiging van 18+ en van handelen voor jezelf, optionele foto met bevestiging van het gebruiksrecht en de technische gegevens (type, grootte, controlesom), je inzendingen en beoordelingsbesluiten met redenen | uitvoering van de overeenkomst; gerechtvaardigd belang (moderatie, voorkomen van identiteitsmisbruik) | met het account; een foto tot vervanging of sluiting van het account; inzendingen en beoordelingsbesluiten in het auditspoor 10 jaar na het besluit |
| Wachtlijst | e-mail, of je een bedrijf of particulier bent, optioneel bedrijfsnaam, taal, tijdstip en tekst van de toestemming | **toestemming** | tot intrekking van de toestemming, maximaal 3 jaar na het geven ervan; een registratie van de afmelding zolang nodig om die aan te tonen |
| Marketingmails (nieuws) | e-mail, voorkeuren, tijdstip en tekst van de toestemming, afleverstatus | **afzonderlijke toestemming** | tot intrekking van de toestemming |
| Land van de bezoeker op de homepage | Cloudflare leidt het land af uit het IP-adres en het wordt alleen gebruikt om het antwoord op te bouwen; **we slaan het niet op** | gerechtvaardigd belang | niet bewaard |
| Werking en beveiliging van de site | IP-adres, apparaat- en browsergegevens, technische logs | gerechtvaardigd belang | maximaal 30 dagen |

2.2. Toestemming voor marketing staat **los** van het account en van servicemeldingen en is geen voorwaarde om de dienst te gebruiken. Service-, beveiligings- en betaalberichten zijn nodig voor de werking en worden niet uitgeschakeld door je af te melden voor marketing.

2.3. Bedrijfsgegevens, of de openbare naam van een particulier, worden openbaar getoond volgens de regels van het bord (naam, goedgekeurd logo, land, sector, gesponsorde positie en steun). Inlog- en betaalgegevens worden nooit openbaar getoond. Bij particulieren wordt nooit de echte identiteit getoond, alleen de gekozen openbare naam. Van een persoon wordt ook een goedgekeurde foto getoond, als die is toegevoegd; een mens controleert elke naam en foto voordat die wordt getoond.

2.4. Vul in formulieren geen bijzondere categorieën gegevens in (bijvoorbeeld over gezondheid) of gegevens die niet nodig zijn.

## 3. Wie gegevens ontvangt

We delen gegevens alleen met aanbieders die we nodig hebben voor de werking, op basis van verwerkersovereenkomsten.

| Ontvanger | Rol | Doel |
|---|---|---|
| **Cloudflare, Inc.** | verwerker | hosting van de applicatie en database (database onder EU-jurisdictie), bescherming en levering van de website, DNS, afleiden van het land uit het IP-adres, door AI ondersteunde beoordeling van bedrijfsaanvragen (Workers AI: bedrijfsgegevens en tekst van de website, niet het e-mailadres van de aanvrager) |
| **Resend, Inc.** | verwerker | verzenden van service- en wachtlijst-e-mails |
| **Stripe** (Stripe Payments Europe, Ltd.) | verwerker, en zelfstandig verwerkingsverantwoordelijke voor eigen verplichtingen (fraudepreventie, regelgeving) | betalingsverwerking, terugbetalingen, geschillen |
| **Google Ireland Ltd.** (Google Workspace) | verwerker | operationele mailbox en supportcorrespondentie |
| Boekhouder en belastingadviseur | verwerker of zelfstandig verwerkingsverantwoordelijke | boekhouding en belastingen |
| Overheidsinstanties | ontvanger | waar de wet dat vereist |

We verkopen geen persoonsgegevens.

3.2. **Doorgifte buiten de EU/EER:** sommige aanbieders (Cloudflare, Resend, Stripe, Google) kunnen gegevens in de Verenigde Staten verwerken. Voor gecertificeerde aanbieders baseren we ons op het adequaatheidsbesluit van de Europese Commissie (EU-US Data Privacy Framework), en anders op standaardcontractbepalingen.

## 4. Bewaring

4.1. We bewaren gegevens alleen gedurende de termijnen in de tabel hierboven. Daarna verwijderen of anonimiseren we ze.

4.2. **Het sluiten van een account verwijdert geen gegevens die we wettelijk of ter verdediging van rechtsvorderingen moeten bewaren**, bijvoorbeeld boekhoudkundige en fiscale stukken, registraties van betalingen, terugbetalingen en geschillen, of de audittrail van de rangschikking. Zulke gegevens worden beperkt bewaard, alleen voor dat doel.

4.3. Toestemmingen en de intrekking ervan bewaren we zolang nodig is om aan te tonen dat je toestemming hebt gegeven of ingetrokken.

## 5. Je rechten

Je hebt recht op **inzage** in je gegevens, op **rectificatie**, op **wissing** (behalve gegevens die we moeten bewaren), op **beperking** van de verwerking, op **overdraagbaarheid** van gegevens verstrekt op grond van een overeenkomst of toestemming, op **bezwaar** tegen verwerking op grond van gerechtvaardigd belang en tegen direct marketing, en om je **toestemming op elk moment in te trekken** (intrekking doet geen afbreuk aan eerdere verwerking). Stuur verzoeken naar **office@origintrophy.com**. We antwoorden doorgaans binnen een maand en kunnen je vragen je identiteit te bevestigen.

5.2. Je kunt je afmelden voor marketing-e-mails en de wachtlijst via de link in elk bericht. Afmelden is gratis en heeft geen invloed op servicemeldingen.

5.3. Je hebt het recht een **klacht in te dienen bij een toezichthoudende autoriteit**: in Tsjechië bij het Bureau voor de bescherming van persoonsgegevens (Úřad pro ochranu osobních údajů), Pplk. Sochora 27, 170 00 Praag 7, www.uoou.gov.cz, of bij de autoriteit van je woonplaats.

5.4. We nemen geen besluiten die uitsluitend op geautomatiseerde verwerking berusten en rechtsgevolgen of vergelijkbare aanzienlijke gevolgen hebben. De rangschikking wordt volgens de gepubliceerde regel berekend uit bevestigde betalingen, niet uit een beoordeling van jou. Aanvragen kunnen automatisch worden goedgekeurd als alle controles duidelijk slagen; een afwijzing beslist altijd een mens, en je kunt via office@origintrophy.com vragen dat een mens elke automatische beslissing herziet.

## 6. Beveiliging

We beschermen gegevens met technische en organisatorische maatregelen: versleuteld transport, wachtwoordhashes in plaats van wachtwoorden, beperkte toegang voor de operator, geverifieerde berichten van betaal- en e-mailaanbieders, auditregistraties en geheime sleutels gescheiden van de code. We informeren je over een beveiligingsincident dat je in gevaar brengt, zoals de wet vereist.

## 7. Cookies

We gebruiken alleen noodzakelijke cookies: inloggen (ot_session), formulierbeveiliging (ot_csrf) en het onthouden van je gekozen taal (ot-language) en of je een bedrijf of particulier bent (ot-world). Je browser bewaart ook in de lokale opslag of je de interfacegeluiden hebt ingeschakeld. We gebruiken geen analytische of advertentiecookies. Als we die ooit invoeren, vragen we eerst je toestemming.

## 8. Leeftijd

De dienst is voor bedrijven en volwassenen. Alleen iemand ouder dan 18 jaar mag een persoonlijk account aanmaken, en we verwerken niet bewust gegevens van jongere personen.

## 9. Wijzigingen

Over een wezenlijke wijziging informeren we je vooraf op de website of per e-mail. De actuele versie staat hier altijd met de ingangsdatum.
`,
policies:{
commercial:String.raw`
# Commerciële vermelding

Geldig vanaf 26 oktober 2026. De Tsjechische versie gaat voor; dit is een vertaling.

## Wat het gesponsorde bord is

Het bedrijvenbord op Origin Trophy is **betaalde commerciële zichtbaarheid**. De volgorde wordt bepaald door de totale bevestigde in aanmerking komende promotionele steun die een bedrijf heeft betaald. Meer steun betekent een hogere gesponsorde positie.

## Wat een positie niet betekent

- Het is geen beoordeling van de kwaliteit, solvabiliteit, betrouwbaarheid of het succes van een bedrijf.
- Het is geen onafhankelijke aanbeveling en geen wedstrijdresultaat.
- Toekomstige resultaten van de Origin Games en de jaarlijkse trofee zijn niet te koop. Alleen prestaties beslissen.

## Hoe de volgorde wordt berekend

- Alleen bevestigde steun telt. Een betaling die nog op bevestiging wacht, telt niet.
- Bij gelijke stand blijft het bedrijf vooraan dat zijn huidige bedrag het eerst bereikte. Beslist dat niet, dan beslist de interne identificatie van het bedrijf.
- Terugbetaalde en teruggeboekte betalingen worden uit de steun gehaald.

## Reclame

Reclame staat los van steun op het bord. Reclame kopen verplaatst een bedrijf nooit op het bord. Steun op het bord, reclame en toekomstige Games worden apart bijgehouden.

## Operator

Origin Trophy wordt beheerd door Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, Tsjechië. Contact: office@origintrophy.com. Ingeschreven in het Tsjechische handelsregister.
`,
preseason:String.raw`
# Regels van het voorseizoen

Geldig vanaf 26 oktober 2026. De Tsjechische versie gaat voor; dit is een vertaling.

## Wie kan meedoen

- Een bedrijf met een geverifieerd werk-e-mailadres, geverifieerde gegevens en een persoon die bevoegd is het te vertegenwoordigen.
- Elke aanvraag wordt vóór betaling gecontroleerd: ze wordt automatisch goedgekeurd als alle automatische controles duidelijk slagen; anders beslist een mens. Zonder goedkeuring is betalen niet mogelijk.
- Alleen wie bevoegd is een bedrijf te vertegenwoordigen, mag voor dat bedrijf aanvragen en is verantwoordelijk voor de ingediende gegevens.

## Deelname en minimumbedragen

| Volgorde van deelname | Minimale deelname | Ook |
|---|---|---|
| 1e tot 10e bedrijf | € 25 | Founding Ten-badge |
| 11e tot 100e bedrijf | € 50 | |
| vanaf het 101e bedrijf | € 100 | |

- Het minimum verzekert toegang tot het bord, geen positie. De positie wordt alleen bepaald door de totale bevestigde steun.
- De volgorde van deelname volgt het moment waarop elke betaling wordt bevestigd.
- Je ziet het exacte bedrag en de voorwaarden vóór het betalen. De prijslijst die op het moment van betalen wordt getoond, geldt.

## Steun aanvullen

Steun kan op elk moment worden aangevuld. Om veiligheidsredenen kunnen in 24 uur maximaal 3 aanvullingen worden gestart.

## Founding Ten

De eerste tien bedrijven in volgorde van bevestigde deelname krijgen de Founding Ten-badge. Die beloont de volgorde van deelname, nooit het bedrag, en is geen positie op het bord. Wordt de deelnamebetaling volledig terugbetaald of een geschil verloren, dan eindigt de plaats alsof het bedrijf nooit had deelgenomen: de bedrijven erna schuiven op, en het bedrijf mag opnieuw deelnemen.

## Wat er wordt getoond

Het bord toont de naam, het land, de sector en de bevestigde steun van het bedrijf. Een logo verschijnt pas na goedkeuring. Elk bedrijf heeft een eigen pagina en een kaart om te delen.

## Wijzigingen

We kunnen deze regels wijzigen voor toekomstige betalingen en kondigen een wijziging vooraf aan op de website. Nieuwe regels gelden nooit met terugwerkende kracht voor bevestigde betalingen.
`,
refunds:String.raw`
# Terugbetalingen en annulering

Geldig vanaf 26 oktober 2026. De Tsjechische versie gaat voor; dit is een vertaling.

## Wanneer betalingen opengaan

Betalingen zijn nog niet open. Deze voorwaarden gelden vanaf het moment dat we ze openen. Vóór elke betaling zie je het bedrag en de voorwaarden.

## Waarvoor een betaling is

Deelname en steun betalen voor een zichtbaarheidsdienst. De dienst begint wanneer het bedrijf op het bord verschijnt, direct nadat de betaling is bevestigd. Bedrijven kopen in het kader van hun bedrijfsvoering, dus de wettelijke bedenktijd van 14 dagen voor consumenten geldt niet.

## Wanneer we terugbetalen

- **Een betaling die per vergissing of dubbel is gedaan:** schrijf binnen 14 dagen naar office@origintrophy.com en we betalen haar volledig terug.
- **Een fout aan onze kant** (bijvoorbeeld als het bedrijf na betaling niet op het bord verscheen): we betalen de betaling volledig terug.
- Elk ander verzoek wordt afzonderlijk beoordeeld.

Terugbetalingen gaan langs dezelfde weg terug als waarlangs het geld kwam, via betaalprovider Stripe.

## Wat een terugbetaling op het bord doet

- Een terugbetaald of teruggeboekt bedrag wordt uit de steun gehaald, en het bedrijf kan dalen.
- Wordt de volledige deelname terugbetaald, dan verlaat het bedrijf het bord en verliest het zijn plaats onder de eerste deelnemers (inclusief de Founding Ten). Het mag opnieuw deelnemen.
- De geschiedenis van betalingen en terugbetalingen blijft in onze administratie, zoals de boekhouding vereist. Ze wordt nooit openbaar getoond.

## Bankgeschillen

Betwist een bedrijf een betaling bij zijn bank, dan blijft de steun meetellen tot over het geschil is beslist. Wint het bedrijf, dan wordt de steun verwijderd. Schrijf ons eerst; zo is het meeste sneller opgelost.

## Contact

Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, Tsjechië, office@origintrophy.com. Ingeschreven in het Tsjechische handelsregister.
`,
verification:String.raw`
# Verificatie van bedrijven

Geldig vanaf 19 oktober 2026. De Tsjechische versie gaat voor; dit is een vertaling.

## Wat we verifiëren

- **Het e-mailadres van het account:** bevestigd via een link die we sturen.
- **Een werk-e-mailadres:** een adres op het domein van het bedrijf, bevestigd via een link.
- **Bedrijfsgegevens:** de naam, het land, de sector en andere gegevens in de aanvraag.
- **Het recht om het bedrijf te vertegenwoordigen:** bevestigd door de persoon die de aanvraag indient.

## Hoe aanvragen worden goedgekeurd

Elke aanvraag doorloopt eerst automatische controles. Als ze allemaal duidelijk slagen, wordt het bedrijf automatisch goedgekeurd. Als ze niet zeker zijn, beslist een mens: die keurt de aanvraag goed, stuurt haar terug voor wijzigingen of wijst haar af. Het resultaat wordt per e-mail verstuurd.

De automatische controles bevestigen vooral dat de aanvrager een mailbox op het domein van het bedrijf beheert, dat het domein niet nieuw is en de website werkt, en dat de bedrijfsnaam klopt en niemand anders die hier voert. Bij Tsjechische bedrijven vergelijken we de gegevens met het register ARES. Bij bedrijven elders moet de website van het bedrijf zijn naam tonen, plus zijn registratienummer of een kopie van die pagina in het internetarchief die ouder is dan zes maanden. Ook een AI beoordeelt de website. Die kan een aanvraag alleen doorlaten of naar een mens sturen; ze vervangt nooit de andere controles. Daarvoor geven we de bedrijfsgegevens uit de aanvraag en de tekst van de website door, niet het e-mailadres van de aanvrager. De AI draait bij Cloudflare (Workers AI); stappen we over naar een andere aanbieder, dan vermelden we dat in het privacybeleid. Het aantal automatische goedkeuringen per dag is beperkt.

## Wat bezoekers zien

De pagina van elk bedrijf vermeldt waarop de verificatie berust:

- **Geverifieerd bedrijf:** een mens heeft de aanvraag goedgekeurd.
- **Gecontroleerd in het Tsjechische register (ARES):** het register ARES bevestigde de gegevens van het Tsjechische bedrijf; de aanvrager bevestigde het recht om het te vertegenwoordigen, en we controleerden automatisch de mailbox op het bedrijfsdomein.
- **Domein geverifieerd:** het bedrijf is automatisch goedgekeurd op basis van zijn domein en al lang bestaande website, zonder bevestiging in een nationaal register.

## Wat verificatie wel en niet betekent

- Een geverifieerd bedrijf betekent dat het platform zijn controles heeft afgerond in de hierboven beschreven mate.
- Het is geen onafhankelijke beoordeling van kwaliteit, solvabiliteit of prestaties.
- Een geverifieerde mailbox alleen bewijst niet het recht om namens een bedrijf te handelen. Daarom bevestigt de aanvrager dat altijd uitdrukkelijk, en bij een handmatige goedkeuring beoordeelt ook een mens het.

## Logo's

Een logo verschijnt pas openbaar nadat het bedrijf bevestigt dat het getoond mag worden en een beoordelaar het goedkeurt. Tot dan ziet alleen het bedrijf het.

## Als er iets niet klopt

Als we ontdekken dat gegevens onjuist zijn of dat iemand zonder bevoegdheid heeft aangevraagd, kunnen we de aanvraag afwijzen of het bedrijf van het bord halen. Is je bedrijf zonder jouw medeweten verschenen, schrijf dan naar office@origintrophy.com.
`,
prohibited:String.raw`
# Verboden branches en inhoud

Geldig vanaf 26 oktober 2026. De Tsjechische versie prevaleert; dit is een vertaling.

## Bedrijven die niet aan het bord mogen deelnemen

- Illegale goederen of diensten.
- De verkoop van wapens of explosieven.
- Drugs.
- Erotische of seksuele diensten.
- Gokken zonder vergunning.
- Piramide- of multilevelmarketingsystemen en snel-rijk-schema's.
- Niet-geregistreerde financiële diensten en de verkoop van cryptotokens.
- Haat of extremisme.
- Namaakproducten.
- Alles wat sancties schendt.

## Inhoud die niet in namen, logo's, teksten en links mag staan

- Zich voordoen als een andere persoon of een ander bedrijf.
- Merken of logo's van anderen zonder recht.
- Haatdragende inhoud.
- Expliciete inhoud.
- Misleidende beweringen.
- Links naar malware of phishing.

## Wat wij doen

- Wij wijzen de aanvraag af, verbergen het profiel van het bedrijf of verwijderen het van het bord.
- Als het bedrijf deze regels niet heeft geschonden, betalen wij terug volgens het terugbetalingsbeleid.
- Als we een bedrijf verwijderen omdat het deze regels heeft overtreden, eindigt de dienst en worden de betalingen niet terugbetaald, behalve voor het deel van de dienst dat nog niet is geleverd wanneer de wet terugbetaling vereist.
- Als een bedrijf een betaling bij zijn bank betwist, blijft de regel uit het terugbetalingsbeleid gelden: de steun telt mee tot het geschil is beslist en wordt verwijderd als het bedrijf wint.

## Hoe meld je iets

Zie je een bedrijf of inhoud die deze regels overtreedt, schrijf dan naar office@origintrophy.com, ons centrale contactpunt volgens de EU-verordening digitale diensten (in het Tsjechisch of Engels). Vermeld de link naar de pagina, wat er mis is en waarom, en je naam en e-mail. We bevestigen de ontvangst en beslissen; als we iets verbergen of verwijderen, vertellen we het bedrijf waarom en kan het om heroverweging vragen.
`,
},
terms:{
  title:"Deelnamevoorwaarden voor bedrijven",
  lead:"Dit zijn de voorwaarden voor het indienen van een bedrijfsaanvraag bij Origin Trophy. Ze zijn geschreven om gelezen te worden, niet om overgeslagen te worden. Aanvaarding is vereist telkens wanneer een aanvraag wordt ingediend of opnieuw ter beoordeling wordt ingediend.",
  sections:[
    {heading:"1. Waar deze voorwaarden over gaan",points:[
      "Ze gaan over het indienen van een bedrijfsaanvraag bij Origin Trophy ter beoordeling, en over het opnieuw indienen van een gecorrigeerde aanvraag nadat een beoordelaar om wijzigingen heeft gevraagd.",
      "Indienen is een verzoek om beoordeling. Het is geen goedkeuring.",
      "Indienen koopt niets, en bij het indienen van een aanvraag wordt geen betaling geïnd.",
      "Indienen garandeert noch dat het bedrijf wordt gepubliceerd, noch enige positie in een rangschikking van Origin Trophy."]},
    {heading:"2. Waarvoor je verantwoordelijk bent",points:[
      "De bedrijfsinformatie in de aanvraag moet juist zijn.",
      "Je moet bevoegd zijn om haar in te dienen namens het bedrijf dat erin wordt genoemd.",
      "Je bevestigt beide afzonderlijk, in de verklaring van de vertegenwoordiger op het aanvraagformulier. Deze voorwaarden vervangen die verklaring niet; ze blijft vereist."]},
    {heading:"3. Beoordeling en publicatie",points:[
      "Een beoordelaar kan de aanvraag goedkeuren, je om wijzigingen vragen of haar afwijzen.",
      "Zodra een beoordelaar haar heeft goedgekeurd, en alleen zolang de publicatie-, verificatie- en moderatiestatus van het bedrijf dat toelaat, mag Origin Trophy de goedgekeurde profielgegevens uit de aanvraag openbaar tonen: de openbare naam, het land, de sector, de beschrijving en de website.",
      "Vóór die goedkeuring wordt niets uit de aanvraag openbaar getoond.",
      "Het bedrijfslogo valt hier niet onder. Het wordt alleen gepubliceerd op grond van de afzonderlijke bevestiging die je bij het uploaden geeft, en pas nadat een beoordelaar precies dat bestand heeft goedgekeurd. Deze voorwaarden geven geen enkel verder recht om het logo, de bedrijfsnaam of een merk te gebruiken."]},
    {heading:"4. Gesponsorde rangschikking",points:[
      "Origin Trophy publiceert een gesponsorde rangschikking voor bedrijven. De positie wordt bepaald door het huidige totaal aan bevestigde in aanmerking komende promotionele steun: een hoger totaal betekent een hogere positie.",
      "Terugbetalingen, terugboekingen, stornering en verlies van geschiktheid halen de betrokken steun waar nodig uit dat totaal, en de positie wordt herberekend uit wat overblijft.",
      "Posities verschuiven als de totalen van andere bedrijven veranderen. Geen enkele positie is gegarandeerd en geen enkele is blijvend.",
      "Een positie in de gesponsorde rangschikking is betaalde commerciële zichtbaarheid. Het is geen kwaliteitsscore, geen redactionele aanbeveling, geen rangschikking van talent of bekendheid en niet het resultaat van een wedstrijd.",
      "Bedrijven en mensen zijn aparte rangschikkingen en worden nooit samengevoegd.",
      "Betaalde steun kan nooit een resultaat kopen in de Origin Games of in de jaarlijkse wedstrijdtrofee. Die staan los van de gesponsorde rangschikking en zijn niet te koop."]},
    {heading:"5. Dit zijn geen betalingsvoorwaarden",points:[
      "Het indienen van een aanvraag int geen betaling en verzamelt geen betaal- of kaartgegevens.",
      "Voordat Origin Trophy een bedrijf iets in rekening brengt, toont het de geldende prijs en de afzonderlijke betalings-, terugbetalings- en annuleringsvoorwaarden, en die moeten afzonderlijk worden aanvaard.",
      "Die betalings-, terugbetalings- en annuleringsvoorwaarden staan los van dit document, en het aanvaarden van dit document is niet het aanvaarden ervan."]},
    {heading:"6. Wat er wordt vastgelegd bij aanvaarding",points:[
      "De exacte versie van deze voorwaarden, het tijdstip van aanvaarding, de aanvraag waarvoor ze zijn aanvaard en het account waarmee je was ingelogd.",
      "Elke indiening en elke herindiening legt een eigen aanvaarding vast van de versie die op dat moment geldt. Een eerdere aanvaarding wordt nooit hergebruikt voor een latere indiening.",
      "Als dit document verandert, moet de nieuwe versie worden aanvaard voordat een aanvraag opnieuw kan worden ingediend. Aanvragen die onder een eerdere versie zijn ingediend, behouden de versie waaronder ze werkelijk zijn ingediend."]},
  ],
  outsideHeading:"Wat buiten dit document valt",
  outsidePoints:[
    "Betalings-, terugbetalings- en annuleringsvoorwaarden. Dat zijn afzonderlijke voorwaarden, die vóór elke betaling moeten worden getoond en aanvaard.",
    "Privacy- en gegevensbeschermingsvoorwaarden.",
    "De identiteit van de operator, contactgegevens en geschillenprocedures.",
    "Het aanvaarden van dit document is niet het aanvaarden van een daarvan, en dit document legt ze niet vast."],
},
};
