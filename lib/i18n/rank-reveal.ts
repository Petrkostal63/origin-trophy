import type { Locale } from "./locales.ts";

/**
 * Copy for the reveal after a confirmed entry (components/rank-reveal.tsx).
 * `{n}` is a number. Czech and English by hand, the rest unreviewed.
 */
export type RevealCopy={kicker:string;place:string;of:string;founding:string;support:string;board:string;close:string;replay:string;test:string;note:string};

const en:RevealCopy={kicker:"Welcome among the founders",place:"#{n}",of:"of {n} companies",founding:"Founding company no. {n} of 10",
  support:"Your confirmed support",board:"See the board",close:"Close",replay:"Show my place",
  test:"Test payment: this place is on the test board only.",note:"Sponsored position, ordered by confirmed support. It is not a quality rating."};
const cs:RevealCopy={kicker:"Vítejte mezi zakladateli",place:"#{n}",of:"z {n} firem",founding:"Zakládající firma č. {n} z 10",
  support:"Tvoje potvrzená podpora",board:"Zobrazit žebříček",close:"Zavřít",replay:"Ukázat mé místo",
  test:"Testovací platba: toto místo je jen v testovacím žebříčku.",note:"Sponzorovaná pozice podle potvrzené podpory. Není to hodnocení kvality."};

const COPY:Record<Locale,RevealCopy>={en,cs,
  de:{...en,kicker:"Du bist im Ranking",of:"von {n} Unternehmen",founding:"Founding Ten · Platz {n}",support:"Deine bestätigte Unterstützung",board:"Zum Ranking",close:"Schließen",replay:"Meinen Platz zeigen",test:"Testzahlung: Dieser Platz steht nur im Testranking.",note:"Gesponserte Position nach bestätigter Unterstützung. Keine Qualitätsbewertung."},
  fr:{...en,kicker:"Tu es au classement",of:"sur {n} entreprises",founding:"Founding Ten · place {n}",support:"Ton soutien confirmé",board:"Voir le classement",close:"Fermer",replay:"Voir ma place",test:"Paiement test : cette place n'existe que dans le classement de test.",note:"Position sponsorisée, selon le soutien confirmé. Ce n'est pas une note de qualité."},
  es:{...en,kicker:"Estás en la clasificación",of:"de {n} empresas",founding:"Founding Ten · puesto {n}",support:"Tu apoyo confirmado",board:"Ver la clasificación",close:"Cerrar",replay:"Ver mi puesto",test:"Pago de prueba: este puesto solo está en la clasificación de prueba.",note:"Posición patrocinada según el apoyo confirmado. No es una valoración de calidad."},
  pt:{...en,kicker:"Está na classificação",of:"de {n} empresas",founding:"Founding Ten · lugar {n}",support:"O seu apoio confirmado",board:"Ver a classificação",close:"Fechar",replay:"Ver o meu lugar",test:"Pagamento de teste: este lugar só existe na classificação de teste.",note:"Posição patrocinada segundo o apoio confirmado. Não é uma avaliação de qualidade."},
  it:{...en,kicker:"Sei in classifica",of:"su {n} aziende",founding:"Founding Ten · posto {n}",support:"Il tuo supporto confermato",board:"Vedi la classifica",close:"Chiudi",replay:"Mostra il mio posto",test:"Pagamento di prova: questo posto è solo nella classifica di prova.",note:"Posizione sponsorizzata in base al supporto confermato. Non è un giudizio di qualità."},
  pl:{...en,kicker:"Jesteś w rankingu",of:"z {n} firm",founding:"Founding Ten · miejsce {n}",support:"Twoje potwierdzone wsparcie",board:"Zobacz ranking",close:"Zamknij",replay:"Pokaż moje miejsce",test:"Płatność testowa: to miejsce jest tylko w rankingu testowym.",note:"Pozycja sponsorowana według potwierdzonego wsparcia. To nie ocena jakości."},
  nl:{...en,kicker:"Je staat in de ranglijst",of:"van {n} bedrijven",founding:"Founding Ten · plaats {n}",support:"Je bevestigde steun",board:"Bekijk de ranglijst",close:"Sluiten",replay:"Toon mijn plaats",test:"Testbetaling: deze plaats staat alleen in de testranglijst.",note:"Gesponsorde positie op basis van bevestigde steun. Geen kwaliteitsoordeel."},
  uk:{...en,kicker:"Ти в рейтингу",of:"з {n} компаній",founding:"Founding Ten · місце {n}",support:"Твоя підтверджена підтримка",board:"Переглянути рейтинг",close:"Закрити",replay:"Показати моє місце",test:"Тестовий платіж: це місце є лише в тестовому рейтингу.",note:"Спонсорська позиція за підтвердженою підтримкою. Це не оцінка якості."},
  ru:{...en,kicker:"Ты в рейтинге",of:"из {n} компаний",founding:"Founding Ten · место {n}",support:"Твоя подтверждённая поддержка",board:"Посмотреть рейтинг",close:"Закрыть",replay:"Показать моё место",test:"Тестовый платёж: это место есть только в тестовом рейтинге.",note:"Спонсорская позиция по подтверждённой поддержке. Это не оценка качества."},
  tr:{...en,kicker:"Sıralamadasın",of:"{n} şirket içinde",founding:"Founding Ten · {n}. sıra",support:"Onaylanmış desteğin",board:"Sıralamayı gör",close:"Kapat",replay:"Yerimi göster",test:"Test ödemesi: bu yer yalnızca test sıralamasında.",note:"Onaylanmış desteğe göre sponsorlu konum. Kalite değerlendirmesi değildir."},
  ar:{...en,kicker:"أنت في الترتيب",of:"من {n} شركة",founding:"Founding Ten · المركز {n}",support:"دعمك المؤكَّد",board:"عرض الترتيب",close:"إغلاق",replay:"أظهر مكاني",test:"دفعة تجريبية: هذا المركز في الترتيب التجريبي فقط.",note:"مركز برعاية مدفوعة حسب الدعم المؤكَّد، وليس تقييمًا للجودة."},
  hi:{...en,kicker:"आप रैंकिंग में हैं",of:"{n} कंपनियों में से",founding:"Founding Ten · स्थान {n}",support:"आपका पुष्ट समर्थन",board:"रैंकिंग देखें",close:"बंद करें",replay:"मेरा स्थान दिखाएँ",test:"परीक्षण भुगतान: यह स्थान केवल परीक्षण रैंकिंग में है।",note:"पुष्ट समर्थन के अनुसार प्रायोजित स्थान। यह गुणवत्ता का मूल्यांकन नहीं है।"},
  bn:{...en,kicker:"আপনি র‍্যাংকিংয়ে আছেন",of:"{n}টি কোম্পানির মধ্যে",founding:"Founding Ten · স্থান {n}",support:"আপনার নিশ্চিত সমর্থন",board:"র‍্যাংকিং দেখুন",close:"বন্ধ করুন",replay:"আমার স্থান দেখান",test:"পরীক্ষামূলক পেমেন্ট: এই স্থানটি কেবল পরীক্ষামূলক র‍্যাংকিংয়ে।",note:"নিশ্চিত সমর্থন অনুযায়ী স্পনসরকৃত অবস্থান। এটি মানের মূল্যায়ন নয়।"},
  zh:{...en,kicker:"你已上榜",of:"共 {n} 家公司",founding:"Founding Ten · 第 {n} 位",support:"你的已确认支持",board:"查看排行榜",close:"关闭",replay:"显示我的位置",test:"测试付款：此位置仅在测试排行榜中。",note:"按已确认支持排列的赞助位置，并非质量评价。"},
  ja:{...en,kicker:"ランキングに入りました",of:"{n}社中",founding:"Founding Ten・{n}番目",support:"確定したサポート",board:"ランキングを見る",close:"閉じる",replay:"自分の順位を見る",test:"テスト決済：この順位はテスト用ランキングにのみ表示されます。",note:"確定したサポートに基づくスポンサー順位です。品質の評価ではありません。"},
  ko:{...en,kicker:"순위에 올랐습니다",of:"{n}개 기업 중",founding:"Founding Ten · {n}번째",support:"확정된 후원",board:"순위 보기",close:"닫기",replay:"내 자리 보기",test:"테스트 결제: 이 자리는 테스트 순위에만 있습니다.",note:"확정된 후원에 따른 스폰서 순위입니다. 품질 평가가 아닙니다."},
  id:{...en,kicker:"Kamu masuk peringkat",of:"dari {n} perusahaan",founding:"Founding Ten · posisi {n}",support:"Dukungan terkonfirmasi",board:"Lihat peringkat",close:"Tutup",replay:"Tunjukkan posisiku",test:"Pembayaran uji: posisi ini hanya ada di peringkat uji.",note:"Posisi bersponsor menurut dukungan terkonfirmasi. Bukan penilaian kualitas."},
  vi:{...en,kicker:"Bạn đã có mặt trên bảng xếp hạng",of:"trong {n} công ty",founding:"Founding Ten · vị trí {n}",support:"Hỗ trợ đã xác nhận",board:"Xem bảng xếp hạng",close:"Đóng",replay:"Xem vị trí của tôi",test:"Thanh toán thử: vị trí này chỉ có trong bảng xếp hạng thử.",note:"Vị trí tài trợ theo hỗ trợ đã xác nhận. Không phải đánh giá chất lượng."},
};
export const revealCopy=(locale:Locale)=>COPY[locale]??en;
