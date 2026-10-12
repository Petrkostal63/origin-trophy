import { parseFlows } from "./parse.ts";
export const flowsCs=parseFlows("cs",`
signIn: Přihlásit se
signUp: Vytvořit účet
signOut: Odhlásit se
account: Účet
register: Registrace
email: E-mail
password: Heslo
signInTitle: Přihlášení do Origin Trophy
signInIntro: Použij e-mail a heslo z registrace.
signUpTitle: Vytvoř si účet v Origin Trophy
signUpIntro: Přihlašovací e-mail může být osobní adresa. Samostatný pracovní e-mail firmy potvrdíš až později, při přihlášce firmy.
passwordHint: Alespoň 12 znaků. Důležitější než speciální znaky je délka.
submitting: Zpracovávám…
retry: Zkusit znovu
signInCta: Přihlásit se
signUpCta: Vytvořit účet
haveAccount: Už máš účet?
noAccount: Ještě nemáš účet?
signUpAccepted: Zkontroluj schránku. Pokud tato adresa ještě není registrovaná, potvrzení je už na cestě.
signUpNeutral: Odpovídáme stejně, ať je adresa už registrovaná, nebo ne, takže přes tuto stránku nejde zjistit, kdo má účet.
signedOut: Odhlášení proběhlo.
invalidCredentials: Tato kombinace e-mailu a hesla nebyla přijata.
secondFactor: Ověřovací kód
secondFactorHint: Šestimístný kód z tvé ověřovací aplikace.
secondFactorWanted: Zadej ověřovací kód z ověřovací aplikace.
emailRequired: Zadej e-mailovou adresu svého účtu.
passwordRequired: Zadej své heslo.
passwordTooShort: Heslo musí mít alespoň 12 znaků.
credentialsRejected: Tento e-mail nebo heslo nebylo přijato. Použij platnou e-mailovou adresu a heslo o délce alespoň 12 znaků.
genericFailure: Něco se pokazilo. Nic se neuložilo.
rateLimited: Příliš mnoho pokusů. Chvíli počkej a zkus to znovu.
offline: Server se nepodařilo zastihnout. Zkontroluj připojení a zkus to znovu.
verifyEmailTitle: Potvrď svůj e-mail
verifyEmailIntro: Otevři potvrzovací odkaz, který jsme ti poslali. Kód z té zprávy můžeš vložit i sem.
verifyEmailCta: Potvrdit e-mail
verifyEmailDone: E-mail tvého účtu je potvrzený.
verifyEmailFailed: Tento potvrzovací odkaz je neplatný, vypršel nebo už byl použit.
verifyEmailResend: Poslat nové potvrzení
verifyEmailPending: E-mail tvého účtu zatím není potvrzený.
verifyEmailVerified: E-mail účtu potvrzen
tokenLabel: Potvrzovací kód
forgotPassword: Zapomenuté heslo?
forgotTitle: Obnovení hesla
forgotIntro: Zadej e-mail z registrace. Pokud patří k nějakému účtu, pošleme ti odkaz pro nastavení nového hesla. Odkaz funguje jen jednou a za hodinu vyprší.
forgotCta: Poslat odkaz pro obnovení
resetRequested: Pokud tato adresa patří k nějakému účtu, odkaz pro obnovení je už na cestě. Zkontroluj schránku a případně i složku se spamem.
resetTitle: Zvol nové heslo
resetIntro: Zvol nové heslo ke svému účtu. Po jeho změně se ukončí všechna přihlášení.
resetCodeLabel: Kód pro obnovení
newPassword: Nové heslo
resetCta: Uložit nové heslo
resetDone: Heslo bylo změněno a všechna přihlášení byla ukončena. Přihlas se novým heslem.
resetInvalid: Tento odkaz už nefunguje: byl použit, vypršel, nebo ho nahradil novější. Požádej o nový.
resetRequestAgain: Požádat o nový odkaz
mailDeferred: Odesílání e-mailů zatím není zapnuté, takže teď nelze odeslat žádnou zprávu. Jde o plánovanou práci, ne o chybu na tvé straně.
accountTitle: Tvůj účet
accountEmail: E-mail účtu
accountWorkEmail: Pracovní e-mail firmy
accountNotVerified: Nepotvrzeno
accountVerified: Potvrzeno
joinTitleNew: Zapoj se do Origin Trophy
joinIntroNew: Dva světy účastníků, řazené odděleně a nikdy nemíchané.
joinBusiness: Firmy
joinBusinessDesc: Společnosti, značky a organizace. Tato cesta je otevřená už teď.
joinBusinessCta: Zahájit přihlášku firmy
joinBusinessResume: Pokračovat v přihlášce firmy
joinPeople: Lidé
joinPeopleDesc: Jednotlivci, tvůrci, sportovci a veřejné osobnosti. Připravujeme: registrace lidí zatím není otevřená a nic tu zatím nejde zahájit.
joinPeopleBadge: Připravujeme
joinSignInFirst: Pro zahájení přihlášky firmy se přihlas.
joinVerifyFirst: Před zahájením přihlášky firmy potvrď e-mail svého účtu.
joinBusinessChanges: Dokonči změny, které si vyžádal kontrolní tým
joinBusinessView: Zobrazit odeslanou přihlášku firmy
joinChangesNote: Kontrolní tým vyžádal změny, bez kterých přihláška nemůže pokračovat.
joinSubmittedNote: Tato přihláška byla odeslána. Otevři ji a uvidíš její aktuální stav.
applicationTitle: Přihláška firmy
applicationIntro: Ukládá se průběžně. Stránku můžeš zavřít a kdykoli se k ní vrátit.
legalName: Úřední název firmy
legalNameHint: Přesně tak, jak je zapsaný v rejstříku.
registrationNumber: Registrační číslo firmy
registrationNumberHint: Identifikátor, pod kterým je firma zapsaná, přesně tak, jak je uvedený v rejstříku.
displayName: Veřejný název
displayNameHint: Jak se firma zobrazí v žebříčku.
domain: Oficiální doména firmy
domainHint: Jen doména, například example.com. Když vložíš celou adresu, https://, www. i cestu za tebe odstraníme.
workEmail: Pracovní e-mail na této doméně
workEmailHint: Musí to být schránka na výše uvedené doméně. Je oddělený od přihlašovacího e-mailu.
country: Hlavní země
countryHint: Dvoupísmenný kód země, například CZ.
sector: Obor
website: Web
websiteHint: Celá adresa, například https://www.example.com. Pokud https:// vynecháš, doplníme ho.
summary: Krátký veřejný popis
summaryHint: Nepovinné. Po schválení se zobrazí ve veřejném profilu.
attestation: Mám oprávnění zastupovat tuto firmu a výše uvedené údaje jsou správné.
attestationRecorded: Prohlášení zástupce zaznamenáno
attestationNeedsDetails: Před potvrzením vyplň povinné údaje o firmě.
attestationWithdrawn: Údaje, které prohlášení pokrývalo, se změnily, proto bylo staženo. Potvrď ho znovu.
saveDraft: Uložit koncept
saved: Koncept uložen
savedAt: Naposledy uloženo
resumed: Pokračuješ v uložené přihlášce.
conflict: Přihláška byla změněna jinde. Před dalším uložením ji načti znovu, ať máš nejnovější verzi.
reload: Načíst znovu
missing: Ještě chybí:
fieldInvalid: Zkontroluj toto pole.
claimTitle: Potvrď pracovní e-mail firmy
claimIntro: Postavení firmy vychází z toho, že prokážeš přístup do schránky na doméně firmy. Přihlašovací e-mail nestačí a jeho potvrzení firmu nepotvrzuje.
claimSend: Poslat potvrzení na pracovní e-mail
claimSent: Potvrzení pro pracovní e-mail je zařazeno k odeslání.
claimPending: Potvrzení čeká
claimVerified: Pracovní e-mail potvrzen
claimUnverified: Zatím nepotvrzeno
claimManual: Vyžádána ruční kontrola
claimNeedsEmail: Nejdřív zadej doménu firmy a pracovní e-mail na ní.
claimVerifyTitle: Potvrď pracovní e-mail firmy
claimVerifyCta: Potvrdit pracovní e-mail
claimVerifyDone: Pracovní e-mail firmy je potvrzený.
claimVerifyFailed: Tento potvrzovací odkaz je neplatný, vypršel nebo už byl použit. Vyžádej si nový v přihlášce.
manualTitle: Automatický postup nejde použít?
manualIntro: Některé firmy nemohou přijmout potvrzení na uvedené doméně: sdílená schránka, kterou nikdo nečte, doména nepřijímající externí poštu, zaměstnanci s jinou doménou. Popiš situaci a kontrolní tým ji posoudí. Jde o žádost, ne o schválení, a sama o sobě nic neuděluje.
manualReason: Proč automatické potvrzení nejde použít
manualCta: Požádat o ruční kontrolu
manualDone: Ruční kontrola vyžádána. Kontrolní tým se ozve.
manualTooShort: Popiš situaci alespoň ve 20 znacích.
submitTitle: Odeslat ke kontrole
termsTitle: Podmínky účasti firem
termsLead: K odeslání přihlášky je nutné přijmout aktuální podmínky účasti firem. Toto přijetí je oddělené od prohlášení zástupce i od potvrzení loga.
termsReadLink: Přečíst podmínky účasti firem (otevře se na nové kartě)
termsVersionLabel: Verze
termsRequired: Před odesláním si přečti podmínky účasti firem a přijmi je.
submitNeedsTerms: Před odesláním přijmi podmínky účasti firem.
submitTermsStale: Podmínky účasti firem se změnily, když byla stránka otevřená. Načti stránku znovu, přečti si aktuální verzi a před odesláním ji přijmi.
submitIntro: Odesláním předáš přihlášku kontrolnímu týmu. Vznikne záznam firmy, staneš se jeho vlastníkem a potvrzený pracovní e-mail se zaznamená jako tvůj důkaz pro tuto firmu.
submitCta: Odeslat přihlášku
submitDone: Přihláška odeslána. Kontrolní tým se na ni podívá.
submitBlocked: Dokonči přihlášku a před odesláním potvrď pracovní e-mail.
submitIncomplete: Stále chybí některé povinné údaje.
submitNeedsAttestation: Před odesláním potvrď prohlášení zástupce.
submitNeedsWorkEmail: Před odesláním potvrď pracovní e-mail firmy.
submitDomainTaken: Na této doméně je už zaregistrovaná jiná firma. Pokud je to tvoje firma, kontaktuj podporu.
submitNameTaken: Tento veřejný název už se používá. Zvol jiný.
changesTitle: Kontrolní tým vyžádal změny
changesLead: Kontrolní tým přihlášku prohlédl a před dalším postupem vyžádal změny.
changesNotesLabel: Co kontrolní tým požaduje
changesWhatNow: Oprav údaje níže a pošli přihlášku znovu ke kontrole. Dokud je otevřená, nic se nezveřejňuje.
changesLockedFields: Doména firmy a potvrzený pracovní e-mail jsou po vzniku záznamu firmy pevné, proto jsou níže zobrazené, ale nejdou upravit. Oprav vše ostatní a pošli přihlášku zpět.
fieldLocked: Po odeslání pevné, nelze upravit.
claimLocked: Doménu firmy a pracovní e-mail nelze po odeslání přihlášky změnit.
resubmitCta: Poslat zpět ke kontrole
resubmitDone: Posláno zpět ke kontrole.
submittedTitle: Odesláno ke kontrole
submittedLead: Přihláška byla odeslána a čeká na kontrolu.
submittedIntro: Tato přihláška byla odeslána a tady už ji nelze upravovat. O dalším postupu rozhoduje kontrolní tým. Pokud vyžádá změny, tato stránka se znovu otevře přesně s tím, co požaduje, a ty ji můžeš opravit a poslat zpět.
submittedCompany: Záznam firmy
alreadySubmitted: Přihláška už byla odeslána, takže ji tady nelze měnit.
brandTitle: Logo firmy
brandIntro: Nahraj logo, které se má zobrazit v žebříčku. Než se objeví na veřejném místě, zkontroluje ho kontrolní tým a do jeho schválení se nikde veřejně nezobrazí.
brandNotYetTitle: Logo firmy
brandNotYet: Logo patří k záznamu firmy, takže tato část se otevře až po odeslání přihlášky.
brandNone: Zatím nebylo odesláno žádné logo.
brandStatePending: Čeká na kontrolu
brandStateApproved: Schváleno
brandStateRejected: Nepřijato
brandStateSuperseded: Nahrazeno
brandPendingNote: Toto logo čeká na kontrolní tým. Dokud čeká, veřejně se nezobrazuje.
brandApprovedNote: Toto logo je schválené a smí se zobrazovat na veřejných místech Origin Trophy.
brandRejectedNote: Kontrolní tým toto logo nepřijal. Přečti si zdůvodnění a nahraj náhradu.
brandRejectedLabel: Co uvedl kontrolní tým
brandLivePrefix: Aktuálně zveřejněno:
brandReplacingNote: Zveřejněné logo zůstává, dokud se kontroluje tato náhrada.
brandChoose: Vyber soubor s obrázkem
brandLimits: PNG, JPEG nebo WebP. Do 256 KB, každá strana 64 až 4096 pixelů.
brandSelected: Vybráno:
brandPermissionLabel: Tvé potvrzení
brandPermissionRequired: Před nahráním potvrď prohlášení.
brandSubmitCta: Odeslat logo ke kontrole
brandReplaceCta: Nahradit a odeslat ke kontrole
brandSubmitted: Logo odesláno. Kontrolní tým se na něj podívá.
brandPreviewAlt: Logo odeslané pro tuto firmu
brandNoFile: Nejdřív vyber soubor s obrázkem.
brandTooLarge: Soubor je větší než 256 KB. Exportuj menší verzi a zkus to znovu.
brandUnsupported: Soubor není obrázek PNG, JPEG ani WebP. Soubory SVG se nepřijímají.
brandMalformed: Soubor se nepodařilo přečíst jako obrázek.
brandTooSmall: Obrázek je na jedné straně menší než 64 pixelů.
brandTooManyPixels: Obrázek je na jedné straně větší než 4096 pixelů.
brandStale: Tato stránka je zastaralá. Načti ji znovu a před nahráním si prohlášení přečti znovu.
brandConflict: Logo této firmy se změnilo jinde. Před dalším nahráním stránku načti znovu.
brandStorageDown: Úložiště log teď není dostupné. Nic se neuložilo, zkus to za chvíli.
paymentTitle: Krok platby
paymentJoinNote: Schválená firma platí na stránce své přihlášky. Platby jsou v testovacím režimu, dokud nezveřejníme finální platební podmínky: zatím se nestrhávají žádné skutečné peníze.
paymentNotYet: Krok platby patří k záznamu firmy, takže se otevře až po odeslání přihlášky a po jejím schválení kontrolním týmem.
paymentStateUnavailable: Nedostupné
paymentUnavailable: Krok platby této firmy se teď nepodařilo načíst. Tato stránka proto nemůže říct, jestli je otevřený, co by ještě bylo potřeba ani co by s ním mohla udělat tvoje role. Nic se nezměnilo, neobjednalo ani nestrhlo. Načti stránku znovu; pokud to selhává dál, kontaktuj podporu.
paymentStateLocked: Zamčeno
paymentStateUnlocked: Odemčeno
paymentLockedIntro: Tady proběhne vstupní platba firmy, jakmile kontrolní tým přihlášku schválí. Zatím není otevřená.
paymentUnlockedIntro: Kontrolní tým tuto firmu schválil, takže je pro ni krok platby odemčený.
paymentLockedWhy: Co ještě chybí
paymentBlockerApplicationMissing: Tato firma nemá záznam přihlášky. Kontaktuj podporu.
paymentBlockerNotAccepted: Kontrolní tým tuto přihlášku zatím neschválil.
paymentBlockerCompanyNotVerified: Tato firma není ve stavu ověřená.
paymentBlockerParticipantMissing: Tato firma nemá záznam účastníka. Kontaktuj podporu.
paymentBlockerNotBusiness: Záznam účastníka této firmy není účastník typu firma.
paymentBlockerParticipantNotActive: Záznam účastníka této firmy není aktivní a ověřený.
paymentBlockerUnknown: Server pro tuto firmu krok platby neodemkl.
paymentGapsTitle: Co je zatím omezené na naší straně
paymentNoAmount: Vstupní cena se tady zobrazí, jakmile bude krok pro tuto firmu otevřený.
paymentRoleReadOnly: Tvoje role u této firmy je Prohlížející, která je jen pro čtení: za firmu může platit jen Vlastník nebo Správce.
paymentRoleMayPayLocked: Tvoje role u této firmy je Vlastník nebo Správce, tedy role, kterou platba vyžaduje. Sama o sobě nic neodemyká: krok zůstává pro tuto firmu zavřený, dokud ho neschválí kontrolní tým.
paymentRoleMayPayUnlocked: Tvoje role u této firmy je Vlastník nebo Správce, takže za tuto firmu můžeš platit.
paymentNothingCreated: Nic se nestrhne, dokud platbu nepotvrdíš na stránce poskytovatele plateb, a tvoje místo se objeví až po potvrzení od poskytovatele.
unauthorized: Pro tuto akci se musíš přihlásit.
emailUnverifiedGate: Nejdřív potvrď e-mail svého účtu.
stateDraft: Neodesláno
stateSubmitted: Čeká na kontrolu
stateUnderReview: V kontrole
stateChangesRequested: Vyžádány změny
stateAccepted: Přijato
stateRejected: Nepřijato
fieldInvalidDomain: Zadej jen doménu firmy, například example.com.
fieldInvalidWebsite: Zadej celou webovou adresu, například https://www.example.com.
claimAlreadyVerified: Pracovní e-mail na této doméně je už potvrzený. Znovu ho potvrzovat nemusíš.
claimVerifiedField: Potvrzeno. Pokud to změníš, bude nutné pracovní e-mail potvrdit znovu.
claimEditedReverify: Po potvrzení se změnila doména firmy nebo pracovní e-mail. Ulož koncept a před odesláním pracovní e-mail potvrď znovu.
claimEditedSaveFirst: Nejdřív ulož koncept. Potvrzení se posílá na uložený pracovní e-mail.
submitNeedsReverify: Po potvrzení se změnila doména firmy nebo pracovní e-mail. Před odesláním pracovní e-mail potvrď znovu.
paymentGapLive: Platby jsou v testovacím režimu: zatím se nestrhávají žádné skutečné peníze. Ostré platby se otevřou, jakmile budou finální platební podmínky zveřejněny a zapnuty.
paymentGapProvider: Poskytovatel plateb zatím není na tomto webu připojený, takže se pokladna nemůže otevřít.
paymentGapTermsDraft: Platební podmínky jsou koncept ke právní kontrole. Firma je přijímá pro testovací platbu; finální podmínky se zobrazí a bude nutné je přijmout znovu před jakoukoli ostrou platbou.
checkoutQuoteUnavailable: Cenu se právě teď nepodařilo načíst, takže se platba nemůže otevřít. Za chvíli stránku načti znovu.
checkoutSettling: Pokladna této firmy skončila bez potvrzené platby. Pokud byla zaplacena, potvrzení od poskytovatele je ještě na cestě a vstup se tady objeví, jakmile dorazí; jinak lze novou platbu zahájit po
checkoutTitle: Tvůj vstup
checkoutTierFoundingTen: Founding Ten
checkoutTierEarlyFounders: Early Founders
checkoutTierStandard: Standardní
checkoutMinimum: Minimum pro tvou úroveň
checkoutFoundingOpen: Místa Founding Ten, která ještě nezabrala potvrzená platba
checkoutAmountLabel: Částka v eurech
checkoutAmountHint: Alespoň minimum. Do podpory se počítá celá částka: vyšší potvrzený součet znamená vyšší sponzorovanou pozici. Není to ocenění ani hodnocení kvality.
checkoutTermsTitle: Platební podmínky (koncept ke právní kontrole)
checkoutMethods: Kartou, přes Apple Pay nebo Google Pay, na zabezpečené stránce Stripe. Testovací režim: nestrhnou se žádné skutečné peníze.
checkoutPay: Pokračovat k zabezpečené platbě
checkoutResume: Platba této firmy je už otevřená a drží svou cenu do
checkoutResumeCta: Pokračovat v této platbě
checkoutWorking: Otevírám zabezpečenou platební stránku…
checkoutProcessing: Děkujeme. Poskytovatel plateb zatím platbu nepotvrdil – návrat na tuto stránku potvrzením není. Jde o testovací platbu: po potvrzení se zaznamená jen pro test a na veřejném žebříčku se nikdy neobjeví.
checkoutCancelled: Pokladna byla zavřena bez zaplacení, takže se nic nestrhlo. Místo této firmy zůstává drženo do času níže; pokračováním v platbě ho využiješ.
checkoutEntered: Vstupní platba této firmy je potvrzená.
checkoutClosed: Kampaň je uzavřená, takže teď nelze zaplatit žádný vstup.
checkoutPricingMissing: Zatím není nastavená žádná cena, takže teď nelze zaplatit žádný vstup.
checkoutErrorAmount: Zadej částku v eurech, například 25 nebo 25.50.
checkoutErrorBelowMinimum: Částka je pod minimem pro tvou úroveň.
checkoutErrorTooLarge: Částka je vyšší, než unese jedna platba.
checkoutErrorTerms: Pro pokračování přijmi platební podmínky.
checkoutErrorStale: Platební podmínky se změnily. Načti stránku znovu, přečti si je a přijmi aktuální verzi.
checkoutErrorQuoteChanged: Během rozhodování bylo zabráno poslední místo za předchozí cenu, takže se změnilo minimum. Zkontroluj nové minimum a pokračuj.
checkoutErrorProvider: Poskytovatel plateb neodpověděl. Nic se nestrhlo; za chvíli to zkus znovu.
checkoutErrorUnavailable: Platby se na tomto webu teď nemohou otevřít. Nic se nestrhlo.
checkoutErrorForbidden: Zaplatit za schválenou firmu může jen její Vlastník nebo Správce.
checkoutErrorEntered: Vstupní platba této firmy je už potvrzená.
checkoutErrorGeneric: Něco se pokazilo. Nic se nestrhlo.
checkoutErrorRateLimited: Příliš mnoho pokusů za krátkou dobu. Nic se nestrhlo; počkej pár minut a zkus to znovu.
checkoutErrorTooMany: Tato firma dnes zahájila tři pokusy o platbu, které neskončily potvrzenou platbou. Nic se nestrhlo; nový pokus lze zahájit zítra. Úspěšné platby se do tohoto limitu nepočítají.
checkoutReentry: Platba této firmy byla vrácena kvůli sporu u banky, který skončil v její neprospěch, takže nová platba potřebuje nejdřív naše schválení. Schvaluje ho ručně provozní tým; nic se nestrhlo a pro tuto firmu se nic nedrží.
checkoutErrorReentry: Nová platba nemůže začít, dokud neschválíme návrat této firmy po sporu u banky. Nic se nestrhlo.
checkoutErrorSettling: Platba této firmy se možná ještě potvrzuje. Nic nového nebylo zahájeno; za chvíli stránku načti znovu.
topupTitle: Navýšit podporu
topupIntro: Tvoje firma už má svůj vstup. Navýšení přidá další propagační podporu: vyšší potvrzený součet znamená vyšší sponzorovanou pozici. Jde o komerční viditelnost – ne o hodnocení kvality, ocenění ani oficiální výsledek Games nebo Trophy, a ty si koupit nelze.
topupCurrent: Aktuální potvrzená podpora
topupCurrentRank: Aktuální pozice na testovacím žebříčku
topupMinimum: Minimální navýšení
topupAmountLabel: Vlastní částka v eurech
topupAmountHint: Alespoň minimum. Počítají se jen potvrzené platby a vrácení peněz nebo prohraný spor odebere jen podporu z dané platby.
topupPresetsLabel: Vyber částku
topupSuggested: Doporučeno
topupDisputeOpen: U jedné z plateb této firmy probíhá spor, takže nelze zahájit žádné navýšení, dokud se nerozhodne. Nic se nestrhlo.
topupPreviewTitle: Předběžný účinek tohoto navýšení
topupProvisional: Předběžné: vypočteno teď z potvrzené podpory ostatních firem. Tvoje pozice se určí až po potvrzení platby a podpora ostatních firem se do té doby může změnit.
topupProposed: Navrhované navýšení
topupAfter: Podpora po potvrzení
topupRankNow: Pozice nyní
topupRankAfter: Pozice po potvrzení
topupNotListed: Na žebříčku není uvedena: tato firma teď nesplňuje podmínky pro pozici, proto se žádná nezobrazuje.
topupNoPosition: zatím žádná
topupPreviewWorking: Počítám předběžný účinek…
topupPreviewUnavailable: Předběžný účinek se teď nepodařilo spočítat. Platit můžeš i tak; nic z toho částku nemění.
topupNoEntry: Navýšení je dostupné po potvrzení vstupní platby této firmy. Zatím není k čemu podporu přidat.
topupDisabled: Navýšení jsou pro tuto kampaň vypnutá.
topupClosed: Kampaň je uzavřená, takže teď nelze zaplatit žádné navýšení.
topupPricingMissing: Není k dispozici žádná cenová konfigurace, takže teď nelze zaplatit žádné navýšení.
topupUnavailable: Podmínky navýšení se právě teď nepodařilo načíst. Za chvíli stránku načti znovu.
topupSettling: Pokladna navýšení této firmy skončila bez potvrzené platby. Pokud byla zaplacena, potvrzení od poskytovatele je ještě na cestě a podpora se tady objeví, jakmile dorazí; jinak lze nové navýšení zahájit po
topupResume: Navýšení této firmy je už otevřené a drží své podmínky do
topupResumeCta: Pokračovat v tomto navýšení
topupPay: Pokračovat k zabezpečené platbě navýšení
topupProcessing: Děkujeme. Poskytovatel plateb zatím navýšení nepotvrdil – návrat na tuto stránku potvrzením není a žádná pozice se nemění, dokud potvrzení nepřijde. Jde o testovací platbu: zaznamená se jen pro test a na veřejném žebříčku se nikdy neobjeví.
topupCancelled: Pokladna navýšení byla zavřena bez zaplacení, takže se nic nestrhlo. Zůstává otevřená do času níže; pokračováním ji využiješ.
topupViewerOnly: Tvoje role u této firmy je Prohlížející, která je jen pro čtení: podporu může navýšit jen Vlastník nebo Správce.
topupErrorBelowMinimum: Částka je pod minimálním navýšením.
topupErrorNoEntry: Tato firma nemá potvrzený vstup, ke kterému by šlo podporu přidat.
topupErrorDisabled: Navýšení jsou pro tuto kampaň vypnutá. Nic se nestrhlo.
topupErrorQuoteChanged: Během rozhodování se podmínky navýšení změnily. Zkontroluj je a pokračuj.
topupErrorPendingDiffers: Pro tuto firmu je už otevřené navýšení na jinou částku, takže se nic nového nezačalo a nic se nestrhlo. Částka níže patří tomuto otevřenému navýšení; pokračuj v něm, nebo počkej, až vyprší, a zahaj jinou částku.
topupErrorTooMany: Tato firma dnes zahájila tři pokusy o platbu (vstup a navýšení dohromady), které neskončily potvrzenou platbou. Nic se nestrhlo; nový pokus lze zahájit zítra. Úspěšné platby se do tohoto limitu nepočítají.
topupErrorDisputeOpen: U jedné z plateb této firmy probíhá spor, takže nelze zahájit žádné navýšení, dokud se nerozhodne. Nic se nestrhlo.
topupDailyCap: Tato firma dosáhla denního limitu navýšení: počítají se do něj navýšení, která jsou v kterýchkoli 24 hodinách zaplacená nebo ještě otevřená či se potvrzují. Limit chrání před testováním karet. Nic se nestrhlo. Nové navýšení lze zahájit, jakmile je předchozí starší než 24 hodin, nebo požádej podporu o dočasnou výjimku.
topupErrorDailyCap: Tato firma dosáhla denního limitu navýšení (zaplacená, otevřená nebo potvrzovaná navýšení za posledních 24 hodin), který chrání před testováním karet. Nic se nestrhlo. Nové navýšení lze zahájit, jakmile je předchozí starší než 24 hodin, nebo požádej podporu o dočasnou výjimku.
topupLeftOne: Dnes zbývá 1 navýšení
topupLeftMany: Dnes zbývá navýšení: {n}
topupLeftNone: Dnes už žádné navýšení nezbývá
signUpUnavailable: Registrace je dočasně nedostupná. Zkus to prosím později.
verificationMailDeferred: Účet se vytvořil, ale potvrzovací e-mail se teď nepodařilo odeslat. Přihlas se a v účtu si nech poslat nové potvrzení.
`);
