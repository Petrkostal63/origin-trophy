import type { Locale } from "./locales.ts";

/**
 * The two lines the sign-up human check needs (components/turnstile-widget.tsx),
 * in all twenty site languages. Czech and English by hand; the other eighteen
 * are translations without a native reviewer yet, like the rest of the flows copy.
 */
export type HumanCheckCopy={humanCheckWaiting:string;humanCheckFailed:string};
const c=(humanCheckWaiting:string,humanCheckFailed:string):HumanCheckCopy=>({humanCheckWaiting,humanCheckFailed});
const COPY:Record<Locale,HumanCheckCopy>={
  en:c("One moment: we are checking that you are not a robot. Then press the button again.",
    "The robot check did not go through. It has been run again; please try once more."),
  cs:c("Moment, ověřujeme, že nejsi robot. Pak tlačítko stiskni znovu.",
    "Ověření, že nejsi robot, neprošlo. Spustili jsme ho znovu, zkus to prosím ještě jednou."),
  de:c("Einen Moment: Wir prüfen, dass du kein Roboter bist. Drück dann noch einmal auf die Schaltfläche.",
    "Die Roboterprüfung ist nicht durchgegangen. Sie wurde neu gestartet; bitte versuch es noch einmal."),
  fr:c("Un instant : nous vérifions que vous n'êtes pas un robot. Appuyez ensuite à nouveau sur le bouton.",
    "La vérification anti-robot n'a pas abouti. Elle a été relancée ; veuillez réessayer."),
  es:c("Un momento: estamos comprobando que no eres un robot. Después pulsa el botón otra vez.",
    "La comprobación antirrobots no se completó. Se ha vuelto a ejecutar; inténtalo de nuevo."),
  pt:c("Um momento: estamos a verificar que não é um robô. Depois carregue novamente no botão.",
    "A verificação anti-robô não foi concluída. Foi executada de novo; tente mais uma vez."),
  it:c("Un attimo: stiamo verificando che tu non sia un robot. Poi premi di nuovo il pulsante.",
    "La verifica anti-robot non è andata a buon fine. È stata ripetuta; riprova ancora una volta."),
  pl:c("Chwileczkę: sprawdzamy, czy nie jesteś robotem. Potem naciśnij przycisk jeszcze raz.",
    "Weryfikacja, że nie jesteś robotem, nie powiodła się. Uruchomiliśmy ją ponownie; spróbuj jeszcze raz."),
  uk:c("Хвилинку: перевіряємо, що ви не робот. Потім натисніть кнопку ще раз.",
    "Перевірка на робота не пройшла. Її запущено знову; спробуйте ще раз."),
  ru:c("Минутку: проверяем, что вы не робот. Затем нажмите кнопку ещё раз.",
    "Проверка на робота не прошла. Она запущена снова; попробуйте ещё раз."),
  ar:c("لحظة من فضلك: نتحقق من أنك لست روبوتًا. ثم اضغط الزر مرة أخرى.",
    "لم ينجح التحقق من أنك لست روبوتًا. أُعيد تشغيله؛ يُرجى المحاولة مرة أخرى."),
  hi:c("एक पल: हम जाँच रहे हैं कि आप रोबोट नहीं हैं। फिर बटन दोबारा दबाएँ।",
    "रोबोट जाँच पूरी नहीं हुई। इसे फिर से चलाया गया है; कृपया एक बार और कोशिश करें।"),
  bn:c("এক মুহূর্ত: আমরা যাচাই করছি যে আপনি রোবট নন। তারপর আবার বোতামটি চাপুন।",
    "রোবট যাচাই সম্পন্ন হয়নি। এটি আবার চালানো হয়েছে; অনুগ্রহ করে আরেকবার চেষ্টা করুন।"),
  zh:c("请稍候：我们正在确认您不是机器人。然后请再次点击按钮。",
    "人机验证未通过。已重新进行验证，请再试一次。"),
  ja:c("少々お待ちください。ロボットでないことを確認しています。その後もう一度ボタンを押してください。",
    "ロボット確認が完了しませんでした。再度実行しましたので、もう一度お試しください。"),
  ko:c("잠시만요. 로봇이 아닌지 확인하고 있습니다. 그런 다음 버튼을 다시 눌러 주세요.",
    "로봇 확인이 완료되지 않았습니다. 다시 실행했으니 한 번 더 시도해 주세요."),
  id:c("Sebentar: kami sedang memeriksa bahwa Anda bukan robot. Lalu tekan tombolnya lagi.",
    "Pemeriksaan robot tidak berhasil. Pemeriksaan sudah dijalankan ulang; silakan coba sekali lagi."),
  tr:c("Bir saniye: robot olmadığınızı kontrol ediyoruz. Ardından düğmeye yeniden basın.",
    "Robot kontrolü tamamlanamadı. Yeniden başlatıldı; lütfen bir kez daha deneyin."),
  vi:c("Chờ một chút: chúng tôi đang kiểm tra rằng bạn không phải là robot. Sau đó hãy nhấn nút lần nữa.",
    "Bước kiểm tra robot chưa thành công. Đã chạy lại; vui lòng thử thêm một lần."),
  nl:c("Even geduld: we controleren of je geen robot bent. Druk daarna nog een keer op de knop.",
    "De robotcontrole is niet gelukt. Hij is opnieuw gestart; probeer het nog een keer."),
};
export const humanCheckCopy=(locale:string):HumanCheckCopy=>COPY[locale as Locale]??COPY.en;
