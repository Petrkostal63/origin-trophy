import { parseFlows } from "./parse.ts";
export const flowsIt=parseFlows("it",`
signIn: Accedi
signUp: Crea account
signOut: Esci
account: Account
register: Registrazione
email: E-mail
password: Password
signInTitle: Accedi a Origin Trophy
signInIntro: Usa l’e-mail e la password della tua registrazione.
signUpTitle: Crea il tuo account Origin Trophy
signUpIntro: La tua e-mail di accesso può essere un indirizzo personale. L’e-mail di lavoro dell’azienda, che è un’altra, la confermerai più avanti, durante la candidatura aziendale.
passwordHint: Almeno 12 caratteri. La lunghezza conta più dei simboli.
submitting: Elaborazione in corso…
retry: Riprova
signInCta: Accedi
signUpCta: Crea account
haveAccount: Hai già un account?
noAccount: Non hai ancora un account?
signUpAccepted: Controlla la posta in arrivo. Se questo indirizzo non è ancora registrato, una conferma è in arrivo.
signUpNeutral: Rispondiamo allo stesso modo, che l’indirizzo sia già registrato o no, così questa pagina non può servire a scoprire chi ha un account.
signedOut: Disconnessione completata.
invalidCredentials: Questa combinazione di e-mail e password non è stata accettata.
secondFactor: Codice di verifica
secondFactorHint: Il codice a sei cifre della tua app di autenticazione.
secondFactorWanted: Inserisci il codice di verifica della tua app di autenticazione.
emailRequired: Inserisci l’indirizzo e-mail del tuo account.
passwordRequired: Inserisci la tua password.
passwordTooShort: La password deve contenere almeno 12 caratteri.
credentialsRejected: Questa e-mail o password non è stata accettata. Usa un indirizzo e-mail valido e una password di almeno 12 caratteri.
genericFailure: Qualcosa è andato storto. Non è stato salvato nulla.
rateLimited: Troppi tentativi. Attendi un momento e riprova.
offline: Impossibile raggiungere il server. Controlla la connessione e riprova.
verifyEmailTitle: Conferma la tua e-mail
verifyEmailIntro: Apri il link di conferma che ti abbiamo inviato. Puoi anche incollare qui il codice di quel messaggio.
verifyEmailCta: Conferma e-mail
verifyEmailDone: L’e-mail del tuo account è confermata.
verifyEmailFailed: Questo link di conferma non è valido, è scaduto o è già stato usato.
verifyEmailResend: Invia una nuova conferma
verifyEmailPending: L’e-mail del tuo account non è ancora confermata.
verifyEmailVerified: E-mail dell’account confermata
tokenLabel: Codice di conferma
forgotPassword: Hai dimenticato la password?
forgotTitle: Reimposta la password
forgotIntro: Inserisci l’e-mail della tua registrazione. Se appartiene a un account, ti inviamo un link per scegliere una nuova password. Il link funziona una sola volta e scade dopo un’ora.
forgotCta: Invia il link di reimpostazione
resetRequested: Se questo indirizzo appartiene a un account, un link di reimpostazione è in arrivo. Controlla la posta in arrivo e, se non c’è, la cartella dello spam.
resetTitle: Scegli una nuova password
resetIntro: Scegli una nuova password per il tuo account. Quando cambia, tutte le sessioni attive vengono chiuse.
resetCodeLabel: Codice di reimpostazione
newPassword: Nuova password
resetCta: Salva la nuova password
resetDone: La password è stata cambiata e tutte le sessioni sono state chiuse. Accedi con la nuova password.
resetInvalid: Questo link non funziona più: è già stato usato, è scaduto oppure è stato sostituito da uno più recente. Richiedine uno nuovo.
resetRequestAgain: Richiedi un nuovo link
mailDeferred: L’invio delle e-mail non è ancora attivo, quindi al momento non è possibile inviare messaggi. È un lavoro in programma, non un errore da parte tua.
accountTitle: Il tuo account
accountEmail: E-mail dell’account
accountWorkEmail: E-mail di lavoro dell’azienda
accountNotVerified: Non confermata
accountVerified: Confermata
joinTitleNew: Partecipa a Origin Trophy
joinIntroNew: Due mondi di partecipanti, classificati separatamente e mai mescolati.
joinBusiness: Aziende
joinBusinessDesc: Società, marchi e organizzazioni. Questa è la strada aperta adesso.
joinBusinessCta: Avvia una candidatura aziendale
joinBusinessResume: Riprendi la candidatura aziendale
joinPeople: Persone
joinPeopleDesc: Privati, creator, atleti e personaggi pubblici. In arrivo: l’ingresso delle persone non è aperto e qui non si può ancora avviare nulla.
joinPeopleBadge: In arrivo
joinSignInFirst: Accedi per avviare una candidatura aziendale.
joinVerifyFirst: Conferma l’e-mail del tuo account prima di avviare una candidatura aziendale.
joinBusinessChanges: Completa le modifiche richieste dal team di verifica
joinBusinessView: Visualizza la candidatura aziendale inviata
joinChangesNote: Il team di verifica ha chiesto modifiche prima che questa candidatura possa proseguire.
joinSubmittedNote: Questa candidatura è stata inviata. Aprila per vederne lo stato attuale.
applicationTitle: Candidatura aziendale
applicationIntro: Salvata man mano. Puoi chiudere questa pagina e tornarci più tardi.
legalName: Ragione sociale dell’azienda
legalNameHint: Esattamente come registrata.
registrationNumber: Numero di registrazione dell’azienda
registrationNumberHint: L’identificativo con cui l’azienda è registrata, esattamente come compare nel registro.
displayName: Nome pubblico visualizzato
displayNameHint: Come l’azienda appare in classifica.
domain: Dominio ufficiale dell’azienda
domainHint: Solo il dominio, per esempio example.com. Se incolli un indirizzo completo, togliamo noi https://, www. e il percorso.
workEmail: E-mail di lavoro su quel dominio
workEmailHint: Deve essere una casella del dominio indicato sopra. È separata dalla tua e-mail di accesso.
country: Paese principale
countryHint: Codice paese di due lettere, per esempio CZ.
sector: Settore
website: Sito web
websiteHint: L’indirizzo completo, per esempio https://www.example.com. Se ometti https://, lo aggiungiamo noi.
summary: Breve descrizione pubblica
summaryHint: Facoltativa. Mostrata nel profilo pubblico dopo l’approvazione.
attestation: Ho l’autorità per rappresentare questa azienda e i dati sopra riportati sono esatti.
attestationRecorded: Dichiarazione del rappresentante registrata
attestationNeedsDetails: Compila i dati obbligatori dell’azienda prima di confermare.
attestationWithdrawn: Hai modificato dati coperti dalla dichiarazione, quindi è stata ritirata. Confermala di nuovo.
saveDraft: Salva bozza
saved: Bozza salvata
savedAt: Ultimo salvataggio
resumed: Hai ripreso la candidatura salvata.
conflict: Questa candidatura è stata modificata altrove. Ricarica per ottenere l’ultima versione prima di salvare di nuovo.
reload: Ricarica
missing: Ancora necessario:
fieldInvalid: Controlla questo campo.
claimTitle: Conferma l’e-mail di lavoro dell’azienda
claimIntro: Lo status aziendale deriva dalla prova di poter leggere una casella sul dominio dell’azienda. La tua e-mail di accesso non basta, e confermarla non conferma l’azienda.
claimSend: Invia la conferma all’e-mail di lavoro
claimSent: Conferma messa in coda per l’e-mail di lavoro.
claimPending: Conferma in attesa
claimVerified: E-mail di lavoro confermata
claimUnverified: Non ancora confermata
claimManual: Verifica manuale richiesta
claimNeedsEmail: Inserisci prima il dominio dell’azienda e un’e-mail di lavoro su quel dominio.
claimVerifyTitle: Conferma l’e-mail di lavoro dell’azienda
claimVerifyCta: Conferma e-mail di lavoro
claimVerifyDone: L’e-mail di lavoro dell’azienda è confermata.
claimVerifyFailed: Questo link di conferma non è valido, è scaduto o è già stato usato. Richiedine uno nuovo dalla candidatura.
manualTitle: Non puoi usare il percorso automatico?
manualIntro: Alcune aziende non possono ricevere una conferma sul dominio indicato: una casella condivisa che nessuno legge, un dominio che non accetta posta esterna, personale su un altro dominio. Descrivi la situazione e il team di verifica la esaminerà. È una richiesta, non un’approvazione, e da sola non concede nulla.
manualReason: Perché la conferma automatica non può funzionare
manualCta: Richiedi la verifica manuale
manualDone: Verifica manuale richiesta. Il team di verifica ti risponderà.
manualTooShort: Descrivi la situazione in almeno 20 caratteri.
submitTitle: Invia per la verifica
termsTitle: Condizioni di partecipazione delle aziende
termsLead: Per inviare una candidatura occorre accettare le condizioni di partecipazione delle aziende in vigore. Questa accettazione è separata dalla dichiarazione del rappresentante e da qualsiasi conferma sul logo.
termsReadLink: Leggi le condizioni di partecipazione delle aziende (si apre in una nuova scheda)
termsVersionLabel: Versione
termsRequired: Leggi e accetta le condizioni di partecipazione delle aziende prima dell’invio.
submitNeedsTerms: Accetta le condizioni di partecipazione delle aziende prima dell’invio.
submitTermsStale: Le condizioni di partecipazione delle aziende sono cambiate mentre questa pagina era aperta. Ricarica la pagina, leggi la versione attuale e accettala prima dell’invio.
submitIntro: L’invio manda questa candidatura al team di verifica. Crea la scheda dell’azienda, ti rende suo proprietario e registra l’e-mail di lavoro confermata come tua prova per questa azienda.
submitCta: Invia candidatura
submitDone: Candidatura inviata. Il team di verifica la esaminerà.
submitBlocked: Completa la candidatura e conferma l’e-mail di lavoro prima dell’invio.
submitIncomplete: Mancano ancora alcuni dati obbligatori.
submitNeedsAttestation: Conferma la dichiarazione del rappresentante prima dell’invio.
submitNeedsWorkEmail: Conferma l’e-mail di lavoro dell’azienda prima dell’invio.
submitDomainTaken: Un’altra azienda è già registrata su questo dominio. Contatta il supporto se è la tua.
submitNameTaken: Questo nome pubblico è già in uso. Scegline un altro.
changesTitle: Il team di verifica ha chiesto modifiche
changesLead: Il team di verifica ha esaminato questa candidatura e ha chiesto modifiche prima che possa proseguire.
changesNotesLabel: Cosa ha chiesto il team di verifica
changesWhatNow: Correggi i dati qui sotto e rinvia la candidatura per la verifica. Finché è aperta, non viene pubblicato nulla.
changesLockedFields: Il dominio dell’azienda e l’e-mail di lavoro confermata sono fissi una volta creata la scheda dell’azienda, quindi sono mostrati qui sotto ma non si possono modificare. Correggi tutto il resto e rinvia.
fieldLocked: Fisso dopo l’invio: non modificabile.
claimLocked: Il dominio dell’azienda e l’e-mail di lavoro non si possono cambiare dopo l’invio della candidatura.
resubmitCta: Rinvia per la verifica
resubmitDone: Rinviata per la verifica.
submittedTitle: Inviata per la verifica
submittedLead: Questa candidatura è stata inviata e attende di essere esaminata.
submittedIntro: Questa candidatura è stata inviata e non può più essere modificata qui. Il team di verifica decide cosa succede dopo. Se chiede modifiche, questa pagina si riapre con esattamente ciò che è stato richiesto, e potrai correggere e rinviare.
submittedCompany: Scheda dell’azienda
alreadySubmitted: Questa candidatura è già stata inviata, quindi non può più essere modificata qui.
brandTitle: Logo dell’azienda
brandIntro: Carica il logo che la classifica deve mostrare. Il team di verifica lo controlla prima che compaia in qualsiasi spazio pubblico, e nulla viene mostrato pubblicamente finché non lo approva.
brandNotYetTitle: Logo dell’azienda
brandNotYet: Il logo appartiene alla scheda dell’azienda, quindi questa sezione si apre dopo l’invio della candidatura.
brandNone: Nessun logo inviato finora.
brandStatePending: In attesa di verifica
brandStateApproved: Approvato
brandStateRejected: Non accettato
brandStateSuperseded: Sostituito
brandPendingNote: Questo logo è in attesa del team di verifica. Finché attende, non viene mostrato pubblicamente.
brandApprovedNote: Questo logo è approvato e può essere mostrato negli spazi pubblici di Origin Trophy.
brandRejectedNote: Il team di verifica non ha accettato questo logo. Leggi cosa ha scritto, poi carica un sostituto.
brandRejectedLabel: Cosa ha scritto il team di verifica
brandLivePrefix: Attualmente pubblicato:
brandReplacingNote: Il tuo logo pubblicato resta online mentre questo sostituto viene verificato.
brandChoose: Scegli un file immagine
brandLimits: PNG, JPEG o WebP. Fino a 256 KB, tra 64 e 4096 pixel per lato.
brandSelected: Selezionato:
brandPermissionLabel: La tua conferma
brandPermissionRequired: Conferma la dichiarazione prima di caricare.
brandSubmitCta: Invia il logo per la verifica
brandReplaceCta: Sostituisci e invia per la verifica
brandSubmitted: Logo inviato. Il team di verifica lo esaminerà.
brandPreviewAlt: Il logo inviato per questa azienda
brandNoFile: Scegli prima un file immagine.
brandTooLarge: Questo file supera 256 KB. Esporta una versione più piccola e riprova.
brandUnsupported: Questo file non è un’immagine PNG, JPEG o WebP. I file SVG non sono accettati.
brandMalformed: Non è stato possibile leggere questo file come immagine.
brandTooSmall: Questa immagine è più piccola di 64 pixel su un lato.
brandTooManyPixels: Questa immagine è più grande di 4096 pixel su un lato.
brandStale: Questa pagina non è aggiornata. Ricaricala e rileggi la dichiarazione prima di caricare.
brandConflict: Il logo di questa azienda è cambiato altrove. Ricarica prima di caricare di nuovo.
brandStorageDown: L’archivio dei loghi al momento non è disponibile. Non è stato salvato nulla; riprova tra poco.
paymentTitle: Fase di pagamento
paymentJoinNote: Un’azienda approvata paga nella pagina della propria candidatura. I pagamenti sono in modalità di prova finché non saranno pubblicate le condizioni di pagamento definitive: non viene ancora addebitato denaro reale.
paymentNotYet: La fase di pagamento appartiene alla scheda dell’azienda, quindi si apre dopo l’invio della candidatura e l’approvazione da parte del team di verifica.
paymentStateUnavailable: Non disponibile
paymentUnavailable: Al momento non è stato possibile leggere la fase di pagamento di questa azienda. Perciò questa pagina non può dire se sia aperta, cosa servirebbe ancora o cosa potrebbe farne il tuo ruolo. Non è stato modificato, ordinato né addebitato nulla. Ricarica la pagina; se continua a fallire, contatta il supporto.
paymentStateLocked: Bloccata
paymentStateUnlocked: Sbloccata
paymentLockedIntro: È qui che avverrà il pagamento d’ingresso dell’azienda, una volta che il team di verifica avrà approvato la candidatura. Non è ancora aperto.
paymentUnlockedIntro: Il team di verifica ha approvato questa azienda, quindi la fase di pagamento è sbloccata per lei.
paymentLockedWhy: Cosa serve ancora
paymentBlockerApplicationMissing: Questa azienda non ha una scheda di candidatura. Contatta il supporto.
paymentBlockerNotAccepted: Il team di verifica non ha ancora approvato questa candidatura.
paymentBlockerCompanyNotVerified: Questa azienda non è in stato verificato.
paymentBlockerParticipantMissing: Questa azienda non ha una scheda partecipante. Contatta il supporto.
paymentBlockerNotBusiness: La scheda partecipante di questa azienda non è quella di un partecipante azienda.
paymentBlockerParticipantNotActive: La scheda partecipante di questa azienda non è attiva e verificata.
paymentBlockerUnknown: Il server non ha sbloccato la fase di pagamento per questa azienda.
paymentGapsTitle: Che cosa è ancora limitato da parte nostra
paymentNoAmount: Il prezzo d’ingresso viene mostrato qui quando la fase è aperta per questa azienda.
paymentRoleReadOnly: Il tuo ruolo in questa azienda è Lettore, di sola lettura: solo un Proprietario o un Amministratore può pagare per questa azienda.
paymentRoleMayPayLocked: Il tuo ruolo in questa azienda è Proprietario o Amministratore, il ruolo che un pagamento richiede. Da solo non sblocca nulla: la fase resta chiusa per questa azienda finché il team di verifica non la approva.
paymentRoleMayPayUnlocked: Il tuo ruolo in questa azienda è Proprietario o Amministratore, quindi puoi pagare per questa azienda.
paymentNothingCreated: Non viene addebitato nulla finché non confermi il pagamento sulla pagina del fornitore di pagamenti, e il tuo posto compare solo dopo la conferma del fornitore.
unauthorized: Per farlo devi prima accedere.
emailUnverifiedGate: Conferma prima l’e-mail del tuo account.
stateDraft: Non inviata
stateSubmitted: In attesa di verifica
stateUnderReview: In verifica
stateChangesRequested: Modifiche richieste
stateAccepted: Accettata
stateRejected: Non accettata
fieldInvalidDomain: Inserisci solo il dominio dell’azienda, per esempio example.com.
fieldInvalidWebsite: Inserisci un indirizzo web completo, per esempio https://www.example.com.
claimAlreadyVerified: L’e-mail di lavoro su questo dominio è già confermata. Non serve confermarla di nuovo.
claimVerifiedField: Confermato. Se lo modifichi, l’e-mail di lavoro dovrà essere confermata di nuovo.
claimEditedReverify: Il dominio dell’azienda o l’e-mail di lavoro è cambiato dopo la conferma. Salva la bozza e conferma di nuovo l’e-mail di lavoro prima dell’invio.
claimEditedSaveFirst: Salva prima la bozza. La conferma viene inviata all’e-mail di lavoro salvata.
submitNeedsReverify: Il dominio dell’azienda o l’e-mail di lavoro è cambiato dopo la conferma. Conferma di nuovo l’e-mail di lavoro prima dell’invio.
paymentGapLive: I pagamenti sono in modalità di prova: non viene ancora addebitato denaro reale. I pagamenti reali si apriranno quando le condizioni di pagamento definitive saranno pubblicate e attivate.
paymentGapProvider: Il fornitore di pagamenti non è ancora collegato a questo sito, quindi non è possibile aprire un pagamento.
paymentGapTermsDraft: Le condizioni di pagamento sono una bozza in revisione legale. Un’azienda le accetta per un pagamento di prova; le condizioni definitive saranno mostrate e accettate di nuovo prima di qualsiasi pagamento reale.
checkoutQuoteUnavailable: Non è stato possibile leggere il prezzo in questo momento, quindi il pagamento non può aprirsi. Ricarica la pagina tra poco.
checkoutSettling: Un pagamento per questa azienda si è concluso senza un pagamento confermato. Se è stato pagato, la conferma del fornitore è ancora in arrivo e l’ingresso comparirà qui appena arriva; altrimenti un nuovo pagamento potrà iniziare dopo le
checkoutTitle: Il tuo ingresso
checkoutTierFoundingTen: Founding Ten
checkoutTierEarlyFounders: Early Founders
checkoutTierStandard: Standard
checkoutMinimum: Minimo per il tuo livello
checkoutFoundingOpen: Posti Founding Ten non ancora presi da un pagamento confermato
checkoutAmountLabel: Importo in euro
checkoutAmountHint: Almeno il minimo. L’intero importo conta come sostegno: un totale confermato più alto dà una posizione sponsorizzata più alta. Non è un premio né una valutazione di qualità.
checkoutTermsTitle: Condizioni di pagamento (bozza in revisione legale)
checkoutMethods: Carta, Apple Pay o Google Pay, sulla pagina sicura di Stripe. Modalità di prova: non viene addebitato denaro reale.
checkoutPay: Continua al pagamento sicuro
checkoutResume: Un pagamento per questa azienda è già aperto e mantiene il suo prezzo fino alle
checkoutResumeCta: Continua quel pagamento
checkoutWorking: Apertura della pagina di pagamento sicura…
checkoutProcessing: Grazie. Il fornitore di pagamenti non ha ancora confermato il pagamento: tornare a questa pagina non è una conferma. Questo è un pagamento di prova: una volta confermato viene registrato solo per prova e non compare mai nella classifica pubblica.
checkoutCancelled: Il pagamento è stato chiuso senza pagare, quindi non è stato addebitato nulla. Il posto di questa azienda resta riservato fino all’ora indicata sotto; continua il pagamento per usarlo.
checkoutEntered: Il pagamento d’ingresso di questa azienda è confermato.
checkoutClosed: La campagna è chiusa, quindi ora non si può pagare nessun ingresso.
checkoutPricingMissing: Non è ancora configurato alcun prezzo, quindi ora non si può pagare nessun ingresso.
checkoutErrorAmount: Inserisci un importo in euro, per esempio 25 o 25.50.
checkoutErrorBelowMinimum: L’importo è inferiore al minimo per il tuo livello.
checkoutErrorTooLarge: L’importo supera ciò che un singolo pagamento può contenere.
checkoutErrorTerms: Accetta le condizioni di pagamento per continuare.
checkoutErrorStale: Le condizioni di pagamento sono cambiate. Ricarica la pagina, rileggile e accetta la versione attuale.
checkoutErrorQuoteChanged: L’ultimo posto al prezzo precedente è stato preso mentre decidevi, quindi il minimo è cambiato. Controlla il nuovo minimo e continua.
checkoutErrorProvider: Il fornitore di pagamenti non ha risposto. Non è stato addebitato nulla; riprova tra poco.
checkoutErrorUnavailable: I pagamenti non possono aprirsi su questo sito in questo momento. Non è stato addebitato nulla.
checkoutErrorForbidden: Solo un Proprietario o un Amministratore di questa azienda approvata può pagare per essa.
checkoutErrorEntered: Il pagamento d’ingresso di questa azienda è già confermato.
checkoutErrorGeneric: Qualcosa è andato storto. Non è stato addebitato nulla.
checkoutErrorRateLimited: Troppi tentativi in poco tempo. Non è stato addebitato nulla; attendi qualche minuto e riprova.
checkoutErrorTooMany: Oggi questa azienda ha avviato tre tentativi di pagamento che non si sono conclusi con un pagamento confermato. Non è stato addebitato nulla; domani ne potrà iniziare uno nuovo. I pagamenti riusciti non contano per questo limite.
checkoutReentry: Un pagamento di questa azienda è stato annullato da una contestazione bancaria decisa a suo sfavore, quindi un nuovo pagamento richiede prima la nostra approvazione. Un operatore la concede a mano; non è stato addebitato nulla e nulla è riservato per questa azienda.
checkoutErrorReentry: Un nuovo pagamento non può iniziare finché non approviamo il rientro di questa azienda dopo la contestazione bancaria. Non è stato addebitato nulla.
checkoutErrorSettling: Un pagamento per questa azienda potrebbe essere ancora in conferma. Non è stato avviato nulla di nuovo; ricarica la pagina tra un po’.
topupTitle: Aggiungi sostegno
topupIntro: La tua azienda ha già il suo ingresso. Un’integrazione aggiunge altro sostegno promozionale: un totale confermato più alto dà una posizione sponsorizzata più alta. È visibilità commerciale, non una valutazione di qualità, un premio o un risultato ufficiale dei Games o del Trophy, e nessuno di questi si può comprare.
topupCurrent: Sostegno confermato attuale
topupCurrentRank: Posizione attuale nella classifica di prova
topupMinimum: Integrazione minima
topupAmountLabel: Importo personalizzato in euro
topupAmountHint: Almeno il minimo. Contano solo i pagamenti confermati, e un rimborso o una contestazione persa toglie solo il sostegno di quel pagamento.
topupPresetsLabel: Scegli un importo
topupSuggested: Consigliato
topupDisputeOpen: C’è una contestazione aperta su uno dei pagamenti di questa azienda, quindi nessuna integrazione può iniziare finché non viene decisa. Non è stato addebitato nulla.
topupPreviewTitle: Effetto provvisorio di questa integrazione
topupProvisional: Provvisorio: calcolato ora dal sostegno confermato delle altre aziende. La tua posizione viene fissata solo quando il pagamento è confermato, e il sostegno delle altre aziende può cambiare nel frattempo.
topupProposed: Integrazione proposta
topupAfter: Sostegno se confermata
topupRankNow: Posizione ora
topupRankAfter: Posizione se confermata
topupNotListed: Non in classifica: questa azienda al momento non ha diritto a una posizione, quindi non ne viene mostrata nessuna.
topupNoPosition: ancora nessuna
topupPreviewWorking: Calcolo dell’effetto provvisorio…
topupPreviewUnavailable: Non è stato possibile calcolare l’effetto provvisorio in questo momento. Puoi comunque pagare; nulla qui cambia l’importo.
topupNoEntry: Le integrazioni sono disponibili dopo la conferma del pagamento d’ingresso di questa azienda. Non c’è ancora un ingresso a cui aggiungere sostegno.
topupDisabled: Le integrazioni sono disattivate per questa campagna.
topupClosed: La campagna è chiusa, quindi ora non si può pagare nessuna integrazione.
topupPricingMissing: Non è disponibile alcuna configurazione dei prezzi, quindi ora non si può pagare nessuna integrazione.
topupUnavailable: Non è stato possibile leggere le condizioni dell’integrazione in questo momento. Ricarica la pagina tra poco.
topupSettling: Un pagamento di integrazione per questa azienda si è concluso senza un pagamento confermato. Se è stato pagato, la conferma del fornitore è ancora in arrivo e il sostegno comparirà qui appena arriva; altrimenti una nuova integrazione potrà iniziare dopo le
topupResume: Un’integrazione per questa azienda è già aperta e mantiene le sue condizioni fino alle
topupResumeCta: Continua quell’integrazione
topupPay: Continua al pagamento sicuro dell’integrazione
topupProcessing: Grazie. Il fornitore di pagamenti non ha ancora confermato l’integrazione: tornare a questa pagina non è una conferma, e nessuna posizione cambia finché non è confermata. Questo è un pagamento di prova: viene registrato solo per prova e non compare mai nella classifica pubblica.
topupCancelled: Il pagamento dell’integrazione è stato chiuso senza pagare, quindi non è stato addebitato nulla. Resta aperto fino all’ora indicata sotto; continualo per usarlo.
topupViewerOnly: Il tuo ruolo in questa azienda è Lettore, di sola lettura: solo un Proprietario o un Amministratore può aggiungere sostegno.
topupErrorBelowMinimum: L’importo è inferiore all’integrazione minima.
topupErrorNoEntry: Questa azienda non ha un ingresso confermato a cui aggiungere sostegno.
topupErrorDisabled: Le integrazioni sono disattivate per questa campagna. Non è stato addebitato nulla.
topupErrorQuoteChanged: Le condizioni dell’integrazione sono cambiate mentre decidevi. Controllale e continua.
topupErrorPendingDiffers: Per questa azienda è già aperta un’integrazione di un altro importo, quindi non è stato avviato nulla di nuovo e non è stato addebitato nulla. L’importo qui sotto è quello di quell’integrazione aperta; continuala, oppure attendi che scada per avviare un altro importo.
topupErrorTooMany: Oggi questa azienda ha avviato tre tentativi di pagamento (ingresso e integrazioni insieme) che non si sono conclusi con un pagamento confermato. Non è stato addebitato nulla; domani ne potrà iniziare uno nuovo. I pagamenti riusciti non contano per questo limite.
topupErrorDisputeOpen: C’è una contestazione aperta su uno dei pagamenti di questa azienda, quindi nessuna integrazione può iniziare finché non viene decisa. Non è stato addebitato nulla.
topupDailyCap: Questa azienda ha raggiunto il limite giornaliero di integrazioni: in qualsiasi arco di 24 ore contano le integrazioni pagate, ancora aperte o in conferma. Il limite protegge dai test sulle carte. Non è stato addebitato nulla. Una nuova integrazione potrà iniziare quando una precedente avrà più di 24 ore, oppure chiedi al supporto un’eccezione temporanea.
topupErrorDailyCap: Questa azienda ha raggiunto il limite giornaliero di integrazioni (pagate, aperte o in conferma nelle ultime 24 ore), che protegge dai test sulle carte. Non è stato addebitato nulla. Una nuova integrazione potrà iniziare quando una precedente avrà più di 24 ore, oppure chiedi al supporto un’eccezione temporanea.
topupLeftOne: Oggi resta 1 integrazione
topupLeftMany: Oggi restano {n} integrazioni
topupLeftNone: Oggi non restano integrazioni
signUpUnavailable: La registrazione è temporaneamente non disponibile. Riprova più tardi.
verificationMailDeferred: Il tuo account è stato creato, ma al momento non è stato possibile inviare l’email di conferma. Accedi e richiedi una nuova conferma dal tuo account.
`);
