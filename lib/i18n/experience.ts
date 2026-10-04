import type { Locale } from "./locales.ts";
/** One accessible sound preference, translated for every supported UI locale. */
const labels: Record<Locale, [string, string]> = {
  en: ["Interface sounds", "Sound is unavailable in this browser."],
  cs: ["Zvuky rozhraní", "Zvuk v tomto prohlížeči není dostupný."],
  de: ["Oberflächenklänge", "Ton ist in diesem Browser nicht verfügbar."],
  fr: ["Sons de l’interface", "Le son est indisponible dans ce navigateur."],
  es: ["Sonidos de la interfaz", "El sonido no está disponible en este navegador."],
  pt: ["Sons da interface", "O som não está disponível neste navegador."],
  it: ["Suoni dell’interfaccia", "L’audio non è disponibile in questo browser."],
  pl: ["Dźwięki interfejsu", "Dźwięk nie jest dostępny w tej przeglądarce."],
  uk: ["Звуки інтерфейсу", "Звук недоступний у цьому браузері."],
  ru: ["Звуки интерфейса", "Звук недоступен в этом браузере."],
  ar: ["أصوات الواجهة", "الصوت غير متاح في هذا المتصفح."],
  hi: ["इंटरफ़ेस ध्वनियाँ", "इस ब्राउज़र में ध्वनि उपलब्ध नहीं है।"],
  bn: ["ইন্টারফেসের শব্দ", "এই ব্রাউজারে শব্দ উপলব্ধ নয়।"],
  zh: ["界面音效", "此浏览器不支持音效。"],
  ja: ["操作音", "このブラウザーでは音声を利用できません。"],
  ko: ["인터페이스 소리", "이 브라우저에서는 소리를 사용할 수 없습니다."],
  id: ["Suara antarmuka", "Suara tidak tersedia di peramban ini."],
  tr: ["Arayüz sesleri", "Bu tarayıcıda ses kullanılamıyor."],
  vi: ["Âm thanh giao diện", "Trình duyệt này không hỗ trợ âm thanh."],
  nl: ["Interfacegeluiden", "Geluid is niet beschikbaar in deze browser."],
};
export function experienceLabels(locale: Locale) {
  const [join,viewBoard,signIn,register,pause,resume,invitation]=actions[locale];
  return { sound: labels[locale][0], unavailable: labels[locale][1],join,viewBoard,signIn,register,pause,resume,invitation };
}

/** Navigation labels name the destination/action, never a participant badge. */
const actions: Record<Locale, [string,string,string,string,string,string,string]> = {
 en:["How to join","View rankings","Sign in","Create account","Pause motion","Resume motion","This place could be yours."],
 cs:["Jak se zapojit","Zobrazit žebříček","Přihlásit se","Vytvořit účet","Pozastavit pohyb","Spustit pohyb","Toto místo může být tvoje."],
 de:["So machen Sie mit","Rangliste ansehen","Anmelden","Konto erstellen","Bewegung anhalten","Bewegung fortsetzen","Dieser Platz könnte Ihnen gehören."],
 fr:["Comment participer","Voir le classement","Se connecter","Créer un compte","Arrêter le mouvement","Reprendre le mouvement","Cette place pourrait être la vôtre."],
 es:["Cómo participar","Ver clasificación","Iniciar sesión","Crear cuenta","Pausar movimiento","Reanudar movimiento","Este lugar podría ser tuyo."],
 pt:["Como participar","Ver classificação","Entrar","Criar conta","Pausar movimento","Retomar movimento","Este lugar pode ser seu."],
 it:["Come partecipare","Vedi la classifica","Accedi","Crea un account","Ferma il movimento","Riprendi il movimento","Questo posto potrebbe essere tuo."],
 pl:["Jak dołączyć","Zobacz ranking","Zaloguj się","Utwórz konto","Wstrzymaj ruch","Wznów ruch","To miejsce może być Twoje."],
 uk:["Як долучитися","Переглянути рейтинг","Увійти","Створити обліковий запис","Зупинити рух","Відновити рух","Це місце може бути вашим."],
 ru:["Как присоединиться","Посмотреть рейтинг","Войти","Создать аккаунт","Остановить движение","Возобновить движение","Это место может стать вашим."],
 ar:["كيفية الانضمام","عرض الترتيب","تسجيل الدخول","إنشاء حساب","إيقاف الحركة","استئناف الحركة","قد يكون هذا المكان لك."],
 hi:["कैसे शामिल हों","रैंकिंग देखें","साइन इन करें","खाता बनाएँ","गति रोकें","गति फिर शुरू करें","यह स्थान आपका हो सकता है।"],
 bn:["কীভাবে যোগ দেবেন","র‌্যাঙ্কিং দেখুন","সাইন ইন করুন","অ্যাকাউন্ট তৈরি করুন","গতি থামান","গতি চালু করুন","এই স্থানটি আপনার হতে পারে।"],
 zh:["如何参与","查看排名","登录","创建账户","暂停动画","继续动画","这个位置可能属于你。"],
 ja:["参加方法","ランキングを見る","ログイン","アカウントを作成","動きを止める","動きを再開","この場所はあなたのものになるかもしれません。"],
 ko:["참여 방법","순위 보기","로그인","계정 만들기","동작 멈추기","동작 재개","이 자리가 당신의 자리가 될 수 있습니다."],
 id:["Cara bergabung","Lihat peringkat","Masuk","Buat akun","Jeda gerakan","Lanjutkan gerakan","Posisi ini bisa menjadi milik Anda."],
 tr:["Nasıl katılabilirim","Sıralamayı görüntüle","Giriş yap","Hesap oluştur","Hareketi duraklat","Hareketi sürdür","Bu yer sizin olabilir."],
 vi:["Cách tham gia","Xem bảng xếp hạng","Đăng nhập","Tạo tài khoản","Tạm dừng chuyển động","Tiếp tục chuyển động","Vị trí này có thể là của bạn."],
 nl:["Hoe doet u mee","Bekijk ranglijst","Inloggen","Account maken","Beweging pauzeren","Beweging hervatten","Deze plek kan van u zijn."],
};

/** The future worlds are explicitly a joke, not a feature promise. */
export const worldLabels: Record<Locale, [string,string,string,string,string,string,string]> = {
  en: ["Earth","Moon","Mars","We start here","Preparing… in our dreams","Our ambitions are cosmic. For now, we stay on Earth.","First place free. For four billion years."],
  cs: ["Země","Měsíc","Mars","Tady začínáme","Zatím jen ve snech","Ambice máme vesmírné. Zatím zůstáváme na Zemi.","Místo č. 1 volné. Už 4 miliardy let."],
  de: ["Erde","Mond","Mars","Hier beginnen wir","In Planung… in unseren Träumen","Unsere Ambitionen sind kosmisch. Vorerst bleiben wir auf der Erde.","Platz eins frei. Seit vier Milliarden Jahren."],
  fr: ["Terre","Lune","Mars","Tout commence ici","En préparation… dans nos rêves","Des ambitions cosmiques. Pour l’instant, restons sur Terre.","Première place libre. Depuis quatre milliards d’années."],
  es: ["Tierra","Luna","Marte","Empezamos aquí","En preparación… en nuestros sueños","Ambiciones cósmicas. Por ahora, seguimos en la Tierra.","Primer puesto libre. Desde hace cuatro mil millones de años."],
  pt: ["Terra","Lua","Marte","Começamos aqui","A preparar… nos nossos sonhos","Ambições cósmicas. Por agora, ficamos na Terra.","Primeiro lugar livre. Há quatro mil milhões de anos."],
  it: ["Terra","Luna","Marte","Iniziamo qui","In preparazione… nei nostri sogni","Ambizioni cosmiche. Per ora restiamo sulla Terra.","Primo posto libero. Da quattro miliardi di anni."],
  pl: ["Ziemia","Księżyc","Mars","Tu zaczynamy","W przygotowaniu… w naszych snach","Kosmiczne ambicje. Na razie zostajemy na Ziemi.","Pierwsze miejsce wolne. Od czterech miliardów lat."],
  uk: ["Земля","Місяць","Марс","Починаємо тут","Готуємо… поки що у мріях","Космічні амбіції. Поки що залишаємося на Землі.","Перше місце вільне. Уже чотири мільярди років."],
  ru: ["Земля","Луна","Марс","Начинаем здесь","Готовим… пока в мечтах","Космические амбиции. Пока остаёмся на Земле.","Первое место свободно. Уже четыре миллиарда лет."],
  ar: ["الأرض","القمر","المريخ","نبدأ هنا","قيد الإعداد… في أحلامنا","طموحاتنا كونية. حاليًا نبقى على الأرض.","المركز الأول شاغر. منذ أربعة مليارات عام."],
  hi: ["पृथ्वी","चंद्रमा","मंगल","शुरुआत यहाँ से","तैयारी जारी… सपनों में","हमारी महत्वाकांक्षाएँ ब्रह्मांड जितनी हैं। फिलहाल पृथ्वी पर रहते हैं।","पहला स्थान खाली। चार अरब साल से।"],
  bn: ["পৃথিবী","চাঁদ","মঙ্গল","শুরু এখানেই","প্রস্তুতি চলছে… স্বপ্নে","মহাজাগতিক উচ্চাকাঙ্ক্ষা। আপাতত পৃথিবীতেই থাকি।","প্রথম স্থান ফাঁকা। চারশো কোটি বছর ধরে।"],
  zh: ["地球","月球","火星","从这里开始","筹备中……暂时在梦里","志向远至宇宙。目前，先立足地球。","第一名空缺。已经四十亿年了。"],
  ja: ["地球","月","火星","ここから始まる","準備中…夢の中では","宇宙規模の志。今は、地球から。","一位は空席。もう四十億年。"],
  ko: ["지구","달","화성","여기서 시작합니다","준비 중… 아직은 꿈속에서","우주를 향한 포부. 지금은 지구에 머뭅니다.","1위는 공석. 벌써 40억 년째."],
  id: ["Bumi","Bulan","Mars","Kita mulai di sini","Disiapkan… dalam mimpi","Ambisi seluas semesta. Untuk saat ini, tetap di Bumi.","Posisi pertama kosong. Sudah empat miliar tahun."],
  tr: ["Dünya","Ay","Mars","Buradan başlıyoruz","Hazırlanıyor… hayallerimizde","Kozmik hedefler. Şimdilik Dünya’dayız.","Birincilik boş. Dört milyar yıldır."],
  vi: ["Trái Đất","Mặt Trăng","Sao Hỏa","Bắt đầu từ đây","Đang chuẩn bị… trong mơ","Tham vọng vươn tới vũ trụ. Trước mắt, vẫn ở Trái Đất.","Vị trí số một còn trống. Đã bốn tỷ năm."],
  nl: ["Aarde","Maan","Mars","Hier beginnen we","In voorbereiding… in onze dromen","Kosmische ambities. Voorlopig blijven we op aarde.","Eerste plaats vrij. Al vier miljard jaar."],
};
