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
paymentJoinNote: Il pagamento non è aperto. Per un’azienda approvata la fase di pagamento si sblocca nella pagina della candidatura, ma il checkout non è stato costruito e le condizioni di pagamento, rimborso e annullamento non sono definitive: quindi non si può avviare alcun pagamento e nulla su questo sito raccoglie dati di carta.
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
paymentGapsTitle: Perché il pagamento non può ancora essere completato
paymentGapCheckout: Il checkout non è ancora stato costruito. Non si può avviare alcun pagamento, non vengono raccolti dati di carta da nessuna parte e nulla in questa pagina incassa denaro.
paymentGapTerms: Le condizioni di pagamento, rimborso e annullamento non sono state definite. Origin Trophy non addebiterà nulla a un’azienda prima che esistano e che tu le abbia accettate.
paymentNoAmount: Qui non viene mostrato alcun prezzo di proposito: il livello d’ingresso sarà calcolato dal server quando il checkout sarà costruito, e indicare un importo prima non sarebbe vincolante.
paymentRoleReadOnly: Il tuo ruolo in questa azienda è Lettore, di sola lettura. Avviare un pagamento sarà limitato a un Proprietario o a un Amministratore, e nemmeno questo basterà da solo: la fase di questa azienda deve essere sbloccata dall’approvazione del team di verifica e il pagamento deve essere aperto da parte nostra.
paymentRoleMayPayLocked: Il tuo ruolo in questa azienda è Proprietario o Amministratore, il ruolo che un pagamento richiederà. Da solo non sblocca nulla: la fase resta chiusa per questa azienda finché il team di verifica non approva, e chiusa per ogni ruolo fino ad allora. Anche il pagamento deve essere aperto da parte nostra, e non lo è.
paymentRoleMayPayUnlocked: Il tuo ruolo in questa azienda è Proprietario o Amministratore, il ruolo che un pagamento richiederà. Questo non significa comunque che si possa pagare: l’approvazione dell’azienda è solo una delle condizioni, e quelle elencate sopra dipendono da noi e non sono ancora soddisfatte.
paymentNothingCreated: Non è stato ordinato, addebitato né riservato nulla, e questa pagina non ha creato né promesso alcuna posizione in classifica.
unauthorized: Per farlo devi prima accedere.
emailUnverifiedGate: Conferma prima l’e-mail del tuo account.
languageSaveFailed: Accesso riuscito, ma non è stato possibile salvare la lingua delle tue e-mail. Riprova oppure
languageSaveContinue: continua verso il tuo account
languageSaveRetryCta: Riprova a salvare la lingua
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
`);
