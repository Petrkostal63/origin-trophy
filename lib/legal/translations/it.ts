import type { LegalTranslation } from "./types.ts";

export const it:LegalTranslation={
notice:"Questa è una traduzione a scopo informativo. Fanno fede solo le versioni ceca e inglese; in caso di differenze prevale quella ceca.",
termsNotice:"Questa è una traduzione a scopo informativo. Fa fede solo la versione inglese, ed è quella che si accetta inviando una domanda.",
original:"Leggi la versione che fa fede",
privacy:String.raw`
# Informativa sulla privacy

In vigore dal 26 ottobre 2026. Questa è una traduzione; prevale la versione ceca.

## 1. Titolare del trattamento

1.1. Il titolare è **Petr Košťál**, imprenditore individuale registrato ai sensi della legge ceca sulle attività commerciali, numero identificativo (IČO) **09724184**, sede **Kněžská 28, 580 01 Šlapanov, Repubblica Ceca** («noi»). Contatto per le questioni sui dati personali: **office@origintrophy.com**.

1.2. Non abbiamo nominato un responsabile della protezione dei dati, poiché non siamo tenuti a farlo.

1.3. Questa informativa spiega quali dati trattiamo su di te, perché, su quale base giuridica, a chi li comunichiamo e quali diritti hai. Seguiamo il Regolamento (UE) 2016/679 (GDPR) e la legge ceca n. 110/2019 sul trattamento dei dati personali.

## 2. Quali dati trattiamo e perché

| Finalità | Dati | Base giuridica | Conservazione |
|---|---|---|---|
| Account e accesso, verifica dell'e-mail, sicurezza | e-mail, hash della password, dati di verifica, registri di sicurezza (ad esempio accessi falliti) | esecuzione del contratto; legittimo interesse (sicurezza) | per la durata dell'account e 30 giorni dopo la chiusura; registri di sicurezza al massimo 12 mesi |
| Domanda dell'azienda e revisione | nome e dati dell'azienda, paese, settore, sito ufficiale, nome e ruolo del rappresentante, verifica del dominio o dell'e-mail di lavoro, logo approvato, versione delle condizioni accettate | esecuzione del contratto (misure precontrattuali); legittimo interesse (verifica dell'autenticità, prevenzione degli abusi) | per la durata dell'inserimento e 3 anni dopo la fine |
| Pagamenti | importo, data, stato del pagamento, identificativi Stripe, fascia di prezzo, rimborsi e contestazioni, dati di fatturazione; **non conserviamo i numeri di carta, li tratta Stripe** | esecuzione del contratto; obbligo di legge (contabilità, fisco) | documenti fiscali e contabili 10 anni |
| Classifica e traccia di audit | sostegno, ricalcoli della classifica, decisioni dell'operatore | legittimo interesse (trasparenza, prevenzione delle frodi); obbligo di legge | 10 anni dopo il pagamento a cui si riferisce il dato |
| Assistenza e rimborsi | contenuto del messaggio, e-mail, dettagli della richiesta | esecuzione del contratto; legittimo interesse | 3 anni dopo la risoluzione |
| E-mail di servizio (verifica, pagamenti, sicurezza, stato della domanda) | e-mail, contenuto del messaggio, stato di consegna | esecuzione del contratto; legittimo interesse | con l'account; registri di consegna al massimo 12 mesi |
| Avvisi di classifica ai membri dell'azienda (superata, prime tre, primo posto) | e-mail, nome dell'azienda, posizione, stato di consegna | esecuzione del contratto (informazioni sul servizio pagato); disattivabile nelle impostazioni | con l'account; dati di consegna al massimo 12 mesi |
| Avviso al dominio dell'azienda dopo approvazione automatica | nome dell'azienda, dominio, data | legittimo interesse (prevenire il furto d'identità) | con la pratica della domanda |
| Iscrizioni delle persone nella classifica | nome pubblico (spesso uno pseudonimo), paese, ambito, conferma di avere 18 anni e di agire per sé, foto facoltativa con conferma del diritto di usarla e i suoi dati tecnici (tipo, dimensione, checksum), i tuoi invii e le decisioni di revisione con i motivi | esecuzione del contratto; interesse legittimo (moderazione, prevenzione del furto d’identità) | con l’account; la foto fino alla sostituzione o alla chiusura dell’account; invii e decisioni di revisione nella traccia di audit 10 anni dalla decisione |
| Lista d'attesa | e-mail, se sei un'azienda o un privato, nome dell'azienda facoltativo, lingua, data e testo del consenso | **consenso** | fino alla revoca del consenso, al massimo 3 anni da quando è stato dato; traccia della disiscrizione per il tempo necessario a dimostrarla |
| E-mail di marketing (novità) | e-mail, preferenze, data e testo del consenso, stato di consegna | **consenso separato** | fino alla revoca del consenso |
| Paese del visitatore mostrato nella home page | Cloudflare ricava il paese dall'indirizzo IP e serve solo a costruire la risposta; **non lo conserviamo** | legittimo interesse | non conservato |
| Funzionamento e sicurezza del sito | indirizzo IP, dati del dispositivo e del browser, registri tecnici | legittimo interesse | al massimo 30 giorni |

2.2. Il consenso al marketing è **separato** dall'account e dai messaggi di servizio e non è una condizione per usare il servizio. I messaggi di servizio, sicurezza e pagamento sono necessari al funzionamento e non vengono disattivati disiscrivendosi dal marketing.

2.3. I dati dell'azienda, o il nome pubblico di un privato, sono mostrati pubblicamente secondo le regole della bacheca (nome, logo approvato, paese, settore, posizione sponsorizzata e sostegno). I dati di accesso e di pagamento non sono mai mostrati pubblicamente. Per i privati non viene mai mostrata l'identità reale, solo il nome pubblico scelto. Per una persona viene mostrata anche la foto approvata, se l’ha aggiunta; una persona controlla ogni nome e foto prima della pubblicazione.

2.4. Ti preghiamo di non inserire nei moduli categorie particolari di dati (ad esempio sulla salute) né dati non necessari.

## 3. Chi riceve i dati

Condividiamo i dati solo con i fornitori necessari al funzionamento, sulla base di accordi sul trattamento dei dati.

| Destinatario | Ruolo | Finalità |
|---|---|---|
| **Cloudflare, Inc.** | responsabile del trattamento | hosting dell'applicazione e del database (database nella giurisdizione UE), protezione e distribuzione del sito, DNS, ricavo del paese dall'IP, valutazione assistita da IA delle domande delle aziende (Workers AI: dati dell'azienda e testo del sito, non l'e-mail del richiedente) |
| **Resend, Inc.** | responsabile del trattamento | invio delle e-mail di servizio e della lista d'attesa |
| **Stripe** (Stripe Payments Europe, Ltd.) | responsabile del trattamento, e titolare autonomo per i propri obblighi (prevenzione delle frodi, regolamentazione) | elaborazione dei pagamenti, rimborsi, contestazioni |
| **Google Ireland Ltd.** (Google Workspace) | responsabile del trattamento | casella operativa e corrispondenza di assistenza |
| Commercialista e consulente fiscale | responsabile o titolare autonomo | contabilità e fisco |
| Autorità pubbliche | destinatario | ove richiesto dalla legge |

Non vendiamo dati personali.

3.2. **Trasferimenti fuori dall'UE/SEE:** alcuni fornitori (Cloudflare, Resend, Stripe, Google) possono trattare dati negli Stati Uniti. Ci basiamo sulla decisione di adeguatezza della Commissione europea (EU-US Data Privacy Framework) per i fornitori certificati e, negli altri casi, sulle clausole contrattuali tipo.

## 4. Conservazione

4.1. Conserviamo i dati solo per i periodi indicati nella tabella. Poi li cancelliamo o li rendiamo anonimi.

4.2. **La chiusura di un account non cancella i documenti che dobbiamo conservare per legge o per difendere diritti in giudizio**, ad esempio documenti contabili e fiscali, registrazioni di pagamenti, rimborsi e contestazioni, o la traccia di audit della classifica. Tali dati sono conservati in forma limitata, solo per quello scopo.

4.3. Conserviamo i consensi e la loro revoca per il tempo necessario a dimostrare che hai dato o revocato il consenso.

## 5. I tuoi diritti

Hai il diritto di **accesso** ai tuoi dati, di **rettifica**, di **cancellazione** (salvo i dati che dobbiamo conservare), di **limitazione** del trattamento, di **portabilità** dei dati forniti in base a un contratto o a un consenso, di **opposizione** al trattamento basato sul legittimo interesse e al marketing diretto, e di **revocare il consenso** in qualsiasi momento (la revoca non incide sul trattamento precedente). Invia le richieste a **office@origintrophy.com**. Di norma rispondiamo entro un mese e possiamo chiederti di confermare la tua identità.

5.2. Puoi disiscriverti dalle e-mail di marketing e dalla lista d'attesa tramite il link presente in ogni messaggio. La disiscrizione è gratuita e non incide sui messaggi di servizio.

5.3. Hai il diritto di **proporre reclamo a un'autorità di controllo**: nella Repubblica Ceca l'Ufficio per la protezione dei dati personali (Úřad pro ochranu osobních údajů), Pplk. Sochora 27, 170 00 Praga 7, www.uoou.gov.cz, oppure l'autorità del luogo in cui vivi.

5.4. Non prendiamo decisioni basate unicamente su un trattamento automatizzato con effetti giuridici o similmente significativi. La classifica è calcolata secondo la regola pubblicata a partire da pagamenti confermati, non da una valutazione su di te. Le domande possono essere approvate automaticamente quando tutti i controlli sono chiaramente superati; un rifiuto è sempre deciso da una persona e puoi chiedere a office@origintrophy.com che una persona riesamini qualsiasi decisione automatica.

## 6. Sicurezza

Proteggiamo i dati con misure tecniche e organizzative: trasmissione cifrata, hash delle password anziché password, accesso limitato dell'operatore, messaggi verificati dei fornitori di pagamento ed e-mail, registri di audit e chiavi segrete tenute separate dal codice. Ti informeremo di una violazione di sicurezza che ti espone a rischi, come richiesto dalla legge.

## 7. Cookie

Usiamo solo cookie essenziali: accesso (ot_session), protezione dei moduli (ot_csrf) e memorizzazione della lingua scelta (ot-language) e del fatto che tu sia un'azienda o un privato (ot-world). Il tuo browser conserva anche, nella memoria locale, se hai attivato i suoni dell'interfaccia. Non usiamo cookie di analisi o pubblicitari. Se mai li introdurremo, ti chiederemo prima il consenso.

## 8. Età

Il servizio è per aziende e adulti. Solo una persona maggiorenne può creare un account individuale, e non trattiamo consapevolmente dati di persone più giovani.

## 9. Modifiche

Ti informeremo in anticipo di una modifica rilevante sul sito o via e-mail. La versione in vigore è sempre pubblicata qui con la sua data di efficacia.
`,
policies:{
commercial:String.raw`
# Informativa commerciale

In vigore dal 26 ottobre 2026. Prevale la versione ceca; questa è una traduzione.

## Cos'è la bacheca sponsorizzata

La bacheca delle aziende su Origin Trophy è **visibilità commerciale a pagamento**. L'ordine è dato dal sostegno promozionale idoneo confermato totale che un'azienda ha pagato. Più sostegno significa una posizione sponsorizzata più alta.

## Cosa una posizione non significa

- Non è una valutazione della qualità, solvibilità, affidabilità o del successo di un'azienda.
- Non è una raccomandazione indipendente né un risultato competitivo.
- I futuri risultati degli Origin Games e il trofeo annuale non si possono comprare. Li decide solo la prestazione.

## Come si calcola l'ordine

- Conta solo il sostegno confermato. Un pagamento ancora in attesa di conferma non conta.
- A parità, resta davanti l'azienda che ha raggiunto per prima il suo importo attuale. Se ciò non basta, decide l'identificativo interno dell'azienda.
- I pagamenti rimborsati e stornati vengono tolti dal sostegno.

## Pubblicità

La pubblicità è separata dal sostegno alla bacheca. Comprare pubblicità non sposta mai un'azienda in bacheca. Sostegno alla bacheca, pubblicità e futuri Games sono tenuti in registri separati.

## Operatore

Origin Trophy è gestito da Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, Repubblica Ceca. Contatto: office@origintrophy.com. Iscritto nel registro delle imprese individuali ceco.
`,
preseason:String.raw`
# Regole della pre-stagione

In vigore dal 26 ottobre 2026. Prevale la versione ceca; questa è una traduzione.

## Chi può partecipare

- Un'azienda con e-mail di lavoro verificata, dati verificati e una persona autorizzata a rappresentarla.
- Ogni domanda viene verificata prima del pagamento: è approvata automaticamente quando tutti i controlli automatici sono chiaramente superati; altrimenti decide una persona. Senza approvazione non è possibile pagare.
- Solo chi è autorizzato a rappresentare un'azienda può presentare domanda per essa, ed è responsabile dei dati inviati.

## Ingresso e importi minimi

| Ordine di ingresso | Ingresso minimo | Inoltre |
|---|---|---|
| dalla 1ª alla 10ª azienda | 25 € | badge Founding Ten |
| dall'11ª alla 100ª azienda | 50 € | |
| dalla 101ª azienda | 100 € | |

- Il minimo assicura l'ingresso in bacheca, non una posizione. La posizione la decide solo il sostegno confermato totale.
- L'ordine di ingresso segue il momento in cui ogni pagamento è confermato.
- Vedi l'importo esatto e le condizioni prima di pagare. Si applica il listino mostrato al momento del pagamento.

## Aggiungere sostegno

Il sostegno si può aggiungere in qualsiasi momento. Per sicurezza, in 24 ore si possono avviare al massimo 3 ricariche.

## Founding Ten

Le prime dieci aziende in ordine di ingresso confermato ricevono il badge Founding Ten. Premia l'ordine di ingresso, mai l'importo, e non è una posizione in bacheca. Se il pagamento d'ingresso viene rimborsato per intero o si perde una contestazione, il posto termina come se l'azienda non fosse mai entrata: le aziende successive salgono, e l'azienda può entrare di nuovo.

## Cosa viene mostrato

La bacheca mostra il nome, il paese, il settore e il sostegno confermato dell'azienda. Il logo compare solo dopo l'approvazione. Ogni azienda ha la propria pagina e una scheda da condividere.

## Modifiche

Possiamo modificare queste regole per i pagamenti futuri e annunceremo una modifica in anticipo sul sito. Le nuove regole non si applicano mai retroattivamente ai pagamenti confermati.
`,
refunds:String.raw`
# Rimborsi e annullamento

In vigore dal 26 ottobre 2026. Prevale la versione ceca; questa è una traduzione.

## Quando si aprono i pagamenti

I pagamenti non sono ancora aperti. Queste condizioni si applicano dal momento in cui li apriremo. Prima di ogni pagamento vedi l'importo e le condizioni.

## A cosa serve un pagamento

L'ingresso e il sostegno pagano un servizio di visibilità. Il servizio inizia quando l'azienda compare in bacheca, subito dopo la conferma del pagamento. Le aziende acquistano nell'ambito della loro attività, perciò non si applica il diritto di recesso di 14 giorni che la legge riconosce ai consumatori.

## Quando rimborsiamo

- **Un pagamento fatto per errore o due volte:** scrivi a office@origintrophy.com entro 14 giorni e lo rimborsiamo per intero.
- **Un errore da parte nostra** (ad esempio, l'azienda non è comparsa in bacheca dopo aver pagato): rimborsiamo il pagamento per intero.
- Ogni altra richiesta è valutata singolarmente.

I rimborsi tornano per la stessa via da cui è arrivato il denaro, tramite il fornitore di pagamenti Stripe.

## Cosa fa un rimborso in bacheca

- Un importo rimborsato o stornato viene tolto dal sostegno, e l'azienda può scendere.
- Se viene rimborsato l'intero ingresso, l'azienda esce dalla bacheca e perde il suo posto tra i primi ingressi (compresi i Founding Ten). Può entrare di nuovo.
- La cronologia di pagamenti e rimborsi resta nei nostri registri, come richiede la contabilità. Non è mai mostrata pubblicamente.

## Contestazioni bancarie

Se un'azienda contesta un pagamento presso la propria banca, il sostegno continua a contare finché la contestazione non viene decisa. Se l'azienda vince, il sostegno viene tolto. Scrivici prima; così la maggior parte delle cose si risolve più in fretta.

## Contatto

Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, Repubblica Ceca, office@origintrophy.com. Iscritto nel registro delle imprese individuali ceco.
`,
verification:String.raw`
# Verifica delle aziende

In vigore dal 19 ottobre 2026. Prevale la versione ceca; questa è una traduzione.

## Cosa verifichiamo

- **L'e-mail dell'account:** confermata tramite un link che inviamo.
- **Un'e-mail di lavoro:** un indirizzo sul dominio dell'azienda, confermato tramite un link.
- **I dati dell'azienda:** il nome, il paese, il settore e gli altri dati della domanda.
- **Il diritto di rappresentare l'azienda:** confermato dalla persona che invia la domanda.

## Come vengono approvate le domande

Ogni domanda passa prima per controlli automatici. Quando tutti sono chiaramente superati, l'azienda è approvata automaticamente. Quando non sono certi, decide una persona: approva la domanda, la rimanda per modifiche o la respinge. L'esito viene inviato via e-mail.

I controlli automatici confermano soprattutto che il richiedente controlla una casella sul dominio dell'azienda, che il dominio non è nuovo e il sito funziona, e che il nome dell'azienda corrisponde e nessun altro lo detiene qui. Per le aziende ceche confrontiamo i dati con il registro ARES. Per le aziende altrove, il sito dell'azienda deve mostrare il suo nome e, in aggiunta, il numero di registrazione oppure una copia di quella pagina nell'archivio di internet risalente a più di sei mesi prima. Anche un'IA valuta il sito. Può solo lasciar passare una domanda o inviarla a una persona; non sostituisce mai gli altri controlli. Per questo trasmettiamo i dati dell'azienda presenti nella domanda e il testo del suo sito, non l'e-mail del richiedente. L'IA funziona su Cloudflare (Workers AI); se passeremo a un altro fornitore, lo diremo nell'informativa sulla privacy. Il numero di approvazioni automatiche al giorno è limitato.

## Cosa vedono i visitatori

La pagina di ogni azienda indica su cosa si basa la sua verifica:

- **Azienda verificata:** una persona ha approvato la domanda.
- **Verificata nel registro ceco (ARES):** il registro ARES ha confermato i dati dell'azienda ceca; il richiedente ha confermato il proprio diritto di rappresentarla e abbiamo verificato automaticamente la sua casella sul dominio aziendale.
- **Dominio verificato:** l'azienda è stata approvata automaticamente sulla base del suo dominio e del sito attivo da tempo, senza conferma in un registro nazionale.

## Cosa significa e cosa non significa la verifica

- Un'azienda verificata significa che la piattaforma ha completato i propri controlli nella misura descritta sopra.
- Non è una valutazione indipendente di qualità, solvibilità o prestazioni.
- Una casella verificata da sola non prova il diritto di agire per un'azienda. Per questo il richiedente lo conferma sempre espressamente e, in un'approvazione manuale, lo valuta anche una persona.

## Loghi

Un logo compare pubblicamente solo dopo che l'azienda ha confermato che può essere mostrato e un revisore lo ha approvato. Fino ad allora lo vede solo l'azienda.

## Quando qualcosa non va

Se scopriamo che i dati sono falsi o che qualcuno ha presentato domanda senza averne diritto, possiamo respingere la domanda o rimuovere l'azienda dalla bacheca. Se la tua azienda è comparsa a tua insaputa, scrivi a office@origintrophy.com.
`,
prohibited:String.raw`
# Settori e contenuti vietati

In vigore dal 26 ottobre 2026. Prevale la versione ceca; questa è una traduzione.

## Aziende che non possono entrare nella classifica

- Beni o servizi illegali.
- La vendita di armi o esplosivi.
- Droghe.
- Servizi per adulti o sessuali.
- Gioco d'azzardo senza licenza.
- Schemi piramidali o di marketing multilivello e promesse di arricchimento rapido.
- Servizi finanziari non registrati e vendita di token cripto.
- Odio o estremismo.
- Merci contraffatte.
- Tutto ciò che viola le sanzioni.

## Contenuti che non possono comparire in nomi, loghi, testi e link

- Spacciarsi per un'altra persona o azienda.
- Marchi o loghi altrui senza diritto.
- Contenuti d'odio.
- Contenuti espliciti.
- Affermazioni ingannevoli.
- Link a malware o phishing.

## Cosa facciamo

- Rifiutiamo la domanda, nascondiamo il profilo dell'azienda o la rimuoviamo dalla classifica.
- Se l'azienda non ha violato queste regole, rimborsiamo secondo la politica di rimborso.
- Se rimuoviamo un'azienda perché ha violato queste regole, il servizio termina e i suoi pagamenti non vengono rimborsati, salvo la parte del servizio non ancora fornita quando la legge impone un rimborso.
- Se un'azienda contesta un pagamento alla propria banca, resta valida la regola della politica di rimborso: il sostegno conta fino alla decisione della contestazione e viene rimosso se l'azienda vince.

## Come segnalare

Se vedi un'azienda o un contenuto che viola queste regole, scrivi a office@origintrophy.com, il nostro punto di contatto unico ai sensi del Regolamento UE sui servizi digitali (in ceco o inglese). Indica il link della pagina, cosa non va e perché, e il tuo nome ed e-mail. Confermiamo la ricezione e decidiamo; se nascondiamo o rimuoviamo qualcosa, ne comunichiamo il motivo all'azienda, che può chiedere un riesame.
`,
},
terms:{
  title:"Condizioni di partecipazione per le aziende",
  lead:"Queste sono le condizioni per inviare una domanda aziendale a Origin Trophy. Sono scritte per essere lette, non per essere saltate. Accettarle è obbligatorio ogni volta che una domanda viene inviata o rinviata per la revisione.",
  sections:[
    {heading:"1. Cosa coprono queste condizioni",points:[
      "Coprono l'invio di una domanda aziendale a Origin Trophy per la revisione e il rinvio di una domanda corretta dopo che un revisore ha chiesto modifiche.",
      "L'invio è una richiesta di revisione. Non è un'approvazione.",
      "L'invio non compra nulla, e nessun pagamento viene addebitato quando si invia una domanda.",
      "L'invio non garantisce né la pubblicazione dell'azienda né alcuna posizione in alcuna classifica di Origin Trophy."]},
    {heading:"2. Di cosa sei responsabile",points:[
      "Le informazioni sull'azienda nella domanda devono essere esatte.",
      "Devi essere autorizzato a inviarla per conto dell'azienda che indica.",
      "Confermi entrambe le cose separatamente, nella dichiarazione del rappresentante nel modulo di domanda. Queste condizioni non sostituiscono tale dichiarazione, che resta obbligatoria."]},
    {heading:"3. Revisione e pubblicazione",points:[
      "Un revisore può approvare la domanda, chiederti modifiche o respingerla.",
      "Una volta che un revisore l'ha approvata, e solo finché lo stato di pubblicazione, verifica e moderazione dell'azienda lo consente, Origin Trophy può mostrare pubblicamente i dati di profilo approvati della domanda: il nome pubblico, il paese, il settore, la descrizione e il sito web.",
      "Nulla della domanda viene mostrato pubblicamente prima di tale approvazione.",
      "Il logo dell'azienda non è coperto qui. Viene pubblicato solo in base alla conferma separata che dai quando lo carichi, e solo dopo che un revisore ha approvato esattamente quel file. Queste condizioni non aggiungono alcun ulteriore diritto di usare il logo, il nome dell'azienda o alcun marchio."]},
    {heading:"4. Classifica sponsorizzata",points:[
      "Origin Trophy pubblica una classifica sponsorizzata delle aziende. La posizione è ordinata in base al totale attuale del sostegno promozionale idoneo confermato: un totale più alto significa una posizione più alta.",
      "Rimborsi, chargeback, storni e perdita di idoneità tolgono il sostegno interessato da quel totale ove necessario, e la posizione viene ricalcolata da ciò che resta.",
      "Le posizioni si muovono al variare dei totali delle altre aziende. Nessuna posizione è garantita e nessuna è permanente.",
      "Una posizione nella classifica sponsorizzata è visibilità commerciale a pagamento. Non è un punteggio di qualità, né una raccomandazione editoriale, né una classifica di talento o notorietà, né il risultato di alcuna competizione.",
      "Aziende e persone sono classifiche separate e non vengono mai unite.",
      "Il sostegno pagato non può mai comprare un risultato negli Origin Games o nel trofeo competitivo annuale. Questi sono separati dalla classifica sponsorizzata e non si possono comprare."]},
    {heading:"5. Queste non sono condizioni di pagamento",points:[
      "L'invio di una domanda non addebita alcun pagamento e non raccoglie dati di pagamento o di carta.",
      "Prima che Origin Trophy addebiti qualcosa a un'azienda, mostra il prezzo applicabile e le condizioni separate di pagamento, rimborso e annullamento, che devono essere accettate separatamente.",
      "Tali condizioni di pagamento, rimborso e annullamento sono separate da questo documento, e accettare questo documento non significa accettarle."]},
    {heading:"6. Cosa viene registrato quando accetti",points:[
      "La versione esatta di queste condizioni, il momento in cui le hai accettate, la domanda per cui sono state accettate e l'account con cui avevi effettuato l'accesso.",
      "Ogni invio e ogni rinvio registra la propria accettazione della versione in vigore in quel momento. Un'accettazione precedente non viene mai riutilizzata per un invio successivo.",
      "Se questo documento cambia, la nuova versione deve essere accettata prima che una domanda possa essere inviata di nuovo. Le domande inviate con una versione precedente mantengono la versione con cui sono state effettivamente inviate."]},
  ],
  outsideHeading:"Cosa resta fuori da questo documento",
  outsidePoints:[
    "Le condizioni di pagamento, rimborso e annullamento. Sono condizioni separate e devono essere mostrate e accettate prima di qualsiasi addebito.",
    "Le condizioni sulla privacy e sulla protezione dei dati.",
    "L'identità dell'operatore, i recapiti e le procedure di risoluzione delle controversie.",
    "Accettare questo documento non significa accettare nessuna di esse, e questo documento non le stabilisce."],
},
};
