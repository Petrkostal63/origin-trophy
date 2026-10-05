import { parseCatalog } from "./parse.ts";
export const tr=parseCatalog("tr",`
language: Dil
rankings: Sıralama
countries: Ülkeler
sectors: Sektörler
entry: Kurucu şirketler
chapter: KURUCU BÖLÜM
titleA: Dünya sahnesinde
titleB: sizin yeriniz.
hero: Dünya sizi fark edecek. Soru şu: rakiplerinizden önce mi? Önce ücretli desteğe dayalı bir sıralama, sonra becerinin belirlediği yarışmalar.
discover: Görünmek istiyorum
preparing: Yakında başlıyoruz. Büyük işler biraz zaman alır.
ambition: BİRKAÇ İSİM. TEK KÜRSÜ.
explore: Kürsüye bakın
board: Sponsorlu Kurucular Sıralaması
boardDesc: Onaylanmış uygun tanıtım desteğine göre küresel görünürlük.
all: Tüm şirketler
empty: Kürsü boş. Şimdilik.
emptyDesc: İlk şirketler onaylanıp ödeme yaptığında onları burada göreceksiniz. Kimseyi uydurmuyoruz, sıralamayı da.
unavailable: Şu anda kullanılamıyor
retry: Lütfen biraz sonra tekrar deneyin.
sponsored: SPONSORLU / TİCARİ
disclosure: Konum, şirket kalitesini değil onaylanmış uygun ücretli tanıtım desteğini yansıtır. Daha fazla destek daha yüksek konum demektir. Eşitlikte mevcut toplamın daha erken onaylandığı zaman, ardından şirket kimliği kullanılır. İadeler ve ters ibrazlar uygun olmayan desteği kaldırır. Ödeme Games sonuçlarını veya yıllık kupayı satın alamaz.
next: SONRAKİ BÖLÜM · GELİŞTİRİLİYOR
gamesTitle: Zekâ. Strateji. Beceri.
gamesDesc: Origin Games, doğrulanmış şirketleri rekabetçi karşılaşmalarda buluşturacak. Oyunlar geliştiriliyor; aktif maç veya sonuç yok. Oynamak ve şirketlere meydan okumak kayıt ve doğrulanmış şirket üyeliği gerektirecek.
gamesRule: Burada para artık işe yaramaz. Sezon öncesi destek görünürlük satın alır; Games sonucu veya yıllık kupa değil.
joinTitle: Biri ilk olacak. Neden siz değil?
joinDesc: Kurucu şirketler Origin Trophy’yi harekete geçirir ve sponsorlu sıralamada ilk yeri alır. Erken geldiniz. Bu pek sık olmaz.
step1: Şirketinizi doğrulayın
step1Desc: İş e-postanızı, şirket bilgilerini ve temsil yetkinizi doğrulayın.
step2: Desteğinizi seçin
step2Desc: Ödeme öncesinde giriş alt sınırını, koşulları ve ek desteğin sıralama etkisini inceleyin.
step3: Sponsorlu sıralamaya katılın
step3Desc: Kabul edilen şirketler uygun ödeme onaylandıktan sonra görünür.
closed: Kayıt henüz açılmadı
closedDesc: Güvenli kayıt ve ödeme işlemleri hazırlanıyor. Bu site ödeme almıyor.
prices: Planlanan asgari tutarlar: ilk 10 ödeme yapan şirkete 25 EUR, 11–50 arasına 50 EUR, sonrasında 100 EUR. Founding Ten sıralamayı değil giriş sırasını tanır; sıralama desteği veya Games avantajı sağlamaz. Ek uygun destek konumu iyileştirebilir. Nihai koşullar ve geçerli fiyat sürümü ödeme öncesi gösterilecek.
terms: Katılım koşulları
privacy: Gizlilik
commercial: Ticari açıklama
preseason: Sezon öncesi kuralları
refunds: İadeler
verification: Şirket doğrulama
draft: LANSMAN ÖNCESİ TASLAK · İNCELEMEYE TABİ
draftDesc: Bu sayfa planlanan ürünü açıklar. İncelenmiş nihai koşullar kayıt ve ödemeler açılmadan yayımlanacak.
termsText: İşletmeci kimliği, iletişim bilgileri, sözleşme koşulları ve uyuşmazlık süreçleri ücretli katılım öncesi yayımlanacak. Sezon öncesi, belirtilmiş tanıtım görünürlüğü sunar; Games ve yıllık rekabet kupası ayrıdır.
privacyText: Veri sorumlusu, sağlayıcılar, amaçlar, saklama süreleri ve gizlilik iletişim bilgileri hazırlanıyor. Bu sürüm başvuru veya ödeme almıyor. Barındırma teknik istek verilerini işleyebilir. Dil seçiminiz tercih çerezinde saklanır; nihai politika bu süreçleri açıklayacak.
adsText: Reklam, sıralama desteğinden ayrıdır. Teklif ayrı bir uygun destek bileşenini açıkça belirtmedikçe reklam alımı sıralama desteği sağlamaz.
eligibilityText: Ücretli giriş için doğrulanmış iş e-postası, şirket incelemesi ve temsil yetkisi gerekir. Nihai uygunluk kategorileri ve kampanya tarihleri ödemeler açılmadan yayımlanacak.
refundsText: Bu sürüm ödeme almıyor. İade, iptal, fatura ve vergi koşulları ödemelerden önce yayımlanacak. Onaylanmış iadeler ve ters ibrazlar ilgili uygunsuz desteği kaldırır; ödeme ve sıralama denetim geçmişi korunur.
verificationText: Posta kutusu kontrolü, alan adı ilişkisi, tüzel kişi bilgileri ve temsil yetkisi ayrı kontrollerdir. Doğrulanmış posta kutusu tek başına şirket yetkisini kanıtlamaz. Doğrulanmış profil platform incelemesinin tamamlandığını gösterir; kalite, ödeme gücü veya rekabet performansının bağımsız değerlendirmesi değildir.
position: Sponsorlu konum
company: Şirket
support: Uygun destek
companyCount: Şirketler
clear: Filtreleri temizle
filtered: Filtrelenmiş görünüm · Dünya sıraları korunur
back: Geri
download: Sponsorlu görünürlük kartını indir
verified: Doğrulanmış şirket
countriesDesc: Ülkelere göre onaylanmış sponsorlu görünürlüğü keşfedin.
sectorsDesc: Sektörlere göre onaylanmış sponsorlu görünürlüğü keşfedin.
install: Ana ekrana ekle
installDesc: Origin Trophy telefonunuzda olsun.
ios: Safari’de Paylaş’ı açın, ardından Ana Ekrana Ekle’yi seçin.
installed: Origin Trophy cihazınıza ekleniyor.
installLater: Origin Trophy’yi tarayıcı menüsünden ekleyebilirsiniz.
skip: Girişi atla
replay: Girişi yeniden oynat
chooseTitle: Yeriniz neresi?
chooseBusiness: Bir şirket
chooseBusinessDesc: Görülmek isteyen bir marka
choosePerson: Bir birey
choosePersonDesc: Görülmek isteyen biri
chooseLater: Sadece göz atıyorum
peopleNav: Bireyler
peopleHero: Çoğu insan sadece izler. Siz değil. Şirketlerden ayrı, ücretli desteğe göre sıralanan bir bireyler sıralaması.
peopleBoard: Sponsorlu bireyler sıralaması
peopleEmpty: Bir numaralı yer boş. Şaşırtıcı biçimde.
peopleEmptyDesc: Bireylerin kendi sıralaması vardır ve şirketlerle asla karışmaz. Henüz kimse yok ve örnek profil göstermiyoruz.
peopleOpening: Bireysel profiller yakında açılıyor. Hesabınızı şimdiden oluşturabilirsiniz. Göreceksiniz.
peopleCta: Hesap oluştur
peopleDisclosure: Konum, bir kişinin değerini, yeteneğini veya popülerliğini değil onaylanmış uygun ücretli tanıtım desteğini yansıtır. Daha fazla destek daha yüksek konum demektir. Eşitlikte mevcut toplamın daha erken onaylandığı zaman, ardından profil kimliği kullanılır. İadeler ve ters ibrazlar uygun olmayan desteği kaldırır. Ödeme Games sonuçlarını veya yıllık kupayı satın alamaz.
disclosureLead: Evet, burada bir konum satın alabilirsiniz. Yetenek değil.
visionImagine: Hayal edin.
visionFree: Dünyada birinci sıra hâlâ boş.
visionTaken: Dünyada birinci sıra dolu. Ne kadar süreyle?
visionWin: Bir numara. Şimdi orada kalın.
visionYou: SİZ
visionContinue: Siteye devam et
visionPeople: Dünyadaki insanlar
visionOne: Yalnızca biri ilk olacak.
previewPrompt: Deneyin: şirketinizin adını yazın.
previewPlaceholder: Şirket adı
previewNote: Yalnızca ekranınızda bir önizleme. Hiçbir şey kaydedilmez veya yayınlanmaz.
previewTag: ÖNİZLEME
foundingOpen: Boş Founding Ten yerleri
flowAuthSignIn: Giriş yap
flowAuthSignUp: Hesap oluştur
flowAuthRegister: Kaydol
flowAuthEmail: E-posta
flowAuthPassword: Şifre
flowAuthSignInTitle: Origin Trophy’ye giriş yap
flowAuthSignInIntro: Kaydolduğun e-posta ve şifreyi kullan.
flowAuthSignUpTitle: Origin Trophy hesabını oluştur
flowAuthSignUpIntro: Giriş e-postan kişisel bir adres olabilir. Daha sonra şirket başvurusu sırasında ayrı bir iş e-postasını doğrulayacaksın.
flowAuthPasswordHint: En az 12 karakter. Uzunluk sembollerden daha önemlidir.
flowAuthSubmitting: İşleniyor…
flowAuthSignInCta: Giriş yap
flowAuthSignUpCta: Hesap oluştur
flowAuthHaveAccount: Zaten hesabın var mı?
flowAuthNoAccount: Henüz hesabın yok mu?
flowAuthSignUpAccepted: Gelen kutunu kontrol et. Bu adres henüz kayıtlı değilse doğrulama yolda.
flowAuthSignUpNeutral: Adres kayıtlı olsa da olmasa da aynı yanıtı veririz; bu sayfa kimin hesabı olduğunu öğrenmek için kullanılamaz.
flowAuthInvalidCredentials: Bu e-posta ve şifre birleşimi kabul edilmedi.
flowAuthSecondFactor: Doğrulama kodu
flowAuthSecondFactorHint: Kimlik doğrulama uygulamandaki altı haneli kod.
flowAuthSecondFactorWanted: Kimlik doğrulama uygulamandaki doğrulama kodunu gir.
flowAuthEmailRequired: Hesabının e-posta adresini gir.
flowAuthPasswordRequired: Şifreni gir.
flowAuthPasswordTooShort: Şifren en az 12 karakter olmalıdır.
flowAuthCredentialsRejected: Bu e-posta adresi veya şifre kabul edilmedi. Geçerli bir e-posta adresi ve en az 12 karakterlik şifre kullan.
flowAuthGenericFailure: Bir sorun oluştu. Hiçbir şey kaydedilmedi.
flowAuthRateLimited: Çok fazla deneme. Biraz bekleyip tekrar dene.
flowAuthOffline: Sunucuya ulaşılamadı. Bağlantını kontrol edip tekrar dene.
flowAuthForgotPassword: Şifreni mi unuttun?
flowAuthMailDeferred: E-posta gönderimi henüz açılmadı, bu yüzden şu anda mesaj gönderilemiyor. Bu planlanan bir iştir, senin hatan değildir.
flowAuthLocaleSaveFailed: Giriş yaptın, ancak e-posta dilin kaydedilemedi.
flowAuthContinueAccount: hesabına devam et
flowAuthRetryLocaleSave: Dili kaydetmeyi tekrar dene
flowAuthServiceUnavailable: Giriş ve kayıt geçici olarak kullanılamıyor. Lütfen daha sonra tekrar dene.
flowResetAccount: Hesap
flowResetForgotTitle: Parolanızı sıfırlayın
flowResetForgotIntro: Kayıt olurken kullandığınız e-postayı girin. Bir hesaba bağlıysa yeni parola seçmeniz için bir bağlantı göndeririz. Bağlantı bir kez kullanılabilir ve bir saat sonra geçerliliğini yitirir.
flowResetForgotCta: Sıfırlama bağlantısı gönder
flowResetResetRequested: Bu adres bir hesaba bağlıysa sıfırlama bağlantısı yolda. Gelen kutunuzu, orada yoksa spam klasörünüzü kontrol edin.
flowResetResetTitle: Yeni parola seçin
flowResetResetIntro: Hesabınız için yeni bir parola seçin. Değiştirildiğinde tüm açık oturumlar kapatılır.
flowResetResetCodeLabel: Sıfırlama kodu
flowResetNewPassword: Yeni parola
flowResetResetCta: Yeni parolayı kaydet
flowResetResetDone: Parolanız değiştirildi ve tüm oturumlar kapatıldı. Yeni parolayla giriş yapın.
flowResetResetInvalid: Bu bağlantı artık çalışmıyor: kullanılmış, süresi dolmuş veya daha yeni bir bağlantıyla değiştirilmiş. Yeni bir bağlantı isteyin.
flowResetResetRequestAgain: Yeni bağlantı iste
flowResetEmail: E-posta
flowResetEmailRequired: Hesabının e-posta adresini gir.
flowResetPasswordTooShort: Şifren en az 12 karakter olmalıdır.
flowResetPasswordHint: En az 12 karakter. Uzunluk sembollerden daha önemlidir.
flowResetSubmitting: İşleniyor…
flowResetSignInCta: Giriş yap
flowResetMailDeferred: E-posta gönderimi henüz açılmadı, bu yüzden şu anda mesaj gönderilemiyor. Bu planlanan bir iştir, senin hatan değildir.
flowResetRateLimited: Çok fazla deneme. Biraz bekleyip tekrar dene.
flowResetOffline: Sunucuya ulaşılamadı. Bağlantını kontrol edip tekrar dene.
flowResetGenericFailure: Bir sorun oluştu. Hiçbir şey kaydedilmedi.
`);
