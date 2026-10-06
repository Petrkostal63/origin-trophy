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
paymentJoinNote: Die Zahlung ist nicht geöffnet. Bei einem freigegebenen Business wird der Zahlungsschritt auf der Bewerbungsseite freigeschaltet, aber der Checkout ist noch nicht gebaut und die Zahlungs-, Erstattungs- und Kündigungsbedingungen sind nicht endgültig. Daher kann keine Zahlung gestartet werden, und nichts auf dieser Website erfasst Kartendaten.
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
paymentGapsTitle: Warum die Zahlung noch nicht abgeschlossen werden kann
paymentGapCheckout: Der Checkout ist noch nicht gebaut. Es kann keine Zahlung gestartet werden, nirgends werden Kartendaten erfasst, und auf dieser Seite wird kein Geld eingezogen.
paymentGapTerms: Die Zahlungs-, Erstattungs- und Kündigungsbedingungen sind noch nicht festgelegt. Origin Trophy belastet ein Unternehmen erst, wenn sie existieren und Sie sie akzeptiert haben.
paymentNoAmount: Ein Preis wird hier bewusst nicht genannt: Die Eintrittsstufe berechnet der Server, sobald der Checkout gebaut ist, und eine Betragsangabe vorher wäre nicht verbindlich.
paymentRoleReadOnly: Ihre Rolle bei diesem Unternehmen ist Betrachter, also nur lesend. Eine Zahlung zu starten wird Inhabern oder Administratoren vorbehalten sein, und auch das genügt allein nicht: Der Schritt dieses Unternehmens muss durch die Freigabe des Prüfteams freigeschaltet sein, und die Zahlung muss auf unserer Seite geöffnet sein.
paymentRoleMayPayLocked: Ihre Rolle bei diesem Unternehmen ist Inhaber oder Administrator, also die Rolle, die eine Zahlung erfordern wird. Sie schaltet allein nichts frei: Der Schritt bleibt für dieses Unternehmen gesperrt, bis das Prüfteam freigibt, und bis dahin für jede Rolle. Außerdem muss die Zahlung auf unserer Seite geöffnet sein, und das ist sie nicht.
paymentRoleMayPayUnlocked: Ihre Rolle bei diesem Unternehmen ist Inhaber oder Administrator, also die Rolle, die eine Zahlung erfordern wird. Das heißt dennoch nicht, dass bezahlt werden kann: Die Freigabe des Unternehmens ist nur eine der Bedingungen, und die oben genannten liegen auf unserer Seite und sind noch nicht erfüllt.
paymentNothingCreated: Es wurde nichts bestellt, abgebucht oder reserviert, und diese Seite hat keine Ranglistenposition erzeugt oder zugesagt.
unauthorized: Dafür müssen Sie angemeldet sein.
emailUnverifiedGate: Bestätigen Sie zuerst Ihre Konto-E-Mail.
languageSaveFailed: Sie sind angemeldet, aber die Sprache Ihrer E-Mails konnte nicht gespeichert werden. Versuchen Sie es erneut oder
languageSaveContinue: weiter zu Ihrem Konto
languageSaveRetryCta: Speichern der Sprache erneut versuchen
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
`);
