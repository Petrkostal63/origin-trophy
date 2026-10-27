/**
 * The People profile form and its review, in English and Czech. Other
 * languages get the English text marked lang="en", so a page never mixes two
 * languages inside one sentence.
 */
const en={
  title:"Your entry",lead:"Your reserved name, a country and a field. A person checks every entry before the name can appear anywhere.",
  country:"Country",category:"Field",choose:"Choose",
  categories:{creator:"Creator",sport:"Sport",music:"Music",art:"Art",business:"Business",science:"Science",other:"Other"},
  adult:"I am 18 or over.",self:"This is me. The name is mine to use and I am not pretending to be someone else.",
  famous:"If the name belongs to a well-known person, we will ask for proof before it can appear.",
  submit:"Send for review",sending:"Sending…",failed:"It could not be sent. Try again in a moment.",
  adult_required:"Confirm that you are 18 or over.",self_required:"Confirm that this is you.",invalid_request:"Choose a country and a field.",
  approved_locked:"Your entry is approved. To change it, write to office@origintrophy.com.",
  states:{pending:"Waiting for review.",approved:"Approved. It appears on the board once People payments open and you take a place.",
    rejected:"Not approved.",verification_required:"We need proof that the name is yours. Reply to our e-mail or write to office@origintrophy.com."},
  reason:"Reason",edit:"Change and send again",
  reviewTitle:"People entries",reviewEmpty:"No entries are waiting.",today:"Approved today: {n} of {m}.",
  approve:"Approve",reject:"Reject",verify:"Ask for proof",reasonLabel:"Reason, shown to the person (required to reject or ask for proof)",
  decided:"Saved.",reviewFailed:"Not saved: {code}.",
  photo:"Photo (optional)",photoHelp:"A picture of you: PNG, JPEG or WebP, up to 256 KB. A person checks it first. Nothing vulgar, offensive or of someone else.",
  photoRights:"This is a photo of me and I may use it.",photoUpload:"Upload photo",photoUploading:"Uploading…",
  photoStates:{pending:"Photo waiting for review.",approved:"Photo approved.",rejected:"Photo not approved."},
  photoFailed:"The photo could not be uploaded: {code}.",photoRightsRequired:"Confirm that the photo is of you.",
  photoReviewTitle:"People photos",photoReviewEmpty:"No photos are waiting.",
  standing:"You are #{n} on the People board.",standingPass:"{x} more puts you above #{m}.",standingTop:"You are #1 on the People board.",
  payTitle:"Take your place",payLead:"Your entry is approved. Pay at least €10; more support gives a higher sponsored position.",
  payAmount:"Amount in euro",payTerms:"Payment terms",payButton:"Continue to payment",paySending:"Opening the payment…",
  payDraft:"These terms are not final yet: only test payments are possible for now.",
  payProcessing:"Thank you. Your position changes once Stripe confirms the payment.",payCancelled:"The payment was cancelled; nothing was charged.",
  payErrors:{terms_required:"Accept the payment terms first.",amount_below_minimum:"The minimum is €10.",amount_too_large:"That amount is too large.",
    invalid_request:"Enter a whole amount in euro.",too_many_attempts:"Too many unfinished payments today. Try again tomorrow.",
    dispute_open:"A payment is under dispute; new payments wait until it is resolved.",not_eligible:"Your entry must be approved first.",
    checkout_unavailable:"Payments are not open yet.",terms_version_stale:"The terms changed. Reload the page.",other:"The payment could not be opened. Try again in a moment."},
};
export type PersonProfileCopy=typeof en;
const cs:PersonProfileCopy={
  title:"Tvůj zápis",lead:"Tvoje rezervované jméno, země a obor. Každý zápis před zveřejněním zkontroluje člověk.",
  country:"Země",category:"Obor",choose:"Vyber",
  categories:{creator:"Tvůrce",sport:"Sport",music:"Hudba",art:"Umění",business:"Byznys",science:"Věda",other:"Jiné"},
  adult:"Je mi 18 let nebo víc.",self:"Jsem to já. Jméno smím používat a nevydávám se za nikoho jiného.",
  famous:"Pokud jméno patří známé osobě, před zveřejněním si vyžádáme doklad.",
  submit:"Poslat ke kontrole",sending:"Odesílám…",failed:"Nepodařilo se odeslat. Zkus to za chvíli.",
  adult_required:"Potvrď, že je ti 18 let nebo víc.",self_required:"Potvrď, že jsi to ty.",invalid_request:"Vyber zemi a obor.",
  approved_locked:"Tvůj zápis je schválený. Změnu napiš na office@origintrophy.com.",
  states:{pending:"Čeká na kontrolu.",approved:"Schváleno. Na žebříčku se objeví, až se otevřou platby pro jednotlivce a zaujmeš místo.",
    rejected:"Neschváleno.",verification_required:"Potřebujeme doklad, že jméno je tvoje. Odpověz na náš e-mail nebo napiš na office@origintrophy.com."},
  reason:"Důvod",edit:"Upravit a poslat znovu",
  reviewTitle:"Zápisy jednotlivců",reviewEmpty:"Nic nečeká.",today:"Dnes schváleno: {n} z {m}.",
  approve:"Schválit",reject:"Zamítnout",verify:"Vyžádat doklad",reasonLabel:"Důvod, uvidí ho žadatel (povinný při zamítnutí nebo žádosti o doklad)",
  decided:"Uloženo.",reviewFailed:"Neuloženo: {code}.",
  photo:"Fotka (nepovinná)",photoHelp:"Tvoje fotka: PNG, JPEG nebo WebP, do 256 kB. Nejdřív ji zkontroluje člověk. Nic vulgárního, urážlivého ani cizího.",
  photoRights:"Je to moje fotka a smím ji použít.",photoUpload:"Nahrát fotku",photoUploading:"Nahrávám…",
  photoStates:{pending:"Fotka čeká na kontrolu.",approved:"Fotka schválena.",rejected:"Fotka neschválena."},
  photoFailed:"Fotku se nepodařilo nahrát: {code}.",photoRightsRequired:"Potvrď, že je to tvoje fotka.",
  photoReviewTitle:"Fotky jednotlivců",photoReviewEmpty:"Žádné fotky nečekají.",
  standing:"V žebříčku jednotlivců jsi #{n}.",standingPass:"{x} navíc a jsi nad #{m}.",standingTop:"V žebříčku jednotlivců jsi #1.",
  payTitle:"Zaujmi své místo",payLead:"Tvůj zápis je schválený. Zaplať nejméně 10 €; vyšší podpora znamená vyšší sponzorovanou pozici.",
  payAmount:"Částka v eurech",payTerms:"Platební podmínky",payButton:"Pokračovat k platbě",paySending:"Otevírám platbu…",
  payDraft:"Tyto podmínky ještě nejsou konečné: zatím jsou možné jen testovací platby.",
  payProcessing:"Díky. Pozice se změní, jakmile Stripe platbu potvrdí.",payCancelled:"Platba byla zrušena, nic se nestrhlo.",
  payErrors:{terms_required:"Nejdřív potvrď platební podmínky.",amount_below_minimum:"Minimum je 10 €.",amount_too_large:"Tato částka je příliš vysoká.",
    invalid_request:"Zadej celou částku v eurech.",too_many_attempts:"Dnes je příliš mnoho nedokončených plateb. Zkus to zítra.",
    dispute_open:"Jedna platba je ve sporu; nové počkají na jeho vyřešení.",not_eligible:"Zápis musí být nejdřív schválený.",
    checkout_unavailable:"Platby ještě nejsou otevřené.",terms_version_stale:"Podmínky se změnily. Načti stránku znovu.",other:"Platbu se nepodařilo otevřít. Zkus to za chvíli."},
};
export function personProfileCopy(locale:string):{copy:PersonProfileCopy;lang:"en"|"cs"} {
  return locale==="cs"?{copy:cs,lang:"cs"}:{copy:en,lang:"en"};
}
