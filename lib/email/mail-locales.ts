import { chooseLocale, type Locale } from "../i18n/locales.ts";

export type MailLocale=Locale;

export function resolveMailLocale(value:string|null|undefined):MailLocale {
  return chooseLocale(undefined,typeof value==="string"?value:"");
}

export const SERVICE_MAIL_FOOTER:Readonly<Record<MailLocale,string>>=Object.freeze({
  en:"This is a service email about your Origin Trophy account. Replies reach our support team.",
  cs:"Tohle je servisní e-mail k tvému účtu v Origin Trophy. Odpověď dorazí k naší podpoře.",
  de:"Dies ist eine Service-E-Mail zu Ihrem Origin Trophy-Konto. Antworten erreichen unser Support-Team.",
  fr:"Ceci est un e-mail de service concernant votre compte Origin Trophy. Les réponses parviennent à notre équipe d’assistance.",
  es:"Este es un correo de servicio sobre tu cuenta de Origin Trophy. Las respuestas llegan a nuestro equipo de soporte.",
  pt:"Este é um e-mail de serviço sobre sua conta Origin Trophy. As respostas chegam à nossa equipe de suporte.",
  it:"Questa è un’e-mail di servizio relativa al tuo account Origin Trophy. Le risposte arrivano al nostro team di assistenza.",
  pl:"To wiadomość serwisowa dotycząca Twojego konta Origin Trophy. Odpowiedzi trafiają do naszego zespołu wsparcia.",
  uk:"Це сервісний лист щодо вашого акаунта Origin Trophy. Відповіді надходять нашій службі підтримки.",
  ru:"Это сервисное письмо о вашем аккаунте Origin Trophy. Ответы поступают нашей службе поддержки.",
  ar:"هذه رسالة خدمية تتعلق بحسابك في Origin Trophy. تصل الردود إلى فريق الدعم لدينا.",
  hi:"यह आपके Origin Trophy खाते से संबंधित सेवा ईमेल है। आपके उत्तर हमारी सहायता टीम तक पहुँचते हैं।",
  bn:"এটি আপনার Origin Trophy অ্যাকাউন্ট সম্পর্কিত একটি সেবা ইমেইল। উত্তরগুলো আমাদের সহায়তা দলের কাছে পৌঁছায়।",
  zh:"这是一封与您的 Origin Trophy 账户相关的服务邮件。回复将发送给我们的支持团队。",
  ja:"これはOrigin Trophyアカウントに関するサービスメールです。返信はサポートチームに届きます。",
  ko:"이 메일은 Origin Trophy 계정과 관련된 서비스 메일입니다. 회신은 지원팀에 전달됩니다.",
  id:"Ini adalah email layanan terkait akun Origin Trophy Anda. Balasan akan diterima oleh tim dukungan kami.",
  tr:"Bu, Origin Trophy hesabınızla ilgili bir hizmet e-postasıdır. Yanıtlar destek ekibimize ulaşır.",
  vi:"Đây là email dịch vụ liên quan đến tài khoản Origin Trophy của bạn. Thư trả lời sẽ đến đội ngũ hỗ trợ của chúng tôi.",
  nl:"Dit is een service-e-mail over uw Origin Trophy-account. Antwoorden komen bij ons supportteam terecht.",
});

export function mailDirection(locale:MailLocale):"ltr"|"rtl" {
  return locale==="ar"?"rtl":"ltr";
}
