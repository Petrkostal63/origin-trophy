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
  return { sound: labels[locale][0], unavailable: labels[locale][1] };
}

