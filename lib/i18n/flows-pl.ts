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
paymentJoinNote: Zatwierdzona firma płaci na stronie swojego zgłoszenia. Płatności działają w trybie testowym do czasu opublikowania ostatecznych warunków płatności: żadne prawdziwe pieniądze nie są jeszcze pobierane.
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
paymentGapsTitle: Co jest jeszcze ograniczone po naszej stronie
paymentNoAmount: Cena wstępu pojawi się tutaj, gdy ten etap zostanie otwarty dla tej firmy.
paymentRoleReadOnly: Twoja rola w tej firmie to Czytelnik, tylko do odczytu: za tę firmę może płacić wyłącznie Właściciel lub Administrator.
paymentRoleMayPayLocked: Twoja rola w tej firmie to Właściciel lub Administrator, czyli rola, której wymaga płatność. Sama niczego nie odblokowuje: etap pozostaje zamknięty dla tej firmy, dopóki zespół weryfikacji go nie zatwierdzi.
paymentRoleMayPayUnlocked: Twoja rola w tej firmie to Właściciel lub Administrator, więc możesz płacić za tę firmę.
paymentNothingCreated: Nic nie jest pobierane, dopóki nie potwierdzisz płatności na stronie operatora płatności, a Twoje miejsce pojawia się dopiero po potwierdzeniu przez operatora.
unauthorized: Aby to zrobić, musisz się zalogować.
emailUnverifiedGate: Najpierw potwierdź e-mail swojego konta.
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
paymentGapLive: Płatności działają w trybie testowym: żadne prawdziwe pieniądze nie są jeszcze pobierane. Prawdziwe płatności zostaną otwarte, gdy ostateczne warunki płatności zostaną opublikowane i włączone.
paymentGapProvider: Operator płatności nie jest jeszcze połączony z tą witryną, więc płatność nie może się otworzyć.
paymentGapTermsDraft: Warunki płatności są projektem do przeglądu prawnego. Firma akceptuje je na potrzeby płatności testowej; ostateczne warunki zostaną pokazane i zaakceptowane ponownie przed jakąkolwiek prawdziwą płatnością.
checkoutQuoteUnavailable: Nie udało się teraz odczytać ceny, więc płatność nie może się otworzyć. Odśwież stronę za chwilę.
checkoutSettling: Płatność dla tej firmy zakończyła się bez potwierdzenia. Jeśli została opłacona, potwierdzenie od operatora jest jeszcze w drodze, a wpis pojawi się tutaj po jego otrzymaniu; w przeciwnym razie nową płatność można rozpocząć po
checkoutTitle: Twój wpis
checkoutTierFoundingTen: Founding Ten
checkoutTierEarlyFounders: Early Founders
checkoutTierStandard: Standardowy
checkoutMinimum: Minimum dla Twojego poziomu
checkoutFoundingOpen: Miejsca Founding Ten jeszcze niezajęte przez potwierdzoną płatność
checkoutAmountLabel: Kwota w euro
checkoutAmountHint: Co najmniej minimum. Cała kwota liczy się jako wsparcie: wyższa potwierdzona suma daje wyższą pozycję sponsorowaną. To nie nagroda ani ocena jakości.
checkoutTermsTitle: Warunki płatności (projekt do przeglądu prawnego)
checkoutMethods: Karta, Apple Pay lub Google Pay, na bezpiecznej stronie Stripe. Tryb testowy: żadne prawdziwe pieniądze nie są pobierane.
checkoutPay: Przejdź do bezpiecznej płatności
checkoutResume: Płatność dla tej firmy jest już otwarta i zachowuje swoją cenę do
checkoutResumeCta: Kontynuuj tę płatność
checkoutWorking: Otwieranie bezpiecznej strony płatności…
checkoutProcessing: Dziękujemy. Operator płatności nie potwierdził jeszcze płatności – powrót na tę stronę nie jest potwierdzeniem. To płatność testowa: po potwierdzeniu jest zapisywana tylko do testów i nigdy nie pojawia się w publicznym rankingu.
checkoutCancelled: Płatność została zamknięta bez opłacenia, więc nic nie zostało pobrane. Miejsce tej firmy pozostaje zarezerwowane do czasu podanego poniżej; kontynuuj płatność, aby z niego skorzystać.
checkoutEntered: Płatność wstępna tej firmy została potwierdzona.
checkoutClosed: Kampania jest zamknięta, więc teraz nie można opłacić żadnego wpisu.
checkoutPricingMissing: Cena nie jest jeszcze skonfigurowana, więc teraz nie można opłacić żadnego wpisu.
checkoutErrorAmount: Wpisz kwotę w euro, na przykład 25 lub 25.50.
checkoutErrorBelowMinimum: Kwota jest poniżej minimum dla Twojego poziomu.
checkoutErrorTooLarge: Kwota przekracza to, co może objąć jedna płatność.
checkoutErrorTerms: Zaakceptuj warunki płatności, aby kontynuować.
checkoutErrorStale: Warunki płatności się zmieniły. Odśwież stronę, przeczytaj je ponownie i zaakceptuj aktualną wersję.
checkoutErrorQuoteChanged: Ostatnie miejsce w poprzedniej cenie zostało zajęte w trakcie podejmowania decyzji, więc minimum się zmieniło. Sprawdź nowe minimum i kontynuuj.
checkoutErrorProvider: Operator płatności nie odpowiedział. Nic nie zostało pobrane; spróbuj ponownie za chwilę.
checkoutErrorUnavailable: Płatności nie mogą się teraz otworzyć na tej witrynie. Nic nie zostało pobrane.
checkoutErrorForbidden: Za tę zatwierdzoną firmę może zapłacić wyłącznie jej Właściciel lub Administrator.
checkoutErrorEntered: Płatność wstępna tej firmy jest już potwierdzona.
checkoutErrorGeneric: Coś poszło nie tak. Nic nie zostało pobrane.
checkoutErrorRateLimited: Zbyt wiele prób w krótkim czasie. Nic nie zostało pobrane; poczekaj kilka minut i spróbuj ponownie.
checkoutErrorTooMany: Ta firma rozpoczęła dziś trzy próby płatności, które nie zakończyły się potwierdzoną płatnością. Nic nie zostało pobrane; nową można rozpocząć jutro. Udane płatności nie liczą się do tego limitu.
checkoutReentry: Płatność tej firmy została cofnięta wskutek sporu z bankiem rozstrzygniętego na jej niekorzyść, więc nowa płatność wymaga najpierw naszej zgody. Operator udziela jej ręcznie; nic nie zostało pobrane i nic nie jest zarezerwowane dla tej firmy.
checkoutErrorReentry: Nowa płatność nie może się rozpocząć, dopóki nie zatwierdzimy powrotu tej firmy po sporze z bankiem. Nic nie zostało pobrane.
checkoutErrorSettling: Płatność dla tej firmy może być jeszcze potwierdzana. Nic nowego nie zostało rozpoczęte; odśwież stronę za jakiś czas.
topupTitle: Dodaj wsparcie
topupIntro: Twoja firma ma już swój wpis. Dopłata dodaje więcej wsparcia promocyjnego: wyższa potwierdzona suma daje wyższą pozycję sponsorowaną. To widoczność komercyjna – nie ocena jakości, nagroda ani oficjalny wynik Games czy Trophy, a żadnego z nich nie można kupić.
topupCurrent: Aktualne potwierdzone wsparcie
topupCurrentRank: Aktualna pozycja w rankingu testowym
topupMinimum: Minimalna dopłata
topupAmountLabel: Własna kwota w euro
topupAmountHint: Co najmniej minimum. Liczą się tylko potwierdzone płatności, a zwrot lub przegrany spór odbiera tylko wsparcie z tej jednej płatności.
topupPresetsLabel: Wybierz kwotę
topupSuggested: Sugerowana
topupDisputeOpen: W jednej z płatności tej firmy trwa spór, więc żadna dopłata nie może się rozpocząć, dopóki nie zostanie rozstrzygnięty. Nic nie zostało pobrane.
topupPreviewTitle: Wstępny skutek tej dopłaty
topupProvisional: Wstępnie: obliczone teraz na podstawie potwierdzonego wsparcia innych firm. Twoja pozycja zostanie ustalona dopiero po potwierdzeniu płatności, a wsparcie innych firm może się do tego czasu zmienić.
topupProposed: Proponowana dopłata
topupAfter: Wsparcie po potwierdzeniu
topupRankNow: Pozycja teraz
topupRankAfter: Pozycja po potwierdzeniu
topupNotListed: Brak na liście rankingu: ta firma nie kwalifikuje się obecnie do pozycji, więc żadna nie jest pokazana.
topupNoPosition: jeszcze brak
topupPreviewWorking: Obliczanie wstępnego skutku…
topupPreviewUnavailable: Nie udało się teraz obliczyć wstępnego skutku. Nadal możesz zapłacić; nic tu nie zmienia kwoty.
topupNoEntry: Dopłaty są dostępne po potwierdzeniu płatności wstępnej tej firmy. Nie ma jeszcze wpisu, do którego można dodać wsparcie.
topupDisabled: Dopłaty są wyłączone dla tej kampanii.
topupClosed: Kampania jest zamknięta, więc teraz nie można opłacić żadnej dopłaty.
topupPricingMissing: Brak konfiguracji cen, więc teraz nie można opłacić żadnej dopłaty.
topupUnavailable: Nie udało się teraz odczytać warunków dopłaty. Odśwież stronę za chwilę.
topupSettling: Płatność dopłaty dla tej firmy zakończyła się bez potwierdzenia. Jeśli została opłacona, potwierdzenie od operatora jest jeszcze w drodze, a wsparcie pojawi się tutaj po jego otrzymaniu; w przeciwnym razie nową dopłatę można rozpocząć po
topupResume: Dopłata dla tej firmy jest już otwarta i zachowuje swoje warunki do
topupResumeCta: Kontynuuj tę dopłatę
topupPay: Przejdź do bezpiecznej płatności dopłaty
topupProcessing: Dziękujemy. Operator płatności nie potwierdził jeszcze dopłaty – powrót na tę stronę nie jest potwierdzeniem i żadna pozycja nie zmienia się do czasu potwierdzenia. To płatność testowa: jest zapisywana tylko do testów i nigdy nie pojawia się w publicznym rankingu.
topupCancelled: Płatność dopłaty została zamknięta bez opłacenia, więc nic nie zostało pobrane. Pozostaje otwarta do czasu podanego poniżej; kontynuuj ją, aby z niej skorzystać.
topupViewerOnly: Twoja rola w tej firmie to Czytelnik, tylko do odczytu: wsparcie może dodać wyłącznie Właściciel lub Administrator.
topupErrorBelowMinimum: Kwota jest poniżej minimalnej dopłaty.
topupErrorNoEntry: Ta firma nie ma potwierdzonego wpisu, do którego można dodać wsparcie.
topupErrorDisabled: Dopłaty są wyłączone dla tej kampanii. Nic nie zostało pobrane.
topupErrorQuoteChanged: Warunki dopłaty zmieniły się w trakcie podejmowania decyzji. Sprawdź je i kontynuuj.
topupErrorPendingDiffers: Dla tej firmy jest już otwarta dopłata na inną kwotę, więc nic nowego nie zostało rozpoczęte i nic nie zostało pobrane. Kwota poniżej należy do tej otwartej dopłaty; kontynuuj ją albo poczekaj, aż wygaśnie, by rozpocząć inną kwotę.
topupErrorTooMany: Ta firma rozpoczęła dziś trzy próby płatności (wpis i dopłaty łącznie), które nie zakończyły się potwierdzoną płatnością. Nic nie zostało pobrane; nową można rozpocząć jutro. Udane płatności nie liczą się do tego limitu.
topupErrorDisputeOpen: W jednej z płatności tej firmy trwa spór, więc żadna dopłata nie może się rozpocząć, dopóki nie zostanie rozstrzygnięty. Nic nie zostało pobrane.
topupDailyCap: Ta firma osiągnęła dzienny limit dopłat: w dowolnych 24 godzinach do limitu liczą się dopłaty opłacone oraz wciąż otwarte lub potwierdzane. Limit chroni przed testowaniem kart. Nic nie zostało pobrane. Nową dopłatę można rozpocząć, gdy wcześniejsza ma ponad 24 godziny, albo poproś zespół wsparcia o tymczasowy wyjątek.
topupErrorDailyCap: Ta firma osiągnęła dzienny limit dopłat (opłacone, otwarte lub potwierdzane dopłaty z ostatnich 24 godzin), który chroni przed testowaniem kart. Nic nie zostało pobrane. Nową dopłatę można rozpocząć, gdy wcześniejsza ma ponad 24 godziny, albo poproś zespół wsparcia o tymczasowy wyjątek.
topupLeftOne: Dziś zostaje 1 dopłata
topupLeftMany: Dziś zostało dopłat: {n}
topupLeftNone: Na dziś nie zostały żadne dopłaty
signUpUnavailable: Rejestracja jest tymczasowo niedostępna. Spróbuj później.
verificationMailDeferred: Twoje konto zostało utworzone, ale nie udało się teraz wysłać e-maila z potwierdzeniem. Zaloguj się i poproś o nowe potwierdzenie w swoim koncie.
`);
