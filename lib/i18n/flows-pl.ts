import { parseFlows } from "./parse.ts";
export const flowsPl=parseFlows("pl",`
signIn: Zaloguj się
signUp: Utwórz konto
signOut: Wyloguj się
account: Konto
register: Rejestracja
email: E-mail
password: Hasło
signInTitle: Logowanie do Origin Trophy
signInIntro: Użyj e-maila i hasła z rejestracji.
signUpTitle: Utwórz konto w Origin Trophy
signUpIntro: Twój e-mail do logowania może być adresem prywatnym. Osobny służbowy e-mail firmy potwierdzisz później, przy zgłoszeniu firmy.
passwordHint: Co najmniej 12 znaków. Długość liczy się bardziej niż symbole.
submitting: Przetwarzanie…
retry: Spróbuj ponownie
signInCta: Zaloguj się
signUpCta: Utwórz konto
haveAccount: Masz już konto?
noAccount: Nie masz jeszcze konta?
signUpAccepted: Sprawdź skrzynkę odbiorczą. Jeśli ten adres nie jest jeszcze zarejestrowany, potwierdzenie jest w drodze.
signUpNeutral: Odpowiadamy tak samo, niezależnie od tego, czy adres jest już zarejestrowany, więc ta strona nie pozwala sprawdzić, kto ma konto.
signedOut: Wylogowanie zakończone.
invalidCredentials: Ta kombinacja e-maila i hasła nie została zaakceptowana.
secondFactor: Kod weryfikacyjny
secondFactorHint: Sześciocyfrowy kod z Twojej aplikacji uwierzytelniającej.
secondFactorWanted: Wpisz kod weryfikacyjny z aplikacji uwierzytelniającej.
emailRequired: Wpisz adres e-mail swojego konta.
passwordRequired: Wpisz swoje hasło.
passwordTooShort: Hasło musi mieć co najmniej 12 znaków.
credentialsRejected: Ten e-mail lub hasło nie zostały zaakceptowane. Użyj prawidłowego adresu e-mail i hasła o długości co najmniej 12 znaków.
genericFailure: Coś poszło nie tak. Nic nie zostało zapisane.
rateLimited: Zbyt wiele prób. Poczekaj chwilę i spróbuj ponownie.
offline: Nie udało się połączyć z serwerem. Sprawdź połączenie i spróbuj ponownie.
verifyEmailTitle: Potwierdź swój e-mail
verifyEmailIntro: Otwórz link potwierdzający, który Ci wysłaliśmy. Kod z tej wiadomości możesz też wkleić tutaj.
verifyEmailCta: Potwierdź e-mail
verifyEmailDone: E-mail Twojego konta został potwierdzony.
verifyEmailFailed: Ten link potwierdzający jest nieprawidłowy, wygasł lub został już użyty.
verifyEmailResend: Wyślij nowe potwierdzenie
verifyEmailPending: E-mail Twojego konta nie został jeszcze potwierdzony.
verifyEmailVerified: E-mail konta potwierdzony
tokenLabel: Kod potwierdzający
forgotPassword: Nie pamiętasz hasła?
forgotTitle: Zresetuj hasło
forgotIntro: Wpisz e-mail z rejestracji. Jeśli należy do jakiegoś konta, wyślemy link do ustawienia nowego hasła. Link działa jednorazowo i wygasa po godzinie.
forgotCta: Wyślij link do resetu
resetRequested: Jeśli ten adres należy do jakiegoś konta, link do resetu jest w drodze. Sprawdź skrzynkę odbiorczą, a jeśli go tam nie ma, folder ze spamem.
resetTitle: Wybierz nowe hasło
resetIntro: Wybierz nowe hasło do swojego konta. Po jego zmianie wszystkie aktywne sesje zostaną wylogowane.
resetCodeLabel: Kod resetu
newPassword: Nowe hasło
resetCta: Zapisz nowe hasło
resetDone: Hasło zostało zmienione, a wszystkie sesje wylogowane. Zaloguj się nowym hasłem.
resetInvalid: Ten link już nie działa: został użyty, wygasł albo zastąpił go nowszy. Poproś o nowy.
resetRequestAgain: Poproś o nowy link
mailDeferred: Wysyłanie e-maili nie jest jeszcze włączone, więc w tej chwili nie można wysłać żadnej wiadomości. To zaplanowana praca, a nie błąd po Twojej stronie.
accountTitle: Twoje konto
accountEmail: E-mail konta
accountWorkEmail: Służbowy e-mail firmy
accountNotVerified: Niepotwierdzony
accountVerified: Potwierdzony
joinTitleNew: Dołącz do Origin Trophy
joinIntroNew: Dwa światy uczestników, oceniane osobno i nigdy nie mieszane.
joinBusiness: Firmy
joinBusinessDesc: Spółki, marki i organizacje. Ta ścieżka jest teraz otwarta.
joinBusinessCta: Rozpocznij zgłoszenie firmy
joinBusinessResume: Wróć do zgłoszenia firmy
joinPeople: Osoby
joinPeopleDesc: Osoby prywatne, twórcy, sportowcy i osoby publiczne. Wkrótce: rejestracja osób nie jest otwarta i nic tutaj nie można jeszcze rozpocząć.
joinPeopleBadge: Wkrótce
joinSignInFirst: Zaloguj się, aby rozpocząć zgłoszenie firmy.
joinVerifyFirst: Potwierdź e-mail konta, zanim rozpoczniesz zgłoszenie firmy.
joinBusinessChanges: Dokończ zmiany, o które poprosił zespół weryfikacji
joinBusinessView: Zobacz wysłane zgłoszenie firmy
joinChangesNote: Zespół weryfikacji poprosił o zmiany, zanim to zgłoszenie będzie mogło iść dalej.
joinSubmittedNote: To zgłoszenie zostało wysłane. Otwórz je, aby zobaczyć jego aktualny stan.
applicationTitle: Zgłoszenie firmy
applicationIntro: Zapisywane na bieżąco. Możesz zamknąć tę stronę i wrócić do niej później.
legalName: Pełna nazwa prawna firmy
legalNameHint: Dokładnie tak, jak w rejestrze.
registrationNumber: Numer rejestrowy firmy
registrationNumberHint: Identyfikator, pod którym firma jest zarejestrowana, dokładnie tak, jak figuruje w rejestrze.
displayName: Publiczna nazwa wyświetlana
displayNameHint: Tak firma pojawi się w rankingu.
domain: Oficjalna domena firmy
domainHint: Tylko domena, na przykład example.com. Jeśli wkleisz pełny adres, usuniemy za Ciebie https://, www. i ścieżkę.
workEmail: Służbowy e-mail w tej domenie
workEmailHint: Musi to być skrzynka w domenie podanej wyżej. Jest oddzielony od e-maila do logowania.
country: Główny kraj
countryHint: Dwuliterowy kod kraju, na przykład CZ.
sector: Branża
website: Strona internetowa
websiteHint: Pełny adres, na przykład https://www.example.com. Jeśli pominiesz https://, dodamy go.
summary: Krótki opis publiczny
summaryHint: Opcjonalnie. Po zatwierdzeniu wyświetlany w profilu publicznym.
attestation: Mam upoważnienie do reprezentowania tej firmy, a powyższe dane są prawdziwe.
attestationRecorded: Oświadczenie przedstawiciela zapisane
attestationNeedsDetails: Zanim to potwierdzisz, uzupełnij wymagane dane firmy.
attestationWithdrawn: Zmieniły się dane objęte oświadczeniem, więc zostało wycofane. Potwierdź je ponownie.
saveDraft: Zapisz szkic
saved: Szkic zapisany
savedAt: Ostatnio zapisano
resumed: Wznowiono zapisane zgłoszenie.
conflict: To zgłoszenie zostało zmienione w innym miejscu. Przed ponownym zapisem wczytaj stronę ponownie, aby mieć najnowszą wersję.
reload: Wczytaj ponownie
missing: Jeszcze potrzebne:
fieldInvalid: Sprawdź to pole.
claimTitle: Potwierdź służbowy e-mail firmy
claimIntro: Status firmy wynika z udowodnienia, że masz dostęp do skrzynki w domenie firmy. E-mail do logowania nie wystarcza, a jego potwierdzenie nie potwierdza firmy.
claimSend: Wyślij potwierdzenie na służbowy e-mail
claimSent: Potwierdzenie dla służbowego e-maila czeka w kolejce.
claimPending: Potwierdzenie oczekuje
claimVerified: Służbowy e-mail potwierdzony
claimUnverified: Jeszcze niepotwierdzony
claimManual: Zażądano ręcznej weryfikacji
claimNeedsEmail: Najpierw wpisz domenę firmy i służbowy e-mail w tej domenie.
claimVerifyTitle: Potwierdź służbowy e-mail firmy
claimVerifyCta: Potwierdź służbowy e-mail
claimVerifyDone: Służbowy e-mail firmy został potwierdzony.
claimVerifyFailed: Ten link potwierdzający jest nieprawidłowy, wygasł lub został już użyty. Poproś o nowy w zgłoszeniu.
manualTitle: Nie możesz użyć ścieżki automatycznej?
manualIntro: Niektóre firmy nie mogą odebrać potwierdzenia w zgłoszonej domenie: wspólna skrzynka, której nikt nie czyta, domena nieprzyjmująca poczty zewnętrznej, pracownicy w innej domenie. Opisz sytuację, a zespół weryfikacji ją rozpatrzy. To prośba, a nie zatwierdzenie, i sama niczego nie przyznaje.
manualReason: Dlaczego automatyczne potwierdzenie nie może zadziałać
manualCta: Poproś o ręczną weryfikację
manualDone: Zażądano ręcznej weryfikacji. Zespół weryfikacji się odezwie.
manualTooShort: Opisz sytuację w co najmniej 20 znakach.
submitTitle: Wyślij do weryfikacji
termsTitle: Warunki uczestnictwa firm
termsLead: Wysłanie zgłoszenia wymaga zaakceptowania aktualnych warunków uczestnictwa firm. Ta akceptacja jest odrębna od oświadczenia przedstawiciela i od wszelkiego potwierdzenia dotyczącego logo.
termsReadLink: Przeczytaj warunki uczestnictwa firm (otwiera się w nowej karcie)
termsVersionLabel: Wersja
termsRequired: Przed wysłaniem przeczytaj i zaakceptuj warunki uczestnictwa firm.
submitNeedsTerms: Przed wysłaniem zaakceptuj warunki uczestnictwa firm.
submitTermsStale: Warunki uczestnictwa firm zmieniły się, gdy ta strona była otwarta. Wczytaj stronę ponownie, przeczytaj aktualną wersję i zaakceptuj ją przed wysłaniem.
submitIntro: Wysłanie przekazuje to zgłoszenie zespołowi weryfikacji. Tworzy rekord firmy, czyni Cię jego właścicielem i zapisuje potwierdzony służbowy e-mail jako Twój dowód dla tej firmy.
submitCta: Wyślij zgłoszenie
submitDone: Zgłoszenie wysłane. Zespół weryfikacji się nim zajmie.
submitBlocked: Dokończ zgłoszenie i potwierdź służbowy e-mail przed wysłaniem.
submitIncomplete: Nadal brakuje niektórych wymaganych danych.
submitNeedsAttestation: Przed wysłaniem potwierdź oświadczenie przedstawiciela.
submitNeedsWorkEmail: Przed wysłaniem potwierdź służbowy e-mail firmy.
submitDomainTaken: W tej domenie jest już zarejestrowana inna firma. Jeśli to Twoja firma, skontaktuj się z pomocą techniczną.
submitNameTaken: Ta nazwa publiczna jest już używana. Wybierz inną.
changesTitle: Zespół weryfikacji poprosił o zmiany
changesLead: Zespół weryfikacji przejrzał to zgłoszenie i poprosił o zmiany, zanim będzie mogło iść dalej.
changesNotesLabel: O co poprosił zespół weryfikacji
changesWhatNow: Popraw poniższe dane i odeślij zgłoszenie do weryfikacji. Dopóki jest otwarte, nic nie jest publikowane.
changesLockedFields: Domena firmy i potwierdzony służbowy e-mail są niezmienne po utworzeniu rekordu firmy, więc są pokazane poniżej, ale nie można ich edytować. Popraw wszystko inne i odeślij.
fieldLocked: Niezmienne po wysłaniu, nie można edytować.
claimLocked: Domeny firmy i służbowego e-maila nie można zmienić po wysłaniu zgłoszenia.
resubmitCta: Odeślij do weryfikacji
resubmitDone: Odesłano do weryfikacji.
submittedTitle: Wysłano do weryfikacji
submittedLead: To zgłoszenie zostało wysłane i czeka na weryfikację.
submittedIntro: To zgłoszenie zostało wysłane i nie można go tu już edytować. O dalszych krokach decyduje zespół weryfikacji. Jeśli poprosi o zmiany, ta strona otworzy się ponownie z dokładnie tym, o co poproszono, a Ty będziesz mieć możliwość poprawienia i odesłania.
submittedCompany: Rekord firmy
alreadySubmitted: To zgłoszenie zostało już wysłane, więc nie można go tu już zmieniać.
brandTitle: Logo firmy
brandIntro: Prześlij logo, które ma pokazywać ranking. Zespół weryfikacji sprawdza je, zanim pojawi się gdziekolwiek publicznie, i nic nie jest pokazywane publicznie, dopóki go nie zatwierdzi.
brandNotYetTitle: Logo firmy
brandNotYet: Logo należy do rekordu firmy, więc ta sekcja otwiera się po wysłaniu zgłoszenia.
brandNone: Nie wysłano jeszcze żadnego logo.
brandStatePending: Czeka na weryfikację
brandStateApproved: Zatwierdzone
brandStateRejected: Nie zaakceptowano
brandStateSuperseded: Zastąpione
brandPendingNote: To logo czeka na zespół weryfikacji. Dopóki czeka, nie jest pokazywane publicznie.
brandApprovedNote: To logo jest zatwierdzone i może być pokazywane w publicznych miejscach Origin Trophy.
brandRejectedNote: Zespół weryfikacji nie zaakceptował tego logo. Przeczytaj jego uwagi, a potem prześlij zamiennik.
brandRejectedLabel: Co napisał zespół weryfikacji
brandLivePrefix: Obecnie opublikowane:
brandReplacingNote: Opublikowane logo pozostaje widoczne, gdy ten zamiennik jest sprawdzany.
brandChoose: Wybierz plik obrazu
brandLimits: PNG, JPEG lub WebP. Do 256 KB, od 64 do 4096 pikseli z każdej strony.
brandSelected: Wybrano:
brandPermissionLabel: Twoje potwierdzenie
brandPermissionRequired: Przed przesłaniem potwierdź oświadczenie.
brandSubmitCta: Wyślij logo do weryfikacji
brandReplaceCta: Zastąp i wyślij do weryfikacji
brandSubmitted: Logo wysłane. Zespół weryfikacji się nim zajmie.
brandPreviewAlt: Logo wysłane dla tej firmy
brandNoFile: Najpierw wybierz plik obrazu.
brandTooLarge: Ten plik jest większy niż 256 KB. Wyeksportuj mniejszą wersję i spróbuj ponownie.
brandUnsupported: Ten plik nie jest obrazem PNG, JPEG ani WebP. Pliki SVG nie są akceptowane.
brandMalformed: Nie udało się odczytać tego pliku jako obrazu.
brandTooSmall: Ten obraz ma z jednej strony mniej niż 64 piksele.
brandTooManyPixels: Ten obraz ma z jednej strony więcej niż 4096 pikseli.
brandStale: Ta strona jest nieaktualna. Wczytaj ją ponownie i przeczytaj oświadczenie jeszcze raz przed przesłaniem.
brandConflict: Logo tej firmy zmieniło się w innym miejscu. Przed ponownym przesłaniem wczytaj stronę ponownie.
brandStorageDown: Magazyn logo jest w tej chwili niedostępny. Nic nie zapisano; spróbuj ponownie za chwilę.
paymentTitle: Etap płatności
paymentJoinNote: Płatność nie jest otwarta. U zatwierdzonej firmy etap płatności odblokowuje się na stronie zgłoszenia, ale kasa nie została jeszcze zbudowana, a warunki płatności, zwrotów i anulowania nie są ostateczne, więc nie można rozpocząć żadnej płatności i nic na tej stronie nie zbiera danych karty.
paymentNotYet: Etap płatności należy do rekordu firmy, więc otwiera się po wysłaniu zgłoszenia i jego zatwierdzeniu przez zespół weryfikacji.
paymentStateUnavailable: Niedostępne
paymentUnavailable: Nie udało się teraz odczytać etapu płatności tej firmy. Ta strona nie może więc powiedzieć, czy jest otwarty, czego jeszcze brakuje ani co mogłaby z nim zrobić Twoja rola. Nic nie zmieniono, nie zamówiono ani nie pobrano. Wczytaj stronę ponownie; jeśli problem się powtarza, skontaktuj się z pomocą techniczną.
paymentStateLocked: Zablokowany
paymentStateUnlocked: Odblokowany
paymentLockedIntro: Tutaj nastąpi wpisowa płatność firmy, gdy zespół weryfikacji zatwierdzi zgłoszenie. Nie jest jeszcze otwarta.
paymentUnlockedIntro: Zespół weryfikacji zatwierdził tę firmę, więc etap płatności jest dla niej odblokowany.
paymentLockedWhy: Czego jeszcze brakuje
paymentBlockerApplicationMissing: Ta firma nie ma rekordu zgłoszenia. Skontaktuj się z pomocą techniczną.
paymentBlockerNotAccepted: Zespół weryfikacji nie zatwierdził jeszcze tego zgłoszenia.
paymentBlockerCompanyNotVerified: Ta firma nie ma statusu zweryfikowanej.
paymentBlockerParticipantMissing: Ta firma nie ma rekordu uczestnika. Skontaktuj się z pomocą techniczną.
paymentBlockerNotBusiness: Rekord uczestnika tej firmy nie jest rekordem uczestnika typu firma.
paymentBlockerParticipantNotActive: Rekord uczestnika tej firmy nie jest aktywny i zweryfikowany.
paymentBlockerUnknown: Serwer nie odblokował etapu płatności dla tej firmy.
paymentGapsTitle: Dlaczego płatności nie można jeszcze zakończyć
paymentGapCheckout: Kasa nie została jeszcze zbudowana. Nie można rozpocząć żadnej płatności, nigdzie nie są zbierane dane karty i nic na tej stronie nie pobiera pieniędzy.
paymentGapTerms: Warunki płatności, zwrotów i anulowania nie zostały ostatecznie ustalone. Origin Trophy nie obciąży firmy, zanim będą istnieć i zanim je zaakceptujesz.
paymentNoAmount: Cena nie jest tu pokazana celowo: poziom wejścia obliczy serwer po zbudowaniu kasy, a podanie kwoty wcześniej nie byłoby wiążące.
paymentRoleReadOnly: Twoja rola w tej firmie to Czytelnik, tylko do odczytu. Rozpoczęcie płatności będzie zarezerwowane dla Właściciela lub Administratora, a nawet to samo nie wystarczy: etap tej firmy musi odblokować zatwierdzenie przez zespół weryfikacji, a płatność musi być otwarta po naszej stronie.
paymentRoleMayPayLocked: Twoja rola w tej firmie to Właściciel lub Administrator, czyli rola, której będzie wymagać płatność. Sama niczego nie odblokowuje: etap pozostaje zamknięty dla tej firmy, dopóki zespół weryfikacji go nie zatwierdzi, a do tego czasu jest zamknięty dla każdej roli. Płatność musi być też otwarta po naszej stronie, a nie jest.
paymentRoleMayPayUnlocked: Twoja rola w tej firmie to Właściciel lub Administrator, czyli rola, której będzie wymagać płatność. To nadal nie znaczy, że można zapłacić: zatwierdzenie firmy to tylko jeden z warunków, a wymienione wyżej leżą po naszej stronie i nie są jeszcze spełnione.
paymentNothingCreated: Nic nie zamówiono, nie pobrano ani nie zarezerwowano, a ta strona nie utworzyła ani nie obiecała żadnej pozycji w rankingu.
unauthorized: Aby to zrobić, musisz się zalogować.
emailUnverifiedGate: Najpierw potwierdź e-mail swojego konta.
languageSaveFailed: Logowanie się udało, ale nie udało się zapisać języka Twoich e-maili. Spróbuj ponownie lub
languageSaveContinue: przejdź do swojego konta
languageSaveRetryCta: Spróbuj ponownie zapisać język
stateDraft: Niewysłane
stateSubmitted: Czeka na weryfikację
stateUnderReview: W weryfikacji
stateChangesRequested: Poproszono o zmiany
stateAccepted: Przyjęte
stateRejected: Nie przyjęto
fieldInvalidDomain: Wpisz tylko domenę firmy, na przykład example.com.
fieldInvalidWebsite: Wpisz pełny adres internetowy, na przykład https://www.example.com.
claimAlreadyVerified: Służbowy e-mail w tej domenie jest już potwierdzony. Nie musisz potwierdzać go ponownie.
claimVerifiedField: Potwierdzone. Jeśli to zmienisz, służbowy e-mail trzeba będzie potwierdzić ponownie.
claimEditedReverify: Po potwierdzeniu zmieniła się domena firmy lub służbowy e-mail. Zapisz szkic i przed wysłaniem potwierdź służbowy e-mail ponownie.
claimEditedSaveFirst: Najpierw zapisz szkic. Potwierdzenie jest wysyłane na zapisany służbowy e-mail.
submitNeedsReverify: Po potwierdzeniu zmieniła się domena firmy lub służbowy e-mail. Przed wysłaniem potwierdź służbowy e-mail ponownie.
`);
