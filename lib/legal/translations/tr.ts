import type { LegalTranslation } from "./types.ts";

export const tr:LegalTranslation={
notice:"Bu, bilgi amaçlı bir çeviridir. Yalnızca Çekçe ve İngilizce sürümler bağlayıcıdır; aralarında fark varsa Çekçe sürüm esas alınır.",
termsNotice:"Bu, bilgi amaçlı bir çeviridir. Yalnızca İngilizce sürüm bağlayıcıdır ve başvuru gönderilirken kabul edilen de odur.",
original:"Bağlayıcı sürümü oku",
privacy:String.raw`
# Gizlilik Politikası

26 Ekim 2026'dan itibaren geçerlidir. Bu bir çeviridir; Çekçe sürüm esas alınır.

## 1. Veri sorumlusu

1.1. Veri sorumlusu, Çek Ticari Faaliyetler Kanunu'na göre kayıtlı şahıs işletmesi sahibi **Petr Košťál**'dır; kimlik numarası (IČO) **09724184**, işyeri adresi **Kněžská 28, 580 01 Šlapanov, Çek Cumhuriyeti** („biz”). Kişisel verilerle ilgili iletişim: **office@origintrophy.com**.

1.2. Zorunlu olmadığımız için bir veri koruma görevlisi atamadık.

1.3. Bu politika, hakkınızda hangi verileri işlediğimizi, neden, hangi hukuki dayanakla, kime aktardığımızı ve hangi haklara sahip olduğunuzu açıklar. (AB) 2016/679 sayılı Tüzük'e (GDPR) ve kişisel verilerin işlenmesine ilişkin 110/2019 sayılı Çek Kanunu'na uyarız.

## 2. Hangi verileri neden işliyoruz

| Amaç | Veriler | Hukuki dayanak | Saklama süresi |
|---|---|---|---|
| Hesap ve giriş, e-posta doğrulama, güvenlik | e-posta, şifre özeti, doğrulama verileri, güvenlik kayıtları (örneğin başarısız girişler) | sözleşmenin ifası; meşru menfaat (güvenlik) | hesap var olduğu sürece ve kapatıldıktan sonra 30 gün; güvenlik kayıtları en fazla 12 ay |
| Şirket başvurusu ve inceleme | şirket adı ve bilgileri, ülke, sektör, resmi web sitesi, temsilcinin adı ve görevi, alan adı veya iş e-postası doğrulaması, onaylı logo, kabul edilen koşulların sürümü | sözleşmenin ifası (sözleşme öncesi adımlar); meşru menfaat (gerçekliği doğrulama, kötüye kullanımı önleme) | listelendiği süre boyunca ve bitiminden sonra 3 yıl |
| Ödemeler | tutar, tarih, ödeme durumu, Stripe tanımlayıcıları, fiyat kademesi, iadeler ve itirazlar, fatura bilgileri; **kart numaralarını saklamayız, onları Stripe işler** | sözleşmenin ifası; yasal yükümlülük (muhasebe, vergi) | vergi ve muhasebe kayıtları 10 yıl |
| Sıralama ve denetim izi | destek, sıralamanın yeniden hesaplanması, operatör kararları | meşru menfaat (şeffaflık, dolandırıcılığın önlenmesi); yasal yükümlülük | ilgili ödemeden sonra 10 yıl |
| Destek ve iadeler | mesaj içeriği, e-posta, talep ayrıntıları | sözleşmenin ifası; meşru menfaat | çözüldükten sonra 3 yıl |
| Hizmet e-postaları (doğrulama, ödemeler, güvenlik, başvuru durumu) | e-posta, mesaj içeriği, teslim durumu | sözleşmenin ifası; meşru menfaat | hesapla birlikte; teslim kayıtları en fazla 12 ay |
| Şirket üyelerine sıralama bildirimleri (geçilme, ilk üç, birinci sıra) | e-posta, şirket adı, sıra, teslim durumu | sözleşmenin ifası (ücretli hizmet hakkında bilgi); hesap ayarlarından kapatılabilir | hesapla birlikte; teslim kayıtları en fazla 12 ay |
| Otomatik onaydan sonra şirketin alan adına bildirim | şirket adı, alan adı, tarih | meşru menfaat (kimlik taklidini önleme) | başvuru kaydıyla birlikte |
| Sıralamadaki bireylerin kayıtları | herkese açık ad (çoğu zaman takma ad), ülke, alan, 18 yaş ve kendi adına hareket etme onayı, kullanma hakkı onayıyla isteğe bağlı fotoğraf ve teknik bilgileri (tür, boyut, sağlama toplamı), gönderimleriniz ve gerekçeli inceleme kararları | sözleşmenin ifası; meşru menfaat (moderasyon, kimlik taklidinin önlenmesi) | hesapla birlikte; fotoğraf değiştirilene veya hesap kapatılana kadar; gönderimler ve inceleme kararları denetim kaydında karardan itibaren 10 yıl |
| Bekleme listesi | e-posta, şirket mi birey mi olduğunuz, isteğe bağlı şirket adı, dil, onayın zamanı ve metni | **açık rıza** | rıza geri alınana kadar, verildiği andan itibaren en fazla 3 yıl; abonelikten çıkış kaydı, bunu kanıtlamak için gereken süre boyunca |
| Pazarlama e-postaları (haberler) | e-posta, tercihler, onayın zamanı ve metni, teslim durumu | **ayrı açık rıza** | rıza geri alınana kadar |
| Ana sayfada gösterilen ziyaretçi ülkesi | Cloudflare ülkeyi IP adresinden çıkarır ve yalnızca yanıtı oluşturmak için kullanılır; **saklamayız** | meşru menfaat | saklanmaz |
| Sitenin işleyişi ve güvenliği | IP adresi, cihaz ve tarayıcı verileri, teknik kayıtlar | meşru menfaat | en fazla 30 gün |

2.2. Pazarlama rızası hesaptan ve hizmet mesajlarından **ayrıdır** ve hizmeti kullanmanın şartı değildir. Hizmet, güvenlik ve ödeme mesajları işleyiş için gereklidir ve pazarlamadan çıkmakla kapanmaz.

2.3. Şirket bilgileri veya bir bireyin herkese açık adı, pano kurallarına göre herkese açık gösterilir (ad, onaylı logo, ülke, sektör, sponsorlu konum ve destek). Giriş ve ödeme bilgileri asla herkese açık gösterilmez. Bireylerin gerçek kimliği asla gösterilmez, yalnızca seçilen herkese açık ad gösterilir. Bir bireyin eklediyse onaylı fotoğrafı da gösterilir; her ad ve fotoğraf gösterilmeden önce bir insan tarafından kontrol edilir.

2.4. Lütfen formlara özel nitelikli veriler (örneğin sağlıkla ilgili) veya gerekmeyen veriler girmeyin.

## 3. Verileri kimler alır

Verileri yalnızca işleyiş için ihtiyaç duyduğumuz sağlayıcılarla, veri işleme sözleşmeleri kapsamında paylaşırız.

| Alıcı | Rol | Amaç |
|---|---|---|
| **Cloudflare, Inc.** | veri işleyen | uygulama ve veritabanı barındırma (veritabanı AB yargı alanında), web sitesinin korunması ve sunumu, DNS, ülkenin IP adresinden çıkarılması, şirket başvurularının yapay zekâ destekli değerlendirilmesi (Workers AI: şirket bilgileri ve web sitesi metni, başvuranın e-postası değil) |
| **Resend, Inc.** | veri işleyen | hizmet ve bekleme listesi e-postalarının gönderimi |
| **Stripe** (Stripe Payments Europe, Ltd.) | veri işleyen ve kendi yükümlülükleri için bağımsız veri sorumlusu (dolandırıcılığın önlenmesi, düzenleme) | ödeme işleme, iadeler, itirazlar |
| **Google Ireland Ltd.** (Google Workspace) | veri işleyen | operasyonel posta kutusu ve destek yazışmaları |
| Muhasebeci ve vergi danışmanı | veri işleyen veya bağımsız veri sorumlusu | muhasebe ve vergi |
| Kamu makamları | alıcı | kanunun gerektirdiği durumlarda |

Kişisel verileri satmayız.

3.2. **AB/AEA dışına aktarımlar:** bazı sağlayıcılar (Cloudflare, Resend, Stripe, Google) verileri Amerika Birleşik Devletleri'nde işleyebilir. Sertifikalı sağlayıcılar için Avrupa Komisyonu'nun yeterlilik kararına (EU-US Data Privacy Framework), diğer durumlarda standart sözleşme maddelerine dayanırız.

## 4. Saklama

4.1. Verileri yalnızca yukarıdaki tabloda belirtilen süreler boyunca saklarız. Sonra siler veya anonim hâle getiririz.

4.2. **Bir hesabın kapatılması, kanunen veya hukuki taleplerin savunulması için saklamamız gereken kayıtları silmez**; örneğin muhasebe ve vergi kayıtları, ödeme, iade ve itiraz kayıtları ya da sıralama denetim izi. Bu tür veriler kısıtlı biçimde ve yalnızca bu amaçla saklanır.

4.3. Rızaları ve geri alınmalarını, rıza verdiğinizi veya geri aldığınızı kanıtlamak için gereken süre boyunca saklarız.

## 5. Haklarınız

Verilerinize **erişim**, **düzeltme**, **silme** (saklamamız gereken veriler hariç), işlemenin **kısıtlanması**, sözleşme veya rızaya dayanarak verilen verilerin **taşınabilirliği**, meşru menfaate dayalı işlemeye ve doğrudan pazarlamaya **itiraz** etme ve **rızanızı** her zaman **geri alma** hakkınız vardır (geri alma önceki işlemeyi etkilemez). Taleplerinizi **office@origintrophy.com** adresine gönderin. Genellikle bir ay içinde yanıt veririz ve kimliğinizi doğrulamanızı isteyebiliriz.

5.2. Pazarlama e-postalarından ve bekleme listesinden her mesajdaki bağlantıyla çıkabilirsiniz. Çıkış ücretsizdir ve hizmet mesajlarını etkilemez.

5.3. **Bir denetim makamına şikâyette bulunma** hakkınız vardır: Çek Cumhuriyeti'nde Kişisel Verileri Koruma Ofisi (Úřad pro ochranu osobních údajů), Pplk. Sochora 27, 170 00 Prag 7, www.uoou.gov.cz, ya da yaşadığınız yerin makamı.

5.4. Hukuki veya benzer şekilde önemli sonuçlar doğuran, yalnızca otomatik işlemeye dayalı kararlar almayız. Sıralama, onaylanmış ödemelerden yayımlanmış kurala göre hesaplanır, sizinle ilgili bir değerlendirmeden değil. Tüm kontrollerden açıkça geçildiğinde başvurular otomatik onaylanabilir; ret kararını her zaman bir kişi verir ve office@origintrophy.com adresinden herhangi bir otomatik kararın bir kişi tarafından incelenmesini isteyebilirsiniz.

## 6. Güvenlik

Verileri teknik ve organizasyonel önlemlerle koruruz: şifreli iletim, şifreler yerine şifre özetleri, kısıtlı operatör erişimi, ödeme ve e-posta sağlayıcılarından doğrulanmış mesajlar, denetim kayıtları ve koddan ayrı tutulan gizli anahtarlar. Sizi riske atan bir güvenlik ihlalini kanunun gerektirdiği şekilde size bildiririz.

## 7. Çerezler

Yalnızca zorunlu çerezleri kullanırız: giriş (ot_session), form koruması (ot_csrf) ve seçtiğiniz dilin (ot-language) ile şirket mi birey mi olduğunuzun (ot-world) hatırlanması. Tarayıcınız ayrıca arayüz seslerini açıp açmadığınızı yerel depolamada tutar. Analiz veya reklam çerezi kullanmayız. Bunları bir gün kullanmaya başlarsak önce rızanızı isteriz.

## 8. Yaş

Hizmet şirketler ve yetişkinler içindir. Yalnızca 18 yaşından büyük bir kişi bireysel hesap açabilir ve daha genç kişilerin verilerini bilerek işlemeyiz.

## 9. Değişiklikler

Önemli bir değişikliği önceden web sitesinde veya e-postayla bildiririz. Güncel sürüm her zaman yürürlük tarihiyle burada yayımlanır.
`,
policies:{
commercial:String.raw`
# Ticari açıklama

26 Ekim 2026'dan itibaren geçerlidir. Çekçe sürüm esas alınır; bu bir çeviridir.

## Sponsorlu pano nedir

Origin Trophy'deki şirket panosu **ücretli ticari görünürlüktür**. Sıra, bir şirketin ödediği toplam onaylanmış uygun tanıtım desteğiyle belirlenir. Daha fazla destek, daha yüksek sponsorlu konum demektir.

## Bir konum ne anlama gelmez

- Bir şirketin kalitesi, ödeme gücü, güvenilirliği veya başarısı hakkında bir değerlendirme değildir.
- Bağımsız bir tavsiye veya bir yarışma sonucu değildir.
- Gelecekteki Origin Games sonuçları ve yıllık kupa satın alınamaz. Bunları yalnızca performans belirler.

## Sıra nasıl hesaplanır

- Yalnızca onaylanmış destek sayılır. Henüz onay bekleyen bir ödeme sayılmaz.
- Eşitlik hâlinde, mevcut tutarına önce ulaşan şirket önde kalır. Bu belirlemezse, şirketin dahili tanımlayıcısı belirler.
- İade edilen ve ters ibraz edilen ödemeler destekten çıkarılır.

## Reklam

Reklam, pano desteğinden ayrıdır. Reklam satın almak bir şirketi panoda asla yerinden oynatmaz. Pano desteği, reklam ve gelecekteki Games ayrı kayıtlarda tutulur.

## Operatör

Origin Trophy'yi Petr Košťál işletir, IČO 09724184, Kněžská 28, 580 01 Šlapanov, Çek Cumhuriyeti. İletişim: office@origintrophy.com. Çek Ticaret Sicili'ne kayıtlı.
`,
preseason:String.raw`
# Ön sezon kuralları

26 Ekim 2026'dan itibaren geçerlidir. Çekçe sürüm esas alınır; bu bir çeviridir.

## Kimler katılabilir

- İş e-postası doğrulanmış, bilgileri doğrulanmış ve onu temsil etmeye yetkili bir kişisi olan bir şirket.
- Her başvuru ödemeden önce kontrol edilir: tüm otomatik kontrollerden açıkça geçtiğinde otomatik onaylanır; aksi halde bir kişi karar verir. Onay olmadan ödeme yapılamaz.
- Bir şirket adına yalnızca onu temsil etmeye yetkili biri başvurabilir ve gönderdiği bilgilerden sorumludur.

## Giriş ve asgari tutarlar

| Giriş sırası | Asgari giriş | Ayrıca |
|---|---|---|
| 1. ile 10. şirket | 25 € | Founding Ten rozeti |
| 11. ile 100. şirket | 50 € | |
| 101. şirketten itibaren | 100 € | |

- Asgari tutar panoya girişi sağlar, bir konumu değil. Konumu yalnızca toplam onaylanmış destek belirler.
- Giriş sırası, her ödemenin onaylandığı ana göre belirlenir.
- Ödemeden önce tam tutarı ve koşulları görürsünüz. Ödeme anında gösterilen fiyat listesi geçerlidir.

## Destek ekleme

Destek her zaman eklenebilir. Güvenlik için 24 saat içinde en fazla 3 ek destek başlatılabilir.

## Founding Ten

Onaylanmış giriş sırasına göre ilk on şirket Founding Ten rozetini alır. Tutarı değil giriş sırasını ödüllendirir ve panoda bir konum değildir. Giriş ödemesi tamamen iade edilirse veya bir itiraz kaybedilirse, yer şirket hiç girmemiş gibi sona erer: sonraki şirketler yukarı çıkar ve şirket yeniden girebilir.

## Neler gösterilir

Pano şirketin adını, ülkesini, sektörünü ve onaylanmış desteğini gösterir. Logo yalnızca onaylandıktan sonra görünür. Her şirketin kendi sayfası ve paylaşılacak bir kartı vardır.

## Değişiklikler

Bu kuralları gelecekteki ödemeler için değiştirebiliriz ve bir değişikliği önceden sitede duyururuz. Yeni kurallar onaylanmış ödemelere asla geriye dönük uygulanmaz.
`,
refunds:String.raw`
# İadeler ve iptal

26 Ekim 2026'dan itibaren geçerlidir. Çekçe sürüm esas alınır; bu bir çeviridir.

## Ödemeler ne zaman açılır

Ödemeler henüz açık değildir. Bu koşullar onları açtığımız andan itibaren geçerlidir. Her ödemeden önce tutarı ve koşulları görürsünüz.

## Ödeme ne içindir

Giriş ve destek bir görünürlük hizmetinin bedelidir. Hizmet, ödeme onaylandıktan hemen sonra şirket panoda göründüğünde başlar. Şirketler ticari faaliyetleri kapsamında satın aldığından, kanunun tüketicilere tanıdığı 14 günlük cayma süresi uygulanmaz.

## Ne zaman iade ederiz

- **Yanlışlıkla veya iki kez yapılan ödeme:** 14 gün içinde office@origintrophy.com adresine yazın, tamamını iade ederiz.
- **Bizden kaynaklanan bir hata** (örneğin şirket ödemeden sonra panoda görünmediyse): ödemenin tamamını iade ederiz.
- Diğer her talep ayrı ayrı değerlendirilir.

İadeler, paranın geldiği yoldan, ödeme sağlayıcısı Stripe aracılığıyla geri gider.

## İade panoda neyi değiştirir

- İade edilen veya ters ibraz edilen tutar destekten çıkarılır ve şirket aşağı inebilir.
- Girişin tamamı iade edilirse şirket panodan çıkar ve ilk girişler arasındaki yerini (Founding Ten dahil) kaybeder. Yeniden girebilir.
- Ödeme ve iade geçmişi, muhasebenin gerektirdiği şekilde kayıtlarımızda kalır. Asla herkese açık gösterilmez.

## Banka itirazları

Bir şirket bankası nezdinde bir ödemeye itiraz ederse, itiraz karara bağlanana kadar destek sayılmaya devam eder. Şirket kazanırsa destek çıkarılır. Lütfen önce bize yazın; çoğu konu böyle daha hızlı çözülür.

## İletişim

Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, Çek Cumhuriyeti, office@origintrophy.com. Çek Ticaret Sicili'ne kayıtlı.
`,
verification:String.raw`
# Şirket doğrulaması

19 Ekim 2026'dan itibaren geçerlidir. Çekçe sürüm esas alınır; bu bir çeviridir.

## Neyi doğrularız

- **Hesap e-postası:** gönderdiğimiz bir bağlantıyla onaylanır.
- **İş e-postası:** şirketin alan adındaki bir adres, bir bağlantıyla onaylanır.
- **Şirket bilgileri:** başvurudaki ad, ülke, sektör ve diğer bilgiler.
- **Şirketi temsil etme hakkı:** başvuruyu gönderen kişi tarafından onaylanır.

## Başvurular nasıl onaylanır

Her başvuru önce otomatik kontrollerden geçer. Hepsi açıkça geçtiğinde şirket otomatik olarak onaylanır. Kesin olmadıklarında bir insan karar verir: başvuruyu onaylar, değişiklik için geri gönderir veya reddeder. Sonuç e-postayla gönderilir.

Otomatik kontroller esas olarak başvuranın şirketin alan adındaki bir posta kutusunu kontrol ettiğini, alan adının yeni olmadığını ve web sitesinin çalıştığını, şirket adının eşleştiğini ve burada başka kimsenin bu adı kullanmadığını doğrular. Çek şirketleri için bilgileri ARES siciliyle karşılaştırırız. Başka yerlerdeki şirketler için şirketin web sitesi adını ve ayrıca sicil numarasını ya da o sayfanın internet arşivinde altı aydan eski bir kopyasını göstermelidir. Bir yapay zekâ da web sitesini değerlendirir. Yalnızca bir başvuruyu geçirebilir veya bir insana gönderebilir; diğer kontrollerin yerini asla almaz. Bunun için başvurudaki şirket bilgilerini ve web sitesinin metnini iletiriz, başvuranın e-postasını değil. Yapay zekâ Cloudflare'de (Workers AI) çalışır; başka bir sağlayıcıya geçersek bunu gizlilik politikasında belirtiriz. Günlük otomatik onay sayısı sınırlıdır.

## Ziyaretçiler ne görür

Her şirketin sayfası doğrulamasının neye dayandığını belirtir:

- **Doğrulanmış şirket:** bir insan başvuruyu onayladı.
- **Çek sicilinde (ARES) kontrol edildi:** ARES sicili Çek şirketinin bilgilerini doğruladı; başvuran şirketi temsil etme hakkını onayladı ve şirket alan adındaki posta kutusunu otomatik olarak kontrol ettik.
- **Alan adı doğrulandı:** şirket, ulusal bir sicilde doğrulama olmadan, alan adı ve uzun süredir yayında olan web sitesi temelinde otomatik olarak onaylandı.

## Doğrulama ne anlama gelir, ne anlama gelmez

- Doğrulanmış şirket, platformun kontrollerini yukarıda açıklanan ölçüde tamamladığı anlamına gelir.
- Kalite, ödeme gücü veya performansın bağımsız bir değerlendirmesi değildir.
- Yalnızca doğrulanmış bir posta kutusu, bir şirket adına hareket etme hakkını kanıtlamaz. Bu yüzden başvuran bunu her zaman açıkça onaylar ve manuel onayda bunu bir insan da değerlendirir.

## Logolar

Bir logo, şirket gösterilebileceğini onayladıktan ve bir inceleyici onayladıktan sonra herkese açık görünür. O zamana kadar yalnızca şirket görür.

## Bir şeyler yanlışsa

Bilgilerin doğru olmadığını veya birinin yetkisi olmadan başvurduğunu tespit edersek başvuruyu reddedebilir veya şirketi panodan kaldırabiliriz. Şirketiniz bilginiz dışında göründüyse office@origintrophy.com adresine yazın.
`,
prohibited:String.raw`
# Yasaklı sektörler ve içerik

26 Ekim 2026 tarihinden itibaren geçerlidir. Çekçe sürüm esastır; bu bir çeviridir.

## Panoya katılamayacak şirketler

- Yasa dışı mal veya hizmetler.
- Silah veya patlayıcı satışı.
- Uyuşturucu.
- Yetişkin veya cinsel hizmetler.
- Lisanssız kumar.
- Piramit veya çok seviyeli pazarlama ve hızlı zengin olma düzenleri.
- Kayıtsız finansal hizmetler ve kripto token satışı.
- Nefret veya aşırıcılık.
- Sahte ürünler.
- Yaptırımları ihlal eden her şey.

## Adlarda, logolarda, metinlerde ve bağlantılarda yer alamayacak içerik

- Başka bir kişi veya şirketin kimliğine bürünmek.
- Hakkı olmadan başkasının ticari markası veya logosu.
- Nefret içeriği.
- Müstehcen içerik.
- Yanıltıcı iddialar.
- Kötü amaçlı yazılım veya kimlik avı bağlantıları.

## Ne yapıyoruz

- Başvuruyu reddederiz, şirketin profilini gizleriz veya şirketi panodan kaldırırız.
- Şirket bu kuralları ihlal etmediyse iade politikasına göre ödemeyi iade ederiz.
- Bir şirketi bu kuralları ihlal ettiği için kaldırırsak hizmet sona erer ve ödemeleri iade edilmez; yasanın iade gerektirdiği, henüz sağlanmamış hizmet kısmı hariç.
- Şirket bir ödemeye bankasında itiraz ederse iade politikasındaki kural geçerli kalır: destek, itiraz sonuçlanana kadar sayılır ve şirket kazanırsa kaldırılır.

## Nasıl bildirilir

Bu kuralları ihlal eden bir şirket veya içerik görürseniz, AB Dijital Hizmetler Yasası kapsamındaki tek temas noktamız office@origintrophy.com adresine yazın (Çekçe veya İngilizce). Sayfa bağlantısını, neyin neden yanlış olduğunu ve adınızı ile e-postanızı belirtin. Alındığını onaylar ve karar veririz; bir şeyi gizler veya kaldırırsak şirkete nedenini bildiririz ve şirket yeniden değerlendirme isteyebilir.
`,
},
terms:{
  title:"Şirketler için katılım koşulları",
  lead:"Bunlar Origin Trophy'ye bir şirket başvurusu göndermenin koşullarıdır. Atlanmak için değil, okunmak için yazılmıştır. Bir başvuru her gönderildiğinde veya incelemeye yeniden gönderildiğinde kabul edilmeleri gerekir.",
  sections:[
    {heading:"1. Bu koşullar neyi kapsar",points:[
      "Origin Trophy'ye inceleme için bir şirket başvurusu göndermeyi ve bir inceleyici değişiklik istedikten sonra düzeltilmiş bir başvuruyu yeniden incelemeye göndermeyi kapsar.",
      "Göndermek bir inceleme talebidir. Onay değildir.",
      "Göndermek hiçbir şey satın almaz ve başvuru gönderilirken ödeme alınmaz.",
      "Göndermek ne şirketin yayımlanacağını ne de herhangi bir Origin Trophy sıralamasında herhangi bir konumu garanti eder."]},
    {heading:"2. Nelerden sorumlusunuz",points:[
      "Başvurudaki şirket bilgileri doğru olmalıdır.",
      "Başvuruyu, adı geçen şirket adına göndermeye yetkili olmalısınız.",
      "Her ikisini de başvuru formundaki temsilci beyanında ayrıca onaylarsınız. Bu koşullar o beyanın yerini almaz ve beyan zorunlu olmaya devam eder."]},
    {heading:"3. İnceleme ve yayın",points:[
      "Bir inceleyici başvuruyu onaylayabilir, sizden değişiklik isteyebilir veya reddedebilir.",
      "Bir inceleyici onayladıktan sonra ve yalnızca şirketin yayın, doğrulama ve moderasyon durumu izin verdiği sürece, Origin Trophy başvurudaki onaylı profil bilgilerini herkese açık gösterebilir: herkese açık ad, ülke, sektör, açıklama ve web sitesi.",
      "Bu onaydan önce başvurudan hiçbir şey herkese açık gösterilmez.",
      "Şirket logosu burada kapsanmaz. Yalnızca yüklerken verdiğiniz ayrı onaya dayanarak ve ancak bir inceleyici tam olarak o dosyayı onayladıktan sonra yayımlanır. Bu koşullar logoyu, şirket adını veya herhangi bir markayı kullanmak için başka hiçbir hak vermez."]},
    {heading:"4. Sponsorlu Sıralama",points:[
      "Origin Trophy şirketler için bir Sponsorlu Sıralama yayımlar. Konum, onaylanmış uygun tanıtım desteğinin güncel toplamına göre sıralanır: daha yüksek toplam daha yüksek konum demektir.",
      "İadeler, ters ibrazlar, iptaller ve uygunluğun kaybı, gerektiğinde ilgili desteği bu toplamdan çıkarır ve konum kalan tutardan yeniden hesaplanır.",
      "Konumlar diğer şirketlerin toplamları değiştikçe değişir. Hiçbir konum garanti edilmez ve hiçbiri kalıcı değildir.",
      "Sponsorlu Sıralamadaki bir konum ücretli ticari görünürlüktür. Bir kalite puanı, editoryal bir tavsiye, yetenek veya şöhret sıralaması ya da herhangi bir yarışmanın sonucu değildir.",
      "Şirketler ve insanlar ayrı sıralamalardır ve asla birleştirilmez.",
      "Ücretli destek, Origin Games'te veya yıllık rekabet kupasında asla bir sonuç satın alamaz. Bunlar Sponsorlu Sıralamadan ayrıdır ve satın alınamaz."]},
    {heading:"5. Bunlar ödeme koşulları değildir",points:[
      "Başvuru göndermek ödeme almaz ve ödeme veya kart bilgisi toplamaz.",
      "Origin Trophy bir şirketten herhangi bir ücret almadan önce geçerli fiyatı ve ayrı ödeme, iade ve iptal koşullarını gösterir; bu koşulların ayrıca kabul edilmesi gerekir.",
      "Bu ödeme, iade ve iptal koşulları bu belgeden ayrıdır ve bu belgeyi kabul etmek onları kabul etmek değildir."]},
    {heading:"6. Kabul ettiğinizde neler kaydedilir",points:[
      "Bu koşulların tam sürümü, kabul ettiğiniz zaman, kabul edildikleri başvuru ve giriş yaptığınız hesap.",
      "Her gönderim ve her yeniden gönderim, o anda geçerli olan sürümün kendi kabulünü kaydeder. Önceki bir kabul daha sonraki bir gönderim için asla yeniden kullanılmaz.",
      "Bu belge değişirse, bir başvurunun yeniden gönderilebilmesi için yeni sürümün kabul edilmesi gerekir. Önceki bir sürümle gönderilen başvurular, gerçekte gönderildikleri sürümü korur."]},
  ],
  outsideHeading:"Bu belgenin kapsamı dışında kalanlar",
  outsidePoints:[
    "Ödeme, iade ve iptal koşulları. Bunlar ayrı koşullardır ve herhangi bir ücretlendirmeden önce gösterilip kabul edilmeleri gerekir.",
    "Gizlilik ve veri koruma koşulları.",
    "Operatörün kimliği, iletişim bilgileri ve uyuşmazlık prosedürleri.",
    "Bu belgeyi kabul etmek bunlardan herhangi birini kabul etmek değildir ve bu belge onları belirlemez."],
},
};
