import { parseFlows } from "./parse.ts";
export const flowsNl=parseFlows("nl",`
signIn: Inloggen
signUp: Account aanmaken
signOut: Uitloggen
account: Account
register: Registreren
email: E-mail
password: Wachtwoord
signInTitle: Inloggen bij Origin Trophy
signInIntro: Gebruik het e-mailadres en wachtwoord van uw registratie.
signUpTitle: Maak uw Origin Trophy-account aan
signUpIntro: Uw inlog-e-mail mag een persoonlijk adres zijn. Een apart zakelijk e-mailadres van het bedrijf bevestigt u later, tijdens de bedrijfsaanvraag.
passwordHint: Minimaal 12 tekens. Lengte telt zwaarder dan symbolen.
submitting: Bezig…
retry: Opnieuw proberen
signInCta: Inloggen
signUpCta: Account aanmaken
haveAccount: Hebt u al een account?
noAccount: Nog geen account?
signUpAccepted: Controleer uw inbox. Als dit adres nog niet is geregistreerd, is er een bevestiging onderweg.
signUpNeutral: Wij antwoorden hetzelfde, of een adres nu al is geregistreerd of niet, zodat deze pagina niet kan worden gebruikt om te achterhalen wie een account heeft.
signedOut: U bent uitgelogd.
invalidCredentials: Die combinatie van e-mailadres en wachtwoord is niet geaccepteerd.
secondFactor: Verificatiecode
secondFactorHint: De zescijferige code uit uw authenticator-app.
secondFactorWanted: Voer de verificatiecode uit uw authenticator-app in.
emailRequired: Voer het e-mailadres van uw account in.
passwordRequired: Voer uw wachtwoord in.
passwordTooShort: Uw wachtwoord moet minimaal 12 tekens lang zijn.
credentialsRejected: Dat e-mailadres of wachtwoord is niet geaccepteerd. Gebruik een geldig e-mailadres en een wachtwoord van minimaal 12 tekens.
genericFailure: Er is iets misgegaan. Er is niets opgeslagen.
rateLimited: Te veel pogingen. Wacht even en probeer het opnieuw.
offline: De server kon niet worden bereikt. Controleer uw verbinding en probeer het opnieuw.
verifyEmailTitle: Bevestig uw e-mailadres
verifyEmailIntro: Open de bevestigingslink die wij u hebben gestuurd. U kunt de code uit dat bericht ook hier plakken.
verifyEmailCta: E-mailadres bevestigen
verifyEmailDone: Het e-mailadres van uw account is bevestigd.
verifyEmailFailed: Die bevestigingslink is ongeldig, verlopen of al gebruikt.
verifyEmailResend: Nieuwe bevestiging sturen
verifyEmailPending: Het e-mailadres van uw account is nog niet bevestigd.
verifyEmailVerified: Account-e-mail bevestigd
tokenLabel: Bevestigingscode
forgotPassword: Wachtwoord vergeten?
forgotTitle: Wachtwoord opnieuw instellen
forgotIntro: Voer het e-mailadres van uw registratie in. Hoort het bij een account, dan sturen wij een link om een nieuw wachtwoord te kiezen. De link werkt één keer en verloopt na een uur.
forgotCta: Resetlink sturen
resetRequested: Hoort dat adres bij een account, dan is er een resetlink onderweg. Controleer uw inbox en, als hij daar niet staat, uw spammap.
resetTitle: Kies een nieuw wachtwoord
resetIntro: Kies een nieuw wachtwoord voor uw account. Zodra het is gewijzigd, worden alle ingelogde sessies uitgelogd.
resetCodeLabel: Resetcode
newPassword: Nieuw wachtwoord
resetCta: Nieuw wachtwoord opslaan
resetDone: Uw wachtwoord is gewijzigd en alle sessies zijn uitgelogd. Log in met het nieuwe wachtwoord.
resetInvalid: Deze link werkt niet meer: hij is al gebruikt, verlopen of vervangen door een nieuwere. Vraag een nieuwe aan.
resetRequestAgain: Nieuwe link aanvragen
mailDeferred: Het versturen van e-mail is nog niet ingeschakeld, dus er kan op dit moment geen bericht worden verzonden. Dit is geplande ontwikkeling, geen fout aan uw kant.
accountTitle: Uw account
accountEmail: Account-e-mail
accountWorkEmail: Zakelijke e-mail van het bedrijf
accountNotVerified: Niet bevestigd
accountVerified: Bevestigd
joinTitleNew: Doe mee met Origin Trophy
joinIntroNew: Twee werelden van deelnemers, apart gerangschikt en nooit vermengd.
joinBusiness: Bedrijven
joinBusinessDesc: Ondernemingen, merken en organisaties. Dit is de route die nu openstaat.
joinBusinessCta: Bedrijfsaanvraag starten
joinBusinessResume: Uw bedrijfsaanvraag hervatten
joinPeople: Personen
joinPeopleDesc: Individuen, makers, sporters en publieke figuren. Komt later: de aanmelding voor personen is niet geopend en hier kan nog niets worden gestart.
joinPeopleBadge: Komt later
joinSignInFirst: Log in om een bedrijfsaanvraag te starten.
joinVerifyFirst: Bevestig uw account-e-mail voordat u een bedrijfsaanvraag start.
joinBusinessChanges: De door het controleteam gevraagde wijzigingen afronden
joinBusinessView: Uw ingediende bedrijfsaanvraag bekijken
joinChangesNote: Het controleteam heeft wijzigingen gevraagd voordat deze aanvraag verder kan.
joinSubmittedNote: Deze aanvraag is ingediend. Open hem om de actuele status te zien.
applicationTitle: Bedrijfsaanvraag
applicationIntro: Wordt onderweg opgeslagen. U kunt deze pagina sluiten en er later op terugkomen.
legalName: Statutaire naam van het bedrijf
legalNameHint: Precies zoals geregistreerd.
registrationNumber: Registratienummer van het bedrijf
registrationNumberHint: De identificatie waaronder het bedrijf is geregistreerd, precies zoals die in het register staat.
displayName: Openbare weergavenaam
displayNameHint: Hoe het bedrijf op de ranglijst verschijnt.
domain: Officieel domein van het bedrijf
domainHint: Alleen het domein, bijvoorbeeld example.com. Plakt u een volledig adres, dan verwijderen wij https://, www. en het pad voor u.
workEmail: Zakelijke e-mail op dat domein
workEmailHint: Moet een mailbox op het domein hierboven zijn. Los van uw inlog-e-mail.
country: Hoofdland
countryHint: Landcode van twee letters, bijvoorbeeld CZ.
sector: Sector
website: Website
websiteHint: Het volledige adres, bijvoorbeeld https://www.example.com. Laat u https:// weg, dan voegen wij het toe.
summary: Korte openbare beschrijving
summaryHint: Optioneel. Wordt na goedkeuring op het openbare profiel getoond.
attestation: Ik ben bevoegd dit bedrijf te vertegenwoordigen en de bovenstaande gegevens zijn juist.
attestationRecorded: Verklaring van de vertegenwoordiger vastgelegd
attestationNeedsDetails: Vul de verplichte bedrijfsgegevens in voordat u dit bevestigt.
attestationWithdrawn: U hebt gegevens gewijzigd waarop de verklaring betrekking had, daarom is zij ingetrokken. Bevestig haar opnieuw.
saveDraft: Concept opslaan
saved: Concept opgeslagen
savedAt: Laatst opgeslagen
resumed: Uw opgeslagen aanvraag is hervat.
conflict: Deze aanvraag is elders gewijzigd. Laad opnieuw om de nieuwste versie te krijgen voordat u weer opslaat.
reload: Opnieuw laden
missing: Nog nodig:
fieldInvalid: Controleer dit veld.
claimTitle: Bevestig de zakelijke e-mail van het bedrijf
claimIntro: Bedrijfsstatus komt voort uit het bewijs dat u een mailbox op het domein van het bedrijf kunt lezen. Uw inlog-e-mail is niet genoeg, en het bevestigen ervan bevestigt het bedrijf niet.
claimSend: Bevestiging naar de zakelijke e-mail sturen
claimSent: Bevestiging voor de zakelijke e-mail in de wachtrij gezet.
claimPending: Bevestiging in afwachting
claimVerified: Zakelijke e-mail bevestigd
claimUnverified: Nog niet bevestigd
claimManual: Handmatige controle aangevraagd
claimNeedsEmail: Voer eerst het domein van het bedrijf in en een zakelijk e-mailadres op dat domein.
claimVerifyTitle: Bevestig de zakelijke e-mail van het bedrijf
claimVerifyCta: Zakelijke e-mail bevestigen
claimVerifyDone: De zakelijke e-mail van het bedrijf is bevestigd.
claimVerifyFailed: Die bevestigingslink is ongeldig, verlopen of al gebruikt. Vraag een nieuwe aan in de aanvraag.
manualTitle: Kunt u het automatische pad niet gebruiken?
manualIntro: Sommige bedrijven kunnen op het opgegeven domein geen bevestiging ontvangen: een gedeelde mailbox die niemand leest, een domein dat geen externe mail accepteert, medewerkers op een ander domein. Beschrijf de situatie en het controleteam bekijkt haar. Dit is een verzoek, geen goedkeuring, en het verleent op zichzelf niets.
manualReason: Waarom de automatische bevestiging niet kan werken
manualCta: Handmatige controle aanvragen
manualDone: Handmatige controle aangevraagd. Het controleteam neemt contact met u op.
manualTooShort: Beschrijf de situatie in minimaal 20 tekens.
submitTitle: Indienen ter controle
termsTitle: Deelnamevoorwaarden voor bedrijven
termsLead: Voor het indienen van een aanvraag moeten de actuele deelnamevoorwaarden voor bedrijven worden geaccepteerd. Deze acceptatie staat los van de verklaring van de vertegenwoordiger en van elke logobevestiging.
termsReadLink: Lees de deelnamevoorwaarden voor bedrijven (opent in een nieuw tabblad)
termsVersionLabel: Versie
termsRequired: Lees en accepteer de deelnamevoorwaarden voor bedrijven voordat u indient.
submitNeedsTerms: Accepteer de deelnamevoorwaarden voor bedrijven voordat u indient.
submitTermsStale: De deelnamevoorwaarden voor bedrijven zijn gewijzigd terwijl deze pagina openstond. Laad de pagina opnieuw, lees de actuele versie en accepteer die voordat u indient.
submitIntro: Indienen stuurt deze aanvraag naar het controleteam. Het maakt het bedrijfsrecord aan, maakt u de eigenaar ervan en legt de bevestigde zakelijke e-mail vast als uw bewijs voor dit bedrijf.
submitCta: Aanvraag indienen
submitDone: Aanvraag ingediend. Het controleteam bekijkt haar.
submitBlocked: Rond de aanvraag af en bevestig de zakelijke e-mail voordat u indient.
submitIncomplete: Er ontbreken nog enkele verplichte gegevens.
submitNeedsAttestation: Bevestig de verklaring van de vertegenwoordiger voordat u indient.
submitNeedsWorkEmail: Bevestig de zakelijke e-mail van het bedrijf voordat u indient.
submitDomainTaken: Op dit domein is al een ander bedrijf geregistreerd. Neem contact op met support als dat uw bedrijf is.
submitNameTaken: Die openbare weergavenaam is al in gebruik. Kies een andere.
changesTitle: Het controleteam heeft wijzigingen gevraagd
changesLead: Het controleteam heeft deze aanvraag bekeken en wijzigingen gevraagd voordat ze verder kan.
changesNotesLabel: Wat het controleteam heeft gevraagd
changesWhatNow: Corrigeer de gegevens hieronder en stuur de aanvraag terug ter controle. Zolang dit openstaat, wordt er niets gepubliceerd.
changesLockedFields: Het domein van het bedrijf en de bevestigde zakelijke e-mail liggen vast zodra het bedrijfsrecord bestaat, dus ze worden hieronder getoond maar kunnen niet worden bewerkt. Corrigeer al het overige en stuur terug.
fieldLocked: Na indiening vast, kan niet worden bewerkt.
claimLocked: Het domein van het bedrijf en de zakelijke e-mail kunnen na het indienen van de aanvraag niet meer worden gewijzigd.
resubmitCta: Terugsturen ter controle
resubmitDone: Teruggestuurd ter controle.
submittedTitle: Ingediend ter controle
submittedLead: Deze aanvraag is ingediend en wacht op controle.
submittedIntro: Deze aanvraag is ingediend en kan hier niet meer worden bewerkt. Het controleteam beslist wat er daarna gebeurt. Vraagt het om wijzigingen, dan opent deze pagina opnieuw met precies wat is gevraagd, en kunt u corrigeren en terugsturen.
submittedCompany: Bedrijfsrecord
alreadySubmitted: Deze aanvraag is al ingediend en kan hier niet meer worden gewijzigd.
brandTitle: Bedrijfslogo
brandIntro: Upload het logo dat de ranglijst moet tonen. Het controleteam controleert het voordat het ergens openbaar verschijnt, en er wordt niets openbaar getoond totdat het is goedgekeurd.
brandNotYetTitle: Bedrijfslogo
brandNotYet: Het logo hoort bij het bedrijfsrecord, dus dit onderdeel opent zodra de aanvraag is ingediend.
brandNone: Nog geen logo ingediend.
brandStatePending: Wacht op controle
brandStateApproved: Goedgekeurd
brandStateRejected: Niet geaccepteerd
brandStateSuperseded: Vervangen
brandPendingNote: Dit logo wacht op het controleteam. Zolang het wacht, wordt het niet openbaar getoond.
brandApprovedNote: Dit logo is goedgekeurd en mag op openbare plekken van Origin Trophy worden getoond.
brandRejectedNote: Het controleteam heeft dit logo niet geaccepteerd. Lees wat het heeft geschreven en upload een vervanger.
brandRejectedLabel: Wat het controleteam heeft geschreven
brandLivePrefix: Momenteel gepubliceerd:
brandReplacingNote: Uw gepubliceerde logo blijft online terwijl deze vervanger wordt gecontroleerd.
brandChoose: Kies een afbeeldingsbestand
brandLimits: PNG, JPEG of WebP. Tot 256 KB, tussen 64 en 4096 pixels per zijde.
brandSelected: Geselecteerd:
brandPermissionLabel: Uw bevestiging
brandPermissionRequired: Bevestig de verklaring voordat u uploadt.
brandSubmitCta: Logo indienen ter controle
brandReplaceCta: Vervangen en ter controle sturen
brandSubmitted: Logo ingediend. Het controleteam bekijkt het.
brandPreviewAlt: Het voor dit bedrijf ingediende logo
brandNoFile: Kies eerst een afbeeldingsbestand.
brandTooLarge: Dat bestand is groter dan 256 KB. Exporteer een kleinere versie en probeer het opnieuw.
brandUnsupported: Dat bestand is geen PNG-, JPEG- of WebP-afbeelding. SVG-bestanden worden niet geaccepteerd.
brandMalformed: Dat bestand kon niet als afbeelding worden gelezen.
brandTooSmall: Die afbeelding is aan één zijde kleiner dan 64 pixels.
brandTooManyPixels: Die afbeelding is aan één zijde groter dan 4096 pixels.
brandStale: Deze pagina is verouderd. Laad haar opnieuw en lees de verklaring opnieuw voordat u uploadt.
brandConflict: Het logo van dit bedrijf is elders gewijzigd. Laad opnieuw voordat u opnieuw uploadt.
brandStorageDown: De logo-opslag is op dit moment niet beschikbaar. Er is niets opgeslagen; probeer het zo opnieuw.
paymentTitle: Betaalstap
paymentJoinNote: Betalen is niet geopend. Bij een goedgekeurd bedrijf wordt de betaalstap op de aanvraagpagina ontgrendeld, maar de checkout is nog niet gebouwd en de betalings-, restitutie- en annuleringsvoorwaarden zijn niet definitief, dus er kan geen betaling worden gestart en niets op deze site verzamelt kaartgegevens.
paymentNotYet: De betaalstap hoort bij het bedrijfsrecord, dus hij opent zodra de aanvraag is ingediend en door het controleteam is goedgekeurd.
paymentStateUnavailable: Niet beschikbaar
paymentUnavailable: De betaalstap van dit bedrijf kon zojuist niet worden gelezen. Deze pagina kan daarom niet zeggen of hij open is, wat er nog nodig zou zijn of wat uw rol ermee zou kunnen doen. Er is niets gewijzigd, besteld of afgeschreven. Laad de pagina opnieuw; blijft het mislukken, neem dan contact op met support.
paymentStateLocked: Vergrendeld
paymentStateUnlocked: Ontgrendeld
paymentLockedIntro: Hier komt de instapbetaling van het bedrijf zodra het controleteam de aanvraag goedkeurt. Hij is nog niet open.
paymentUnlockedIntro: Het controleteam heeft dit bedrijf goedgekeurd, dus de betaalstap is voor dit bedrijf ontgrendeld.
paymentLockedWhy: Wat nog nodig is
paymentBlockerApplicationMissing: Dit bedrijf heeft geen aanvraagrecord. Neem contact op met support.
paymentBlockerNotAccepted: Het controleteam heeft deze aanvraag nog niet goedgekeurd.
paymentBlockerCompanyNotVerified: Dit bedrijf heeft niet de status geverifieerd.
paymentBlockerParticipantMissing: Dit bedrijf heeft geen deelnemersrecord. Neem contact op met support.
paymentBlockerNotBusiness: Het deelnemersrecord van dit bedrijf is niet dat van een bedrijfsdeelnemer.
paymentBlockerParticipantNotActive: Het deelnemersrecord van dit bedrijf is niet actief en geverifieerd.
paymentBlockerUnknown: De server heeft de betaalstap voor dit bedrijf niet ontgrendeld.
paymentGapsTitle: Waarom betalen nog niet kan worden voltooid
paymentGapCheckout: De checkout is nog niet gebouwd. Er kan geen betaling worden gestart, nergens worden kaartgegevens verzameld en niets op deze pagina int geld.
paymentGapTerms: De betalings-, restitutie- en annuleringsvoorwaarden zijn nog niet vastgesteld. Origin Trophy belast een bedrijf pas als ze bestaan en u ze hebt geaccepteerd.
paymentNoAmount: Hier wordt bewust geen prijs getoond: de instapcategorie wordt door de server berekend wanneer de checkout is gebouwd, en een bedrag noemen voordat dat zover is zou niet bindend zijn.
paymentRoleReadOnly: Uw rol bij dit bedrijf is Lezer, dus alleen-lezen. Een betaling starten is straks voorbehouden aan een Eigenaar of Beheerder, en ook dat is op zichzelf niet genoeg: de stap van dit bedrijf moet zijn ontgrendeld door de goedkeuring van het controleteam, en betalen moet aan onze kant geopend zijn.
paymentRoleMayPayLocked: Uw rol bij dit bedrijf is Eigenaar of Beheerder, de rol die een betaling zal vereisen. Op zichzelf ontgrendelt hij niets: de stap blijft voor dit bedrijf gesloten totdat het controleteam goedkeurt, en tot die tijd voor elke rol. Betalen moet ook aan onze kant geopend zijn, en dat is het niet.
paymentRoleMayPayUnlocked: Uw rol bij dit bedrijf is Eigenaar of Beheerder, de rol die een betaling zal vereisen. Dat betekent nog niet dat er betaald kan worden: de goedkeuring van het bedrijf is slechts één van de voorwaarden, en de hierboven genoemde liggen aan onze kant en zijn nog niet vervuld.
paymentNothingCreated: Er is niets besteld, afgeschreven of gereserveerd, en deze pagina heeft geen rangpositie aangemaakt of beloofd.
unauthorized: U moet ingelogd zijn om dat te doen.
emailUnverifiedGate: Bevestig eerst uw account-e-mail.
languageSaveFailed: U bent ingelogd, maar de taal van uw e-mails kon niet worden opgeslagen. Probeer het opnieuw of
languageSaveContinue: ga verder naar uw account
languageSaveRetryCta: Opnieuw proberen de taal op te slaan
stateDraft: Niet ingediend
stateSubmitted: Wacht op controle
stateUnderReview: In controle
stateChangesRequested: Wijzigingen gevraagd
stateAccepted: Geaccepteerd
stateRejected: Niet geaccepteerd
fieldInvalidDomain: Voer alleen het domein van het bedrijf in, bijvoorbeeld example.com.
fieldInvalidWebsite: Voer een volledig webadres in, bijvoorbeeld https://www.example.com.
claimAlreadyVerified: De zakelijke e-mail op dit domein is al bevestigd. U hoeft hem niet opnieuw te bevestigen.
claimVerifiedField: Bevestigd. Wijzigt u dit, dan moet de zakelijke e-mail opnieuw worden bevestigd.
claimEditedReverify: Het domein van het bedrijf of de zakelijke e-mail is na de bevestiging gewijzigd. Sla het concept op en bevestig de zakelijke e-mail opnieuw voordat u indient.
claimEditedSaveFirst: Sla eerst het concept op. De bevestiging gaat naar de opgeslagen zakelijke e-mail.
submitNeedsReverify: Het domein van het bedrijf of de zakelijke e-mail is na de bevestiging gewijzigd. Bevestig de zakelijke e-mail opnieuw voordat u indient.
`);
