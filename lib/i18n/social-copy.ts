import type { Locale } from "./locales.ts";

/**
 * The Google/Apple sign-in buttons and their outcomes
 * (components/social-sign-in.tsx), in all twenty site languages. Czech and
 * English by hand; the other eighteen are translations without a native
 * reviewer yet. "Google" and "Apple" stay as brand names.
 */
export type SocialCopy={google:string;apple:string;or:string;failed:string;privileged:string;unavailable:string};
const c=(continueWith:(brand:string)=>string,or:string,failed:string,privileged:string,unavailable:string):SocialCopy=>
  ({google:continueWith("Google"),apple:continueWith("Apple"),or,failed,privileged,unavailable});
const COPY:Record<Locale,SocialCopy>={
  en:c(b=>`Continue with ${b}`,"or with email","Signing in with Google or Apple did not complete. Please try again.",
    "This account signs in with its password and code only.","This sign-in is not available right now. Use your email and password."),
  cs:c(b=>`Pokračovat přes ${b}`,"nebo e-mailem","Přihlášení přes Google nebo Apple se nedokončilo. Zkus to prosím znovu.",
    "Tento účet se přihlašuje jen heslem a kódem.","Tohle přihlášení teď není dostupné. Použij e-mail a heslo."),
  de:c(b=>`Weiter mit ${b}`,"oder mit E-Mail","Die Anmeldung mit Google oder Apple wurde nicht abgeschlossen. Bitte versuch es erneut.",
    "Dieses Konto meldet sich nur mit Passwort und Code an.","Diese Anmeldung ist gerade nicht verfügbar. Nutze deine E-Mail und dein Passwort."),
  fr:c(b=>`Continuer avec ${b}`,"ou par e-mail","La connexion avec Google ou Apple n'a pas abouti. Veuillez réessayer.",
    "Ce compte se connecte uniquement avec son mot de passe et son code.","Cette connexion n'est pas disponible pour le moment. Utilisez votre e-mail et votre mot de passe."),
  es:c(b=>`Continuar con ${b}`,"o con correo electrónico","El inicio de sesión con Google o Apple no se completó. Inténtalo de nuevo.",
    "Esta cuenta solo inicia sesión con su contraseña y código.","Este inicio de sesión no está disponible ahora. Usa tu correo y contraseña."),
  pt:c(b=>`Continuar com ${b}`,"ou com e-mail","O início de sessão com Google ou Apple não foi concluído. Tente novamente.",
    "Esta conta inicia sessão apenas com palavra-passe e código.","Este início de sessão não está disponível agora. Use o seu e-mail e palavra-passe."),
  it:c(b=>`Continua con ${b}`,"oppure con l'e-mail","L'accesso con Google o Apple non è stato completato. Riprova.",
    "Questo account accede solo con password e codice.","Questo accesso non è disponibile al momento. Usa e-mail e password."),
  pl:c(b=>`Kontynuuj przez ${b}`,"lub e-mailem","Logowanie przez Google lub Apple nie zostało dokończone. Spróbuj ponownie.",
    "To konto loguje się tylko hasłem i kodem.","To logowanie jest teraz niedostępne. Użyj e-maila i hasła."),
  uk:c(b=>`Продовжити з ${b}`,"або через e-mail","Вхід через Google або Apple не завершився. Спробуйте ще раз.",
    "Цей обліковий запис входить лише з паролем і кодом.","Цей спосіб входу зараз недоступний. Використайте e-mail і пароль."),
  ru:c(b=>`Продолжить с ${b}`,"или по e-mail","Вход через Google или Apple не завершён. Попробуйте ещё раз.",
    "Эта учётная запись входит только по паролю и коду.","Этот способ входа сейчас недоступен. Используйте e-mail и пароль."),
  ar:c(b=>`المتابعة باستخدام ${b}`,"أو بالبريد الإلكتروني","لم يكتمل تسجيل الدخول باستخدام Google أو Apple. يُرجى المحاولة مرة أخرى.",
    "يسجّل هذا الحساب الدخول بكلمة المرور والرمز فقط.","تسجيل الدخول هذا غير متاح الآن. استخدم بريدك الإلكتروني وكلمة المرور."),
  hi:c(b=>`${b} के साथ जारी रखें`,"या ईमेल से","Google या Apple से साइन इन पूरा नहीं हुआ। कृपया फिर से कोशिश करें।",
    "यह खाता केवल पासवर्ड और कोड से साइन इन करता है।","यह साइन-इन अभी उपलब्ध नहीं है। अपना ईमेल और पासवर्ड इस्तेमाल करें।"),
  bn:c(b=>`${b} দিয়ে চালিয়ে যান`,"অথবা ইমেইল দিয়ে","Google বা Apple দিয়ে সাইন ইন সম্পন্ন হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
    "এই অ্যাকাউন্ট শুধু পাসওয়ার্ড ও কোড দিয়ে সাইন ইন করে।","এই সাইন-ইন এখন পাওয়া যাচ্ছে না। আপনার ইমেইল ও পাসওয়ার্ড ব্যবহার করুন।"),
  zh:c(b=>`使用 ${b} 继续`,"或使用电子邮件","使用 Google 或 Apple 登录未完成。请重试。",
    "此账户只能使用密码和验证码登录。","此登录方式目前不可用。请使用电子邮件和密码。"),
  ja:c(b=>`${b} で続ける`,"またはメールで","Google または Apple でのサインインが完了しませんでした。もう一度お試しください。",
    "このアカウントはパスワードとコードでのみサインインできます。","このサインイン方法は現在利用できません。メールアドレスとパスワードをお使いください。"),
  ko:c(b=>`${b}(으)로 계속하기`,"또는 이메일로","Google 또는 Apple 로그인이 완료되지 않았습니다. 다시 시도해 주세요.",
    "이 계정은 비밀번호와 코드로만 로그인합니다.","지금은 이 로그인 방법을 사용할 수 없습니다. 이메일과 비밀번호를 사용하세요."),
  id:c(b=>`Lanjutkan dengan ${b}`,"atau dengan email","Masuk dengan Google atau Apple tidak selesai. Silakan coba lagi.",
    "Akun ini hanya masuk dengan kata sandi dan kode.","Cara masuk ini sedang tidak tersedia. Gunakan email dan kata sandi Anda."),
  tr:c(b=>`${b} ile devam et`,"veya e-posta ile","Google veya Apple ile giriş tamamlanmadı. Lütfen yeniden deneyin.",
    "Bu hesap yalnızca şifre ve kodla giriş yapar.","Bu giriş yöntemi şu anda kullanılamıyor. E-postanızı ve şifrenizi kullanın."),
  vi:c(b=>`Tiếp tục với ${b}`,"hoặc bằng email","Đăng nhập bằng Google hoặc Apple chưa hoàn tất. Vui lòng thử lại.",
    "Tài khoản này chỉ đăng nhập bằng mật khẩu và mã.","Cách đăng nhập này hiện không khả dụng. Hãy dùng email và mật khẩu."),
  nl:c(b=>`Doorgaan met ${b}`,"of met e-mail","Inloggen met Google of Apple is niet voltooid. Probeer het opnieuw.",
    "Dit account logt alleen in met wachtwoord en code.","Deze manier van inloggen is nu niet beschikbaar. Gebruik je e-mail en wachtwoord."),
};
export const socialCopy=(locale:string):SocialCopy=>COPY[locale as Locale]??COPY.en;
export type OauthOutcome="failed"|"privileged"|"unavailable";
export const readOauthOutcome=(value:unknown):OauthOutcome|null=>
  value==="failed"||value==="privileged"||value==="unavailable"?value:null;
