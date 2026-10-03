import { previewMailHtml } from "../lib/email/preview.ts";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { locales, type Locale } from "../lib/i18n/locales.ts";
import { MAIL_TEMPLATE_CATALOG, type MailTemplateId } from "../lib/email/template-catalog.ts";
import { renderMail, type MailTemplateData } from "../lib/email/templates.ts";

const link="https://example.invalid/preview-only";
const at=Date.UTC(2026,9,1,12);
const company={companyName:"Ukázková firma — pouze náhled",link};
const payment={...company,amount:"€50.00"};
const ranking={...company,position:2};
const samples:MailTemplateData={
  email_verification:{link,expiresAt:at},
  account_verified_welcome:{link},
  password_reset:{link,expiresAt:at},
  security_password_changed:{changedAt:at,resetLink:link},
  work_email_verification:{link,expiresAt:at},
  work_email_verified:company,
  application_received:company,
  application_changes_requested:{...company,notes:"Please correct the registered name."},
  application_approved:company,
  application_rejected:company,
  brand_asset_approved:company,
  brand_asset_rejected:{...company,notes:"Please upload a clearer logo."},
  payment_confirmed:payment,
  payment_failed:payment,
  payment_refunded:payment,
  support_topup_confirmed:payment,
  ranking_overtaken:ranking,
  ranking_entered_top_three:ranking,
  ranking_new_number_one:{...ranking,position:1},
  ranking_left_top_three:{...ranking,position:4},
  support_request_received:{reference:"PREVIEW-ONLY",link},
  newsletter_confirmation:{link,expiresAt:at},
  newsletter_welcome:{preferencesLink:link},
};
const names:Record<MailTemplateId,string>={
  email_verification:"Potvrzení e-mailové adresy",
  account_verified_welcome:"Uvítání po ověření účtu",
  password_reset:"Obnova hesla",
  security_password_changed:"Bezpečnostní oznámení — změna hesla",
  work_email_verification:"Ověření pracovního e-mailu",
  work_email_verified:"Pracovní e-mail ověřen",
  application_received:"Přihláška firmy přijata",
  application_changes_requested:"Žádost o úpravu přihlášky",
  application_approved:"Přihláška schválena",
  application_rejected:"Přihláška zamítnuta",
  brand_asset_approved:"Logo schváleno",
  brand_asset_rejected:"Logo zamítnuto",
  payment_confirmed:"Platba potvrzena",
  payment_failed:"Platba se nezdařila",
  payment_refunded:"Platba vrácena",
  support_topup_confirmed:"Navýšení podpory potvrzeno",
  ranking_overtaken:"Někdo tě předběhl",
  ranking_entered_top_three:"Vstup do TOP 3",
  ranking_new_number_one:"Nová jednička",
  ranking_left_top_three:"Opuštění TOP 3",
  support_request_received:"Potvrzení zprávy podpoře",
  newsletter_confirmation:"Potvrzení odběru novinek",
  newsletter_welcome:"Uvítání odběratele",
};
// These are fixed DEMO notes, not translations of real reviewer input or company names.
const demoReviewNotes:Record<Locale,readonly [string,string]>={
  en:["Please correct the registered name.","Please upload a clearer logo."],
  cs:["Uprav prosím zapsaný název firmy.","Nahraj prosím ostřejší logo."],
  de:["Bitte korrigieren Sie den eingetragenen Firmennamen.","Bitte laden Sie ein schärferes Logo hoch."],
  fr:["Veuillez corriger la raison sociale enregistrée.","Veuillez importer un logo plus net."],
  es:["Corrige el nombre registrado de la empresa.","Sube un logotipo más nítido."],
  pt:["Corrija o nome registrado da empresa.","Envie um logotipo mais nítido."],
  it:["Correggi il nome registrato dell’azienda.","Carica un logo più nitido."],
  pl:["Popraw zarejestrowaną nazwę firmy.","Prześlij wyraźniejsze logo."],
  uk:["Виправте зареєстровану назву компанії.","Завантажте чіткіший логотип."],
  ru:["Исправьте зарегистрированное название компании.","Загрузите более чёткий логотип."],
  ar:["يرجى تصحيح اسم الشركة المسجّل.","يرجى رفع شعار أوضح."],
  hi:["कृपया कंपनी का पंजीकृत नाम ठीक करें।","कृपया अधिक स्पष्ट लोगो अपलोड करें।"],
  bn:["অনুগ্রহ করে কোম্পানির নিবন্ধিত নাম সংশোধন করুন।","অনুগ্রহ করে আরও স্পষ্ট লোগো আপলোড করুন।"],
  zh:["请更正公司注册名称。","请上传更清晰的标志。"],
  ja:["会社の登記名を修正してください。","より鮮明なロゴをアップロードしてください。"],
  ko:["회사의 등록된 이름을 수정해 주세요.","더 선명한 로고를 업로드해 주세요."],
  id:["Harap perbaiki nama perusahaan yang terdaftar.","Harap unggah logo yang lebih jelas."],
  tr:["Lütfen şirketin kayıtlı adını düzeltin.","Lütfen daha net bir logo yükleyin."],
  vi:["Vui lòng sửa tên công ty đã đăng ký.","Vui lòng tải lên logo rõ nét hơn."],
  nl:["Corrigeer de geregistreerde bedrijfsnaam.","Upload een scherper logo."],
};
const ids=Object.keys(MAIL_TEMPLATE_CATALOG) as MailTemplateId[];
const messages=Object.fromEntries(ids.map(id=>[id,Object.fromEntries(locales.map(([locale])=>
  [locale,(()=>{
    // Choose a localized fixed demo; real reviewer notes are never translated.
    const sample=id==="application_changes_requested"
      ?{...company,notes:demoReviewNotes[locale][0]}
      :id==="brand_asset_rejected"
        ?{...company,notes:demoReviewNotes[locale][1]}:samples[id];
    const mail=renderMail(id,locale,sample as never);
    return {...mail,previewHtml:previewMailHtml(mail.html)};
  })()]))]));
const payload=JSON.stringify({names,locales,catalog:MAIL_TEMPLATE_CATALOG,messages})
  .replace(/</g,"\\u003c").replace(/\u2028/g,"\\u2028").replace(/\u2029/g,"\\u2029");
const html=`<!doctype html>
<html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><title>Origin Trophy — emailové šablony</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#111216;color:#f2f2f2;font:15px/1.6 system-ui,sans-serif}
header{padding:24px 32px;border-bottom:1px solid #34353c}h1{margin:0;font-size:26px}p{margin:8px 0;color:#c5c6cc}
.shell{display:grid;grid-template-columns:320px minmax(0,1fr);max-width:1500px;margin:auto}
aside{padding:24px;border-right:1px solid #34353c}label{display:block;margin-bottom:6px}
select,input,button{font:inherit;color:inherit;background:#202128;border:1px solid #555660;border-radius:6px;padding:9px}
select,input{width:100%;margin-bottom:16px}button{cursor:pointer}button:hover,button[aria-pressed=true]{background:#39332a;border-color:#c7aa72}
nav{display:grid;gap:6px}nav button{text-align:left;padding:8px 12px}main{padding:28px;min-width:0}
h2{margin:0 0 12px;font-size:22px}.notice{padding:12px;background:#272219;border-left:3px solid #d9b879;color:#f1d9ad;margin:12px 0}
.meta{padding:14px;background:#1b1c22;border-radius:8px;overflow-wrap:anywhere}.meta strong{color:#f8f8f8}
.controls{display:flex;gap:8px;margin:20px 0 12px;flex-wrap:wrap}iframe{width:100%;height:800px;border:0;background:#f4f2ed;border-radius:8px}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:white;color:#161616;padding:24px;border-radius:8px;margin:0}
[hidden]{display:none!important}:focus-visible{outline:3px solid #dfbe7f;outline-offset:3px}
small{color:#b0b1ba}#empty{padding:10px}#source{font-size:13px}
@media(max-width:760px){.shell{grid-template-columns:1fr}aside{border-right:0;border-bottom:1px solid #34353c}
nav{max-height:240px;overflow:auto}header,main,aside{padding:20px}iframe{height:700px}}
</style></head><body>
<header><h1>Origin Trophy · emailové šablony</h1>
<p>23 skutečných návrhů zpráv · 20 jazyků · HTML i prostý text</p>
<p id="source">Aktuální šablony z tohoto pracovního adresáře. Návrhy čekají na integraci a review; nejsou všechny zapojené do odesílání.</p>
<small>Lokální náhled. Data jsou výslovně ukázková, odkazy neaktivují účet ani platbu. Nic se neodesílá.</small></header>
<div class="shell"><aside>
<label for="language">Jazyk zprávy</label><select id="language"></select>
<label for="search">Najít zprávu</label><input id="search" type="search" placeholder="Např. uvítání, platba, heslo">
<nav id="templates" aria-label="Emailové zprávy"></nav><p id="empty" hidden>Žádná zpráva neodpovídá hledání.</p>
</aside><main><h2 id="name"></h2><div class="meta">
<div><strong>Předmět:</strong> <span id="subject"></span></div>
<div><strong>Verze:</strong> <span id="version"></span> · <span id="category"></span></div></div>
<p class="notice" id="fallback" hidden role="status"></p>
<div class="controls"><button id="htmlButton" aria-pressed="true">HTML náhled</button>
<button id="textButton" aria-pressed="false">Prostý text</button>
<button id="desktopButton" aria-pressed="true">Široký náhled</button>
<button id="mobileButton" aria-pressed="false">Mobil 390 px</button>
<button id="download">Stáhnout HTML zprávy</button></div>
<iframe id="message" title="Náhled vybrané emailové zprávy" sandbox="" referrerpolicy="no-referrer"></iframe>
<pre id="plain" hidden></pre></main></div>
<script id="data" type="application/json">${payload}</script>
<script>
const data=JSON.parse(document.getElementById("data").textContent);
const byId=id=>document.getElementById(id);
let selected="account_verified_welcome";
let current;
for(const [code,name] of data.locales){const o=document.createElement("option");o.value=code;o.textContent=name;byId("language").append(o);}
byId("language").value="cs";
const buttons={};
for(const id of Object.keys(data.catalog)){
  const b=document.createElement("button");b.textContent=data.names[id];b.dataset.id=id;b.setAttribute("aria-pressed","false");
  b.onclick=()=>{selected=id;show();};byId("templates").append(b);buttons[id]=b;
}
function show(){
  const requested=byId("language").value;current=data.messages[selected][requested];
  byId("name").textContent=data.names[selected];byId("subject").textContent=current.subject;
  byId("version").textContent=current.templateVersion;
  byId("category").textContent=data.catalog[selected].delivery==="marketing"?"Marketing — pouze se souhlasem":"Servisní / bezpečnostní zpráva";
  byId("message").srcdoc=current.previewHtml;byId("plain").textContent=current.text;
  byId("fallback").hidden=current.locale===requested;
  byId("fallback").textContent="Překlad této zprávy ještě není hotový. Zobrazuje se původní anglický text; není to překlad do vybraného jazyka.";
  for(const [id,b] of Object.entries(buttons))b.setAttribute("aria-pressed",String(id===selected));
}
byId("language").onchange=show;
byId("search").oninput=()=>{const term=byId("search").value.toLocaleLowerCase("cs");let visible=0;
  for(const [id,b] of Object.entries(buttons)){b.hidden=!(data.names[id]+" "+id).toLocaleLowerCase("cs").includes(term);if(!b.hidden)visible++;}
  byId("empty").hidden=visible>0;};
function format(text){byId("plain").hidden=!text;byId("message").hidden=text;
  byId("textButton").setAttribute("aria-pressed",String(text));byId("htmlButton").setAttribute("aria-pressed",String(!text));}
byId("htmlButton").onclick=()=>format(false);byId("textButton").onclick=()=>format(true);
function width(mobile){byId("message").style.maxWidth=mobile?"390px":"100%";byId("plain").style.maxWidth=mobile?"390px":"100%";
  byId("mobileButton").setAttribute("aria-pressed",String(mobile));byId("desktopButton").setAttribute("aria-pressed",String(!mobile));}
byId("mobileButton").onclick=()=>width(true);byId("desktopButton").onclick=()=>width(false);
byId("download").onclick=()=>{const url=URL.createObjectURL(new Blob([current.previewHtml],{type:"text/html;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download=selected+"-"+current.locale+"-preview.html";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
show();
</script></body></html>`;
const output=resolve(process.argv[2]??"outputs/email-templates/index.html");
await mkdir(dirname(output),{recursive:true});
await writeFile(output,html,"utf8");
console.log(JSON.stringify({output,templates:ids.length,locales:locales.length,sendingEnabled:false}));
