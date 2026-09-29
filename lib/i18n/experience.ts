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
 de:["So machst du mit","Rangliste ansehen","Anmelden","Konto erstellen","Bewegung anhalten","Bewegung fortsetzen","Dieser Platz könnte dir gehören."],
 fr:["Comment participer","Voir le classement","Se connecter","Créer un compte","Arrêter le mouvement","Reprendre le mouvement","Cette place pourrait être la vôtre."],
 es:["Cómo participar","Ver clasificación","Iniciar sesión","Crear cuenta","Pausar movimiento","Reanudar movimiento","Este lugar podría ser tuyo."],
 pt:["Como participar","Ver classificação","Entrar","Criar conta","Pausar movimento","Retomar movimento","Este lugar pode ser teu."],
 it:["Come partecipare","Vedi la classifica","Accedi","Crea un account","Ferma il movimento","Riprendi il movimento","Questo posto potrebbe essere tuo."],
 pl:["Jak dołączyć","Zobacz ranking","Zaloguj się","Utwórz konto","Wstrzymaj ruch","Wznów ruch","To miejsce może być Twoje."],
 uk:["Як долучитися","Переглянути рейтинг","Увійти","Створити обліковий запис","Зупинити рух","Відновити рух","Це місце може бути твоїм."],
 ru:["Как присоединиться","Посмотреть рейтинг","Войти","Создать аккаунт","Остановить движение","Возобновить движение","Это место может стать твоим."],
 ar:["كيفية الانضمام","عرض الترتيب","تسجيل الدخول","إنشاء حساب","إيقاف الحركة","استئناف الحركة","قد يكون هذا المكان لك."],
 hi:["कैसे शामिल हों","रैंकिंग देखें","साइन इन करें","खाता बनाएँ","गति रोकें","गति फिर शुरू करें","यह स्थान आपका हो सकता है।"],
 bn:["কীভাবে যোগ দেবেন","র‌্যাঙ্কিং দেখুন","সাইন ইন করুন","অ্যাকাউন্ট তৈরি করুন","গতি থামান","গতি চালু করুন","এই স্থানটি আপনার হতে পারে।"],
 zh:["如何参与","查看排名","登录","创建账户","暂停动画","继续动画","这个位置可能属于你。"],
 ja:["参加方法","ランキングを見る","ログイン","アカウントを作成","動きを止める","動きを再開","この場所はあなたのものになるかもしれません。"],
 ko:["참여 방법","순위 보기","로그인","계정 만들기","동작 멈추기","동작 재개","이 자리가 당신의 자리가 될 수 있습니다."],
 id:["Cara bergabung","Lihat peringkat","Masuk","Buat akun","Jeda gerakan","Lanjutkan gerakan","Posisi ini bisa menjadi milikmu."],
 tr:["Nasıl katılabilirim","Sıralamayı görüntüle","Giriş yap","Hesap oluştur","Hareketi duraklat","Hareketi sürdür","Bu yer senin olabilir."],
 vi:["Cách tham gia","Xem bảng xếp hạng","Đăng nhập","Tạo tài khoản","Tạm dừng chuyển động","Tiếp tục chuyển động","Vị trí này có thể là của bạn."],
 nl:["Hoe doe je mee","Bekijk ranglijst","Inloggen","Account maken","Beweging pauzeren","Beweging hervatten","Deze plek kan van jou zijn."],
};
