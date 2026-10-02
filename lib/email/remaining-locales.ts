import type { Locale } from "../i18n/locales.ts";
import type { MailTemplateId } from "./template-catalog.ts";
import type { MailParts } from "./launch-critical-locales.ts";

export const REMAINING_MAIL_PURPOSES=[
  "ranking_overtaken","ranking_entered_top_three","ranking_new_number_one","ranking_left_top_three",
  "support_request_received","newsletter_confirmation","newsletter_welcome",
] as const satisfies readonly MailTemplateId[];
type Purpose=typeof REMAINING_MAIL_PURPOSES[number];
type TranslatedLocale=Exclude<Locale,"en"|"cs">;
type Wording={subject:string;heading:string;paragraphs:string[];action?:string;after?:string[]};
type Copy=Record<Purpose,Wording>&{rankingAction:string;marketingFooter:string};

// English/Czech remain in templates.ts. Only the remaining eighteen locales live here.
const COPY:Record<TranslatedLocale,Copy>={
  de:{
    rankingAction:"Rangliste ansehen",
    marketingFooter:"Sie erhalten diese E-Mail, weil Sie Neuigkeiten von Origin Trophy angefordert haben. Über den Link oben können Sie Ihre E-Mail-Einstellungen verwalten oder sich abmelden.",
    ranking_overtaken:{subject:"Neue Platzierung: {company} ist jetzt auf Platz {position}",heading:"Jemand ist vorbeigezogen.",paragraphs:["{company} steht jetzt auf Platz {position} seiner gesponserten Rangliste.","Die Platzierungen ändern sich, wenn bestätigte, anrechenbare Unterstützung oder eine Rückerstattung die Rangliste verändert."]},
    ranking_entered_top_three:{subject:"{company} gehört zu den ersten drei",heading:"Unter den ersten drei.",paragraphs:["{company} steht jetzt auf Platz {position} und gehört damit zu den ersten drei seiner gesponserten Rangliste.","Gesponserte Platzierungen spiegeln bestätigte, anrechenbare Werbeunterstützung wider, kein Qualitätsurteil."]},
    ranking_new_number_one:{subject:"{company} ist auf Platz 1",heading:"Platz eins.",paragraphs:["{company} steht jetzt auf Platz 1 seiner gesponserten Rangliste.","Die Platzierung spiegelt bestätigte, anrechenbare Werbeunterstützung nach den aktuellen Ranglistenregeln wider."]},
    ranking_left_top_three:{subject:"Neue Platzierung: {company}",heading:"Nicht mehr unter den ersten drei.",paragraphs:["{company} steht jetzt auf Platz {position} und gehört nicht mehr zu den ersten drei.","Gesponserte Platzierungen ändern sich, wenn bestätigte, anrechenbare Unterstützung oder Rückerstattungen die Rangliste verändern."]},
    support_request_received:{subject:"Ihre Nachricht ist angekommen: {reference}",heading:"Nachricht erhalten.",paragraphs:["Vielen Dank für Ihre Nachricht. Ihre Referenznummer lautet {reference}.","Unser Support-Team wird Ihnen antworten, sobald jemand Ihre Nachricht gelesen hat."],action:"Origin Trophy öffnen"},
    newsletter_confirmation:{subject:"Abonnement für Neuigkeiten von Origin Trophy bestätigen",heading:"Noch ein Klick.",paragraphs:["Sie haben Neuigkeiten von Origin Trophy angefordert.","Bestätigen Sie dies über den Link unten. Er funktioniert einmal und läuft am {date} ab."],action:"Abonnement bestätigen",after:["Falls Sie keine Neuigkeiten angefordert haben, ignorieren Sie diese E-Mail. Ohne Bestätigung wird kein Abonnement aktiviert."]},
    newsletter_welcome:{subject:"Sie erhalten jetzt Neuigkeiten von Origin Trophy",heading:"Sie sind dabei.",paragraphs:["Ihr Abonnement für Neuigkeiten von Origin Trophy ist bestätigt.","Wir senden Ihnen Neuigkeiten zum Produkt und zum Start, getrennt von Service- und Sicherheits-E-Mails."],action:"E-Mail-Einstellungen verwalten"},
  },
  fr:{
    rankingAction:"Voir le classement",
    marketingFooter:"Vous recevez cet e-mail parce que vous avez demandé les actualités d’Origin Trophy. Utilisez le lien ci-dessus pour gérer vos préférences ou vous désabonner.",
    ranking_overtaken:{subject:"Classement mis à jour : {company} est désormais au rang {position}",heading:"Quelqu’un est passé devant.",paragraphs:["{company} occupe désormais le rang {position} dans son classement sponsorisé.","Les positions évoluent lorsqu’un soutien confirmé et éligible ou un remboursement modifie le classement."]},
    ranking_entered_top_three:{subject:"{company} figure parmi les trois premiers",heading:"Parmi les trois premiers.",paragraphs:["{company} occupe désormais le rang {position}, parmi les trois premiers de son classement sponsorisé.","Les positions sponsorisées reflètent le soutien promotionnel confirmé et éligible, et non un jugement de qualité."]},
    ranking_new_number_one:{subject:"{company} est au premier rang",heading:"Première place.",paragraphs:["{company} occupe désormais la première place de son classement sponsorisé.","Cette position reflète le soutien promotionnel confirmé et éligible selon les règles actuelles du classement."]},
    ranking_left_top_three:{subject:"Classement mis à jour : {company}",heading:"En dehors des trois premiers.",paragraphs:["{company} occupe désormais le rang {position} et ne figure plus parmi les trois premiers.","Les positions sponsorisées évoluent lorsque le soutien confirmé et éligible ou des remboursements modifient le classement."]},
    support_request_received:{subject:"Nous avons reçu votre message : {reference}",heading:"Message reçu.",paragraphs:["Merci de nous avoir écrit. Votre référence est {reference}.","Une personne de notre équipe d’assistance vous répondra après avoir lu votre message."],action:"Ouvrir Origin Trophy"},
    newsletter_confirmation:{subject:"Confirmez votre abonnement aux actualités d’Origin Trophy",heading:"Encore un clic.",paragraphs:["Vous avez demandé à recevoir les actualités d’Origin Trophy.","Confirmez avec le lien ci-dessous. Il ne fonctionne qu’une fois et expire le {date}."],action:"Confirmer l’abonnement",after:["Si vous ne les avez pas demandées, ignorez cet e-mail. Aucun abonnement ne sera activé sans confirmation."]},
    newsletter_welcome:{subject:"Votre abonnement aux actualités d’Origin Trophy est confirmé",heading:"Vous êtes inscrit.",paragraphs:["Votre abonnement aux actualités d’Origin Trophy est confirmé.","Vous recevrez les nouvelles du produit et du lancement, séparément des e-mails de service et de sécurité."],action:"Gérer les préférences e-mail"},
  },
  es:{
    rankingAction:"Ver la clasificación",
    marketingFooter:"Recibes este correo porque solicitaste las novedades de Origin Trophy. Usa el enlace de arriba para gestionar tus preferencias o cancelar la suscripción.",
    ranking_overtaken:{subject:"Clasificación actualizada: {company} está en el puesto {position}",heading:"Alguien se ha adelantado.",paragraphs:["{company} ocupa ahora el puesto {position} en su clasificación patrocinada.","Las posiciones cambian cuando el apoyo confirmado y elegible o un reembolso modifica la clasificación."]},
    ranking_entered_top_three:{subject:"{company} está entre los tres primeros",heading:"Entre los tres primeros.",paragraphs:["{company} ocupa ahora el puesto {position}, entre los tres primeros de su clasificación patrocinada.","Las posiciones patrocinadas reflejan apoyo promocional confirmado y elegible, no una valoración de calidad."]},
    ranking_new_number_one:{subject:"{company} está en el primer puesto",heading:"Primer puesto.",paragraphs:["{company} ocupa ahora el primer puesto en su clasificación patrocinada.","La posición refleja apoyo promocional confirmado y elegible según las reglas actuales de la clasificación."]},
    ranking_left_top_three:{subject:"Clasificación actualizada: {company}",heading:"Fuera de los tres primeros.",paragraphs:["{company} ocupa ahora el puesto {position} y ya no está entre los tres primeros.","Las posiciones patrocinadas cambian cuando el apoyo confirmado y elegible o los reembolsos modifican la clasificación."]},
    support_request_received:{subject:"Hemos recibido tu mensaje: {reference}",heading:"Mensaje recibido.",paragraphs:["Gracias por escribirnos. Tu referencia es {reference}.","Una persona de nuestro equipo de soporte te responderá cuando haya leído tu mensaje."],action:"Abrir Origin Trophy"},
    newsletter_confirmation:{subject:"Confirma tu suscripción a las novedades de Origin Trophy",heading:"Un clic más.",paragraphs:["Solicitaste las novedades de Origin Trophy.","Confirma con el enlace de abajo. Funciona una sola vez y caduca el {date}."],action:"Confirmar suscripción",after:["Si no las solicitaste, ignora este correo. No activaremos la suscripción sin tu confirmación."]},
    newsletter_welcome:{subject:"Tu suscripción a las novedades de Origin Trophy está confirmada",heading:"Ya estás dentro.",paragraphs:["Tu suscripción a las novedades de Origin Trophy está confirmada.","Te enviaremos noticias del producto y del lanzamiento, separadas de los correos de servicio y seguridad."],action:"Gestionar preferencias de correo"},
  },
  pt:{
    rankingAction:"Ver a classificação",
    marketingFooter:"Você recebe este e-mail porque pediu novidades da Origin Trophy. Use o link acima para gerenciar suas preferências de e-mail ou cancelar a inscrição.",
    ranking_overtaken:{subject:"Classificação atualizada: {company} está na posição {position}",heading:"Alguém passou à frente.",paragraphs:["{company} está agora na posição {position} da sua classificação patrocinada.","As posições mudam quando um apoio confirmado e elegível ou um reembolso altera a classificação."]},
    ranking_entered_top_three:{subject:"{company} está entre os três primeiros",heading:"Entre os três primeiros.",paragraphs:["{company} está agora na posição {position}, entre os três primeiros da sua classificação patrocinada.","As posições patrocinadas refletem apoio promocional confirmado e elegível, não uma avaliação de qualidade."]},
    ranking_new_number_one:{subject:"{company} está em primeiro lugar",heading:"Primeiro lugar.",paragraphs:["{company} está agora em primeiro lugar na sua classificação patrocinada.","A posição reflete apoio promocional confirmado e elegível conforme as regras atuais da classificação."]},
    ranking_left_top_three:{subject:"Classificação atualizada: {company}",heading:"Fora dos três primeiros.",paragraphs:["{company} está agora na posição {position} e não está mais entre os três primeiros.","As posições patrocinadas mudam quando o apoio confirmado e elegível ou os reembolsos alteram a classificação."]},
    support_request_received:{subject:"Recebemos sua mensagem: {reference}",heading:"Mensagem recebida.",paragraphs:["Obrigado por escrever. Sua referência é {reference}.","Uma pessoa da nossa equipe de suporte responderá depois de ler sua mensagem."],action:"Abrir Origin Trophy"},
    newsletter_confirmation:{subject:"Confirme sua inscrição nas novidades da Origin Trophy",heading:"Mais um clique.",paragraphs:["Você pediu para receber novidades da Origin Trophy.","Confirme pelo link abaixo. Ele funciona uma única vez e expira em {date}."],action:"Confirmar inscrição",after:["Se você não pediu as novidades, ignore este e-mail. Não ativaremos a inscrição sem sua confirmação."]},
    newsletter_welcome:{subject:"Sua inscrição nas novidades da Origin Trophy está confirmada",heading:"Você está dentro.",paragraphs:["Sua inscrição nas novidades da Origin Trophy está confirmada.","Enviaremos notícias do produto e do lançamento, separadas dos e-mails de serviço e segurança."],action:"Gerenciar preferências de e-mail"},
  },
  it:{
    rankingAction:"Vedi la classifica",
    marketingFooter:"Ricevi questa email perché hai richiesto gli aggiornamenti di Origin Trophy. Usa il link qui sopra per gestire le preferenze email o annullare l’iscrizione.",
    ranking_overtaken:{subject:"Classifica aggiornata: {company} è al posto {position}",heading:"Qualcuno è passato avanti.",paragraphs:["{company} è ora al posto {position} nella sua classifica sponsorizzata.","Le posizioni cambiano quando un sostegno confermato e idoneo o un rimborso modifica la classifica."]},
    ranking_entered_top_three:{subject:"{company} è tra i primi tre",heading:"Tra i primi tre.",paragraphs:["{company} è ora al posto {position}, tra i primi tre della sua classifica sponsorizzata.","Le posizioni sponsorizzate riflettono sostegno promozionale confermato e idoneo, non un giudizio di qualità."]},
    ranking_new_number_one:{subject:"{company} è al primo posto",heading:"Primo posto.",paragraphs:["{company} è ora al primo posto nella sua classifica sponsorizzata.","La posizione riflette sostegno promozionale confermato e idoneo secondo le attuali regole della classifica."]},
    ranking_left_top_three:{subject:"Classifica aggiornata: {company}",heading:"Fuori dai primi tre.",paragraphs:["{company} è ora al posto {position} e non è più tra i primi tre.","Le posizioni sponsorizzate cambiano quando il sostegno confermato e idoneo o i rimborsi modificano la classifica."]},
    support_request_received:{subject:"Abbiamo ricevuto il tuo messaggio: {reference}",heading:"Messaggio ricevuto.",paragraphs:["Grazie per averci scritto. Il tuo riferimento è {reference}.","Una persona del nostro team di assistenza ti risponderà dopo aver letto il messaggio."],action:"Apri Origin Trophy"},
    newsletter_confirmation:{subject:"Conferma l’iscrizione agli aggiornamenti di Origin Trophy",heading:"Ancora un clic.",paragraphs:["Hai richiesto gli aggiornamenti di Origin Trophy.","Conferma con il link qui sotto. Funziona una sola volta e scade il {date}."],action:"Conferma l’iscrizione",after:["Se non li hai richiesti, ignora questa email. Non attiveremo l’iscrizione senza conferma."]},
    newsletter_welcome:{subject:"La tua iscrizione agli aggiornamenti di Origin Trophy è confermata",heading:"Ci sei.",paragraphs:["La tua iscrizione agli aggiornamenti di Origin Trophy è confermata.","Riceverai notizie sul prodotto e sul lancio, separate dalle email di servizio e sicurezza."],action:"Gestisci le preferenze email"},
  },
  pl:{
    rankingAction:"Zobacz ranking",
    marketingFooter:"Otrzymujesz tę wiadomość w odpowiedzi na prośbę o aktualności Origin Trophy. Link powyżej pozwala zarządzać ustawieniami e-mail lub zrezygnować z subskrypcji.",
    ranking_overtaken:{subject:"Zmiana pozycji: {company} zajmuje teraz miejsce {position}",heading:"Ktoś przesunął się przed Ciebie.",paragraphs:["{company} zajmuje teraz miejsce {position} w swoim rankingu sponsorowanym.","Pozycje zmieniają się, gdy potwierdzone, kwalifikujące się wsparcie lub zwrot płatności zmienia ranking."]},
    ranking_entered_top_three:{subject:"{company} jest w pierwszej trójce",heading:"W pierwszej trójce.",paragraphs:["{company} zajmuje teraz miejsce {position}, w pierwszej trójce swojego rankingu sponsorowanego.","Pozycje sponsorowane odzwierciedlają potwierdzone, kwalifikujące się wsparcie promocyjne, a nie ocenę jakości."]},
    ranking_new_number_one:{subject:"{company} zajmuje pierwsze miejsce",heading:"Pierwsze miejsce.",paragraphs:["{company} zajmuje teraz pierwsze miejsce w swoim rankingu sponsorowanym.","Pozycja odzwierciedla potwierdzone, kwalifikujące się wsparcie promocyjne zgodnie z aktualnymi zasadami rankingu."]},
    ranking_left_top_three:{subject:"Zmiana pozycji: {company}",heading:"Poza pierwszą trójką.",paragraphs:["{company} zajmuje teraz miejsce {position} i nie jest już w pierwszej trójce.","Pozycje sponsorowane zmieniają się, gdy potwierdzone, kwalifikujące się wsparcie lub zwroty płatności zmieniają ranking."]},
    support_request_received:{subject:"Mamy Twoją wiadomość: {reference}",heading:"Wiadomość dotarła.",paragraphs:["Dziękujemy za wiadomość. Jej numer referencyjny to {reference}.","Ktoś z naszego zespołu wsparcia odpowie po jej przeczytaniu."],action:"Otwórz Origin Trophy"},
    newsletter_confirmation:{subject:"Potwierdź subskrypcję aktualności Origin Trophy",heading:"Jeszcze jedno kliknięcie.",paragraphs:["Otrzymaliśmy prośbę o aktualności Origin Trophy.","Potwierdź ją za pomocą linku poniżej. Działa tylko raz i wygasa {date}."],action:"Potwierdź subskrypcję",after:["Jeśli prośba nie pochodzi od Ciebie, zignoruj tę wiadomość. Bez potwierdzenia nie włączymy subskrypcji."]},
    newsletter_welcome:{subject:"Subskrypcja aktualności Origin Trophy jest potwierdzona",heading:"Jesteś z nami.",paragraphs:["Twoja subskrypcja aktualności Origin Trophy jest potwierdzona.","Będziemy wysyłać informacje o produkcie i jego uruchomieniu, oddzielnie od wiadomości serwisowych i dotyczących bezpieczeństwa."],action:"Zarządzaj ustawieniami e-mail"},
  },
  uk:{
    rankingAction:"Переглянути рейтинг",
    marketingFooter:"Ви отримали цей лист, оскільки запросили новини Origin Trophy. За посиланням вище можна змінити налаштування листів або відписатися.",
    ranking_overtaken:{subject:"Оновлення рейтингу: {company} тепер на місці {position}",heading:"Хтось вийшов уперед.",paragraphs:["{company} тепер на місці {position} у своєму спонсорованому рейтингу.","Позиції змінюються, коли підтверджена підтримка, що відповідає вимогам, або повернення коштів змінює рейтинг."]},
    ranking_entered_top_three:{subject:"{company} у першій трійці",heading:"У першій трійці.",paragraphs:["{company} тепер на місці {position}, у першій трійці свого спонсорованого рейтингу.","Спонсоровані позиції відображають підтверджену рекламну підтримку, що відповідає вимогам, а не оцінку якості."]},
    ranking_new_number_one:{subject:"{company} на першому місці",heading:"Перше місце.",paragraphs:["{company} тепер на першому місці у своєму спонсорованому рейтингу.","Позиція відображає підтверджену рекламну підтримку, що відповідає вимогам, згідно з чинними правилами рейтингу."]},
    ranking_left_top_three:{subject:"Оновлення рейтингу: {company}",heading:"Поза першою трійкою.",paragraphs:["{company} тепер на місці {position} і більше не входить до першої трійки.","Спонсоровані позиції змінюються, коли підтверджена підтримка, що відповідає вимогам, або повернення коштів змінюють рейтинг."]},
    support_request_received:{subject:"Ми отримали ваше повідомлення: {reference}",heading:"Повідомлення отримано.",paragraphs:["Дякуємо, що написали. Номер вашого звернення: {reference}.","Хтось із нашої служби підтримки відповість після прочитання повідомлення."],action:"Відкрити Origin Trophy"},
    newsletter_confirmation:{subject:"Підтвердьте отримання новин Origin Trophy",heading:"Ще один клік.",paragraphs:["Ви запросили новини Origin Trophy.","Підтвердьте запит за посиланням нижче. Воно працює один раз і діє до {date}."],action:"Підтвердити отримання новин",after:["Якщо ви не запитували новини, проігноруйте цей лист. Без підтвердження ми не активуємо підписку."]},
    newsletter_welcome:{subject:"Вашу підписку на новини Origin Trophy підтверджено",heading:"Ви з нами.",paragraphs:["Вашу підписку на новини Origin Trophy підтверджено.","Ми надсилатимемо новини про продукт і запуск окремо від сервісних листів та листів про безпеку."],action:"Налаштувати електронні листи"},
  },
  ru:{
    rankingAction:"Посмотреть рейтинг",
    marketingFooter:"Вы получили это письмо, потому что запросили новости Origin Trophy. По ссылке выше можно изменить настройки писем или отписаться.",
    ranking_overtaken:{subject:"Обновление рейтинга: {company} теперь на месте {position}",heading:"Кто-то вышел вперёд.",paragraphs:["{company} теперь на месте {position} в своём спонсируемом рейтинге.","Позиции меняются, когда подтверждённая поддержка, отвечающая требованиям, или возврат средств меняет рейтинг."]},
    ranking_entered_top_three:{subject:"{company} в первой тройке",heading:"В первой тройке.",paragraphs:["{company} теперь на месте {position}, в первой тройке своего спонсируемого рейтинга.","Спонсируемые позиции отражают подтверждённую рекламную поддержку, отвечающую требованиям, а не оценку качества."]},
    ranking_new_number_one:{subject:"{company} на первом месте",heading:"Первое место.",paragraphs:["{company} теперь на первом месте в своём спонсируемом рейтинге.","Позиция отражает подтверждённую рекламную поддержку, отвечающую требованиям, согласно действующим правилам рейтинга."]},
    ranking_left_top_three:{subject:"Обновление рейтинга: {company}",heading:"За пределами первой тройки.",paragraphs:["{company} теперь на месте {position} и больше не входит в первую тройку.","Спонсируемые позиции меняются, когда подтверждённая поддержка, отвечающая требованиям, или возвраты средств меняют рейтинг."]},
    support_request_received:{subject:"Мы получили ваше сообщение: {reference}",heading:"Сообщение получено.",paragraphs:["Спасибо, что написали. Номер вашего обращения: {reference}.","Сотрудник нашей службы поддержки ответит после прочтения сообщения."],action:"Открыть Origin Trophy"},
    newsletter_confirmation:{subject:"Подтвердите получение новостей Origin Trophy",heading:"Ещё один клик.",paragraphs:["Вы запросили новости Origin Trophy.","Подтвердите запрос по ссылке ниже. Она работает один раз и действует до {date}."],action:"Подтвердить получение новостей",after:["Если вы не запрашивали новости, проигнорируйте это письмо. Без подтверждения мы не активируем подписку."]},
    newsletter_welcome:{subject:"Ваша подписка на новости Origin Trophy подтверждена",heading:"Вы с нами.",paragraphs:["Ваша подписка на новости Origin Trophy подтверждена.","Мы будем отправлять новости о продукте и запуске отдельно от сервисных писем и писем о безопасности."],action:"Настроить электронные письма"},
  },
  ar:{
    rankingAction:"عرض الترتيب",
    marketingFooter:"تتلقى هذا البريد لأنك طلبت أخبار Origin Trophy. استخدم الرابط أعلاه لإدارة تفضيلات البريد الإلكتروني أو إلغاء الاشتراك.",
    ranking_overtaken:{subject:"تحديث الترتيب: {company} الآن في المركز {position}",heading:"تقدّم أحدهم عليك.",paragraphs:["{company} الآن في المركز {position} في ترتيبها المدعوم.","تتغير المراكز عندما يؤثر الدعم المؤكد والمستوفي للشروط أو استرداد مبلغ على الترتيب."]},
    ranking_entered_top_three:{subject:"{company} ضمن المراكز الثلاثة الأولى",heading:"ضمن الثلاثة الأوائل.",paragraphs:["{company} الآن في المركز {position}، ضمن المراكز الثلاثة الأولى في ترتيبها المدعوم.","تعكس المراكز المدعومة الدعم الترويجي المؤكد والمستوفي للشروط، وليس حكمًا على الجودة."]},
    ranking_new_number_one:{subject:"{company} في المركز الأول",heading:"المركز الأول.",paragraphs:["{company} الآن في المركز الأول في ترتيبها المدعوم.","يعكس هذا المركز الدعم الترويجي المؤكد والمستوفي للشروط وفق قواعد الترتيب الحالية."]},
    ranking_left_top_three:{subject:"تحديث الترتيب: {company}",heading:"خارج المراكز الثلاثة الأولى.",paragraphs:["{company} الآن في المركز {position} ولم تعد ضمن المراكز الثلاثة الأولى.","تتغير المراكز المدعومة عندما يؤثر الدعم المؤكد والمستوفي للشروط أو المبالغ المستردة على الترتيب."]},
    support_request_received:{subject:"استلمنا رسالتك: {reference}",heading:"تم استلام الرسالة.",paragraphs:["شكرًا لتواصلك معنا. رقم مرجعك هو {reference}.","سيرد أحد أعضاء فريق الدعم بعد قراءة رسالتك."],action:"فتح Origin Trophy"},
    newsletter_confirmation:{subject:"أكّد تلقي أخبار Origin Trophy",heading:"نقرة أخرى فقط.",paragraphs:["طلبت تلقي أخبار Origin Trophy.","أكّد طلبك عبر الرابط أدناه. يعمل مرة واحدة وتنتهي صلاحيته في {date}."],action:"تأكيد تلقي الأخبار",after:["إذا لم تطلب الأخبار، فتجاهل هذا البريد. لن نفعّل الاشتراك دون تأكيدك."]},
    newsletter_welcome:{subject:"تم تأكيد اشتراكك في أخبار Origin Trophy",heading:"أنت معنا.",paragraphs:["تم تأكيد اشتراكك في أخبار Origin Trophy.","سنرسل أخبار المنتج والإطلاق بشكل منفصل عن رسائل الخدمة والأمان."],action:"إدارة تفضيلات البريد الإلكتروني"},
  },
  hi:{
    rankingAction:"रैंकिंग देखें",
    marketingFooter:"आपको यह ईमेल इसलिए मिला है क्योंकि आपने Origin Trophy की खबरें माँगी थीं। ऊपर दिए गए लिंक से ईमेल प्राथमिकताएँ बदलें या सदस्यता रद्द करें।",
    ranking_overtaken:{subject:"रैंकिंग अपडेट: {company} अब स्थान {position} पर है",heading:"कोई आपसे आगे निकल गया है।",paragraphs:["{company} अब अपनी प्रायोजित रैंकिंग में स्थान {position} पर है।","पुष्टि किए गए पात्र समर्थन या धन-वापसी से रैंकिंग बदलने पर स्थान बदलते हैं।"]},
    ranking_entered_top_three:{subject:"{company} शीर्ष तीन में है",heading:"शीर्ष तीन में।",paragraphs:["{company} अब अपनी प्रायोजित रैंकिंग में स्थान {position} पर है और शीर्ष तीन में शामिल है।","प्रायोजित स्थान पुष्टि किए गए पात्र प्रचार समर्थन को दर्शाते हैं, गुणवत्ता का आकलन नहीं।"]},
    ranking_new_number_one:{subject:"{company} पहले स्थान पर है",heading:"पहला स्थान।",paragraphs:["{company} अब अपनी प्रायोजित रैंकिंग में पहले स्थान पर है।","यह स्थान रैंकिंग के मौजूदा नियमों के अनुसार पुष्टि किए गए पात्र प्रचार समर्थन को दर्शाता है।"]},
    ranking_left_top_three:{subject:"रैंकिंग अपडेट: {company}",heading:"शीर्ष तीन से बाहर।",paragraphs:["{company} अब स्थान {position} पर है और शीर्ष तीन में नहीं है।","पुष्टि किए गए पात्र समर्थन या धन-वापसी से रैंकिंग बदलने पर प्रायोजित स्थान बदलते हैं।"]},
    support_request_received:{subject:"हमें आपका संदेश मिला है: {reference}",heading:"संदेश मिला।",paragraphs:["संदेश भेजने के लिए धन्यवाद। आपकी संदर्भ संख्या {reference} है।","हमारी सहायता टीम का कोई सदस्य संदेश पढ़ने के बाद उत्तर देगा।"],action:"Origin Trophy खोलें"},
    newsletter_confirmation:{subject:"Origin Trophy की खबरों की सदस्यता की पुष्टि करें",heading:"बस एक और क्लिक।",paragraphs:["आपने Origin Trophy की खबरें माँगी हैं।","नीचे दिए गए लिंक से पुष्टि करें। यह एक बार काम करता है और {date} पर समाप्त हो जाता है।"],action:"सदस्यता की पुष्टि करें",after:["अगर आपने खबरें नहीं माँगी थीं, तो इस ईमेल को अनदेखा करें। पुष्टि के बिना हम सदस्यता चालू नहीं करेंगे।"]},
    newsletter_welcome:{subject:"Origin Trophy की खबरों की आपकी सदस्यता की पुष्टि हो गई है",heading:"आप जुड़ गए हैं।",paragraphs:["Origin Trophy की खबरों की आपकी सदस्यता की पुष्टि हो गई है।","हम उत्पाद और लॉन्च की खबरें सेवा और सुरक्षा ईमेल से अलग भेजेंगे।"],action:"ईमेल प्राथमिकताएँ प्रबंधित करें"},
  },
  bn:{
    rankingAction:"র‍্যাঙ্কিং দেখুন",
    marketingFooter:"আপনি Origin Trophy-এর খবর চেয়েছিলেন বলে এই ইমেইলটি পেয়েছেন। উপরের লিংক দিয়ে ইমেইলের পছন্দ পরিবর্তন করুন বা সদস্যতা বাতিল করুন।",
    ranking_overtaken:{subject:"র‍্যাঙ্কিং আপডেট: {company} এখন {position} নম্বর স্থানে",heading:"কেউ আপনার আগে চলে গেছে।",paragraphs:["{company} এখন তার স্পনসরকৃত র‍্যাঙ্কিংয়ে {position} নম্বর স্থানে আছে।","নিশ্চিত করা যোগ্য সহায়তা বা অর্থ ফেরতের কারণে র‍্যাঙ্কিং বদলালে অবস্থান পরিবর্তিত হয়।"]},
    ranking_entered_top_three:{subject:"{company} প্রথম তিনে আছে",heading:"প্রথম তিনে।",paragraphs:["{company} এখন তার স্পনসরকৃত র‍্যাঙ্কিংয়ে {position} নম্বর স্থানে, প্রথম তিনের মধ্যে আছে।","স্পনসরকৃত অবস্থান নিশ্চিত করা যোগ্য প্রচারমূলক সহায়তাকে বোঝায়, মানের মূল্যায়নকে নয়।"]},
    ranking_new_number_one:{subject:"{company} প্রথম স্থানে আছে",heading:"প্রথম স্থান।",paragraphs:["{company} এখন তার স্পনসরকৃত র‍্যাঙ্কিংয়ে প্রথম স্থানে আছে।","বর্তমান র‍্যাঙ্কিংয়ের নিয়ম অনুযায়ী এই অবস্থান নিশ্চিত করা যোগ্য প্রচারমূলক সহায়তাকে বোঝায়।"]},
    ranking_left_top_three:{subject:"র‍্যাঙ্কিং আপডেট: {company}",heading:"প্রথম তিনের বাইরে।",paragraphs:["{company} এখন {position} নম্বর স্থানে আছে এবং আর প্রথম তিনে নেই।","নিশ্চিত করা যোগ্য সহায়তা বা অর্থ ফেরতের কারণে র‍্যাঙ্কিং বদলালে স্পনসরকৃত অবস্থান পরিবর্তিত হয়।"]},
    support_request_received:{subject:"আমরা আপনার বার্তা পেয়েছি: {reference}",heading:"বার্তা পাওয়া গেছে।",paragraphs:["লেখার জন্য ধন্যবাদ। আপনার রেফারেন্স নম্বর {reference}।","আমাদের সহায়তা দলের কেউ বার্তাটি পড়ে উত্তর দেবেন।"],action:"Origin Trophy খুলুন"},
    newsletter_confirmation:{subject:"Origin Trophy-এর খবর পাওয়া নিশ্চিত করুন",heading:"আর একটি ক্লিক।",paragraphs:["আপনি Origin Trophy-এর খবর চেয়েছেন।","নিচের লিংক দিয়ে নিশ্চিত করুন। এটি একবার কাজ করে এবং {date}-এ মেয়াদ শেষ হয়।"],action:"খবর পাওয়া নিশ্চিত করুন",after:["আপনি খবর না চাইলে এই ইমেইলটি উপেক্ষা করুন। নিশ্চিত না করলে আমরা সদস্যতা চালু করব না।"]},
    newsletter_welcome:{subject:"Origin Trophy-এর খবর পাওয়ার সদস্যতা নিশ্চিত হয়েছে",heading:"আপনি যুক্ত হয়েছেন।",paragraphs:["Origin Trophy-এর খবর পাওয়ার আপনার সদস্যতা নিশ্চিত হয়েছে।","আমরা পণ্য ও চালুর খবর সেবা ও নিরাপত্তার ইমেইল থেকে আলাদা করে পাঠাব।"],action:"ইমেইলের পছন্দ পরিচালনা করুন"},
  },
  zh:{
    rankingAction:"查看排名",
    marketingFooter:"您收到此邮件是因为您申请接收 Origin Trophy 的最新消息。请使用上方链接管理邮件偏好或取消订阅。",
    ranking_overtaken:{subject:"排名更新：{company} 现位列第 {position} 名",heading:"有人排到了您的前面。",paragraphs:["{company} 目前在其赞助排名中位列第 {position} 名。","已确认的合格支持或退款改变榜单时，排名也会随之变化。"]},
    ranking_entered_top_three:{subject:"{company} 已进入前三名",heading:"进入前三名。",paragraphs:["{company} 目前在其赞助排名中位列第 {position} 名，进入前三名。","赞助排名反映已确认的合格推广支持，而非质量评价。"]},
    ranking_new_number_one:{subject:"{company} 现位列第一名",heading:"第一名。",paragraphs:["{company} 目前在其赞助排名中位列第一名。","该位置反映按照现行排名规则确认的合格推广支持。"]},
    ranking_left_top_three:{subject:"排名更新：{company}",heading:"已离开前三名。",paragraphs:["{company} 现位列第 {position} 名，不再位于前三名。","已确认的合格支持或退款改变榜单时，赞助排名也会随之变化。"]},
    support_request_received:{subject:"我们已收到您的消息：{reference}",heading:"消息已收到。",paragraphs:["感谢您的来信。您的参考编号为 {reference}。","我们的支持团队会在阅读消息后回复您。"],action:"打开 Origin Trophy"},
    newsletter_confirmation:{subject:"确认接收 Origin Trophy 最新消息",heading:"再点击一次。",paragraphs:["您申请接收 Origin Trophy 的最新消息。","请使用下方链接确认。此链接仅可使用一次，将于 {date} 失效。"],action:"确认接收最新消息",after:["如果您没有申请，请忽略此邮件。未经确认，我们不会启用订阅。"]},
    newsletter_welcome:{subject:"您的 Origin Trophy 最新消息订阅已确认",heading:"欢迎加入。",paragraphs:["您的 Origin Trophy 最新消息订阅已确认。","我们会向您发送产品与上线消息，并将其与服务和安全邮件分开发送。"],action:"管理邮件偏好"},
  },
  ja:{
    rankingAction:"ランキングを見る",
    marketingFooter:"このメールは、Origin Trophyの最新情報を希望された方にお送りしています。上のリンクからメール設定の変更や配信停止ができます。",
    ranking_overtaken:{subject:"順位の更新：{company} は現在 {position} 位です",heading:"ほかの参加者に追い越されました。",paragraphs:["{company} は現在、スポンサーランキングで {position} 位です。","確認済みの適格な支援や返金によってランキングが変わると、順位も変動します。"]},
    ranking_entered_top_three:{subject:"{company} が上位3位に入りました",heading:"上位3位に入りました。",paragraphs:["{company} は現在、スポンサーランキングで {position} 位となり、上位3位に入っています。","スポンサー順位は確認済みの適格な販促支援を反映するもので、品質の評価ではありません。"]},
    ranking_new_number_one:{subject:"{company} が1位になりました",heading:"1位になりました。",paragraphs:["{company} は現在、スポンサーランキングで1位です。","この順位は、現行のランキング規則に基づく確認済みの適格な販促支援を反映しています。"]},
    ranking_left_top_three:{subject:"順位の更新：{company}",heading:"上位3位から外れました。",paragraphs:["{company} は現在 {position} 位で、上位3位から外れています。","確認済みの適格な支援や返金によってランキングが変わると、スポンサー順位も変動します。"]},
    support_request_received:{subject:"お問い合わせを受け付けました：{reference}",heading:"お問い合わせを受け付けました。",paragraphs:["お問い合わせありがとうございます。受付番号は {reference} です。","サポートチームの担当者が内容を確認してから返信します。"],action:"Origin Trophyを開く"},
    newsletter_confirmation:{subject:"Origin Trophyの最新情報の受信を確認してください",heading:"あと1回のクリックで完了します。",paragraphs:["Origin Trophyの最新情報の受信を希望されました。","下のリンクから確認してください。リンクは1回のみ有効で、{date} に失効します。"],action:"最新情報の受信を確認",after:["申し込んでいない場合は、このメールを無視してください。確認なしに配信を有効にすることはありません。"]},
    newsletter_welcome:{subject:"Origin Trophyの最新情報の受信が確認されました",heading:"登録が完了しました。",paragraphs:["Origin Trophyの最新情報の受信登録が確認されました。","製品や公開開始に関するニュースを、サービスやセキュリティのメールとは分けてお送りします。"],action:"メール設定を管理"},
  },
  ko:{
    rankingAction:"순위 보기",
    marketingFooter:"Origin Trophy 소식을 요청하셔서 이 이메일을 보내드립니다. 위 링크에서 이메일 설정을 변경하거나 구독을 취소할 수 있습니다.",
    ranking_overtaken:{subject:"순위 업데이트: {company}의 현재 순위는 {position}위입니다",heading:"누군가 앞서 나갔습니다.",paragraphs:["{company}의 현재 후원 순위는 {position}위입니다.","확인된 적격 지원이나 환불로 순위표가 변경되면 순위가 달라집니다."]},
    ranking_entered_top_three:{subject:"{company}가 상위 3위에 진입했습니다",heading:"상위 3위 진입.",paragraphs:["{company}의 현재 후원 순위는 {position}위로, 상위 3위에 포함됩니다.","후원 순위는 확인된 적격 홍보 지원을 반영하며, 품질에 대한 평가가 아닙니다."]},
    ranking_new_number_one:{subject:"{company}가 1위가 되었습니다",heading:"1위입니다.",paragraphs:["{company}의 현재 후원 순위는 1위입니다.","이 순위는 현재 순위 규칙에 따른 확인된 적격 홍보 지원을 반영합니다."]},
    ranking_left_top_three:{subject:"순위 업데이트: {company}",heading:"상위 3위에서 벗어났습니다.",paragraphs:["{company}의 현재 순위는 {position}위이며, 더 이상 상위 3위에 포함되지 않습니다.","확인된 적격 지원이나 환불로 순위표가 변경되면 후원 순위가 달라집니다."]},
    support_request_received:{subject:"메시지를 받았습니다: {reference}",heading:"메시지가 접수되었습니다.",paragraphs:["문의해 주셔서 감사합니다. 문의 번호는 {reference}입니다.","지원팀 담당자가 메시지를 읽은 후 답변드리겠습니다."],action:"Origin Trophy 열기"},
    newsletter_confirmation:{subject:"Origin Trophy 소식 구독을 확인해 주세요",heading:"한 번만 더 클릭해 주세요.",paragraphs:["Origin Trophy 소식을 요청하셨습니다.","아래 링크에서 확인해 주세요. 링크는 한 번만 사용할 수 있으며 {date}에 만료됩니다."],action:"소식 구독 확인",after:["요청하지 않으셨다면 이 이메일을 무시하세요. 확인 없이는 구독을 활성화하지 않습니다."]},
    newsletter_welcome:{subject:"Origin Trophy 소식 구독이 확인되었습니다",heading:"구독이 완료되었습니다.",paragraphs:["Origin Trophy 소식 구독이 확인되었습니다.","제품과 출시 소식을 서비스 및 보안 이메일과 구분하여 보내드립니다."],action:"이메일 설정 관리"},
  },
  id:{
    rankingAction:"Lihat peringkat",
    marketingFooter:"Anda menerima email ini karena meminta kabar dari Origin Trophy. Gunakan tautan di atas untuk mengatur preferensi email atau berhenti berlangganan.",
    ranking_overtaken:{subject:"Pembaruan peringkat: {company} kini di posisi {position}",heading:"Ada yang mendahului Anda.",paragraphs:["{company} kini berada di posisi {position} dalam peringkat bersponsornya.","Posisi berubah ketika dukungan yang telah dikonfirmasi dan memenuhi syarat atau pengembalian dana mengubah papan peringkat."]},
    ranking_entered_top_three:{subject:"{company} masuk tiga besar",heading:"Masuk tiga besar.",paragraphs:["{company} kini berada di posisi {position}, dalam tiga besar peringkat bersponsornya.","Posisi bersponsor mencerminkan dukungan promosi yang telah dikonfirmasi dan memenuhi syarat, bukan penilaian kualitas."]},
    ranking_new_number_one:{subject:"{company} berada di posisi pertama",heading:"Posisi pertama.",paragraphs:["{company} kini berada di posisi pertama dalam peringkat bersponsornya.","Posisi ini mencerminkan dukungan promosi yang telah dikonfirmasi dan memenuhi syarat sesuai aturan peringkat saat ini."]},
    ranking_left_top_three:{subject:"Pembaruan peringkat: {company}",heading:"Keluar dari tiga besar.",paragraphs:["{company} kini berada di posisi {position} dan tidak lagi termasuk tiga besar.","Posisi bersponsor berubah ketika dukungan yang telah dikonfirmasi dan memenuhi syarat atau pengembalian dana mengubah papan peringkat."]},
    support_request_received:{subject:"Pesan Anda telah kami terima: {reference}",heading:"Pesan diterima.",paragraphs:["Terima kasih telah menghubungi kami. Nomor referensi Anda adalah {reference}.","Seseorang dari tim dukungan kami akan membalas setelah membaca pesan Anda."],action:"Buka Origin Trophy"},
    newsletter_confirmation:{subject:"Konfirmasikan langganan kabar Origin Trophy",heading:"Satu klik lagi.",paragraphs:["Anda meminta kabar dari Origin Trophy.","Konfirmasikan melalui tautan di bawah. Tautan ini hanya dapat digunakan sekali dan kedaluwarsa pada {date}."],action:"Konfirmasikan langganan",after:["Jika Anda tidak memintanya, abaikan email ini. Kami tidak akan mengaktifkan langganan tanpa konfirmasi."]},
    newsletter_welcome:{subject:"Langganan kabar Origin Trophy Anda telah dikonfirmasi",heading:"Anda sudah bergabung.",paragraphs:["Langganan kabar Origin Trophy Anda telah dikonfirmasi.","Kami akan mengirimkan kabar produk dan peluncuran, terpisah dari email layanan dan keamanan."],action:"Atur preferensi email"},
  },
  tr:{
    rankingAction:"Sıralamayı görüntüle",
    marketingFooter:"Origin Trophy haberlerini istediğiniz için bu e-postayı alıyorsunuz. Yukarıdaki bağlantıdan e-posta tercihlerinizi yönetebilir veya abonelikten çıkabilirsiniz.",
    ranking_overtaken:{subject:"Sıralama güncellendi: {company} artık {position}. sırada",heading:"Birisi önünüze geçti.",paragraphs:["{company} artık sponsorlu sıralamasında {position}. sırada.","Onaylanmış ve uygun destek ya da bir geri ödeme sıralama tablosunu değiştirdiğinde konumlar değişir."]},
    ranking_entered_top_three:{subject:"{company} ilk üçte",heading:"İlk üçte.",paragraphs:["{company} artık sponsorlu sıralamasında {position}. sırada ve ilk üçte yer alıyor.","Sponsorlu konumlar, onaylanmış ve uygun tanıtım desteğini yansıtır; kalite değerlendirmesi değildir."]},
    ranking_new_number_one:{subject:"{company} birinci sırada",heading:"Birinci sıra.",paragraphs:["{company} artık sponsorlu sıralamasında birinci sırada.","Bu konum, mevcut sıralama kurallarına göre onaylanmış ve uygun tanıtım desteğini yansıtır."]},
    ranking_left_top_three:{subject:"Sıralama güncellendi: {company}",heading:"İlk üçün dışında.",paragraphs:["{company} artık {position}. sırada ve ilk üçte değil.","Onaylanmış ve uygun destek ya da geri ödemeler sıralama tablosunu değiştirdiğinde sponsorlu konumlar değişir."]},
    support_request_received:{subject:"Mesajınızı aldık: {reference}",heading:"Mesaj alındı.",paragraphs:["Yazdığınız için teşekkür ederiz. Referans numaranız {reference}.","Destek ekibimizden biri mesajınızı okuduktan sonra yanıtlayacak."],action:"Origin Trophy’yi aç"},
    newsletter_confirmation:{subject:"Origin Trophy haber aboneliğinizi onaylayın",heading:"Bir tıklama daha.",paragraphs:["Origin Trophy haberlerini almak istediniz.","Aşağıdaki bağlantıdan onaylayın. Bağlantı bir kez kullanılabilir ve {date} tarihinde sona erer."],action:"Haber aboneliğini onayla",after:["Haberleri siz istemediyseniz bu e-postayı yok sayın. Onay olmadan aboneliği etkinleştirmeyeceğiz."]},
    newsletter_welcome:{subject:"Origin Trophy haber aboneliğiniz onaylandı",heading:"Artık aramızdasınız.",paragraphs:["Origin Trophy haber aboneliğiniz onaylandı.","Ürün ve çıkış haberlerini hizmet ve güvenlik e-postalarından ayrı göndereceğiz."],action:"E-posta tercihlerini yönet"},
  },
  vi:{
    rankingAction:"Xem bảng xếp hạng",
    marketingFooter:"Bạn nhận được email này vì đã yêu cầu tin cập nhật từ Origin Trophy. Dùng liên kết phía trên để quản lý tùy chọn email hoặc hủy đăng ký.",
    ranking_overtaken:{subject:"Cập nhật xếp hạng: {company} hiện ở vị trí {position}",heading:"Có người đã vượt lên trước.",paragraphs:["{company} hiện ở vị trí {position} trong bảng xếp hạng được tài trợ của mình.","Vị trí thay đổi khi khoản hỗ trợ đã xác nhận và đủ điều kiện hoặc khoản hoàn tiền làm thay đổi bảng xếp hạng."]},
    ranking_entered_top_three:{subject:"{company} đã vào nhóm ba vị trí đầu",heading:"Trong nhóm ba vị trí đầu.",paragraphs:["{company} hiện ở vị trí {position}, thuộc nhóm ba vị trí đầu trong bảng xếp hạng được tài trợ của mình.","Vị trí được tài trợ phản ánh hỗ trợ quảng bá đã xác nhận và đủ điều kiện, không phải đánh giá chất lượng."]},
    ranking_new_number_one:{subject:"{company} đang ở vị trí số một",heading:"Vị trí số một.",paragraphs:["{company} hiện đứng đầu bảng xếp hạng được tài trợ của mình.","Vị trí này phản ánh hỗ trợ quảng bá đã xác nhận và đủ điều kiện theo quy tắc xếp hạng hiện hành."]},
    ranking_left_top_three:{subject:"Cập nhật xếp hạng: {company}",heading:"Ngoài nhóm ba vị trí đầu.",paragraphs:["{company} hiện ở vị trí {position} và không còn thuộc nhóm ba vị trí đầu.","Vị trí được tài trợ thay đổi khi khoản hỗ trợ đã xác nhận và đủ điều kiện hoặc khoản hoàn tiền làm thay đổi bảng xếp hạng."]},
    support_request_received:{subject:"Chúng tôi đã nhận được tin nhắn của bạn: {reference}",heading:"Đã nhận tin nhắn.",paragraphs:["Cảm ơn bạn đã liên hệ. Mã tham chiếu của bạn là {reference}.","Một người trong đội ngũ hỗ trợ sẽ trả lời sau khi đọc tin nhắn."],action:"Mở Origin Trophy"},
    newsletter_confirmation:{subject:"Xác nhận đăng ký nhận tin cập nhật từ Origin Trophy",heading:"Thêm một lần nhấp.",paragraphs:["Bạn đã yêu cầu tin cập nhật từ Origin Trophy.","Xác nhận bằng liên kết bên dưới. Liên kết chỉ dùng được một lần và hết hạn vào {date}."],action:"Xác nhận đăng ký",after:["Nếu bạn không yêu cầu, hãy bỏ qua email này. Chúng tôi sẽ không kích hoạt đăng ký nếu chưa có xác nhận."]},
    newsletter_welcome:{subject:"Đăng ký nhận tin cập nhật từ Origin Trophy đã được xác nhận",heading:"Bạn đã tham gia.",paragraphs:["Đăng ký nhận tin cập nhật từ Origin Trophy của bạn đã được xác nhận.","Chúng tôi sẽ gửi tin về sản phẩm và ra mắt, tách biệt với email dịch vụ và bảo mật."],action:"Quản lý tùy chọn email"},
  },
  nl:{
    rankingAction:"Bekijk de ranglijst",
    marketingFooter:"U ontvangt deze e-mail omdat u om updates van Origin Trophy hebt gevraagd. Via de link hierboven kunt u uw e-mailvoorkeuren beheren of u afmelden.",
    ranking_overtaken:{subject:"Nieuwe positie: {company} staat nu op plaats {position}",heading:"Iemand is u voorbijgegaan.",paragraphs:["{company} staat nu op plaats {position} in de eigen gesponsorde ranglijst.","Posities veranderen wanneer bevestigde steun die aan de voorwaarden voldoet of een terugbetaling de ranglijst verandert."]},
    ranking_entered_top_three:{subject:"{company} staat in de top drie",heading:"In de top drie.",paragraphs:["{company} staat nu op plaats {position}, in de top drie van de eigen gesponsorde ranglijst.","Gesponsorde posities weerspiegelen bevestigde promotionele steun die aan de voorwaarden voldoet, geen oordeel over kwaliteit."]},
    ranking_new_number_one:{subject:"{company} staat op de eerste plaats",heading:"Eerste plaats.",paragraphs:["{company} staat nu op de eerste plaats in de eigen gesponsorde ranglijst.","De positie weerspiegelt bevestigde promotionele steun die aan de voorwaarden voldoet volgens de huidige ranglijstregels."]},
    ranking_left_top_three:{subject:"Nieuwe positie: {company}",heading:"Buiten de top drie.",paragraphs:["{company} staat nu op plaats {position} en hoort niet meer bij de top drie.","Gesponsorde posities veranderen wanneer bevestigde steun die aan de voorwaarden voldoet of terugbetalingen de ranglijst veranderen."]},
    support_request_received:{subject:"We hebben uw bericht ontvangen: {reference}",heading:"Bericht ontvangen.",paragraphs:["Bedankt voor uw bericht. Uw referentienummer is {reference}.","Iemand van ons ondersteuningsteam zal antwoorden nadat uw bericht is gelezen."],action:"Open Origin Trophy"},
    newsletter_confirmation:{subject:"Bevestig uw abonnement op updates van Origin Trophy",heading:"Nog één klik.",paragraphs:["U hebt om updates van Origin Trophy gevraagd.","Bevestig dit via de link hieronder. Die werkt één keer en verloopt op {date}."],action:"Bevestig het abonnement",after:["Als u niet om updates hebt gevraagd, negeer dan deze e-mail. Zonder bevestiging activeren we geen abonnement."]},
    newsletter_welcome:{subject:"Uw abonnement op updates van Origin Trophy is bevestigd",heading:"U doet mee.",paragraphs:["Uw abonnement op updates van Origin Trophy is bevestigd.","We sturen nieuws over het product en de lancering, apart van service- en beveiligingsmails."],action:"Beheer e-mailvoorkeuren"},
  },
};

export function remainingMarketingFooter(locale:Locale):string|null {
  return locale==="en"||locale==="cs"?null:COPY[locale].marketingFooter;
}

export function localizedRemainingParts(
  id:MailTemplateId,locale:Locale,raw:unknown,oneLine:(value:string,max?:number)=>string,
):MailParts|null {
  if(locale==="en"||locale==="cs")return null;
  const local=COPY[locale];
  const copy=(local as Partial<Record<MailTemplateId,Wording>>)[id];
  if(!copy)return null;
  const data=(raw??{}) as Record<string,unknown>;
  const text=(key:string)=>typeof data[key]==="string"?data[key] as string:"";
  const at=data.expiresAt;
  const vars:Record<string,string>={
    company:oneLine(text("companyName")),
    position:String(data.position??""),
    reference:oneLine(text("reference"),60),
    date:typeof at==="number"
      ?new Intl.DateTimeFormat(locale,{dateStyle:"long",timeStyle:"short",timeZone:"UTC"}).format(at)+" UTC":"",
  };
  const fill=(value:string)=>value.replace(/\{([a-z]+)\}/g,(full,key)=>vars[key]??full);
  return {
    subject:fill(copy.subject),heading:copy.heading,paragraphs:copy.paragraphs.map(fill),
    action:{label:copy.action??local.rankingAction,href:text(id==="newsletter_welcome"?"preferencesLink":"link")},
    after:(copy.after??[]).map(fill),
  };
}
