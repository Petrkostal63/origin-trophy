import { parseCatalog } from "./parse.ts";
export const pl=parseCatalog("pl",`
language: Język
rankings: Ranking
countries: Kraje
sectors: Branże
entry: Firmy założycielskie
chapter: ROZDZIAŁ ZAŁOŻYCIELSKI
titleA: Twoje miejsce na
titleB: światowej scenie.
hero: Świat cię zauważy. Pytanie tylko, czy przed twoją konkurencją. Najpierw ranking według płatnego wsparcia, później rywalizacja, w której decydują umiejętności.
discover: Chcę się pokazać
preparing: Startujemy wkrótce. Wielkie rzeczy nie dzieją się od razu.
ambition: WYBRANI NIELICZNI. JEDNO PODIUM.
explore: Zobacz podium
board: Sponsorowany ranking założycieli
boardDesc: Globalna widoczność według potwierdzonego kwalifikowanego wsparcia promocyjnego.
all: Wszystkie firmy
empty: Podium jest puste. Na razie.
emptyDesc: Gdy pierwsze firmy przejdą weryfikację i zapłacą, zobaczysz je tutaj. Nikogo nie wymyślamy, kolejności też nie.
unavailable: Obecnie niedostępne
retry: Spróbuj ponownie za chwilę.
sponsored: SPONSOROWANE / KOMERCYJNE
disclosure: Pozycja odzwierciedla potwierdzone kwalifikowane płatne wsparcie promocyjne, nie jakość firmy. Większe wsparcie oznacza wyższą pozycję. Przy remisie decyduje wcześniejsze potwierdzenie obecnej sumy, potem ID firmy. Zwroty i obciążenia zwrotne usuwają niekwalifikowane wsparcie. Płatność nie kupuje wyników Games ani rocznego trofeum.
next: NASTĘPNY ROZDZIAŁ · W PRZYGOTOWANIU
gamesTitle: Inteligencja. Strategia. Umiejętności.
gamesDesc: Origin Games połączy zweryfikowane firmy w rywalizacji. Gry są w przygotowaniu; nie ma jeszcze aktywnych meczów ani wyników. Gra i wyzywanie innych firm będą wymagały rejestracji i zweryfikowanego członkostwa w firmie.
gamesRule: Tu pieniądze już nie pomogą. Wsparcie przedsezonowe kupuje widoczność, nie wynik Games ani roczne trofeum.
joinTitle: Ktoś będzie pierwszy. Czemu nie ty?
joinDesc: Firmy założycielskie rozkręcają Origin Trophy i jako pierwsze zajmują miejsce w sponsorowanym rankingu. Jesteś tu wcześnie. To rzadkość.
step1: Zweryfikuj firmę
step1Desc: Zweryfikuj służbowy e-mail, dane firmy i prawo do jej reprezentowania.
step2: Wybierz wsparcie
step2Desc: Przed płatnością sprawdź minimum wejścia, warunki i wpływ dodatkowych wpłat na ranking.
step3: Dołącz do sponsorowanego rankingu
step3Desc: Zatwierdzone firmy pojawią się po potwierdzeniu kwalifikowanej płatności.
closed: Rejestracja nie jest jeszcze otwarta
closedDesc: Przygotowujemy bezpieczną rejestrację i płatności. Ta strona nie przyjmuje płatności.
prices: Planowane minima: 25 EUR dla pierwszych 10 płacących firm, 50 EUR dla firm 11–100, następnie 100 EUR. Founding Ten wyróżnia kolejność wejścia, nie pozycję, i nie daje dodatkowego wsparcia rankingowego ani przewagi w Games. Dodatkowe kwalifikowane wsparcie może poprawić pozycję. Ostateczne warunki i wersja cennika pojawią się przed płatnością.
terms: Warunki uczestnictwa
privacy: Prywatność
commercial: Informacja handlowa
preseason: Zasady przedsezonu
refunds: Zwroty
verification: Weryfikacja firm
draft: PROJEKT PRZED STARTEM · DO WERYFIKACJI
draftDesc: Ta strona opisuje planowany produkt. Ostateczne sprawdzone warunki opublikujemy przed uruchomieniem rejestracji i płatności.
termsText: Tożsamość operatora, kontakt, warunki umowne i procedury sporów pojawią się przed płatnym udziałem. Przedsezon oferuje oznaczoną widoczność promocyjną; Games i roczne trofeum sportowe są oddzielne.
privacyText: Dokumentujemy administratora, dostawców, cele, okresy przechowywania i kontakt dotyczący prywatności. Ta wersja nie przyjmuje zgłoszeń ani płatności. Hosting może przetwarzać techniczne dane żądań. Wybrany język zapisujemy w pliku cookie preferencji; ostateczna polityka opisze te procesy.
adsText: Reklama jest oddzielna od wsparcia rankingu. Zakup reklamy nie daje uznania w rankingu, chyba że oferta wyraźnie wskazuje osobny kwalifikowany składnik wsparcia.
eligibilityText: Płatny udział wymaga zweryfikowanego służbowego e-maila, kontroli firmy i potwierdzenia uprawnień przedstawiciela. Kategorie uprawnionych firm i daty kampanii pojawią się przed płatnościami.
refundsText: Ta wersja nie przyjmuje płatności. Warunki zwrotów, anulowania, faktur i podatków opublikujemy przed płatnościami. Potwierdzone zwroty i obciążenia zwrotne usuwają odpowiednie niekwalifikowane wsparcie; historia audytowa pozostaje.
verificationText: Kontrola skrzynki, związek z domeną, dane podmiotu i uprawnienia przedstawiciela to osobne kontrole. Sama zweryfikowana skrzynka nie potwierdza prawa do reprezentacji. Zweryfikowany profil oznacza ukończenie kontroli platformy, nie niezależną ocenę jakości, wypłacalności lub wyników.
position: Pozycja sponsorowana
company: Firma
support: Kwalifikowane wsparcie
companyCount: Firmy
clear: Wyczyść filtry
filtered: Widok filtrowany · Pozycje zachowują ranking światowy
back: Wstecz
download: Pobierz kartę sponsorowanej widoczności
verified: Zweryfikowana firma
countriesDesc: Poznaj potwierdzoną sponsorowaną widoczność według kraju.
sectorsDesc: Poznaj potwierdzoną sponsorowaną widoczność według branży.
install: Dodaj do ekranu głównego
installDesc: Miej Origin Trophy w telefonie.
ios: W Safari otwórz Udostępnij, a następnie Dodaj do ekranu początkowego.
installed: Origin Trophy jest dodawane do urządzenia.
installLater: Origin Trophy możesz dodać z menu przeglądarki.
skip: Pomiń wstęp
replay: Odtwórz wstęp ponownie
chooseTitle: Gdzie jest twoje miejsce?
chooseBusiness: Firma
chooseBusinessDesc: Marka, która chce być widoczna
choosePerson: Osoba
choosePersonDesc: Ktoś, kto chce być widoczny
chooseLater: Tylko zerkam
peopleNav: Osoby
peopleHero: Większość tylko patrzy. Ty nie. Ranking osób według płatnego wsparcia, oddzielony od firm.
peopleBoard: Sponsorowany ranking osób
peopleEmpty: Miejsce numer jeden jest wolne. O dziwo.
peopleEmptyDesc: Osoby mają własny ranking, nigdy niemieszany z firmami. Nikogo tu jeszcze nie ma i nie pokazujemy przykładowych profili.
peopleOpening: Profile osób otworzymy wkrótce. Konto możesz założyć już teraz. Zobaczysz.
peopleCta: Załóż konto
peopleDisclosure: Pozycja odzwierciedla potwierdzone kwalifikowane płatne wsparcie promocyjne, nie wartość, talent ani popularność osoby. Większe wsparcie oznacza wyższą pozycję. Przy remisie decyduje wcześniejsze potwierdzenie obecnej sumy, potem ID profilu. Zwroty i obciążenia zwrotne usuwają niekwalifikowane wsparcie. Płatność nie kupuje wyników Games ani rocznego trofeum.
disclosureLead: Tak, pozycję możesz tu kupić. Talentu nie.
visionImagine: Wyobraź to sobie.
visionFree: Pierwsze miejsce na świecie jest jeszcze wolne.
visionTaken: Pierwsze miejsce na świecie jest zajęte. Na jak długo?
visionWin: Numer jeden. Teraz go utrzymaj.
visionYou: TY
visionContinue: Przejdź do strony
visionPeople: Ludzi na świecie
visionOne: Tylko jeden będzie pierwszy.
previewPrompt: Spróbuj: wpisz nazwę swojej firmy.
previewPlaceholder: Nazwa firmy
previewNote: Tylko podgląd na twoim ekranie. Niczego nie zapisujemy ani nie publikujemy.
previewTag: PODGLĄD
foundingOpen: Wolne miejsca Founding Ten
waitlistTitle: Jeden e-mail, gdy otworzy się Founding Ten.
waitlistDesc: Płatności otworzą się jako wydarzenie startowe, po ogłoszeniu. Zostaw e-mail, a napiszemy, gdy to nastąpi. Zapis na listę nic nie kosztuje i niczego nie rezerwuje.
waitlistEmail: E-mail
waitlistKind: Jestem
waitlistKindCompany: Firmą
waitlistKindPerson: Osobą prywatną
waitlistCompany: Nazwa firmy (opcjonalnie)
waitlistConsent: Wyślijcie mi e-mail, gdy otworzy się Founding Ten.
waitlistSubmit: Zapisz się na listę
waitlistSending: Wysyłanie…
waitlistThanks: Dziękujemy. Wyślemy link potwierdzający na ten adres. Znajdziesz się na liście po potwierdzeniu.
waitlistInvalidEmail: Podaj prawidłowy adres e-mail.
waitlistConsentNeeded: Zaznacz pole, jeśli chcesz, byśmy do Ciebie pisali.
waitlistFailed: Coś poszło nie tak i nic nie zostało zapisane. Spróbuj ponownie.
waitlistBusy: Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.
waitlistNote: Używamy Twojego adresu tylko po to, by napisać o otwarciu Founding Ten, a każda wiadomość zawiera link do rezygnacji.
waitlistConfirmTitle: Potwierdź swój e-mail
waitlistConfirmCta: Potwierdź mój e-mail
waitlistConfirmed: Potwierdzono. Napiszemy, gdy otworzy się Founding Ten.
waitlistConfirmFailed: Ten link jest nieprawidłowy, wygasł lub został już użyty.
waitlistUnsubscribeTitle: Zrezygnuj z subskrypcji
waitlistUnsubscribeCta: Zrezygnuj
waitlistUnsubscribed: Zrezygnowano. Nie będziemy już pisać o Founding Ten.
waitlistUnsubscribeFailed: Ten link do rezygnacji jest nieprawidłowy.
waitlistUnsubscribeLink: Zmiana zdania? Zrezygnuj
waitlistPolicy: Lista oczekujących: jeśli poprosisz o e-mail po otwarciu Founding Ten, zapiszemy Twój adres e-mail, informację, czy jesteś firmą, czy osobą prywatną, opcjonalną nazwę firmy, język oraz moment i brzmienie udzielonej zgody. Wyślemy jeden e-mail potwierdzający, a po potwierdzeniu napiszemy o otwarciu. Każda wiadomość zawiera link do rezygnacji. Rezygnacja wstrzymuje dalsze e-maile, a my zachowujemy zapis, że do niej doszło. Ostateczna polityka poda okresy przechowywania.
`);
