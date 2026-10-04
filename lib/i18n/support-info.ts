import { isLocale, type Locale } from "./locales.ts";

/** Informational copy only: third-party checkout and payouts remain deferred. */
export type SupportInfoCopy={title:string;action:string;intro:string;status:string;
  rule:string;limits:string;readOnly:string;back:string;browse:string};
type CopyRow=readonly [string,string,string,string,string,string,string,string,string];
const rows={
  en: [
      "How company support is planned",
      "How to support this company",
      "Customers, partners and other users will be able to support a company’s commercial visibility in the Business Sponsored Ranking.",
      "Third-party support is planned. Checkout is being prepared; payments cannot be made on this page.",
      "Higher total confirmed eligible commercial support means a higher Sponsored Ranking. Refunds and chargebacks are deducted from eligible support.",
      "Support does not guarantee a specific position. Sponsored position is commercial visibility, not a quality rating, a Games result or a promise of a payout to the company.",
      "This is an information page; you cannot send support here yet.",
      "Back to company",
      "View Business ranking"
  ],
  cs: [
      "Jak plánujeme podporu firem",
      "Jak podpořit tuto firmu",
      "Zákazníci, partneři a další uživatelé budou moci podpořit komerční viditelnost firmy ve sponzorovaném žebříčku firem.",
      "Podpora od třetích stran je plánovaná. Platební proces připravujeme; na této stránce zatím nelze zaplatit.",
      "Vyšší celková potvrzená způsobilá komerční podpora znamená vyšší místo ve sponzorovaném žebříčku. Vrácené platby a platby stornované bankou se odečítají ze způsobilé podpory.",
      "Podpora nezaručuje konkrétní místo. Sponzorovaná pozice znamená komerční viditelnost, nikoli hodnocení kvality, výsledek Games ani příslib výplaty firmě.",
      "Toto je informační stránka; podporu zde zatím nelze poslat.",
      "Zpět na firmu",
      "Zobrazit žebříček firem"
  ],
  de: [
      "So ist die Unterstützung von Unternehmen geplant",
      "Wie Sie dieses Unternehmen unterstützen können",
      "Kunden, Partner und andere Nutzer werden die kommerzielle Sichtbarkeit eines Unternehmens im gesponserten Unternehmensranking unterstützen können.",
      "Unterstützung durch Dritte ist geplant. Der Bezahlvorgang wird vorbereitet; auf dieser Seite sind noch keine Zahlungen möglich.",
      "Höhere bestätigte, anrechenbare kommerzielle Gesamtunterstützung bedeutet einen höheren gesponserten Rang. Erstattungen und Rückbuchungen werden von der anrechenbaren Unterstützung abgezogen.",
      "Unterstützung garantiert keinen bestimmten Platz. Ein gesponserter Rang steht für kommerzielle Sichtbarkeit, nicht für eine Qualitätsbewertung, ein Games-Ergebnis oder eine zugesagte Auszahlung an das Unternehmen.",
      "Dies ist eine Informationsseite; hier können Sie noch keine Unterstützung senden.",
      "Zurück zum Unternehmen",
      "Unternehmensranking ansehen"
  ],
  fr: [
      "Le soutien aux entreprises en préparation",
      "Comment soutenir cette entreprise",
      "Les clients, partenaires et autres utilisateurs pourront soutenir la visibilité commerciale d’une entreprise dans le classement sponsorisé des entreprises.",
      "Le soutien par des tiers est prévu. Le paiement est en préparation ; cette page ne permet pas encore de payer.",
      "Un total plus élevé de soutien commercial confirmé et admissible donne une position sponsorisée plus élevée. Les remboursements et rétrofacturations sont déduits du soutien admissible.",
      "Le soutien ne garantit aucune place précise. Une position sponsorisée représente une visibilité commerciale, pas une évaluation de qualité, un résultat Games ou une promesse de versement à l’entreprise.",
      "Cette page est informative ; vous ne pouvez pas encore y envoyer de soutien.",
      "Retour à l’entreprise",
      "Voir le classement des entreprises"
  ],
  es: [
      "Cómo se plantea el apoyo a empresas",
      "Cómo apoyar a esta empresa",
      "Los clientes, socios y otros usuarios podrán apoyar la visibilidad comercial de una empresa en el ranking patrocinado de empresas.",
      "El apoyo de terceros está previsto. El proceso de pago está en preparación; todavía no se puede pagar en esta página.",
      "Un mayor total de apoyo comercial confirmado y válido supone una posición patrocinada más alta. Los reembolsos y contracargos se descuentan del apoyo válido.",
      "El apoyo no garantiza una posición concreta. Una posición patrocinada representa visibilidad comercial, no una valoración de calidad, un resultado de Games ni una promesa de pago a la empresa.",
      "Esta página es informativa; todavía no se puede enviar apoyo aquí.",
      "Volver a la empresa",
      "Ver el ranking de empresas"
  ],
  pt: [
      "Como está previsto o apoio a empresas",
      "Como apoiar esta empresa",
      "Clientes, parceiros e outros utilizadores poderão apoiar a visibilidade comercial de uma empresa no ranking patrocinado de empresas.",
      "O apoio de terceiros está previsto. O processo de pagamento está em preparação; ainda não é possível pagar nesta página.",
      "Um total mais elevado de apoio comercial confirmado e elegível significa uma posição patrocinada mais alta. Reembolsos e estornos são deduzidos do apoio elegível.",
      "O apoio não garante uma posição específica. Uma posição patrocinada representa visibilidade comercial, não uma avaliação de qualidade, um resultado dos Games ou uma promessa de pagamento à empresa.",
      "Esta é uma página informativa; ainda não pode enviar apoio aqui.",
      "Voltar à empresa",
      "Ver o ranking de empresas"
  ],
  it: [
      "Come è previsto il sostegno alle aziende",
      "Come sostenere questa azienda",
      "Clienti, partner e altri utenti potranno sostenere la visibilità commerciale di un’azienda nella classifica sponsorizzata delle aziende.",
      "Il sostegno da parte di terzi è previsto. Il pagamento è in preparazione; su questa pagina non è ancora possibile pagare.",
      "Un totale più alto di sostegno commerciale confermato e idoneo comporta una posizione sponsorizzata più alta. Rimborsi e storni vengono sottratti dal sostegno idoneo.",
      "Il sostegno non garantisce una posizione specifica. Una posizione sponsorizzata indica visibilità commerciale, non una valutazione di qualità, un risultato Games o una promessa di pagamento all’azienda.",
      "Questa è una pagina informativa; qui non è ancora possibile inviare sostegno.",
      "Torna all’azienda",
      "Vedi la classifica delle aziende"
  ],
  pl: [
      "Jak planujemy wsparcie firm",
      "Jak wesprzeć tę firmę",
      "Klienci, partnerzy i inni użytkownicy będą mogli wspierać widoczność komercyjną firmy w sponsorowanym rankingu firm.",
      "Wsparcie od osób trzecich jest planowane. Proces płatności jest przygotowywany; na tej stronie nie można jeszcze zapłacić.",
      "Wyższa łączna kwota potwierdzonego, kwalifikującego się wsparcia komercyjnego oznacza wyższą pozycję sponsorowaną. Zwroty i obciążenia zwrotne są odejmowane od kwalifikującego się wsparcia.",
      "Wsparcie nie gwarantuje konkretnej pozycji. Pozycja sponsorowana oznacza widoczność komercyjną, a nie ocenę jakości, wynik Games ani obietnicę wypłaty firmie.",
      "To strona informacyjna; nie można tu jeszcze wysłać wsparcia.",
      "Wróć do firmy",
      "Zobacz ranking firm"
  ],
  uk: [
      "Як планується підтримка компаній",
      "Як підтримати цю компанію",
      "Клієнти, партнери та інші користувачі зможуть підтримувати комерційну видимість компанії у спонсорованому рейтингу компаній.",
      "Підтримка від третіх осіб запланована. Процес оплати готується; на цій сторінці поки не можна платити.",
      "Більша загальна сума підтвердженої допустимої комерційної підтримки означає вищу спонсоровану позицію. Повернення коштів і примусові повернення платежів віднімаються від допустимої підтримки.",
      "Підтримка не гарантує конкретного місця. Спонсорована позиція означає комерційну видимість, а не оцінку якості, результат Games чи обіцянку виплати компанії.",
      "Це інформаційна сторінка; тут поки не можна надіслати підтримку.",
      "Повернутися до компанії",
      "Переглянути рейтинг компаній"
  ],
  ru: [
      "Как планируется поддержка компаний",
      "Как поддержать эту компанию",
      "Клиенты, партнёры и другие пользователи смогут поддерживать коммерческую видимость компании в спонсируемом рейтинге компаний.",
      "Поддержка от третьих лиц запланирована. Процесс оплаты готовится; на этой странице пока нельзя платить.",
      "Большая общая сумма подтверждённой допустимой коммерческой поддержки означает более высокую спонсируемую позицию. Возвраты и принудительные возвраты платежей вычитаются из допустимой поддержки.",
      "Поддержка не гарантирует конкретного места. Спонсируемая позиция означает коммерческую видимость, а не оценку качества, результат Games или обещание выплаты компании.",
      "Это информационная страница; здесь пока нельзя отправить поддержку.",
      "Вернуться к компании",
      "Посмотреть рейтинг компаний"
  ],
  ar: [
      "كيف نخطط لدعم الشركات",
      "كيف تدعم هذه الشركة",
      "سيتمكن العملاء والشركاء والمستخدمون الآخرون من دعم الظهور التجاري لشركة في ترتيب الشركات المدعوم تجاريًا.",
      "الدعم من أطراف أخرى مخطط له. عملية الدفع قيد الإعداد؛ لا يمكن الدفع في هذه الصفحة بعد.",
      "يزيد الترتيب المدعوم مع زيادة إجمالي الدعم التجاري المؤكد والمؤهل. وتُخصم المبالغ المستردة والاعتراضات المصرفية من الدعم المؤهل.",
      "لا يضمن الدعم مركزًا محددًا. المركز المدعوم يعني ظهورًا تجاريًا، وليس تقييمًا للجودة أو نتيجة في Games أو وعدًا بدفع أموال للشركة.",
      "هذه صفحة معلومات؛ لا يمكنك إرسال دعم من هنا بعد.",
      "العودة إلى الشركة",
      "عرض ترتيب الشركات"
  ],
  hi: [
      "कंपनियों के समर्थन की योजना",
      "इस कंपनी का समर्थन कैसे करें",
      "ग्राहक, साझेदार और अन्य उपयोगकर्ता कंपनियों की प्रायोजित रैंकिंग में किसी कंपनी की व्यावसायिक दृश्यता का समर्थन कर सकेंगे।",
      "तीसरे पक्ष का समर्थन नियोजित है। भुगतान प्रक्रिया तैयार की जा रही है; इस पृष्ठ पर अभी भुगतान नहीं किया जा सकता।",
      "पुष्टि किए गए पात्र व्यावसायिक समर्थन का अधिक कुल योग अधिक ऊँची प्रायोजित रैंकिंग देता है। धनवापसी और चार्जबैक पात्र समर्थन से घटाए जाते हैं।",
      "समर्थन किसी निश्चित स्थान की गारंटी नहीं देता। प्रायोजित स्थान व्यावसायिक दृश्यता है, गुणवत्ता का मूल्यांकन, Games का परिणाम या कंपनी को भुगतान का वादा नहीं।",
      "यह जानकारी देने वाला पृष्ठ है; यहाँ से अभी समर्थन नहीं भेजा जा सकता।",
      "कंपनी पर वापस जाएँ",
      "कंपनियों की रैंकिंग देखें"
  ],
  bn: [
      "কোম্পানিকে সমর্থনের পরিকল্পনা",
      "এই কোম্পানিকে কীভাবে সমর্থন করবেন",
      "গ্রাহক, অংশীদার এবং অন্য ব্যবহারকারীরা কোম্পানির স্পনসরকৃত র‍্যাঙ্কিংয়ে একটি কোম্পানির বাণিজ্যিক দৃশ্যমানতাকে সমর্থন করতে পারবেন।",
      "তৃতীয় পক্ষের সমর্থন পরিকল্পনাধীন। পেমেন্ট প্রক্রিয়া প্রস্তুত করা হচ্ছে; এই পৃষ্ঠায় এখনো অর্থ দেওয়া যায় না।",
      "নিশ্চিত ও যোগ্য বাণিজ্যিক সমর্থনের মোট পরিমাণ বেশি হলে স্পনসরকৃত অবস্থান উঁচু হয়। ফেরত দেওয়া অর্থ ও চার্জব্যাক যোগ্য সমর্থন থেকে বাদ দেওয়া হয়।",
      "সমর্থন কোনো নির্দিষ্ট অবস্থানের নিশ্চয়তা দেয় না। স্পনসরকৃত অবস্থান বাণিজ্যিক দৃশ্যমানতা, মানের মূল্যায়ন, Games-এর ফলাফল বা কোম্পানিকে অর্থ দেওয়ার প্রতিশ্রুতি নয়।",
      "এটি তথ্য দেওয়ার পৃষ্ঠা; এখান থেকে এখনো সমর্থন পাঠানো যায় না।",
      "কোম্পানিতে ফিরে যান",
      "কোম্পানির র‍্যাঙ্কিং দেখুন"
  ],
  zh: [
      "公司支持计划说明",
      "如何支持这家公司",
      "客户、合作伙伴和其他用户将能支持公司在商业赞助公司排行榜中的商业曝光。",
      "第三方支持尚在规划中。付款流程正在准备；此页面目前不能付款。",
      "经确认且符合条件的商业支持总额越高，赞助排名越高。退款和拒付会从符合条件的支持中扣除。",
      "支持不保证某个具体名次。赞助位置代表商业曝光，而非质量评价、Games 成绩或向公司付款的承诺。",
      "这是说明页面；目前还不能在这里发送支持。",
      "返回公司",
      "查看公司排行榜"
  ],
  ja: [
      "企業支援の予定について",
      "この企業を支援するには",
      "顧客、パートナー、その他のユーザーが、企業向けスポンサーランキングで企業の商業的な露出を支援できるようになる予定です。",
      "第三者による支援は計画段階です。決済を準備中のため、このページではまだ支払えません。",
      "確認済みで対象となる商業的支援の合計が多いほどスポンサー順位が上がります。返金やチャージバックは対象となる支援額から差し引かれます。",
      "支援は特定の順位を保証しません。スポンサー順位は商業的な露出であり、品質評価、Games の結果、企業への支払いの約束ではありません。",
      "これは情報ページです。ここからはまだ支援を送れません。",
      "企業に戻る",
      "企業ランキングを見る"
  ],
  ko: [
      "기업 지원 계획 안내",
      "이 기업을 지원하는 방법",
      "고객, 파트너 및 다른 사용자가 기업 스폰서 순위에서 기업의 상업적 노출을 지원할 수 있도록 할 예정입니다.",
      "제3자 지원은 계획 단계입니다. 결제를 준비 중이며 이 페이지에서는 아직 결제할 수 없습니다.",
      "확인된 적격 상업 지원의 총액이 높을수록 스폰서 순위가 높아집니다. 환불과 지불 거절은 적격 지원에서 차감됩니다.",
      "지원은 특정 순위를 보장하지 않습니다. 스폰서 순위는 상업적 노출이며 품질 평가, Games 결과 또는 기업에 대한 지급 약속이 아닙니다.",
      "이 페이지는 안내용이며 여기에서 아직 지원을 보낼 수 없습니다.",
      "기업으로 돌아가기",
      "기업 순위 보기"
  ],
  id: [
      "Rencana dukungan untuk perusahaan",
      "Cara mendukung perusahaan ini",
      "Pelanggan, mitra, dan pengguna lain akan dapat mendukung visibilitas komersial perusahaan dalam Peringkat Bersponsor untuk Perusahaan.",
      "Dukungan pihak ketiga masih direncanakan. Proses pembayaran sedang disiapkan; pembayaran belum dapat dilakukan di halaman ini.",
      "Total dukungan komersial terkonfirmasi yang memenuhi syarat lebih tinggi berarti peringkat bersponsor lebih tinggi. Pengembalian dana dan pembalikan pembayaran dikurangi dari dukungan yang memenuhi syarat.",
      "Dukungan tidak menjamin posisi tertentu. Posisi bersponsor adalah visibilitas komersial, bukan penilaian kualitas, hasil Games, atau janji pembayaran kepada perusahaan.",
      "Ini adalah halaman informasi; Anda belum dapat mengirim dukungan di sini.",
      "Kembali ke perusahaan",
      "Lihat peringkat perusahaan"
  ],
  tr: [
      "Şirket desteği nasıl planlanıyor",
      "Bu şirket nasıl desteklenir",
      "Müşteriler, iş ortakları ve diğer kullanıcılar, Şirket Sponsorlu Sıralamasında bir şirketin ticari görünürlüğünü destekleyebilecek.",
      "Üçüncü taraf desteği planlanıyor. Ödeme süreci hazırlanıyor; bu sayfada henüz ödeme yapılamaz.",
      "Onaylanmış uygun ticari desteğin toplamı yükseldikçe sponsorlu sıra yükselir. İadeler ve ters ibrazlar uygun destekten düşülür.",
      "Destek belirli bir sırayı garanti etmez. Sponsorlu konum ticari görünürlüktür; kalite değerlendirmesi, Games sonucu veya şirkete ödeme sözü değildir.",
      "Bu bir bilgi sayfasıdır; buradan henüz destek gönderemezsiniz.",
      "Şirkete dön",
      "Şirket sıralamasını görüntüle"
  ],
  vi: [
      "Kế hoạch hỗ trợ doanh nghiệp",
      "Cách hỗ trợ doanh nghiệp này",
      "Khách hàng, đối tác và người dùng khác sẽ có thể hỗ trợ mức độ hiện diện thương mại của doanh nghiệp trong Bảng xếp hạng doanh nghiệp được tài trợ.",
      "Hỗ trợ từ bên thứ ba đang được lên kế hoạch. Quy trình thanh toán đang được chuẩn bị; chưa thể thanh toán trên trang này.",
      "Tổng hỗ trợ thương mại đã xác nhận và đủ điều kiện càng cao thì thứ hạng được tài trợ càng cao. Hoàn tiền và bồi hoàn được trừ khỏi hỗ trợ đủ điều kiện.",
      "Hỗ trợ không bảo đảm một vị trí cụ thể. Vị trí được tài trợ là sự hiện diện thương mại, không phải đánh giá chất lượng, kết quả Games hay lời hứa chi trả cho doanh nghiệp.",
      "Đây là trang thông tin; bạn chưa thể gửi hỗ trợ tại đây.",
      "Trở lại doanh nghiệp",
      "Xem bảng xếp hạng doanh nghiệp"
  ],
  nl: [
      "Hoe bedrijfssteun wordt gepland",
      "Hoe u dit bedrijf kunt steunen",
      "Klanten, partners en andere gebruikers zullen de commerciële zichtbaarheid van een bedrijf in de gesponsorde bedrijfsranglijst kunnen steunen.",
      "Steun door derden is gepland. Het betaalproces wordt voorbereid; op deze pagina kunt u nog niet betalen.",
      "Een hoger totaal aan bevestigde, in aanmerking komende commerciële steun leidt tot een hogere gesponsorde positie. Terugbetalingen en terugboekingen worden van de in aanmerking komende steun afgetrokken.",
      "Steun garandeert geen specifieke positie. Een gesponsorde positie is commerciële zichtbaarheid, geen kwaliteitsbeoordeling, Games-resultaat of belofte van een uitbetaling aan het bedrijf.",
      "Dit is een informatiepagina; u kunt hier nog geen steun sturen.",
      "Terug naar het bedrijf",
      "Bekijk de bedrijfsranglijst"
  ],
} satisfies Record<Locale,CopyRow>;
export function supportInfoCopy(locale:unknown):SupportInfoCopy {
  const [title,action,intro,status,rule,limits,readOnly,back,browse]=rows[isLocale(locale)?locale:"en"];
  return {title,action,intro,status,rule,limits,readOnly,back,browse};
}
