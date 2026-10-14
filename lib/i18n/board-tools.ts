import type { Locale } from "./locales.ts";

/**
 * Copy for the board's search, pages and "your position" (app/rankings/page.tsx).
 * `{n}`, `{m}` are numbers, `{q}` the search. Czech and English by hand, the
 * rest unreviewed.
 */
export type BoardToolsCopy={search:string;placeholder:string;go:string;clear:string;none:string;
  prev:string;next:string;pageOf:string;yours:string;show:string;results:string};

const en:BoardToolsCopy={search:"Find a company",placeholder:"Company name",go:"Search",clear:"Show all",
  none:"No company on the board matches “{q}”.",prev:"Previous",next:"Next",pageOf:"Page {n} of {m}",
  yours:"Your company is #{n} on the board.",show:"Show it",results:"{n} found"};
const cs:BoardToolsCopy={search:"Najít firmu",placeholder:"Název firmy",go:"Hledat",clear:"Zobrazit vše",
  none:"Žádná firma na žebříčku neodpovídá „{q}“.",prev:"Předchozí",next:"Další",pageOf:"Strana {n} z {m}",
  yours:"Tvoje firma je na žebříčku #{n}.",show:"Ukázat",results:"Nalezeno: {n}"};

const COPY:Record<Locale,BoardToolsCopy>={en,cs,
  de:{search:"Unternehmen finden",placeholder:"Name des Unternehmens",go:"Suchen",clear:"Alle zeigen",none:"Kein Unternehmen im Ranking passt zu „{q}“.",prev:"Zurück",next:"Weiter",pageOf:"Seite {n} von {m}",yours:"Dein Unternehmen ist #{n} im Ranking.",show:"Zeigen",results:"{n} gefunden"},
  fr:{search:"Trouver une entreprise",placeholder:"Nom de l'entreprise",go:"Rechercher",clear:"Tout afficher",none:"Aucune entreprise du classement ne correspond à « {q} ».",prev:"Précédent",next:"Suivant",pageOf:"Page {n} sur {m}",yours:"Ton entreprise est #{n} au classement.",show:"Voir",results:"{n} trouvée(s)"},
  es:{search:"Buscar una empresa",placeholder:"Nombre de la empresa",go:"Buscar",clear:"Mostrar todo",none:"Ninguna empresa de la clasificación coincide con «{q}».",prev:"Anterior",next:"Siguiente",pageOf:"Página {n} de {m}",yours:"Tu empresa es la #{n} de la clasificación.",show:"Ver",results:"{n} encontradas"},
  pt:{search:"Encontrar uma empresa",placeholder:"Nome da empresa",go:"Pesquisar",clear:"Mostrar tudo",none:"Nenhuma empresa da classificação corresponde a «{q}».",prev:"Anterior",next:"Seguinte",pageOf:"Página {n} de {m}",yours:"A sua empresa é a #{n} da classificação.",show:"Ver",results:"{n} encontradas"},
  it:{search:"Trova un'azienda",placeholder:"Nome dell'azienda",go:"Cerca",clear:"Mostra tutto",none:"Nessuna azienda in classifica corrisponde a «{q}».",prev:"Precedente",next:"Successiva",pageOf:"Pagina {n} di {m}",yours:"La tua azienda è #{n} in classifica.",show:"Mostra",results:"{n} trovate"},
  pl:{search:"Znajdź firmę",placeholder:"Nazwa firmy",go:"Szukaj",clear:"Pokaż wszystkie",none:"Żadna firma w rankingu nie pasuje do „{q}”.",prev:"Poprzednia",next:"Następna",pageOf:"Strona {n} z {m}",yours:"Twoja firma jest #{n} w rankingu.",show:"Pokaż",results:"Znaleziono: {n}"},
  nl:{search:"Zoek een bedrijf",placeholder:"Bedrijfsnaam",go:"Zoeken",clear:"Alles tonen",none:"Geen bedrijf in de ranglijst past bij ‘{q}’.",prev:"Vorige",next:"Volgende",pageOf:"Pagina {n} van {m}",yours:"Je bedrijf staat op #{n} in de ranglijst.",show:"Tonen",results:"{n} gevonden"},
  uk:{search:"Знайти компанію",placeholder:"Назва компанії",go:"Шукати",clear:"Показати всі",none:"Жодна компанія в рейтингу не відповідає «{q}».",prev:"Попередня",next:"Наступна",pageOf:"Сторінка {n} з {m}",yours:"Твоя компанія — #{n} у рейтингу.",show:"Показати",results:"Знайдено: {n}"},
  ru:{search:"Найти компанию",placeholder:"Название компании",go:"Искать",clear:"Показать все",none:"Ни одна компания в рейтинге не соответствует «{q}».",prev:"Предыдущая",next:"Следующая",pageOf:"Страница {n} из {m}",yours:"Твоя компания — #{n} в рейтинге.",show:"Показать",results:"Найдено: {n}"},
  tr:{search:"Şirket bul",placeholder:"Şirket adı",go:"Ara",clear:"Tümünü göster",none:"Sıralamada “{q}” ile eşleşen şirket yok.",prev:"Önceki",next:"Sonraki",pageOf:"Sayfa {n} / {m}",yours:"Şirketin sıralamada #{n}.",show:"Göster",results:"{n} sonuç"},
  ar:{search:"ابحث عن شركة",placeholder:"اسم الشركة",go:"بحث",clear:"عرض الكل",none:"لا توجد شركة في الترتيب تطابق «{q}».",prev:"السابق",next:"التالي",pageOf:"الصفحة {n} من {m}",yours:"شركتك في المركز #{n} في الترتيب.",show:"اعرضها",results:"تم العثور على {n}"},
  hi:{search:"कंपनी खोजें",placeholder:"कंपनी का नाम",go:"खोजें",clear:"सब दिखाएँ",none:"रैंकिंग में कोई कंपनी “{q}” से मेल नहीं खाती।",prev:"पिछला",next:"अगला",pageOf:"पृष्ठ {n} / {m}",yours:"आपकी कंपनी रैंकिंग में #{n} है।",show:"दिखाएँ",results:"{n} मिलीं"},
  bn:{search:"কোম্পানি খুঁজুন",placeholder:"কোম্পানির নাম",go:"খুঁজুন",clear:"সব দেখান",none:"র‍্যাংকিংয়ে কোনো কোম্পানি “{q}”-এর সঙ্গে মেলে না।",prev:"আগের",next:"পরের",pageOf:"পৃষ্ঠা {n} / {m}",yours:"আপনার কোম্পানি র‍্যাংকিংয়ে #{n}।",show:"দেখান",results:"{n}টি পাওয়া গেছে"},
  zh:{search:"查找公司",placeholder:"公司名称",go:"搜索",clear:"显示全部",none:"排行榜中没有与“{q}”匹配的公司。",prev:"上一页",next:"下一页",pageOf:"第 {n} 页，共 {m} 页",yours:"你的公司在排行榜第 #{n} 位。",show:"查看",results:"找到 {n} 家"},
  ja:{search:"企業を探す",placeholder:"企業名",go:"検索",clear:"すべて表示",none:"「{q}」に一致する企業はランキングにありません。",prev:"前へ",next:"次へ",pageOf:"{m}ページ中{n}ページ",yours:"あなたの企業はランキング#{n}です。",show:"表示",results:"{n}件"},
  ko:{search:"기업 찾기",placeholder:"기업 이름",go:"검색",clear:"모두 보기",none:"순위에 “{q}”와 일치하는 기업이 없습니다.",prev:"이전",next:"다음",pageOf:"{m}페이지 중 {n}페이지",yours:"당신의 기업은 순위 #{n}입니다.",show:"보기",results:"{n}개 찾음"},
  id:{search:"Cari perusahaan",placeholder:"Nama perusahaan",go:"Cari",clear:"Tampilkan semua",none:"Tidak ada perusahaan di peringkat yang cocok dengan “{q}”.",prev:"Sebelumnya",next:"Berikutnya",pageOf:"Halaman {n} dari {m}",yours:"Perusahaanmu berada di #{n} peringkat.",show:"Tampilkan",results:"{n} ditemukan"},
  vi:{search:"Tìm công ty",placeholder:"Tên công ty",go:"Tìm",clear:"Hiện tất cả",none:"Không có công ty nào trên bảng khớp với “{q}”.",prev:"Trước",next:"Sau",pageOf:"Trang {n} / {m}",yours:"Công ty của bạn ở vị trí #{n} trên bảng.",show:"Xem",results:"Tìm thấy {n}"},
};
export const boardToolsCopy=(locale:Locale)=>COPY[locale]??en;
