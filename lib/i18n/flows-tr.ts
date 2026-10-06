import { parseFlows } from "./parse.ts";
export const flowsTr=parseFlows("tr",`
signIn: Giriş yap
signUp: Hesap oluştur
signOut: Çıkış yap
account: Hesap
register: Kayıt
email: E-posta
password: Parola
signInTitle: Origin Trophy’ye giriş yapın
signInIntro: Kayıt olurken kullandığınız e-posta ve parolayı kullanın.
signUpTitle: Origin Trophy hesabınızı oluşturun
signUpIntro: Giriş e-postanız kişisel bir adres olabilir. Şirketin ayrı iş e-postasını daha sonra, şirket başvurusu sırasında onaylayacaksınız.
passwordHint: En az 12 karakter. Uzunluk, sembollerden daha önemlidir.
submitting: İşleniyor…
retry: Tekrar dene
signInCta: Giriş yap
signUpCta: Hesap oluştur
haveAccount: Zaten hesabınız var mı?
noAccount: Henüz hesabınız yok mu?
signUpAccepted: Gelen kutunuzu kontrol edin. Bu adres henüz kayıtlı değilse bir onay yolda.
signUpNeutral: Bir adres kayıtlı olsun ya da olmasın aynı yanıtı veriyoruz; böylece bu sayfa kimin hesabı olduğunu öğrenmek için kullanılamaz.
signedOut: Oturum kapatıldı.
invalidCredentials: Bu e-posta ve parola kombinasyonu kabul edilmedi.
secondFactor: Doğrulama kodu
secondFactorHint: Kimlik doğrulama uygulamanızdaki altı haneli kod.
secondFactorWanted: Kimlik doğrulama uygulamanızdaki doğrulama kodunu girin.
emailRequired: Hesabınızın e-posta adresini girin.
passwordRequired: Parolanızı girin.
passwordTooShort: Parolanız en az 12 karakter olmalıdır.
credentialsRejected: Bu e-posta adresi veya parola kabul edilmedi. Geçerli bir e-posta adresi ve en az 12 karakterlik bir parola kullanın.
genericFailure: Bir şeyler ters gitti. Hiçbir şey kaydedilmedi.
rateLimited: Çok fazla deneme yapıldı. Biraz bekleyip tekrar deneyin.
offline: Sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin.
verifyEmailTitle: E-postanızı onaylayın
verifyEmailIntro: Size gönderdiğimiz onay bağlantısını açın. Bu iletideki kodu buraya da yapıştırabilirsiniz.
verifyEmailCta: E-postayı onayla
verifyEmailDone: Hesap e-postanız onaylandı.
verifyEmailFailed: Bu onay bağlantısı geçersiz, süresi dolmuş veya daha önce kullanılmış.
verifyEmailResend: Yeni onay gönder
verifyEmailPending: Hesap e-postanız henüz onaylanmadı.
verifyEmailVerified: Hesap e-postası onaylandı
tokenLabel: Onay kodu
forgotPassword: Parolanızı mı unuttunuz?
forgotTitle: Parolanızı sıfırlayın
forgotIntro: Kayıt olurken kullandığınız e-postayı girin. Bir hesaba aitse yeni parola seçmeniz için bir bağlantı göndeririz. Bağlantı yalnızca bir kez çalışır ve bir saat sonra sona erer.
forgotCta: Sıfırlama bağlantısı gönder
resetRequested: Bu adres bir hesaba aitse sıfırlama bağlantısı yolda. Gelen kutunuza, orada yoksa spam klasörünüze bakın.
resetTitle: Yeni bir parola seçin
resetIntro: Hesabınız için yeni bir parola seçin. Parola değiştiğinde açık olan tüm oturumlar kapatılır.
resetCodeLabel: Sıfırlama kodu
newPassword: Yeni parola
resetCta: Yeni parolayı kaydet
resetDone: Parolanız değiştirildi ve tüm oturumlar kapatıldı. Yeni parolayla giriş yapın.
resetInvalid: Bu bağlantı artık çalışmıyor: daha önce kullanılmış, süresi dolmuş ya da yerine daha yeni bir bağlantı verilmiş. Yeni bir bağlantı isteyin.
resetRequestAgain: Yeni bağlantı iste
mailDeferred: E-posta gönderimi henüz açılmadı, bu yüzden şu anda hiçbir ileti gönderilemiyor. Bu planlı bir çalışmadır, sizin tarafınızdaki bir hata değil.
accountTitle: Hesabınız
accountEmail: Hesap e-postası
accountWorkEmail: Şirketin iş e-postası
accountNotVerified: Onaylanmadı
accountVerified: Onaylandı
joinTitleNew: Origin Trophy’ye katılın
joinIntroNew: Ayrı sıralanan ve asla karıştırılmayan iki katılımcı dünyası.
joinBusiness: Şirketler
joinBusinessDesc: Şirketler, markalar ve kuruluşlar. Şu anda açık olan yol budur.
joinBusinessCta: Şirket başvurusu başlat
joinBusinessResume: Şirket başvurunuza devam edin
joinPeople: Kişiler
joinPeopleDesc: Bireyler, içerik üreticileri, sporcular ve tanınmış isimler. Yakında: Kişiler için katılım açık değil ve burada henüz hiçbir şey başlatılamaz.
joinPeopleBadge: Yakında
joinSignInFirst: Şirket başvurusu başlatmak için giriş yapın.
joinVerifyFirst: Şirket başvurusu başlatmadan önce hesap e-postanızı onaylayın.
joinBusinessChanges: İnceleme ekibinin istediği değişiklikleri tamamlayın
joinBusinessView: Gönderilen şirket başvurunuzu görüntüleyin
joinChangesNote: İnceleme ekibi, bu başvuru ilerleyebilmeden önce değişiklik istedi.
joinSubmittedNote: Bu başvuru gönderildi. Güncel durumunu görmek için açın.
applicationTitle: Şirket başvurusu
applicationIntro: İlerledikçe kaydedilir. Bu sayfayı kapatıp daha sonra dönebilirsiniz.
legalName: Şirketin resmî unvanı
legalNameHint: Tam olarak sicilde kayıtlı olduğu gibi.
registrationNumber: Şirket sicil numarası
registrationNumberHint: Şirketin kayıtlı olduğu tanımlayıcı, sicilde göründüğü şekilde.
displayName: Herkese açık görünen ad
displayNameHint: Şirketin sıralamada görüneceği ad.
domain: Şirketin resmî alan adı
domainHint: Yalnızca alan adı, örneğin example.com. Tam bir adres yapıştırırsanız https://, www. ve yolu sizin için kaldırırız.
workEmail: Bu alan adındaki iş e-postası
workEmailHint: Yukarıdaki alan adında bir posta kutusu olmalıdır. Giriş e-postanızdan ayrıdır.
country: Ana ülke
countryHint: İki harfli ülke kodu, örneğin CZ.
sector: Sektör
website: Web sitesi
websiteHint: Tam adres, örneğin https://www.example.com. https:// yazmazsanız biz ekleriz.
summary: Kısa herkese açık açıklama
summaryHint: İsteğe bağlı. Onaylandıktan sonra herkese açık profilde gösterilir.
attestation: Bu şirketi temsil etme yetkim var ve yukarıdaki bilgiler doğrudur.
attestationRecorded: Temsilci beyanı kaydedildi
attestationNeedsDetails: Bunu onaylamadan önce gerekli şirket bilgilerini doldurun.
attestationWithdrawn: Beyanın kapsadığı bilgileri değiştirdiniz, bu yüzden beyan geri çekildi. Yeniden onaylayın.
saveDraft: Taslağı kaydet
saved: Taslak kaydedildi
savedAt: Son kayıt
resumed: Kayıtlı başvurunuza devam ediliyor.
conflict: Bu başvuru başka bir yerde değiştirildi. Tekrar kaydetmeden önce en güncel sürümü almak için sayfayı yenileyin.
reload: Yenile
missing: Hâlâ gerekli:
fieldInvalid: Bu alanı kontrol edin.
claimTitle: Şirketin iş e-postasını onaylayın
claimIntro: Şirket statüsü, şirketin alan adındaki bir posta kutusunu okuyabildiğinizi kanıtlamanızdan gelir. Giriş e-postanız yeterli değildir ve onu onaylamak şirketi onaylamaz.
claimSend: Onayı iş e-postasına gönder
claimSent: İş e-postası için onay kuyruğa alındı.
claimPending: Onay bekleniyor
claimVerified: İş e-postası onaylandı
claimUnverified: Henüz onaylanmadı
claimManual: Elle inceleme istendi
claimNeedsEmail: Önce şirketin alan adını ve bu alan adındaki bir iş e-postasını girin.
claimVerifyTitle: Şirketin iş e-postasını onaylayın
claimVerifyCta: İş e-postasını onayla
claimVerifyDone: Şirketin iş e-postası onaylandı.
claimVerifyFailed: Bu onay bağlantısı geçersiz, süresi dolmuş veya daha önce kullanılmış. Başvurudan yenisini isteyin.
manualTitle: Otomatik yolu kullanamıyor musunuz?
manualIntro: Bazı şirketler bildirilen alan adında onay alamaz: kimsenin okumadığı ortak bir posta kutusu, dışarıdan posta kabul etmeyen bir alan adı, farklı alan adı kullanan çalışanlar. Durumu anlatın, inceleme ekibi bakacaktır. Bu bir taleptir, onay değildir ve tek başına hiçbir şey vermez.
manualReason: Otomatik onayın neden çalışamadığı
manualCta: Elle inceleme iste
manualDone: Elle inceleme istendi. İnceleme ekibi size dönecek.
manualTooShort: Lütfen durumu en az 20 karakterle anlatın.
submitTitle: İnceleme için gönder
termsTitle: Şirket katılım koşulları
termsLead: Başvuru göndermek, güncel şirket katılım koşullarının kabul edilmesini gerektirir. Bu kabul, temsilci beyanından ve her türlü logo onayından ayrıdır.
termsReadLink: Şirket katılım koşullarını okuyun (yeni sekmede açılır)
termsVersionLabel: Sürüm
termsRequired: Göndermeden önce şirket katılım koşullarını okuyup kabul edin.
submitNeedsTerms: Göndermeden önce şirket katılım koşullarını kabul edin.
submitTermsStale: Bu sayfa açıkken şirket katılım koşulları değişti. Sayfayı yenileyin, güncel sürümü okuyun ve göndermeden önce kabul edin.
submitIntro: Göndermek bu başvuruyu inceleme ekibine iletir. Şirket kaydını oluşturur, sizi sahibi yapar ve onaylanmış iş e-postasını bu şirket için kanıtınız olarak kaydeder.
submitCta: Başvuruyu gönder
submitDone: Başvuru gönderildi. İnceleme ekibi bakacak.
submitBlocked: Göndermeden önce başvuruyu tamamlayın ve iş e-postasını onaylayın.
submitIncomplete: Bazı zorunlu bilgiler hâlâ eksik.
submitNeedsAttestation: Göndermeden önce temsilci beyanını onaylayın.
submitNeedsWorkEmail: Göndermeden önce şirketin iş e-postasını onaylayın.
submitDomainTaken: Bu alan adında başka bir şirket zaten kayıtlı. O şirket sizinse destekle iletişime geçin.
submitNameTaken: Bu herkese açık ad zaten kullanılıyor. Başka bir ad seçin.
changesTitle: İnceleme ekibi değişiklik istedi
changesLead: İnceleme ekibi bu başvuruya baktı ve ilerleyebilmesi için değişiklik istedi.
changesNotesLabel: İnceleme ekibinin istedikleri
changesWhatNow: Aşağıdaki bilgileri düzeltin ve başvuruyu yeniden incelemeye gönderin. Açık olduğu sürece hiçbir şey yayımlanmaz.
changesLockedFields: Şirket alan adı ve onaylanmış iş e-postası, şirket kaydı oluştuktan sonra sabittir; bu yüzden aşağıda gösterilir ama düzenlenemez. Diğer her şeyi düzeltip geri gönderin.
fieldLocked: Gönderimden sonra sabit, düzenlenemez.
claimLocked: Şirket alan adı ve iş e-postası, başvuru gönderildikten sonra değiştirilemez.
resubmitCta: İncelemeye geri gönder
resubmitDone: İncelemeye geri gönderildi.
submittedTitle: İnceleme için gönderildi
submittedLead: Bu başvuru gönderildi ve incelenmeyi bekliyor.
submittedIntro: Bu başvuru gönderildi ve burada artık düzenlenemez. Sonraki adıma inceleme ekibi karar verir. Değişiklik isterse bu sayfa, tam olarak istenenlerle yeniden açılır ve siz düzeltip geri gönderebilirsiniz.
submittedCompany: Şirket kaydı
alreadySubmitted: Bu başvuru zaten gönderildi, bu yüzden burada artık değiştirilemez.
brandTitle: Şirket logosu
brandIntro: Sıralamanın göstermesini istediğiniz logoyu yükleyin. İnceleme ekibi, logo herkese açık bir yerde görünmeden önce onu kontrol eder ve onaylayana kadar hiçbir yerde herkese açık gösterilmez.
brandNotYetTitle: Şirket logosu
brandNotYet: Logo şirket kaydına aittir, bu yüzden bu bölüm başvuru gönderildikten sonra açılır.
brandNone: Henüz logo gönderilmedi.
brandStatePending: İnceleme bekliyor
brandStateApproved: Onaylandı
brandStateRejected: Kabul edilmedi
brandStateSuperseded: Değiştirildi
brandPendingNote: Bu logo inceleme ekibini bekliyor. Beklerken herkese açık gösterilmez.
brandApprovedNote: Bu logo onaylandı ve Origin Trophy’nin herkese açık alanlarında gösterilebilir.
brandRejectedNote: İnceleme ekibi bu logoyu kabul etmedi. Yazdıklarını okuyun, sonra bir yedek yükleyin.
brandRejectedLabel: İnceleme ekibinin yazdıkları
brandLivePrefix: Şu anda yayımlanan:
brandReplacingNote: Bu yedek incelenirken yayımlanmış logonuz yayında kalır.
brandChoose: Bir görsel dosyası seçin
brandLimits: PNG, JPEG veya WebP. En çok 256 KB, her kenarda 64 ile 4096 piksel arasında.
brandSelected: Seçilen:
brandPermissionLabel: Onayınız
brandPermissionRequired: Yüklemeden önce beyanı onaylayın.
brandSubmitCta: Logoyu incelemeye gönder
brandReplaceCta: Değiştir ve incelemeye gönder
brandSubmitted: Logo gönderildi. İnceleme ekibi bakacak.
brandPreviewAlt: Bu şirket için gönderilen logo
brandNoFile: Önce bir görsel dosyası seçin.
brandTooLarge: Bu dosya 256 KB’den büyük. Daha küçük bir sürümünü dışa aktarıp tekrar deneyin.
brandUnsupported: Bu dosya PNG, JPEG veya WebP görseli değil. SVG dosyaları kabul edilmez.
brandMalformed: Bu dosya görsel olarak okunamadı.
brandTooSmall: Bu görsel bir kenarda 64 pikselden küçük.
brandTooManyPixels: Bu görsel bir kenarda 4096 pikselden büyük.
brandStale: Bu sayfa güncel değil. Yenileyin ve yüklemeden önce beyanı yeniden okuyun.
brandConflict: Bu şirketin logosu başka bir yerde değişti. Tekrar yüklemeden önce sayfayı yenileyin.
brandStorageDown: Logo depolama şu anda kullanılamıyor. Hiçbir şey kaydedilmedi; kısa süre sonra tekrar deneyin.
paymentTitle: Ödeme adımı
paymentJoinNote: Ödeme açık değil. Onaylanmış bir şirketin ödeme adımı başvuru sayfasında açılır, ancak ödeme akışı henüz yapılmadı ve ödeme, iade ile iptal koşulları kesinleşmedi; bu yüzden hiçbir ödeme başlatılamaz ve bu sitedeki hiçbir şey kart bilgisi toplamaz.
paymentNotYet: Ödeme adımı şirket kaydına aittir, bu yüzden başvuru gönderilip inceleme ekibi onayladıktan sonra açılır.
paymentStateUnavailable: Kullanılamıyor
paymentUnavailable: Bu şirketin ödeme adımı şu anda okunamadı. Bu nedenle bu sayfa, adımın açık olup olmadığını, başka neyin gerektiğini ya da rolünüzün onunla ne yapabileceğini söyleyemez. Hiçbir şey değiştirilmedi, sipariş edilmedi veya tahsil edilmedi. Sayfayı yenileyin; sorun sürerse destekle iletişime geçin.
paymentStateLocked: Kilitli
paymentStateUnlocked: Kilit açık
paymentLockedIntro: İnceleme ekibi başvuruyu onayladığında şirketin giriş ödemesi burada yapılacak. Henüz açık değil.
paymentUnlockedIntro: İnceleme ekibi bu şirketi onayladı, bu yüzden ödeme adımının kilidi bu şirket için açıldı.
paymentLockedWhy: Hâlâ gerekenler
paymentBlockerApplicationMissing: Bu şirketin başvuru kaydı yok. Destekle iletişime geçin.
paymentBlockerNotAccepted: İnceleme ekibi bu başvuruyu henüz onaylamadı.
paymentBlockerCompanyNotVerified: Bu şirket doğrulanmış durumda değil.
paymentBlockerParticipantMissing: Bu şirketin katılımcı kaydı yok. Destekle iletişime geçin.
paymentBlockerNotBusiness: Bu şirketin katılımcı kaydı bir şirket katılımcısı kaydı değil.
paymentBlockerParticipantNotActive: Bu şirketin katılımcı kaydı etkin ve doğrulanmış değil.
paymentBlockerUnknown: Sunucu bu şirket için ödeme adımının kilidini açmadı.
paymentGapsTitle: Ödeme neden henüz tamamlanamıyor
paymentGapCheckout: Ödeme akışı henüz yapılmadı. Hiçbir ödeme başlatılamaz, hiçbir yerde kart bilgisi toplanmaz ve bu sayfadaki hiçbir şey para almaz.
paymentGapTerms: Ödeme, iade ve iptal koşulları kesinleşmedi. Origin Trophy, bunlar oluşmadan ve siz kabul etmeden bir şirketten ücret almaz.
paymentNoAmount: Burada bilerek fiyat gösterilmez: giriş kademesi, ödeme akışı yapıldığında sunucu tarafından hesaplanır ve ondan önce bir tutar belirtmek bağlayıcı olmazdı.
paymentRoleReadOnly: Bu şirketteki rolünüz Görüntüleyici, yani salt okunur. Ödeme başlatmak Sahip veya Yönetici ile sınırlı olacak ve bu bile tek başına yetmez: şirketin adımının inceleme ekibinin onayıyla açılmış olması ve ödemenin bizim tarafımızda açık olması gerekir.
paymentRoleMayPayLocked: Bu şirketteki rolünüz Sahip veya Yönetici, yani ödemenin gerektireceği rol. Tek başına hiçbir şeyin kilidini açmaz: adım, inceleme ekibi onaylayana kadar bu şirket için kapalıdır ve o zamana dek her rol için kapalıdır. Ödemenin bizim tarafımızda da açık olması gerekir ve açık değildir.
paymentRoleMayPayUnlocked: Bu şirketteki rolünüz Sahip veya Yönetici, yani ödemenin gerektireceği rol. Bu yine de ödeme yapılabileceği anlamına gelmez: şirketin onayı koşullardan yalnızca biridir ve yukarıda sıralananlar bize aittir, henüz karşılanmadı.
paymentNothingCreated: Hiçbir şey sipariş edilmedi, tahsil edilmedi veya ayrılmadı; bu sayfa da sıralamada hiçbir konum oluşturmadı veya vaat etmedi.
unauthorized: Bunu yapmak için giriş yapmış olmanız gerekir.
emailUnverifiedGate: Önce hesap e-postanızı onaylayın.
languageSaveFailed: Giriş yapıldı ama e-posta dilinizi kaydedemedik. Tekrar deneyin ya da
languageSaveContinue: hesabınıza devam edin
languageSaveRetryCta: Dili kaydetmeyi yeniden dene
stateDraft: Gönderilmedi
stateSubmitted: İnceleme bekliyor
stateUnderReview: İnceleniyor
stateChangesRequested: Değişiklik istendi
stateAccepted: Kabul edildi
stateRejected: Kabul edilmedi
fieldInvalidDomain: Yalnızca şirketin alan adını girin, örneğin example.com.
fieldInvalidWebsite: Tam bir web adresi girin, örneğin https://www.example.com.
claimAlreadyVerified: Bu alan adındaki iş e-postası zaten onaylandı. Yeniden onaylamanız gerekmez.
claimVerifiedField: Onaylandı. Değiştirirseniz iş e-postasının yeniden onaylanması gerekir.
claimEditedReverify: Şirket alan adı veya iş e-postası onaylandıktan sonra değişti. Taslağı kaydedin ve göndermeden önce iş e-postasını yeniden onaylayın.
claimEditedSaveFirst: Önce taslağı kaydedin. Onay, kaydedilmiş iş e-postasına gönderilir.
submitNeedsReverify: Şirket alan adı veya iş e-postası onaylandıktan sonra değişti. Göndermeden önce iş e-postasını yeniden onaylayın.
`);
