import { parseCatalog } from "./parse.ts";
export const it=parseCatalog("it",`
language: Lingua
rankings: Classifica
countries: Paesi
sectors: Settori
entry: Aziende fondatrici
chapter: IL CAPITOLO FONDATORE
titleA: Il tuo posto sulla
titleB: scena mondiale.
hero: Il mondo ti noterà. La domanda è se prima dei tuoi concorrenti. Prima una classifica per supporto pagato, poi competizioni in cui decide l’abilità.
discover: Voglio farmi vedere
preparing: Presto al via. Le grandi cose richiedono un attimo.
ambition: POCHI NOMI. UN PODIO.
explore: Guarda il podio
board: Classifica sponsorizzata dei fondatori
boardDesc: Visibilità globale ordinata per sostegno promozionale ammissibile confermato.
all: Tutte le aziende
empty: Il podio è vuoto. Per ora.
emptyDesc: Appena le prime aziende saranno approvate e avranno pagato, le vedrai qui. Non inventiamo nessuno, né alcun ordine.
unavailable: Momentaneamente non disponibile
retry: Riprova tra poco.
sponsored: SPONSORIZZATO / COMMERCIALE
disclosure: La posizione riflette il sostegno promozionale pagato ammissibile confermato, non la qualità aziendale. Più sostegno significa una posizione superiore. A parità, conta la prima conferma del totale attuale, poi l’ID aziendale. Rimborsi e storni eliminano il sostegno non ammissibile. Pagare non compra risultati Games né il trofeo annuale.
next: IL PROSSIMO CAPITOLO · IN SVILUPPO
gamesTitle: Intelligenza. Strategia. Abilità.
gamesDesc: Origin Games riunirà aziende verificate in sfide competitive. I giochi sono in sviluppo; nessuna partita o risultato è attivo. Giocare e sfidare altre aziende richiederà registrazione e appartenenza aziendale verificata.
gamesRule: Qui i soldi non aiutano più. Il supporto pre-stagione compra visibilità, non un risultato Games né il trofeo annuale.
joinTitle: Qualcuno sarà il primo. Perché non tu?
joinDesc: Le aziende fondatrici avviano Origin Trophy e sono le prime a prendere posto nella classifica sponsorizzata. Sei qui in tempo. Capita di rado.
step1: Verifica la tua azienda
step1Desc: Verifica e-mail di lavoro, dati aziendali e autorizzazione a rappresentare l’azienda.
step2: Scegli il tuo sostegno
step2Desc: Controlla importo minimo, condizioni ed effetto dei contributi aggiuntivi prima di pagare.
step3: Entra nella classifica sponsorizzata
step3Desc: Le aziende approvate appaiono dopo la conferma di un pagamento ammissibile.
closed: Le iscrizioni non sono ancora aperte
closedDesc: Registrazione sicura e pagamenti sono in preparazione. Questo sito non incassa pagamenti.
prices: Minimi previsti: 25 EUR per le prime 10 aziende paganti, 50 EUR per le aziende 11–100, poi 100 EUR. Founding Ten riconosce l’ordine d’ingresso, non il rango, senza credito in classifica o vantaggi Games. Ulteriore sostegno ammissibile può migliorare la posizione. Condizioni finali e versione tariffaria saranno mostrate prima del pagamento.
terms: Condizioni di partecipazione
privacy: Privacy
commercial: Informativa commerciale
preseason: Regole pre-stagionali
refunds: Rimborsi
verification: Verifica aziendale
draft: BOZZA PRE-LANCIO · SOGGETTA A REVISIONE
draftDesc: Questa pagina descrive il prodotto previsto. Le condizioni definitive revisionate saranno pubblicate prima di aprire iscrizioni e pagamenti.
termsText: Identità dell’operatore, contatti, condizioni contrattuali e procedure per le controversie saranno pubblicati prima della partecipazione a pagamento. La pre-stagione offre visibilità promozionale dichiarata; Games e trofeo competitivo annuale sono separati.
privacyText: Sono in preparazione titolare, fornitori, finalità, conservazione e contatti privacy. Questa versione non accetta domande né pagamenti. L’hosting può trattare dati tecnici delle richieste. La lingua scelta viene salvata in un cookie di preferenza; l’informativa finale descriverà questi processi.
adsText: La pubblicità è separata dal sostegno alla classifica. Un acquisto pubblicitario non dà credito salvo che l’offerta indichi espressamente una componente separata di sostegno ammissibile.
eligibilityText: L’ingresso a pagamento richiede e-mail professionale verificata, esame aziendale e autorizzazione del rappresentante. Categorie ammissibili e date della campagna saranno pubblicate prima dei pagamenti.
refundsText: Questa versione non incassa pagamenti. Condizioni di rimborso, cancellazione, fatturazione e imposte saranno pubblicate prima dei pagamenti. Rimborsi e storni confermati rimuovono il sostegno non ammissibile corrispondente; lo storico di controllo viene conservato.
verificationText: Controllo della casella, legame con il dominio, dati dell’entità e autorizzazione del rappresentante sono verifiche distinte. Una casella verificata da sola non prova autorità aziendale. Un profilo verificato indica controllo della piattaforma completato, non una valutazione indipendente di qualità, solvibilità o prestazioni competitive.
position: Posizione sponsorizzata
company: Azienda
support: Sostegno ammissibile
companyCount: Aziende
clear: Rimuovi filtri
filtered: Vista filtrata · Le posizioni mantengono il rango mondiale
back: Indietro
download: Scarica la scheda di visibilità sponsorizzata
verified: Azienda verificata
countriesDesc: Esplora la visibilità sponsorizzata confermata per paese.
sectorsDesc: Esplora la visibilità sponsorizzata confermata per settore.
install: Aggiungi alla schermata Home
installDesc: Porta Origin Trophy sul tuo telefono.
ios: In Safari apri Condividi, poi scegli Aggiungi alla schermata Home.
installed: Origin Trophy viene aggiunto al dispositivo.
installLater: Puoi aggiungere Origin Trophy dal menu del browser.
skip: Salta introduzione
replay: Ripeti introduzione
chooseTitle: Qual è il tuo posto?
chooseBusiness: Un’azienda
chooseBusinessDesc: Un marchio che vuole essere visto
choosePerson: Una persona
choosePersonDesc: Qualcuno che vuole essere visto
chooseLater: Do solo un’occhiata
peopleNav: Persone
peopleHero: Quasi tutti si limitano a guardare. Tu no. Una classifica di persone in base al supporto pagato, separata dalle aziende.
peopleBoard: Classifica sponsorizzata delle persone
peopleEmpty: Il primo posto è libero. Sorprendentemente.
peopleEmptyDesc: Le persone hanno una classifica propria, mai mescolata con le aziende. Non c’è ancora nessuno e non mostriamo profili di esempio.
peopleOpening: I profili delle persone apriranno presto. Puoi già creare il tuo account. Vedrai.
peopleCta: Crea un account
peopleDisclosure: La posizione riflette il sostegno promozionale pagato ammissibile confermato, non il valore, il talento o la popolarità di una persona. Più sostegno significa una posizione superiore. A parità, conta la prima conferma del totale attuale, poi l’ID del profilo. Rimborsi e storni eliminano il sostegno non ammissibile. Pagare non compra risultati Games né il trofeo annuale.
disclosureLead: Sì, qui puoi comprare una posizione. Il talento no.
visionImagine: Immagina.
visionFree: Il primo posto mondiale è ancora libero.
visionTaken: Il primo posto mondiale è occupato. Per quanto?
visionWin: Numero uno. Ora tienitelo.
visionYou: TU
visionContinue: Continua sul sito
visionPeople: Persone sulla Terra
visionOne: Solo uno sarà il primo.
previewPrompt: Prova: scrivi il nome della tua azienda.
previewPlaceholder: Nome dell’azienda
previewNote: Solo un’anteprima sul tuo schermo. Non salviamo né pubblichiamo nulla.
previewTag: ANTEPRIMA
foundingOpen: Posti Founding Ten liberi
waitlistTitle: Una sola email quando Founding Ten apre.
waitlistDesc: I pagamenti aprono come evento di lancio, dopo l’annuncio. Lascia la tua email e ti scriveremo quando accadrà. Iscriversi alla lista non costa nulla e non riserva nulla.
waitlistEmail: Email
waitlistKind: Sono
waitlistKindCompany: Un’azienda
waitlistKindPerson: Una persona
waitlistCompany: Nome dell’azienda (facoltativo)
waitlistConsent: Inviatemi un’email quando Founding Ten apre.
waitlistSubmit: Iscriviti alla lista d’attesa
waitlistSending: Invio…
waitlistThanks: Grazie. Invieremo un link di conferma a questo indirizzo. Sarai nella lista quando lo confermerai.
waitlistInvalidEmail: Inserisci un indirizzo email valido.
waitlistConsentNeeded: Seleziona la casella se vuoi che ti scriviamo.
waitlistFailed: Qualcosa è andato storto e non è stato salvato nulla. Riprova.
waitlistBusy: Troppi tentativi. Attendi un po’ e riprova.
waitlistNote: Usiamo il tuo indirizzo solo per scriverti dell’apertura di Founding Ten, e ogni messaggio contiene un link per annullare l’iscrizione.
waitlistConfirmTitle: Conferma la tua email
waitlistConfirmCta: Conferma la mia email
waitlistConfirmed: Confermato. Ti scriveremo quando Founding Ten apre.
waitlistConfirmFailed: Questo link non è valido, è scaduto o è già stato usato.
waitlistUnsubscribeTitle: Annulla l’iscrizione
waitlistUnsubscribeCta: Annulla l’iscrizione
waitlistUnsubscribed: Iscrizione annullata. Non ti scriveremo più su Founding Ten.
waitlistUnsubscribeFailed: Questo link di annullamento non è valido.
waitlistUnsubscribeLink: Hai cambiato idea? Annulla l’iscrizione
waitlistPolicy: Lista d’attesa: se chiedi di ricevere una email all’apertura di Founding Ten, conserviamo il tuo indirizzo email, se sei un’azienda o una persona, un nome d’azienda facoltativo, la tua lingua e quando e con quale testo hai dato il consenso. Inviamo una email di conferma e, dopo la conferma, ti scriveremo dell’apertura. Ogni messaggio contiene un link per annullare l’iscrizione. L’annullamento interrompe ulteriori email e conserviamo traccia che sia avvenuto. L’informativa definitiva indicherà i tempi di conservazione.
`);
