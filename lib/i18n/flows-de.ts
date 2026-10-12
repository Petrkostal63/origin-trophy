import { parseFlows } from "./parse.ts";
export const flowsDe=parseFlows("de",`
signIn: Anmelden
signUp: Konto erstellen
signOut: Abmelden
account: Konto
register: Registrierung
email: E-Mail
password: Passwort
signInTitle: Bei Origin Trophy anmelden
signInIntro: Verwenden Sie die E-Mail-Adresse und das Passwort Ihrer Registrierung.
signUpTitle: Konto bei Origin Trophy erstellen
signUpIntro: Ihre Anmelde-E-Mail darf eine private Adresse sein. Eine separate geschäftliche E-Mail-Adresse des Unternehmens bestätigen Sie später, bei der Business-Bewerbung.
passwordHint: Mindestens 12 Zeichen. Die Länge zählt mehr als Sonderzeichen.
submitting: Wird verarbeitet…
retry: Erneut versuchen
signInCta: Anmelden
signUpCta: Konto erstellen
haveAccount: Sie haben bereits ein Konto?
noAccount: Noch kein Konto?
signUpAccepted: Prüfen Sie Ihr Postfach. Falls diese Adresse noch nicht registriert ist, ist eine Bestätigung unterwegs.
signUpNeutral: Wir antworten gleich, egal ob eine Adresse schon registriert ist oder nicht. So lässt sich über diese Seite nicht herausfinden, wer ein Konto hat.
signedOut: Sie wurden abgemeldet.
invalidCredentials: Diese Kombination aus E-Mail und Passwort wurde nicht akzeptiert.
secondFactor: Bestätigungscode
secondFactorHint: Der sechsstellige Code aus Ihrer Authentifizierungs-App.
secondFactorWanted: Geben Sie den Bestätigungscode aus Ihrer Authentifizierungs-App ein.
emailRequired: Geben Sie die E-Mail-Adresse Ihres Kontos ein.
passwordRequired: Geben Sie Ihr Passwort ein.
passwordTooShort: Ihr Passwort muss mindestens 12 Zeichen lang sein.
credentialsRejected: Diese E-Mail-Adresse oder dieses Passwort wurde nicht akzeptiert. Verwenden Sie eine gültige E-Mail-Adresse und ein Passwort mit mindestens 12 Zeichen.
genericFailure: Etwas ist schiefgelaufen. Es wurde nichts gespeichert.
rateLimited: Zu viele Versuche. Warten Sie einen Moment und versuchen Sie es erneut.
offline: Der Server war nicht erreichbar. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.
verifyEmailTitle: E-Mail bestätigen
verifyEmailIntro: Öffnen Sie den Bestätigungslink, den wir Ihnen geschickt haben. Den Code aus dieser Nachricht können Sie auch hier einfügen.
verifyEmailCta: E-Mail bestätigen
verifyEmailDone: Die E-Mail-Adresse Ihres Kontos ist bestätigt.
verifyEmailFailed: Dieser Bestätigungslink ist ungültig, abgelaufen oder wurde bereits verwendet.
verifyEmailResend: Neue Bestätigung senden
verifyEmailPending: Die E-Mail-Adresse Ihres Kontos ist noch nicht bestätigt.
verifyEmailVerified: Konto-E-Mail bestätigt
tokenLabel: Bestätigungscode
forgotPassword: Passwort vergessen?
forgotTitle: Passwort zurücksetzen
forgotIntro: Geben Sie die E-Mail-Adresse Ihrer Registrierung ein. Gehört sie zu einem Konto, senden wir einen Link zum Festlegen eines neuen Passworts. Der Link funktioniert nur einmal und läuft nach einer Stunde ab.
forgotCta: Link zum Zurücksetzen senden
resetRequested: Gehört diese Adresse zu einem Konto, ist ein Link zum Zurücksetzen unterwegs. Prüfen Sie Ihr Postfach und, falls er dort fehlt, Ihren Spam-Ordner.
resetTitle: Neues Passwort wählen
resetIntro: Wählen Sie ein neues Passwort für Ihr Konto. Sobald es geändert ist, werden alle angemeldeten Sitzungen abgemeldet.
resetCodeLabel: Code zum Zurücksetzen
newPassword: Neues Passwort
resetCta: Neues Passwort speichern
resetDone: Ihr Passwort wurde geändert und alle Sitzungen wurden abgemeldet. Melden Sie sich mit dem neuen Passwort an.
resetInvalid: Dieser Link funktioniert nicht mehr: Er wurde bereits verwendet, ist abgelaufen oder wurde durch einen neueren ersetzt. Fordern Sie einen neuen an.
resetRequestAgain: Neuen Link anfordern
mailDeferred: Der E-Mail-Versand ist noch nicht aktiviert, daher kann im Moment keine Nachricht gesendet werden. Das ist geplante Arbeit, kein Fehler auf Ihrer Seite.
accountTitle: Ihr Konto
accountEmail: Konto-E-Mail
accountWorkEmail: Geschäftliche E-Mail des Unternehmens
accountNotVerified: Nicht bestätigt
accountVerified: Bestätigt
joinTitleNew: An Origin Trophy teilnehmen
joinIntroNew: Zwei Teilnehmerwelten, getrennt gewertet und nie vermischt.
joinBusiness: Business
joinBusinessDesc: Unternehmen, Marken und Organisationen. Dieser Weg ist jetzt offen.
joinBusinessCta: Business-Bewerbung starten
joinBusinessResume: Business-Bewerbung fortsetzen
joinPeople: Personen
joinPeopleDesc: Einzelpersonen, Kreative, Sportler und Persönlichkeiten des öffentlichen Lebens. Kommt später: Das Onboarding für Personen ist nicht geöffnet, und hier kann noch nichts gestartet werden.
joinPeopleBadge: Kommt später
joinSignInFirst: Melden Sie sich an, um eine Business-Bewerbung zu starten.
joinVerifyFirst: Bestätigen Sie Ihre Konto-E-Mail, bevor Sie eine Business-Bewerbung starten.
joinBusinessChanges: Die vom Prüfteam geforderten Änderungen abschließen
joinBusinessView: Eingereichte Business-Bewerbung ansehen
joinChangesNote: Das Prüfteam hat Änderungen verlangt, bevor diese Bewerbung weiterkommen kann.
joinSubmittedNote: Diese Bewerbung wurde eingereicht. Öffnen Sie sie, um den aktuellen Stand zu sehen.
applicationTitle: Business-Bewerbung
applicationIntro: Wird laufend gespeichert. Sie können diese Seite schließen und später zurückkehren.
legalName: Rechtlicher Firmenname
legalNameHint: Genau wie im Register eingetragen.
registrationNumber: Handelsregisternummer des Unternehmens
registrationNumberHint: Die Kennung, unter der das Unternehmen eingetragen ist, genau wie im Register angegeben.
displayName: Öffentlicher Anzeigename
displayNameHint: So erscheint das Unternehmen in der Rangliste.
domain: Offizielle Domain des Unternehmens
domainHint: Nur die Domain, zum Beispiel example.com. Fügen Sie eine vollständige Adresse ein, entfernen wir https://, www. und den Pfad für Sie.
workEmail: Geschäftliche E-Mail auf dieser Domain
workEmailHint: Muss ein Postfach auf der oben genannten Domain sein. Getrennt von Ihrer Anmelde-E-Mail.
country: Hauptland
countryHint: Zweibuchstabiger Ländercode, zum Beispiel CZ.
sector: Branche
website: Website
websiteHint: Die vollständige Adresse, zum Beispiel https://www.example.com. Fehlt https://, ergänzen wir es.
summary: Kurze öffentliche Beschreibung
summaryHint: Optional. Wird nach der Freigabe im öffentlichen Profil angezeigt.
attestation: Ich bin berechtigt, dieses Unternehmen zu vertreten, und die obigen Angaben sind korrekt.
attestationRecorded: Erklärung der vertretungsberechtigten Person erfasst
attestationNeedsDetails: Füllen Sie die erforderlichen Unternehmensangaben aus, bevor Sie dies bestätigen.
attestationWithdrawn: Sie haben Angaben geändert, die von der Erklärung abgedeckt waren, daher wurde sie zurückgezogen. Bestätigen Sie sie erneut.
saveDraft: Entwurf speichern
saved: Entwurf gespeichert
savedAt: Zuletzt gespeichert
resumed: Ihre gespeicherte Bewerbung wurde fortgesetzt.
conflict: Diese Bewerbung wurde an anderer Stelle geändert. Laden Sie neu, um die aktuelle Version zu erhalten, bevor Sie erneut speichern.
reload: Neu laden
missing: Noch erforderlich:
fieldInvalid: Prüfen Sie dieses Feld.
claimTitle: Geschäftliche E-Mail des Unternehmens bestätigen
claimIntro: Der Business-Status entsteht dadurch, dass Sie nachweisen, ein Postfach auf der Domain des Unternehmens lesen zu können. Ihre Anmelde-E-Mail genügt nicht, und ihre Bestätigung bestätigt nicht das Unternehmen.
claimSend: Bestätigung an die geschäftliche E-Mail senden
claimSent: Bestätigung für die geschäftliche E-Mail in Auftrag gegeben.
claimPending: Bestätigung ausstehend
claimVerified: Geschäftliche E-Mail bestätigt
claimUnverified: Noch nicht bestätigt
claimManual: Manuelle Prüfung angefordert
claimNeedsEmail: Geben Sie zuerst die Domain des Unternehmens und eine geschäftliche E-Mail-Adresse darauf ein.
claimVerifyTitle: Geschäftliche E-Mail des Unternehmens bestätigen
claimVerifyCta: Geschäftliche E-Mail bestätigen
claimVerifyDone: Die geschäftliche E-Mail des Unternehmens ist bestätigt.
claimVerifyFailed: Dieser Bestätigungslink ist ungültig, abgelaufen oder wurde bereits verwendet. Fordern Sie in der Bewerbung einen neuen an.
manualTitle: Der automatische Weg ist nicht möglich?
manualIntro: Manche Unternehmen können auf der angegebenen Domain keine Bestätigung empfangen: ein gemeinsames Postfach, das niemand liest, eine Domain ohne externen Mailempfang, Mitarbeitende mit anderer Domain. Beschreiben Sie die Lage, dann prüft sie das Prüfteam. Das ist eine Anfrage, keine Genehmigung, und sie gewährt für sich genommen nichts.
manualReason: Warum die automatische Bestätigung nicht funktioniert
manualCta: Manuelle Prüfung anfordern
manualDone: Manuelle Prüfung angefordert. Das Prüfteam meldet sich.
manualTooShort: Beschreiben Sie die Lage bitte in mindestens 20 Zeichen.
submitTitle: Zur Prüfung einreichen
termsTitle: Teilnahmebedingungen für Business
termsLead: Zum Einreichen einer Bewerbung müssen die aktuellen Teilnahmebedingungen für Business akzeptiert werden. Diese Zustimmung ist unabhängig von der Erklärung der vertretungsberechtigten Person und von der Logo-Bestätigung.
termsReadLink: Teilnahmebedingungen für Business lesen (öffnet in neuem Tab)
termsVersionLabel: Version
termsRequired: Lesen und akzeptieren Sie die Teilnahmebedingungen für Business vor dem Einreichen.
submitNeedsTerms: Akzeptieren Sie die Teilnahmebedingungen für Business vor dem Einreichen.
submitTermsStale: Die Teilnahmebedingungen für Business haben sich geändert, während diese Seite geöffnet war. Laden Sie die Seite neu, lesen Sie die aktuelle Version und akzeptieren Sie sie vor dem Einreichen.
submitIntro: Mit dem Einreichen geht diese Bewerbung an das Prüfteam. Es entsteht der Unternehmenseintrag, Sie werden sein Inhaber, und die bestätigte geschäftliche E-Mail wird als Ihr Nachweis für dieses Unternehmen erfasst.
submitCta: Bewerbung einreichen
submitDone: Bewerbung eingereicht. Das Prüfteam sieht sie sich an.
submitBlocked: Schließen Sie die Bewerbung ab und bestätigen Sie die geschäftliche E-Mail, bevor Sie einreichen.
submitIncomplete: Einige Pflichtangaben fehlen noch.
submitNeedsAttestation: Bestätigen Sie die Erklärung der vertretungsberechtigten Person vor dem Einreichen.
submitNeedsWorkEmail: Bestätigen Sie die geschäftliche E-Mail des Unternehmens vor dem Einreichen.
submitDomainTaken: Auf dieser Domain ist bereits ein anderes Unternehmen registriert. Wenden Sie sich an den Support, falls es Ihr Unternehmen ist.
submitNameTaken: Dieser öffentliche Anzeigename wird bereits verwendet. Wählen Sie einen anderen.
changesTitle: Das Prüfteam hat Änderungen verlangt
changesLead: Das Prüfteam hat diese Bewerbung angesehen und Änderungen verlangt, bevor sie weiterkommen kann.
changesNotesLabel: Was das Prüfteam verlangt hat
changesWhatNow: Korrigieren Sie die Angaben unten und senden Sie die Bewerbung zur erneuten Prüfung zurück. Solange sie offen ist, wird nichts veröffentlicht.
changesLockedFields: Die Domain des Unternehmens und die bestätigte geschäftliche E-Mail sind fest, sobald der Unternehmenseintrag existiert. Sie werden unten angezeigt, lassen sich aber nicht bearbeiten. Korrigieren Sie alles andere und senden Sie zurück.
fieldLocked: Nach dem Einreichen fest und nicht bearbeitbar.
claimLocked: Die Domain des Unternehmens und die geschäftliche E-Mail lassen sich nach dem Einreichen der Bewerbung nicht mehr ändern.
resubmitCta: Zur Prüfung zurücksenden
resubmitDone: Zur Prüfung zurückgesendet.
submittedTitle: Zur Prüfung eingereicht
submittedLead: Diese Bewerbung wurde eingereicht und wartet auf die Prüfung.
submittedIntro: Diese Bewerbung wurde eingereicht und kann hier nicht mehr bearbeitet werden. Das Prüfteam entscheidet, wie es weitergeht. Verlangt es Änderungen, öffnet sich diese Seite wieder mit genau dem, was verlangt wurde, und Sie können korrigieren und zurücksenden.
submittedCompany: Unternehmenseintrag
alreadySubmitted: Diese Bewerbung wurde bereits eingereicht und kann hier nicht mehr geändert werden.
brandTitle: Firmenlogo
brandIntro: Laden Sie das Logo hoch, das die Rangliste zeigen soll. Das Prüfteam kontrolliert es, bevor es irgendwo öffentlich erscheint, und bis zur Freigabe wird nichts öffentlich angezeigt.
brandNotYetTitle: Firmenlogo
brandNotYet: Das Logo gehört zum Unternehmenseintrag, daher wird dieser Bereich erst nach dem Einreichen der Bewerbung geöffnet.
brandNone: Noch kein Logo eingereicht.
brandStatePending: Wartet auf Prüfung
brandStateApproved: Freigegeben
brandStateRejected: Nicht akzeptiert
brandStateSuperseded: Ersetzt
brandPendingNote: Dieses Logo wartet auf das Prüfteam. Solange es wartet, wird es nicht öffentlich angezeigt.
brandApprovedNote: Dieses Logo ist freigegeben und darf auf öffentlichen Flächen von Origin Trophy angezeigt werden.
brandRejectedNote: Das Prüfteam hat dieses Logo nicht akzeptiert. Lesen Sie die Begründung und laden Sie einen Ersatz hoch.
brandRejectedLabel: Was das Prüfteam geschrieben hat
brandLivePrefix: Aktuell veröffentlicht:
brandReplacingNote: Ihr veröffentlichtes Logo bleibt online, während dieser Ersatz geprüft wird.
brandChoose: Bilddatei auswählen
brandLimits: PNG, JPEG oder WebP. Bis 256 KB, auf jeder Seite zwischen 64 und 4096 Pixel.
brandSelected: Ausgewählt:
brandPermissionLabel: Ihre Bestätigung
brandPermissionRequired: Bestätigen Sie die Erklärung vor dem Hochladen.
brandSubmitCta: Logo zur Prüfung einreichen
brandReplaceCta: Ersetzen und zur Prüfung senden
brandSubmitted: Logo eingereicht. Das Prüfteam sieht es sich an.
brandPreviewAlt: Das für dieses Unternehmen eingereichte Logo
brandNoFile: Wählen Sie zuerst eine Bilddatei aus.
brandTooLarge: Diese Datei ist größer als 256 KB. Exportieren Sie eine kleinere Version und versuchen Sie es erneut.
brandUnsupported: Diese Datei ist kein PNG-, JPEG- oder WebP-Bild. SVG-Dateien werden nicht akzeptiert.
brandMalformed: Diese Datei konnte nicht als Bild gelesen werden.
brandTooSmall: Dieses Bild ist an einer Seite kleiner als 64 Pixel.
brandTooManyPixels: Dieses Bild ist an einer Seite größer als 4096 Pixel.
brandStale: Diese Seite ist veraltet. Laden Sie sie neu und lesen Sie die Erklärung vor dem Hochladen erneut.
brandConflict: Das Logo dieses Unternehmens wurde an anderer Stelle geändert. Laden Sie neu, bevor Sie erneut hochladen.
brandStorageDown: Der Logo-Speicher ist im Moment nicht verfügbar. Es wurde nichts gespeichert; versuchen Sie es in Kürze erneut.
paymentTitle: Zahlungsschritt
paymentJoinNote: Ein genehmigtes Unternehmen zahlt auf seiner Bewerbungsseite. Zahlungen laufen im Testmodus, bis die endgültigen Zahlungsbedingungen veröffentlicht sind: Es wird noch kein echtes Geld eingezogen.
paymentNotYet: Der Zahlungsschritt gehört zum Unternehmenseintrag und wird daher erst geöffnet, wenn die Bewerbung eingereicht und vom Prüfteam freigegeben wurde.
paymentStateUnavailable: Nicht verfügbar
paymentUnavailable: Der Zahlungsschritt dieses Unternehmens konnte gerade nicht gelesen werden. Diese Seite kann deshalb nicht sagen, ob er geöffnet ist, was noch nötig wäre oder was Ihre Rolle damit tun könnte. Es wurde nichts geändert, bestellt oder abgebucht. Laden Sie die Seite neu; falls es weiter fehlschlägt, wenden Sie sich an den Support.
paymentStateLocked: Gesperrt
paymentStateUnlocked: Freigeschaltet
paymentLockedIntro: Hier erfolgt die Business-Eintrittszahlung, sobald das Prüfteam die Bewerbung freigibt. Sie ist noch nicht geöffnet.
paymentUnlockedIntro: Das Prüfteam hat dieses Business freigegeben, daher ist der Zahlungsschritt für dieses Unternehmen freigeschaltet.
paymentLockedWhy: Was noch fehlt
paymentBlockerApplicationMissing: Für dieses Unternehmen gibt es keinen Bewerbungseintrag. Wenden Sie sich an den Support.
paymentBlockerNotAccepted: Das Prüfteam hat diese Bewerbung noch nicht freigegeben.
paymentBlockerCompanyNotVerified: Dieses Unternehmen hat nicht den Status verifiziert.
paymentBlockerParticipantMissing: Für dieses Unternehmen gibt es keinen Teilnehmereintrag. Wenden Sie sich an den Support.
paymentBlockerNotBusiness: Der Teilnehmereintrag dieses Unternehmens ist kein Business-Teilnehmer.
paymentBlockerParticipantNotActive: Der Teilnehmereintrag dieses Unternehmens ist nicht aktiv und verifiziert.
paymentBlockerUnknown: Der Server hat den Zahlungsschritt für dieses Unternehmen nicht freigeschaltet.
paymentGapsTitle: Was auf unserer Seite noch eingeschränkt ist
paymentNoAmount: Der Eintrittspreis wird hier angezeigt, sobald der Schritt für dieses Unternehmen geöffnet ist.
paymentRoleReadOnly: Ihre Rolle in diesem Unternehmen ist Betrachter und damit nur lesend: Nur ein Inhaber oder ein Administrator kann für dieses Unternehmen zahlen.
paymentRoleMayPayLocked: Ihre Rolle in diesem Unternehmen ist Inhaber oder Administrator, also die Rolle, die eine Zahlung verlangt. Sie schaltet für sich allein nichts frei: Der Schritt bleibt für dieses Unternehmen gesperrt, bis ein Prüfer ihn genehmigt.
paymentRoleMayPayUnlocked: Ihre Rolle in diesem Unternehmen ist Inhaber oder Administrator, Sie können also für dieses Unternehmen zahlen.
paymentNothingCreated: Es wird nichts abgebucht, bevor Sie die Zahlung auf der Seite des Zahlungsanbieters bestätigen, und Ihr Platz erscheint erst, wenn der Anbieter sie bestätigt hat.
unauthorized: Dafür müssen Sie angemeldet sein.
emailUnverifiedGate: Bestätigen Sie zuerst Ihre Konto-E-Mail.
stateDraft: Nicht eingereicht
stateSubmitted: Wartet auf Prüfung
stateUnderReview: In Prüfung
stateChangesRequested: Änderungen verlangt
stateAccepted: Angenommen
stateRejected: Nicht angenommen
fieldInvalidDomain: Geben Sie nur die Domain des Unternehmens ein, zum Beispiel example.com.
fieldInvalidWebsite: Geben Sie eine vollständige Webadresse ein, zum Beispiel https://www.example.com.
claimAlreadyVerified: Die geschäftliche E-Mail auf dieser Domain ist bereits bestätigt. Sie müssen sie nicht erneut bestätigen.
claimVerifiedField: Bestätigt. Wenn Sie es ändern, muss die geschäftliche E-Mail erneut bestätigt werden.
claimEditedReverify: Die Domain des Unternehmens oder die geschäftliche E-Mail hat sich nach der Bestätigung geändert. Speichern Sie den Entwurf und bestätigen Sie die geschäftliche E-Mail vor dem Einreichen erneut.
claimEditedSaveFirst: Speichern Sie zuerst den Entwurf. Die Bestätigung geht an die gespeicherte geschäftliche E-Mail.
submitNeedsReverify: Die Domain des Unternehmens oder die geschäftliche E-Mail hat sich nach der Bestätigung geändert. Bestätigen Sie die geschäftliche E-Mail vor dem Einreichen erneut.
paymentGapLive: Zahlungen laufen im Testmodus: Es wird noch kein echtes Geld eingezogen. Echte Zahlungen werden geöffnet, sobald die endgültigen Zahlungsbedingungen veröffentlicht und aktiviert sind.
paymentGapProvider: Der Zahlungsanbieter ist auf dieser Website noch nicht angebunden, daher kann sich kein Checkout öffnen.
paymentGapTermsDraft: Die Zahlungsbedingungen sind ein Entwurf zur rechtlichen Prüfung. Ein Unternehmen akzeptiert sie für eine Testzahlung; die endgültigen Bedingungen werden vor jeder echten Zahlung erneut angezeigt und müssen erneut akzeptiert werden.
checkoutQuoteUnavailable: Der Preis konnte gerade nicht gelesen werden, daher kann sich die Zahlung nicht öffnen. Laden Sie die Seite in einem Moment neu.
checkoutSettling: Ein Checkout für dieses Unternehmen wurde ohne bestätigte Zahlung beendet. Wurde bezahlt, ist die Bestätigung des Anbieters noch unterwegs und der Eintrag erscheint hier, sobald sie eintrifft; andernfalls kann eine neue Zahlung gestartet werden ab
checkoutTitle: Ihr Eintrag
checkoutTierFoundingTen: Founding Ten
checkoutTierEarlyFounders: Early Founders
checkoutTierStandard: Standard
checkoutMinimum: Mindestbetrag für Ihre Stufe
checkoutFoundingOpen: Founding-Ten-Plätze, die noch nicht durch eine bestätigte Zahlung vergeben sind
checkoutAmountLabel: Betrag in Euro
checkoutAmountHint: Mindestens der Mindestbetrag. Der gesamte Betrag zählt als Unterstützung: Eine höhere bestätigte Summe ergibt eine höhere gesponserte Position. Es ist weder eine Auszeichnung noch eine Qualitätsbewertung.
checkoutTermsTitle: Zahlungsbedingungen (Entwurf zur rechtlichen Prüfung)
checkoutMethods: Karte, Apple Pay oder Google Pay auf der sicheren Seite von Stripe. Testmodus: Es wird kein echtes Geld eingezogen.
checkoutPay: Weiter zur sicheren Zahlung
checkoutResume: Eine Zahlung für dieses Unternehmen ist bereits geöffnet und hält ihren Preis bis
checkoutResumeCta: Diese Zahlung fortsetzen
checkoutWorking: Die sichere Zahlungsseite wird geöffnet…
checkoutProcessing: Danke. Der Zahlungsanbieter hat die Zahlung noch nicht bestätigt – die Rückkehr auf diese Seite ist keine Bestätigung. Dies ist eine Testzahlung: Nach der Bestätigung wird sie nur zu Testzwecken erfasst und erscheint nie im öffentlichen Ranking.
checkoutCancelled: Der Checkout wurde ohne Zahlung geschlossen, daher wurde nichts abgebucht. Der Platz dieses Unternehmens bleibt bis zur unten genannten Zeit reserviert; setzen Sie die Zahlung fort, um ihn zu nutzen.
checkoutEntered: Die Eintrittszahlung dieses Unternehmens ist bestätigt.
checkoutClosed: Die Kampagne ist geschlossen, daher kann jetzt kein Eintritt bezahlt werden.
checkoutPricingMissing: Es ist noch kein Preis hinterlegt, daher kann jetzt kein Eintritt bezahlt werden.
checkoutErrorAmount: Geben Sie einen Betrag in Euro ein, zum Beispiel 25 oder 25.50.
checkoutErrorBelowMinimum: Der Betrag liegt unter dem Mindestbetrag für Ihre Stufe.
checkoutErrorTooLarge: Der Betrag liegt über dem, was eine Zahlung tragen kann.
checkoutErrorTerms: Akzeptieren Sie die Zahlungsbedingungen, um fortzufahren.
checkoutErrorStale: Die Zahlungsbedingungen haben sich geändert. Laden Sie die Seite neu, lesen Sie sie erneut und akzeptieren Sie die aktuelle Fassung.
checkoutErrorQuoteChanged: Der letzte Platz zum bisherigen Preis wurde vergeben, während Sie sich entschieden haben, daher hat sich der Mindestbetrag geändert. Prüfen Sie den neuen Mindestbetrag und fahren Sie fort.
checkoutErrorProvider: Der Zahlungsanbieter hat nicht geantwortet. Es wurde nichts abgebucht; versuchen Sie es gleich noch einmal.
checkoutErrorUnavailable: Zahlungen können auf dieser Website gerade nicht geöffnet werden. Es wurde nichts abgebucht.
checkoutErrorForbidden: Nur ein Inhaber oder Administrator dieses genehmigten Unternehmens kann dafür zahlen.
checkoutErrorEntered: Die Eintrittszahlung dieses Unternehmens ist bereits bestätigt.
checkoutErrorGeneric: Etwas ist schiefgelaufen. Es wurde nichts abgebucht.
checkoutErrorRateLimited: Zu viele Versuche in kurzer Zeit. Es wurde nichts abgebucht; warten Sie ein paar Minuten und versuchen Sie es erneut.
checkoutErrorTooMany: Dieses Unternehmen hat heute drei Checkout-Versuche gestartet, die nicht mit einer bestätigten Zahlung endeten. Es wurde nichts abgebucht; morgen kann ein neuer starten. Erfolgreiche Zahlungen zählen nicht zu diesem Limit.
checkoutReentry: Eine Zahlung dieses Unternehmens wurde durch einen zu seinen Ungunsten entschiedenen Bankstreit zurückgenommen, daher braucht ein neuer Checkout zuerst unsere Freigabe. Ein Operator erteilt sie von Hand; es wurde nichts abgebucht und für dieses Unternehmen wird nichts reserviert.
checkoutErrorReentry: Ein neuer Checkout kann erst starten, wenn wir die Rückkehr dieses Unternehmens nach dem Bankstreit freigeben. Es wurde nichts abgebucht.
checkoutErrorSettling: Ein Checkout für dieses Unternehmen wird möglicherweise noch bestätigt. Es wurde nichts Neues gestartet; laden Sie die Seite in einer Weile neu.
topupTitle: Unterstützung aufstocken
topupIntro: Ihr Unternehmen hat seinen Eintrag bereits. Eine Aufstockung fügt weitere Werbeunterstützung hinzu: Eine höhere bestätigte Summe ergibt eine höhere gesponserte Position. Das ist kommerzielle Sichtbarkeit – keine Qualitätsbewertung, keine Auszeichnung und kein offizielles Games- oder Trophy-Ergebnis, und diese lassen sich nicht kaufen.
topupCurrent: Aktuell bestätigte Unterstützung
topupCurrentRank: Aktuelle Position im Testranking
topupMinimum: Mindestaufstockung
topupAmountLabel: Eigener Betrag in Euro
topupAmountHint: Mindestens der Mindestbetrag. Nur bestätigte Zahlungen zählen, und eine Rückerstattung oder ein verlorener Streit nimmt nur die Unterstützung dieser einen Zahlung zurück.
topupPresetsLabel: Betrag wählen
topupSuggested: Empfohlen
topupDisputeOpen: Bei einer Zahlung dieses Unternehmens ist ein Streitfall offen, daher kann keine Aufstockung starten, bis er entschieden ist. Es wurde nichts abgebucht.
topupPreviewTitle: Vorläufige Wirkung dieser Aufstockung
topupProvisional: Vorläufig: jetzt aus der bestätigten Unterstützung anderer Unternehmen berechnet. Ihre Position steht erst fest, wenn die Zahlung bestätigt ist, und die Unterstützung anderer Unternehmen kann sich bis dahin ändern.
topupProposed: Vorgeschlagene Aufstockung
topupAfter: Unterstützung nach Bestätigung
topupRankNow: Position jetzt
topupRankAfter: Position nach Bestätigung
topupNotListed: Nicht im Ranking aufgeführt: Dieses Unternehmen ist derzeit nicht für eine Position berechtigt, daher wird keine angezeigt.
topupNoPosition: noch keine
topupPreviewWorking: Die vorläufige Wirkung wird berechnet…
topupPreviewUnavailable: Die vorläufige Wirkung konnte gerade nicht berechnet werden. Sie können trotzdem zahlen; nichts davon ändert den Betrag.
topupNoEntry: Aufstockungen sind möglich, sobald die Eintrittszahlung dieses Unternehmens bestätigt ist. Es gibt noch keinen Eintrag, dem Unterstützung hinzugefügt werden könnte.
topupDisabled: Aufstockungen sind für diese Kampagne abgeschaltet.
topupClosed: Die Kampagne ist geschlossen, daher kann jetzt keine Aufstockung bezahlt werden.
topupPricingMissing: Es ist keine Preiskonfiguration verfügbar, daher kann jetzt keine Aufstockung bezahlt werden.
topupUnavailable: Die Aufstockungsbedingungen konnten gerade nicht gelesen werden. Laden Sie die Seite in einem Moment neu.
topupSettling: Ein Aufstockungs-Checkout für dieses Unternehmen wurde ohne bestätigte Zahlung beendet. Wurde bezahlt, ist die Bestätigung des Anbieters noch unterwegs und die Unterstützung erscheint hier, sobald sie eintrifft; andernfalls kann eine neue Aufstockung gestartet werden ab
topupResume: Eine Aufstockung für dieses Unternehmen ist bereits geöffnet und behält ihre Bedingungen bis
topupResumeCta: Diese Aufstockung fortsetzen
topupPay: Weiter zur sicheren Aufstockungszahlung
topupProcessing: Danke. Der Zahlungsanbieter hat die Aufstockung noch nicht bestätigt – die Rückkehr auf diese Seite ist keine Bestätigung, und keine Position ändert sich, bevor sie bestätigt ist. Dies ist eine Testzahlung: Sie wird zu Testzwecken erfasst und erscheint nie im öffentlichen Ranking.
topupCancelled: Der Aufstockungs-Checkout wurde ohne Zahlung geschlossen, daher wurde nichts abgebucht. Er bleibt bis zur unten genannten Zeit offen; setzen Sie ihn fort, um ihn zu nutzen.
topupViewerOnly: Ihre Rolle in diesem Unternehmen ist Betrachter und damit nur lesend: Nur ein Inhaber oder ein Administrator kann Unterstützung hinzufügen.
topupErrorBelowMinimum: Der Betrag liegt unter der Mindestaufstockung.
topupErrorNoEntry: Dieses Unternehmen hat keinen bestätigten Eintrag, dem Unterstützung hinzugefügt werden könnte.
topupErrorDisabled: Aufstockungen sind für diese Kampagne abgeschaltet. Es wurde nichts abgebucht.
topupErrorQuoteChanged: Die Aufstockungsbedingungen haben sich geändert, während Sie sich entschieden haben. Prüfen Sie sie und fahren Sie fort.
topupErrorPendingDiffers: Für dieses Unternehmen ist bereits eine Aufstockung mit einem anderen Betrag geöffnet, daher wurde nichts Neues gestartet und nichts abgebucht. Der Betrag unten gehört zu dieser offenen Aufstockung; setzen Sie sie fort oder warten Sie, bis sie abläuft, um einen anderen Betrag zu starten.
topupErrorTooMany: Dieses Unternehmen hat heute drei Checkout-Versuche (Eintritt und Aufstockungen zusammen) gestartet, die nicht mit einer bestätigten Zahlung endeten. Es wurde nichts abgebucht; morgen kann ein neuer starten. Erfolgreiche Zahlungen zählen nicht zu diesem Limit.
topupErrorDisputeOpen: Bei einer Zahlung dieses Unternehmens ist ein Streitfall offen, daher kann keine Aufstockung starten, bis er entschieden ist. Es wurde nichts abgebucht.
topupDailyCap: Dieses Unternehmen hat sein Tageslimit für Aufstockungen erreicht: In jedem Zeitraum von 24 Stunden zählen bezahlte sowie noch offene oder in Bestätigung befindliche Aufstockungen dazu. Das Limit schützt vor Kartentests. Es wurde nichts abgebucht. Eine neue Aufstockung kann starten, sobald die frühere mehr als 24 Stunden alt ist, oder bitten Sie den Support um eine vorübergehende Ausnahme.
topupErrorDailyCap: Dieses Unternehmen hat sein Tageslimit für Aufstockungen erreicht (bezahlte, offene oder in Bestätigung befindliche Aufstockungen der letzten 24 Stunden), das vor Kartentests schützt. Es wurde nichts abgebucht. Eine neue Aufstockung kann starten, sobald die frühere mehr als 24 Stunden alt ist, oder bitten Sie den Support um eine vorübergehende Ausnahme.
topupLeftOne: Heute noch 1 Aufstockung übrig
topupLeftMany: Heute noch {n} Aufstockungen übrig
topupLeftNone: Heute keine Aufstockungen mehr übrig
signUpUnavailable: Die Registrierung ist vorübergehend nicht verfügbar. Bitte versuchen Sie es später erneut.
verificationMailDeferred: Ihr Konto wurde erstellt, aber die Bestätigungs-E-Mail konnte gerade nicht gesendet werden. Melden Sie sich an und lassen Sie sich in Ihrem Konto eine neue Bestätigung senden.
`);
