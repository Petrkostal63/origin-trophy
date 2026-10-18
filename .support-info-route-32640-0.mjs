// support-harness:next/navigation
function notFound() {
  throw new Error("NEXT_NOT_FOUND");
}

// components/site-link.tsx
import { jsx } from "react/jsx-runtime";
var SITE_PATH = /^\/(?![/\\])[^\\\u0000- \u007f]*$/;
function isSitePath(href) {
  return typeof href === "string" && SITE_PATH.test(href);
}
function SiteLink({ href, children, ...rest }) {
  if (!isSitePath(href)) throw new Error("SiteLink only navigates to same-origin paths");
  return /* @__PURE__ */ jsx("a", { href, ...rest, children });
}

// components/company-logo.tsx
import { jsx as jsx2 } from "react/jsx-runtime";
function CompanyLogo({ logo }) {
  if (!logo) return null;
  return /* @__PURE__ */ jsx2(
    "img",
    {
      className: "profile-logo",
      src: logo.contentPath,
      alt: "",
      width: logo.width,
      height: logo.height,
      decoding: "async"
    }
  );
}

// lib/i18n/locales.ts
var locales = [
  ["en", "English"],
  ["cs", "\u010Ce\u0161tina"],
  ["de", "Deutsch"],
  ["fr", "Fran\xE7ais"],
  ["es", "Espa\xF1ol"],
  ["pt", "Portugu\xEAs"],
  ["it", "Italiano"],
  ["pl", "Polski"],
  ["uk", "\u0423\u043A\u0440\u0430\u0457\u043D\u0441\u044C\u043A\u0430"],
  ["ru", "\u0420\u0443\u0441\u0441\u043A\u0438\u0439"],
  ["ar", "\u0627\u0644\u0639\u0631\u0628\u064A\u0629"],
  ["hi", "\u0939\u093F\u0928\u094D\u0926\u0940"],
  ["bn", "\u09AC\u09BE\u0982\u09B2\u09BE"],
  ["zh", "\u7B80\u4F53\u4E2D\u6587"],
  ["ja", "\u65E5\u672C\u8A9E"],
  ["ko", "\uD55C\uAD6D\uC5B4"],
  ["id", "Bahasa Indonesia"],
  ["tr", "T\xFCrk\xE7e"],
  ["vi", "Ti\u1EBFng Vi\u1EC7t"],
  ["nl", "Nederlands"]
];
function isLocale(value) {
  return typeof value === "string" && locales.some(([code]) => code === value);
}

// lib/i18n/support-info.ts
var rows = {
  en: [
    "How company support is planned",
    "How to support this company",
    "Customers, partners and other users will be able to support a company\u2019s commercial visibility in the Business Sponsored Ranking.",
    "Third-party support is planned. Checkout is being prepared; payments cannot be made on this page.",
    "Higher total confirmed eligible commercial support means a higher Sponsored Ranking. Refunds and chargebacks are deducted from eligible support.",
    "Support does not guarantee a specific position. Sponsored position is commercial visibility, not a quality rating, a Games result or a promise of a payout to the company.",
    "This is an information page; you cannot send support here yet.",
    "Back to company",
    "View Business ranking"
  ],
  cs: [
    "Jak pl\xE1nujeme podporu firem",
    "Jak podpo\u0159it tuto firmu",
    "Z\xE1kazn\xEDci, partne\u0159i a dal\u0161\xED u\u017Eivatel\xE9 budou moci podpo\u0159it komer\u010Dn\xED viditelnost firmy ve sponzorovan\xE9m \u017Eeb\u0159\xED\u010Dku firem.",
    "Podpora od t\u0159et\xEDch stran je pl\xE1novan\xE1. Platebn\xED proces p\u0159ipravujeme; na t\xE9to str\xE1nce zat\xEDm nelze zaplatit.",
    "Vy\u0161\u0161\xED celkov\xE1 potvrzen\xE1 zp\u016Fsobil\xE1 komer\u010Dn\xED podpora znamen\xE1 vy\u0161\u0161\xED m\xEDsto ve sponzorovan\xE9m \u017Eeb\u0159\xED\u010Dku. Vr\xE1cen\xE9 platby a platby stornovan\xE9 bankou se ode\u010D\xEDtaj\xED ze zp\u016Fsobil\xE9 podpory.",
    "Podpora nezaru\u010Duje konkr\xE9tn\xED m\xEDsto. Sponzorovan\xE1 pozice znamen\xE1 komer\u010Dn\xED viditelnost, nikoli hodnocen\xED kvality, v\xFDsledek Games ani p\u0159\xEDslib v\xFDplaty firm\u011B.",
    "Toto je informa\u010Dn\xED str\xE1nka; podporu zde zat\xEDm nelze poslat.",
    "Zp\u011Bt na firmu",
    "Zobrazit \u017Eeb\u0159\xED\u010Dek firem"
  ],
  de: [
    "So ist die Unterst\xFCtzung von Unternehmen geplant",
    "Wie Sie dieses Unternehmen unterst\xFCtzen k\xF6nnen",
    "Kunden, Partner und andere Nutzer werden die kommerzielle Sichtbarkeit eines Unternehmens im gesponserten Unternehmensranking unterst\xFCtzen k\xF6nnen.",
    "Unterst\xFCtzung durch Dritte ist geplant. Der Bezahlvorgang wird vorbereitet; auf dieser Seite sind noch keine Zahlungen m\xF6glich.",
    "H\xF6here best\xE4tigte, anrechenbare kommerzielle Gesamtunterst\xFCtzung bedeutet einen h\xF6heren gesponserten Rang. Erstattungen und R\xFCckbuchungen werden von der anrechenbaren Unterst\xFCtzung abgezogen.",
    "Unterst\xFCtzung garantiert keinen bestimmten Platz. Ein gesponserter Rang steht f\xFCr kommerzielle Sichtbarkeit, nicht f\xFCr eine Qualit\xE4tsbewertung, ein Games-Ergebnis oder eine zugesagte Auszahlung an das Unternehmen.",
    "Dies ist eine Informationsseite; hier k\xF6nnen Sie noch keine Unterst\xFCtzung senden.",
    "Zur\xFCck zum Unternehmen",
    "Unternehmensranking ansehen"
  ],
  fr: [
    "Le soutien aux entreprises en pr\xE9paration",
    "Comment soutenir cette entreprise",
    "Les clients, partenaires et autres utilisateurs pourront soutenir la visibilit\xE9 commerciale d\u2019une entreprise dans le classement sponsoris\xE9 des entreprises.",
    "Le soutien par des tiers est pr\xE9vu. Le paiement est en pr\xE9paration ; cette page ne permet pas encore de payer.",
    "Un total plus \xE9lev\xE9 de soutien commercial confirm\xE9 et admissible donne une position sponsoris\xE9e plus \xE9lev\xE9e. Les remboursements et r\xE9trofacturations sont d\xE9duits du soutien admissible.",
    "Le soutien ne garantit aucune place pr\xE9cise. Une position sponsoris\xE9e repr\xE9sente une visibilit\xE9 commerciale, pas une \xE9valuation de qualit\xE9, un r\xE9sultat Games ou une promesse de versement \xE0 l\u2019entreprise.",
    "Cette page est informative ; vous ne pouvez pas encore y envoyer de soutien.",
    "Retour \xE0 l\u2019entreprise",
    "Voir le classement des entreprises"
  ],
  es: [
    "C\xF3mo se plantea el apoyo a empresas",
    "C\xF3mo apoyar a esta empresa",
    "Los clientes, socios y otros usuarios podr\xE1n apoyar la visibilidad comercial de una empresa en el ranking patrocinado de empresas.",
    "El apoyo de terceros est\xE1 previsto. El proceso de pago est\xE1 en preparaci\xF3n; todav\xEDa no se puede pagar en esta p\xE1gina.",
    "Un mayor total de apoyo comercial confirmado y v\xE1lido supone una posici\xF3n patrocinada m\xE1s alta. Los reembolsos y contracargos se descuentan del apoyo v\xE1lido.",
    "El apoyo no garantiza una posici\xF3n concreta. Una posici\xF3n patrocinada representa visibilidad comercial, no una valoraci\xF3n de calidad, un resultado de Games ni una promesa de pago a la empresa.",
    "Esta p\xE1gina es informativa; todav\xEDa no se puede enviar apoyo aqu\xED.",
    "Volver a la empresa",
    "Ver el ranking de empresas"
  ],
  pt: [
    "Como est\xE1 previsto o apoio a empresas",
    "Como apoiar esta empresa",
    "Clientes, parceiros e outros utilizadores poder\xE3o apoiar a visibilidade comercial de uma empresa no ranking patrocinado de empresas.",
    "O apoio de terceiros est\xE1 previsto. O processo de pagamento est\xE1 em prepara\xE7\xE3o; ainda n\xE3o \xE9 poss\xEDvel pagar nesta p\xE1gina.",
    "Um total mais elevado de apoio comercial confirmado e eleg\xEDvel significa uma posi\xE7\xE3o patrocinada mais alta. Reembolsos e estornos s\xE3o deduzidos do apoio eleg\xEDvel.",
    "O apoio n\xE3o garante uma posi\xE7\xE3o espec\xEDfica. Uma posi\xE7\xE3o patrocinada representa visibilidade comercial, n\xE3o uma avalia\xE7\xE3o de qualidade, um resultado dos Games ou uma promessa de pagamento \xE0 empresa.",
    "Esta \xE9 uma p\xE1gina informativa; ainda n\xE3o pode enviar apoio aqui.",
    "Voltar \xE0 empresa",
    "Ver o ranking de empresas"
  ],
  it: [
    "Come \xE8 previsto il sostegno alle aziende",
    "Come sostenere questa azienda",
    "Clienti, partner e altri utenti potranno sostenere la visibilit\xE0 commerciale di un\u2019azienda nella classifica sponsorizzata delle aziende.",
    "Il sostegno da parte di terzi \xE8 previsto. Il pagamento \xE8 in preparazione; su questa pagina non \xE8 ancora possibile pagare.",
    "Un totale pi\xF9 alto di sostegno commerciale confermato e idoneo comporta una posizione sponsorizzata pi\xF9 alta. Rimborsi e storni vengono sottratti dal sostegno idoneo.",
    "Il sostegno non garantisce una posizione specifica. Una posizione sponsorizzata indica visibilit\xE0 commerciale, non una valutazione di qualit\xE0, un risultato Games o una promessa di pagamento all\u2019azienda.",
    "Questa \xE8 una pagina informativa; qui non \xE8 ancora possibile inviare sostegno.",
    "Torna all\u2019azienda",
    "Vedi la classifica delle aziende"
  ],
  pl: [
    "Jak planujemy wsparcie firm",
    "Jak wesprze\u0107 t\u0119 firm\u0119",
    "Klienci, partnerzy i inni u\u017Cytkownicy b\u0119d\u0105 mogli wspiera\u0107 widoczno\u015B\u0107 komercyjn\u0105 firmy w sponsorowanym rankingu firm.",
    "Wsparcie od os\xF3b trzecich jest planowane. Proces p\u0142atno\u015Bci jest przygotowywany; na tej stronie nie mo\u017Cna jeszcze zap\u0142aci\u0107.",
    "Wy\u017Csza \u0142\u0105czna kwota potwierdzonego, kwalifikuj\u0105cego si\u0119 wsparcia komercyjnego oznacza wy\u017Csz\u0105 pozycj\u0119 sponsorowan\u0105. Zwroty i obci\u0105\u017Cenia zwrotne s\u0105 odejmowane od kwalifikuj\u0105cego si\u0119 wsparcia.",
    "Wsparcie nie gwarantuje konkretnej pozycji. Pozycja sponsorowana oznacza widoczno\u015B\u0107 komercyjn\u0105, a nie ocen\u0119 jako\u015Bci, wynik Games ani obietnic\u0119 wyp\u0142aty firmie.",
    "To strona informacyjna; nie mo\u017Cna tu jeszcze wys\u0142a\u0107 wsparcia.",
    "Wr\xF3\u0107 do firmy",
    "Zobacz ranking firm"
  ],
  uk: [
    "\u042F\u043A \u043F\u043B\u0430\u043D\u0443\u0454\u0442\u044C\u0441\u044F \u043F\u0456\u0434\u0442\u0440\u0438\u043C\u043A\u0430 \u043A\u043E\u043C\u043F\u0430\u043D\u0456\u0439",
    "\u042F\u043A \u043F\u0456\u0434\u0442\u0440\u0438\u043C\u0430\u0442\u0438 \u0446\u044E \u043A\u043E\u043C\u043F\u0430\u043D\u0456\u044E",
    "\u041A\u043B\u0456\u0454\u043D\u0442\u0438, \u043F\u0430\u0440\u0442\u043D\u0435\u0440\u0438 \u0442\u0430 \u0456\u043D\u0448\u0456 \u043A\u043E\u0440\u0438\u0441\u0442\u0443\u0432\u0430\u0447\u0456 \u0437\u043C\u043E\u0436\u0443\u0442\u044C \u043F\u0456\u0434\u0442\u0440\u0438\u043C\u0443\u0432\u0430\u0442\u0438 \u043A\u043E\u043C\u0435\u0440\u0446\u0456\u0439\u043D\u0443 \u0432\u0438\u0434\u0438\u043C\u0456\u0441\u0442\u044C \u043A\u043E\u043C\u043F\u0430\u043D\u0456\u0457 \u0443 \u0441\u043F\u043E\u043D\u0441\u043E\u0440\u043E\u0432\u0430\u043D\u043E\u043C\u0443 \u0440\u0435\u0439\u0442\u0438\u043D\u0433\u0443 \u043A\u043E\u043C\u043F\u0430\u043D\u0456\u0439.",
    "\u041F\u0456\u0434\u0442\u0440\u0438\u043C\u043A\u0430 \u0432\u0456\u0434 \u0442\u0440\u0435\u0442\u0456\u0445 \u043E\u0441\u0456\u0431 \u0437\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u0430. \u041F\u0440\u043E\u0446\u0435\u0441 \u043E\u043F\u043B\u0430\u0442\u0438 \u0433\u043E\u0442\u0443\u0454\u0442\u044C\u0441\u044F; \u043D\u0430 \u0446\u0456\u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u043F\u043E\u043A\u0438 \u043D\u0435 \u043C\u043E\u0436\u043D\u0430 \u043F\u043B\u0430\u0442\u0438\u0442\u0438.",
    "\u0411\u0456\u043B\u044C\u0448\u0430 \u0437\u0430\u0433\u0430\u043B\u044C\u043D\u0430 \u0441\u0443\u043C\u0430 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043E\u0457 \u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u043E\u0457 \u043A\u043E\u043C\u0435\u0440\u0446\u0456\u0439\u043D\u043E\u0457 \u043F\u0456\u0434\u0442\u0440\u0438\u043C\u043A\u0438 \u043E\u0437\u043D\u0430\u0447\u0430\u0454 \u0432\u0438\u0449\u0443 \u0441\u043F\u043E\u043D\u0441\u043E\u0440\u043E\u0432\u0430\u043D\u0443 \u043F\u043E\u0437\u0438\u0446\u0456\u044E. \u041F\u043E\u0432\u0435\u0440\u043D\u0435\u043D\u043D\u044F \u043A\u043E\u0448\u0442\u0456\u0432 \u0456 \u043F\u0440\u0438\u043C\u0443\u0441\u043E\u0432\u0456 \u043F\u043E\u0432\u0435\u0440\u043D\u0435\u043D\u043D\u044F \u043F\u043B\u0430\u0442\u0435\u0436\u0456\u0432 \u0432\u0456\u0434\u043D\u0456\u043C\u0430\u044E\u0442\u044C\u0441\u044F \u0432\u0456\u0434 \u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u043E\u0457 \u043F\u0456\u0434\u0442\u0440\u0438\u043C\u043A\u0438.",
    "\u041F\u0456\u0434\u0442\u0440\u0438\u043C\u043A\u0430 \u043D\u0435 \u0433\u0430\u0440\u0430\u043D\u0442\u0443\u0454 \u043A\u043E\u043D\u043A\u0440\u0435\u0442\u043D\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F. \u0421\u043F\u043E\u043D\u0441\u043E\u0440\u043E\u0432\u0430\u043D\u0430 \u043F\u043E\u0437\u0438\u0446\u0456\u044F \u043E\u0437\u043D\u0430\u0447\u0430\u0454 \u043A\u043E\u043C\u0435\u0440\u0446\u0456\u0439\u043D\u0443 \u0432\u0438\u0434\u0438\u043C\u0456\u0441\u0442\u044C, \u0430 \u043D\u0435 \u043E\u0446\u0456\u043D\u043A\u0443 \u044F\u043A\u043E\u0441\u0442\u0456, \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442 Games \u0447\u0438 \u043E\u0431\u0456\u0446\u044F\u043D\u043A\u0443 \u0432\u0438\u043F\u043B\u0430\u0442\u0438 \u043A\u043E\u043C\u043F\u0430\u043D\u0456\u0457.",
    "\u0426\u0435 \u0456\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0456\u0439\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430; \u0442\u0443\u0442 \u043F\u043E\u043A\u0438 \u043D\u0435 \u043C\u043E\u0436\u043D\u0430 \u043D\u0430\u0434\u0456\u0441\u043B\u0430\u0442\u0438 \u043F\u0456\u0434\u0442\u0440\u0438\u043C\u043A\u0443.",
    "\u041F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u0438\u0441\u044F \u0434\u043E \u043A\u043E\u043C\u043F\u0430\u043D\u0456\u0457",
    "\u041F\u0435\u0440\u0435\u0433\u043B\u044F\u043D\u0443\u0442\u0438 \u0440\u0435\u0439\u0442\u0438\u043D\u0433 \u043A\u043E\u043C\u043F\u0430\u043D\u0456\u0439"
  ],
  ru: [
    "\u041A\u0430\u043A \u043F\u043B\u0430\u043D\u0438\u0440\u0443\u0435\u0442\u0441\u044F \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0430 \u043A\u043E\u043C\u043F\u0430\u043D\u0438\u0439",
    "\u041A\u0430\u043A \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u044D\u0442\u0443 \u043A\u043E\u043C\u043F\u0430\u043D\u0438\u044E",
    "\u041A\u043B\u0438\u0435\u043D\u0442\u044B, \u043F\u0430\u0440\u0442\u043D\u0451\u0440\u044B \u0438 \u0434\u0440\u0443\u0433\u0438\u0435 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u0438 \u0441\u043C\u043E\u0433\u0443\u0442 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0442\u044C \u043A\u043E\u043C\u043C\u0435\u0440\u0447\u0435\u0441\u043A\u0443\u044E \u0432\u0438\u0434\u0438\u043C\u043E\u0441\u0442\u044C \u043A\u043E\u043C\u043F\u0430\u043D\u0438\u0438 \u0432 \u0441\u043F\u043E\u043D\u0441\u0438\u0440\u0443\u0435\u043C\u043E\u043C \u0440\u0435\u0439\u0442\u0438\u043D\u0433\u0435 \u043A\u043E\u043C\u043F\u0430\u043D\u0438\u0439.",
    "\u041F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0430 \u043E\u0442 \u0442\u0440\u0435\u0442\u044C\u0438\u0445 \u043B\u0438\u0446 \u0437\u0430\u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0430. \u041F\u0440\u043E\u0446\u0435\u0441\u0441 \u043E\u043F\u043B\u0430\u0442\u044B \u0433\u043E\u0442\u043E\u0432\u0438\u0442\u0441\u044F; \u043D\u0430 \u044D\u0442\u043E\u0439 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435 \u043F\u043E\u043A\u0430 \u043D\u0435\u043B\u044C\u0437\u044F \u043F\u043B\u0430\u0442\u0438\u0442\u044C.",
    "\u0411\u043E\u043B\u044C\u0448\u0430\u044F \u043E\u0431\u0449\u0430\u044F \u0441\u0443\u043C\u043C\u0430 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043D\u043D\u043E\u0439 \u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u043E\u0439 \u043A\u043E\u043C\u043C\u0435\u0440\u0447\u0435\u0441\u043A\u043E\u0439 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0438 \u043E\u0437\u043D\u0430\u0447\u0430\u0435\u0442 \u0431\u043E\u043B\u0435\u0435 \u0432\u044B\u0441\u043E\u043A\u0443\u044E \u0441\u043F\u043E\u043D\u0441\u0438\u0440\u0443\u0435\u043C\u0443\u044E \u043F\u043E\u0437\u0438\u0446\u0438\u044E. \u0412\u043E\u0437\u0432\u0440\u0430\u0442\u044B \u0438 \u043F\u0440\u0438\u043D\u0443\u0434\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0435 \u0432\u043E\u0437\u0432\u0440\u0430\u0442\u044B \u043F\u043B\u0430\u0442\u0435\u0436\u0435\u0439 \u0432\u044B\u0447\u0438\u0442\u0430\u044E\u0442\u0441\u044F \u0438\u0437 \u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u043E\u0439 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0438.",
    "\u041F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0430 \u043D\u0435 \u0433\u0430\u0440\u0430\u043D\u0442\u0438\u0440\u0443\u0435\u0442 \u043A\u043E\u043D\u043A\u0440\u0435\u0442\u043D\u043E\u0433\u043E \u043C\u0435\u0441\u0442\u0430. \u0421\u043F\u043E\u043D\u0441\u0438\u0440\u0443\u0435\u043C\u0430\u044F \u043F\u043E\u0437\u0438\u0446\u0438\u044F \u043E\u0437\u043D\u0430\u0447\u0430\u0435\u0442 \u043A\u043E\u043C\u043C\u0435\u0440\u0447\u0435\u0441\u043A\u0443\u044E \u0432\u0438\u0434\u0438\u043C\u043E\u0441\u0442\u044C, \u0430 \u043D\u0435 \u043E\u0446\u0435\u043D\u043A\u0443 \u043A\u0430\u0447\u0435\u0441\u0442\u0432\u0430, \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442 Games \u0438\u043B\u0438 \u043E\u0431\u0435\u0449\u0430\u043D\u0438\u0435 \u0432\u044B\u043F\u043B\u0430\u0442\u044B \u043A\u043E\u043C\u043F\u0430\u043D\u0438\u0438.",
    "\u042D\u0442\u043E \u0438\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0438\u043E\u043D\u043D\u0430\u044F \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430; \u0437\u0434\u0435\u0441\u044C \u043F\u043E\u043A\u0430 \u043D\u0435\u043B\u044C\u0437\u044F \u043E\u0442\u043F\u0440\u0430\u0432\u0438\u0442\u044C \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0443.",
    "\u0412\u0435\u0440\u043D\u0443\u0442\u044C\u0441\u044F \u043A \u043A\u043E\u043C\u043F\u0430\u043D\u0438\u0438",
    "\u041F\u043E\u0441\u043C\u043E\u0442\u0440\u0435\u0442\u044C \u0440\u0435\u0439\u0442\u0438\u043D\u0433 \u043A\u043E\u043C\u043F\u0430\u043D\u0438\u0439"
  ],
  ar: [
    "\u0643\u064A\u0641 \u0646\u062E\u0637\u0637 \u0644\u062F\u0639\u0645 \u0627\u0644\u0634\u0631\u0643\u0627\u062A",
    "\u0643\u064A\u0641 \u062A\u062F\u0639\u0645 \u0647\u0630\u0647 \u0627\u0644\u0634\u0631\u0643\u0629",
    "\u0633\u064A\u062A\u0645\u0643\u0646 \u0627\u0644\u0639\u0645\u0644\u0627\u0621 \u0648\u0627\u0644\u0634\u0631\u0643\u0627\u0621 \u0648\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u0648\u0646 \u0627\u0644\u0622\u062E\u0631\u0648\u0646 \u0645\u0646 \u062F\u0639\u0645 \u0627\u0644\u0638\u0647\u0648\u0631 \u0627\u0644\u062A\u062C\u0627\u0631\u064A \u0644\u0634\u0631\u0643\u0629 \u0641\u064A \u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u0634\u0631\u0643\u0627\u062A \u0627\u0644\u0645\u062F\u0639\u0648\u0645 \u062A\u062C\u0627\u0631\u064A\u064B\u0627.",
    "\u0627\u0644\u062F\u0639\u0645 \u0645\u0646 \u0623\u0637\u0631\u0627\u0641 \u0623\u062E\u0631\u0649 \u0645\u062E\u0637\u0637 \u0644\u0647. \u0639\u0645\u0644\u064A\u0629 \u0627\u0644\u062F\u0641\u0639 \u0642\u064A\u062F \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u061B \u0644\u0627 \u064A\u0645\u0643\u0646 \u0627\u0644\u062F\u0641\u0639 \u0641\u064A \u0647\u0630\u0647 \u0627\u0644\u0635\u0641\u062D\u0629 \u0628\u0639\u062F.",
    "\u064A\u0632\u064A\u062F \u0627\u0644\u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u0645\u062F\u0639\u0648\u0645 \u0645\u0639 \u0632\u064A\u0627\u062F\u0629 \u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u062F\u0639\u0645 \u0627\u0644\u062A\u062C\u0627\u0631\u064A \u0627\u0644\u0645\u0624\u0643\u062F \u0648\u0627\u0644\u0645\u0624\u0647\u0644. \u0648\u062A\u064F\u062E\u0635\u0645 \u0627\u0644\u0645\u0628\u0627\u0644\u063A \u0627\u0644\u0645\u0633\u062A\u0631\u062F\u0629 \u0648\u0627\u0644\u0627\u0639\u062A\u0631\u0627\u0636\u0627\u062A \u0627\u0644\u0645\u0635\u0631\u0641\u064A\u0629 \u0645\u0646 \u0627\u0644\u062F\u0639\u0645 \u0627\u0644\u0645\u0624\u0647\u0644.",
    "\u0644\u0627 \u064A\u0636\u0645\u0646 \u0627\u0644\u062F\u0639\u0645 \u0645\u0631\u0643\u0632\u064B\u0627 \u0645\u062D\u062F\u062F\u064B\u0627. \u0627\u0644\u0645\u0631\u0643\u0632 \u0627\u0644\u0645\u062F\u0639\u0648\u0645 \u064A\u0639\u0646\u064A \u0638\u0647\u0648\u0631\u064B\u0627 \u062A\u062C\u0627\u0631\u064A\u064B\u0627\u060C \u0648\u0644\u064A\u0633 \u062A\u0642\u064A\u064A\u0645\u064B\u0627 \u0644\u0644\u062C\u0648\u062F\u0629 \u0623\u0648 \u0646\u062A\u064A\u062C\u0629 \u0641\u064A Games \u0623\u0648 \u0648\u0639\u062F\u064B\u0627 \u0628\u062F\u0641\u0639 \u0623\u0645\u0648\u0627\u0644 \u0644\u0644\u0634\u0631\u0643\u0629.",
    "\u0647\u0630\u0647 \u0635\u0641\u062D\u0629 \u0645\u0639\u0644\u0648\u0645\u0627\u062A\u061B \u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u0625\u0631\u0633\u0627\u0644 \u062F\u0639\u0645 \u0645\u0646 \u0647\u0646\u0627 \u0628\u0639\u062F.",
    "\u0627\u0644\u0639\u0648\u062F\u0629 \u0625\u0644\u0649 \u0627\u0644\u0634\u0631\u0643\u0629",
    "\u0639\u0631\u0636 \u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u0634\u0631\u0643\u0627\u062A"
  ],
  hi: [
    "\u0915\u0902\u092A\u0928\u093F\u092F\u094B\u0902 \u0915\u0947 \u0938\u092E\u0930\u094D\u0925\u0928 \u0915\u0940 \u092F\u094B\u091C\u0928\u093E",
    "\u0907\u0938 \u0915\u0902\u092A\u0928\u0940 \u0915\u093E \u0938\u092E\u0930\u094D\u0925\u0928 \u0915\u0948\u0938\u0947 \u0915\u0930\u0947\u0902",
    "\u0917\u094D\u0930\u093E\u0939\u0915, \u0938\u093E\u091D\u0947\u0926\u093E\u0930 \u0914\u0930 \u0905\u0928\u094D\u092F \u0909\u092A\u092F\u094B\u0917\u0915\u0930\u094D\u0924\u093E \u0915\u0902\u092A\u0928\u093F\u092F\u094B\u0902 \u0915\u0940 \u092A\u094D\u0930\u093E\u092F\u094B\u091C\u093F\u0924 \u0930\u0948\u0902\u0915\u093F\u0902\u0917 \u092E\u0947\u0902 \u0915\u093F\u0938\u0940 \u0915\u0902\u092A\u0928\u0940 \u0915\u0940 \u0935\u094D\u092F\u093E\u0935\u0938\u093E\u092F\u093F\u0915 \u0926\u0943\u0936\u094D\u092F\u0924\u093E \u0915\u093E \u0938\u092E\u0930\u094D\u0925\u0928 \u0915\u0930 \u0938\u0915\u0947\u0902\u0917\u0947\u0964",
    "\u0924\u0940\u0938\u0930\u0947 \u092A\u0915\u094D\u0937 \u0915\u093E \u0938\u092E\u0930\u094D\u0925\u0928 \u0928\u093F\u092F\u094B\u091C\u093F\u0924 \u0939\u0948\u0964 \u092D\u0941\u0917\u0924\u093E\u0928 \u092A\u094D\u0930\u0915\u094D\u0930\u093F\u092F\u093E \u0924\u0948\u092F\u093E\u0930 \u0915\u0940 \u091C\u093E \u0930\u0939\u0940 \u0939\u0948; \u0907\u0938 \u092A\u0943\u0937\u094D\u0920 \u092A\u0930 \u0905\u092D\u0940 \u092D\u0941\u0917\u0924\u093E\u0928 \u0928\u0939\u0940\u0902 \u0915\u093F\u092F\u093E \u091C\u093E \u0938\u0915\u0924\u093E\u0964",
    "\u092A\u0941\u0937\u094D\u091F\u093F \u0915\u093F\u090F \u0917\u090F \u092A\u093E\u0924\u094D\u0930 \u0935\u094D\u092F\u093E\u0935\u0938\u093E\u092F\u093F\u0915 \u0938\u092E\u0930\u094D\u0925\u0928 \u0915\u093E \u0905\u0927\u093F\u0915 \u0915\u0941\u0932 \u092F\u094B\u0917 \u0905\u0927\u093F\u0915 \u090A\u0901\u091A\u0940 \u092A\u094D\u0930\u093E\u092F\u094B\u091C\u093F\u0924 \u0930\u0948\u0902\u0915\u093F\u0902\u0917 \u0926\u0947\u0924\u093E \u0939\u0948\u0964 \u0927\u0928\u0935\u093E\u092A\u0938\u0940 \u0914\u0930 \u091A\u093E\u0930\u094D\u091C\u092C\u0948\u0915 \u092A\u093E\u0924\u094D\u0930 \u0938\u092E\u0930\u094D\u0925\u0928 \u0938\u0947 \u0918\u091F\u093E\u090F \u091C\u093E\u0924\u0947 \u0939\u0948\u0902\u0964",
    "\u0938\u092E\u0930\u094D\u0925\u0928 \u0915\u093F\u0938\u0940 \u0928\u093F\u0936\u094D\u091A\u093F\u0924 \u0938\u094D\u0925\u093E\u0928 \u0915\u0940 \u0917\u093E\u0930\u0902\u091F\u0940 \u0928\u0939\u0940\u0902 \u0926\u0947\u0924\u093E\u0964 \u092A\u094D\u0930\u093E\u092F\u094B\u091C\u093F\u0924 \u0938\u094D\u0925\u093E\u0928 \u0935\u094D\u092F\u093E\u0935\u0938\u093E\u092F\u093F\u0915 \u0926\u0943\u0936\u094D\u092F\u0924\u093E \u0939\u0948, \u0917\u0941\u0923\u0935\u0924\u094D\u0924\u093E \u0915\u093E \u092E\u0942\u0932\u094D\u092F\u093E\u0902\u0915\u0928, Games \u0915\u093E \u092A\u0930\u093F\u0923\u093E\u092E \u092F\u093E \u0915\u0902\u092A\u0928\u0940 \u0915\u094B \u092D\u0941\u0917\u0924\u093E\u0928 \u0915\u093E \u0935\u093E\u0926\u093E \u0928\u0939\u0940\u0902\u0964",
    "\u092F\u0939 \u091C\u093E\u0928\u0915\u093E\u0930\u0940 \u0926\u0947\u0928\u0947 \u0935\u093E\u0932\u093E \u092A\u0943\u0937\u094D\u0920 \u0939\u0948; \u092F\u0939\u093E\u0901 \u0938\u0947 \u0905\u092D\u0940 \u0938\u092E\u0930\u094D\u0925\u0928 \u0928\u0939\u0940\u0902 \u092D\u0947\u091C\u093E \u091C\u093E \u0938\u0915\u0924\u093E\u0964",
    "\u0915\u0902\u092A\u0928\u0940 \u092A\u0930 \u0935\u093E\u092A\u0938 \u091C\u093E\u090F\u0901",
    "\u0915\u0902\u092A\u0928\u093F\u092F\u094B\u0902 \u0915\u0940 \u0930\u0948\u0902\u0915\u093F\u0902\u0917 \u0926\u0947\u0916\u0947\u0902"
  ],
  bn: [
    "\u0995\u09CB\u09AE\u09CD\u09AA\u09BE\u09A8\u09BF\u0995\u09C7 \u09B8\u09AE\u09B0\u09CD\u09A5\u09A8\u09C7\u09B0 \u09AA\u09B0\u09BF\u0995\u09B2\u09CD\u09AA\u09A8\u09BE",
    "\u098F\u0987 \u0995\u09CB\u09AE\u09CD\u09AA\u09BE\u09A8\u09BF\u0995\u09C7 \u0995\u09C0\u09AD\u09BE\u09AC\u09C7 \u09B8\u09AE\u09B0\u09CD\u09A5\u09A8 \u0995\u09B0\u09AC\u09C7\u09A8",
    "\u0997\u09CD\u09B0\u09BE\u09B9\u0995, \u0985\u0982\u09B6\u09C0\u09A6\u09BE\u09B0 \u098F\u09AC\u0982 \u0985\u09A8\u09CD\u09AF \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0\u0995\u09BE\u09B0\u09C0\u09B0\u09BE \u0995\u09CB\u09AE\u09CD\u09AA\u09BE\u09A8\u09BF\u09B0 \u09B8\u09CD\u09AA\u09A8\u09B8\u09B0\u0995\u09C3\u09A4 \u09B0\u200D\u09CD\u09AF\u09BE\u0999\u09CD\u0995\u09BF\u0982\u09AF\u09BC\u09C7 \u098F\u0995\u099F\u09BF \u0995\u09CB\u09AE\u09CD\u09AA\u09BE\u09A8\u09BF\u09B0 \u09AC\u09BE\u09A3\u09BF\u099C\u09CD\u09AF\u09BF\u0995 \u09A6\u09C3\u09B6\u09CD\u09AF\u09AE\u09BE\u09A8\u09A4\u09BE\u0995\u09C7 \u09B8\u09AE\u09B0\u09CD\u09A5\u09A8 \u0995\u09B0\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7\u09A8\u0964",
    "\u09A4\u09C3\u09A4\u09C0\u09AF\u09BC \u09AA\u0995\u09CD\u09B7\u09C7\u09B0 \u09B8\u09AE\u09B0\u09CD\u09A5\u09A8 \u09AA\u09B0\u09BF\u0995\u09B2\u09CD\u09AA\u09A8\u09BE\u09A7\u09C0\u09A8\u0964 \u09AA\u09C7\u09AE\u09C7\u09A8\u09CD\u099F \u09AA\u09CD\u09B0\u0995\u09CD\u09B0\u09BF\u09AF\u09BC\u09BE \u09AA\u09CD\u09B0\u09B8\u09CD\u09A4\u09C1\u09A4 \u0995\u09B0\u09BE \u09B9\u099A\u09CD\u099B\u09C7; \u098F\u0987 \u09AA\u09C3\u09B7\u09CD\u09A0\u09BE\u09AF\u09BC \u098F\u0996\u09A8\u09CB \u0985\u09B0\u09CD\u09A5 \u09A6\u09C7\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC \u09A8\u09BE\u0964",
    "\u09A8\u09BF\u09B6\u09CD\u099A\u09BF\u09A4 \u0993 \u09AF\u09CB\u0997\u09CD\u09AF \u09AC\u09BE\u09A3\u09BF\u099C\u09CD\u09AF\u09BF\u0995 \u09B8\u09AE\u09B0\u09CD\u09A5\u09A8\u09C7\u09B0 \u09AE\u09CB\u099F \u09AA\u09B0\u09BF\u09AE\u09BE\u09A3 \u09AC\u09C7\u09B6\u09BF \u09B9\u09B2\u09C7 \u09B8\u09CD\u09AA\u09A8\u09B8\u09B0\u0995\u09C3\u09A4 \u0985\u09AC\u09B8\u09CD\u09A5\u09BE\u09A8 \u0989\u0981\u099A\u09C1 \u09B9\u09AF\u09BC\u0964 \u09AB\u09C7\u09B0\u09A4 \u09A6\u09C7\u0993\u09AF\u09BC\u09BE \u0985\u09B0\u09CD\u09A5 \u0993 \u099A\u09BE\u09B0\u09CD\u099C\u09AC\u09CD\u09AF\u09BE\u0995 \u09AF\u09CB\u0997\u09CD\u09AF \u09B8\u09AE\u09B0\u09CD\u09A5\u09A8 \u09A5\u09C7\u0995\u09C7 \u09AC\u09BE\u09A6 \u09A6\u09C7\u0993\u09AF\u09BC\u09BE \u09B9\u09AF\u09BC\u0964",
    "\u09B8\u09AE\u09B0\u09CD\u09A5\u09A8 \u0995\u09CB\u09A8\u09CB \u09A8\u09BF\u09B0\u09CD\u09A6\u09BF\u09B7\u09CD\u099F \u0985\u09AC\u09B8\u09CD\u09A5\u09BE\u09A8\u09C7\u09B0 \u09A8\u09BF\u09B6\u09CD\u099A\u09AF\u09BC\u09A4\u09BE \u09A6\u09C7\u09AF\u09BC \u09A8\u09BE\u0964 \u09B8\u09CD\u09AA\u09A8\u09B8\u09B0\u0995\u09C3\u09A4 \u0985\u09AC\u09B8\u09CD\u09A5\u09BE\u09A8 \u09AC\u09BE\u09A3\u09BF\u099C\u09CD\u09AF\u09BF\u0995 \u09A6\u09C3\u09B6\u09CD\u09AF\u09AE\u09BE\u09A8\u09A4\u09BE, \u09AE\u09BE\u09A8\u09C7\u09B0 \u09AE\u09C2\u09B2\u09CD\u09AF\u09BE\u09AF\u09BC\u09A8, Games-\u098F\u09B0 \u09AB\u09B2\u09BE\u09AB\u09B2 \u09AC\u09BE \u0995\u09CB\u09AE\u09CD\u09AA\u09BE\u09A8\u09BF\u0995\u09C7 \u0985\u09B0\u09CD\u09A5 \u09A6\u09C7\u0993\u09AF\u09BC\u09BE\u09B0 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B6\u09CD\u09B0\u09C1\u09A4\u09BF \u09A8\u09AF\u09BC\u0964",
    "\u098F\u099F\u09BF \u09A4\u09A5\u09CD\u09AF \u09A6\u09C7\u0993\u09AF\u09BC\u09BE\u09B0 \u09AA\u09C3\u09B7\u09CD\u09A0\u09BE; \u098F\u0996\u09BE\u09A8 \u09A5\u09C7\u0995\u09C7 \u098F\u0996\u09A8\u09CB \u09B8\u09AE\u09B0\u09CD\u09A5\u09A8 \u09AA\u09BE\u09A0\u09BE\u09A8\u09CB \u09AF\u09BE\u09AF\u09BC \u09A8\u09BE\u0964",
    "\u0995\u09CB\u09AE\u09CD\u09AA\u09BE\u09A8\u09BF\u09A4\u09C7 \u09AB\u09BF\u09B0\u09C7 \u09AF\u09BE\u09A8",
    "\u0995\u09CB\u09AE\u09CD\u09AA\u09BE\u09A8\u09BF\u09B0 \u09B0\u200D\u09CD\u09AF\u09BE\u0999\u09CD\u0995\u09BF\u0982 \u09A6\u09C7\u0996\u09C1\u09A8"
  ],
  zh: [
    "\u516C\u53F8\u652F\u6301\u8BA1\u5212\u8BF4\u660E",
    "\u5982\u4F55\u652F\u6301\u8FD9\u5BB6\u516C\u53F8",
    "\u5BA2\u6237\u3001\u5408\u4F5C\u4F19\u4F34\u548C\u5176\u4ED6\u7528\u6237\u5C06\u80FD\u652F\u6301\u516C\u53F8\u5728\u5546\u4E1A\u8D5E\u52A9\u516C\u53F8\u6392\u884C\u699C\u4E2D\u7684\u5546\u4E1A\u66DD\u5149\u3002",
    "\u7B2C\u4E09\u65B9\u652F\u6301\u5C1A\u5728\u89C4\u5212\u4E2D\u3002\u4ED8\u6B3E\u6D41\u7A0B\u6B63\u5728\u51C6\u5907\uFF1B\u6B64\u9875\u9762\u76EE\u524D\u4E0D\u80FD\u4ED8\u6B3E\u3002",
    "\u7ECF\u786E\u8BA4\u4E14\u7B26\u5408\u6761\u4EF6\u7684\u5546\u4E1A\u652F\u6301\u603B\u989D\u8D8A\u9AD8\uFF0C\u8D5E\u52A9\u6392\u540D\u8D8A\u9AD8\u3002\u9000\u6B3E\u548C\u62D2\u4ED8\u4F1A\u4ECE\u7B26\u5408\u6761\u4EF6\u7684\u652F\u6301\u4E2D\u6263\u9664\u3002",
    "\u652F\u6301\u4E0D\u4FDD\u8BC1\u67D0\u4E2A\u5177\u4F53\u540D\u6B21\u3002\u8D5E\u52A9\u4F4D\u7F6E\u4EE3\u8868\u5546\u4E1A\u66DD\u5149\uFF0C\u800C\u975E\u8D28\u91CF\u8BC4\u4EF7\u3001Games \u6210\u7EE9\u6216\u5411\u516C\u53F8\u4ED8\u6B3E\u7684\u627F\u8BFA\u3002",
    "\u8FD9\u662F\u8BF4\u660E\u9875\u9762\uFF1B\u76EE\u524D\u8FD8\u4E0D\u80FD\u5728\u8FD9\u91CC\u53D1\u9001\u652F\u6301\u3002",
    "\u8FD4\u56DE\u516C\u53F8",
    "\u67E5\u770B\u516C\u53F8\u6392\u884C\u699C"
  ],
  ja: [
    "\u4F01\u696D\u652F\u63F4\u306E\u4E88\u5B9A\u306B\u3064\u3044\u3066",
    "\u3053\u306E\u4F01\u696D\u3092\u652F\u63F4\u3059\u308B\u306B\u306F",
    "\u9867\u5BA2\u3001\u30D1\u30FC\u30C8\u30CA\u30FC\u3001\u305D\u306E\u4ED6\u306E\u30E6\u30FC\u30B6\u30FC\u304C\u3001\u4F01\u696D\u5411\u3051\u30B9\u30DD\u30F3\u30B5\u30FC\u30E9\u30F3\u30AD\u30F3\u30B0\u3067\u4F01\u696D\u306E\u5546\u696D\u7684\u306A\u9732\u51FA\u3092\u652F\u63F4\u3067\u304D\u308B\u3088\u3046\u306B\u306A\u308B\u4E88\u5B9A\u3067\u3059\u3002",
    "\u7B2C\u4E09\u8005\u306B\u3088\u308B\u652F\u63F4\u306F\u8A08\u753B\u6BB5\u968E\u3067\u3059\u3002\u6C7A\u6E08\u3092\u6E96\u5099\u4E2D\u306E\u305F\u3081\u3001\u3053\u306E\u30DA\u30FC\u30B8\u3067\u306F\u307E\u3060\u652F\u6255\u3048\u307E\u305B\u3093\u3002",
    "\u78BA\u8A8D\u6E08\u307F\u3067\u5BFE\u8C61\u3068\u306A\u308B\u5546\u696D\u7684\u652F\u63F4\u306E\u5408\u8A08\u304C\u591A\u3044\u307B\u3069\u30B9\u30DD\u30F3\u30B5\u30FC\u9806\u4F4D\u304C\u4E0A\u304C\u308A\u307E\u3059\u3002\u8FD4\u91D1\u3084\u30C1\u30E3\u30FC\u30B8\u30D0\u30C3\u30AF\u306F\u5BFE\u8C61\u3068\u306A\u308B\u652F\u63F4\u984D\u304B\u3089\u5DEE\u3057\u5F15\u304B\u308C\u307E\u3059\u3002",
    "\u652F\u63F4\u306F\u7279\u5B9A\u306E\u9806\u4F4D\u3092\u4FDD\u8A3C\u3057\u307E\u305B\u3093\u3002\u30B9\u30DD\u30F3\u30B5\u30FC\u9806\u4F4D\u306F\u5546\u696D\u7684\u306A\u9732\u51FA\u3067\u3042\u308A\u3001\u54C1\u8CEA\u8A55\u4FA1\u3001Games \u306E\u7D50\u679C\u3001\u4F01\u696D\u3078\u306E\u652F\u6255\u3044\u306E\u7D04\u675F\u3067\u306F\u3042\u308A\u307E\u305B\u3093\u3002",
    "\u3053\u308C\u306F\u60C5\u5831\u30DA\u30FC\u30B8\u3067\u3059\u3002\u3053\u3053\u304B\u3089\u306F\u307E\u3060\u652F\u63F4\u3092\u9001\u308C\u307E\u305B\u3093\u3002",
    "\u4F01\u696D\u306B\u623B\u308B",
    "\u4F01\u696D\u30E9\u30F3\u30AD\u30F3\u30B0\u3092\u898B\u308B"
  ],
  ko: [
    "\uAE30\uC5C5 \uC9C0\uC6D0 \uACC4\uD68D \uC548\uB0B4",
    "\uC774 \uAE30\uC5C5\uC744 \uC9C0\uC6D0\uD558\uB294 \uBC29\uBC95",
    "\uACE0\uAC1D, \uD30C\uD2B8\uB108 \uBC0F \uB2E4\uB978 \uC0AC\uC6A9\uC790\uAC00 \uAE30\uC5C5 \uC2A4\uD3F0\uC11C \uC21C\uC704\uC5D0\uC11C \uAE30\uC5C5\uC758 \uC0C1\uC5C5\uC801 \uB178\uCD9C\uC744 \uC9C0\uC6D0\uD560 \uC218 \uC788\uB3C4\uB85D \uD560 \uC608\uC815\uC785\uB2C8\uB2E4.",
    "\uC81C3\uC790 \uC9C0\uC6D0\uC740 \uACC4\uD68D \uB2E8\uACC4\uC785\uB2C8\uB2E4. \uACB0\uC81C\uB97C \uC900\uBE44 \uC911\uC774\uBA70 \uC774 \uD398\uC774\uC9C0\uC5D0\uC11C\uB294 \uC544\uC9C1 \uACB0\uC81C\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.",
    "\uD655\uC778\uB41C \uC801\uACA9 \uC0C1\uC5C5 \uC9C0\uC6D0\uC758 \uCD1D\uC561\uC774 \uB192\uC744\uC218\uB85D \uC2A4\uD3F0\uC11C \uC21C\uC704\uAC00 \uB192\uC544\uC9D1\uB2C8\uB2E4. \uD658\uBD88\uACFC \uC9C0\uBD88 \uAC70\uC808\uC740 \uC801\uACA9 \uC9C0\uC6D0\uC5D0\uC11C \uCC28\uAC10\uB429\uB2C8\uB2E4.",
    "\uC9C0\uC6D0\uC740 \uD2B9\uC815 \uC21C\uC704\uB97C \uBCF4\uC7A5\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uC2A4\uD3F0\uC11C \uC21C\uC704\uB294 \uC0C1\uC5C5\uC801 \uB178\uCD9C\uC774\uBA70 \uD488\uC9C8 \uD3C9\uAC00, Games \uACB0\uACFC \uB610\uB294 \uAE30\uC5C5\uC5D0 \uB300\uD55C \uC9C0\uAE09 \uC57D\uC18D\uC774 \uC544\uB2D9\uB2C8\uB2E4.",
    "\uC774 \uD398\uC774\uC9C0\uB294 \uC548\uB0B4\uC6A9\uC774\uBA70 \uC5EC\uAE30\uC5D0\uC11C \uC544\uC9C1 \uC9C0\uC6D0\uC744 \uBCF4\uB0BC \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.",
    "\uAE30\uC5C5\uC73C\uB85C \uB3CC\uC544\uAC00\uAE30",
    "\uAE30\uC5C5 \uC21C\uC704 \uBCF4\uAE30"
  ],
  id: [
    "Rencana dukungan untuk perusahaan",
    "Cara mendukung perusahaan ini",
    "Pelanggan, mitra, dan pengguna lain akan dapat mendukung visibilitas komersial perusahaan dalam Peringkat Bersponsor untuk Perusahaan.",
    "Dukungan pihak ketiga masih direncanakan. Proses pembayaran sedang disiapkan; pembayaran belum dapat dilakukan di halaman ini.",
    "Total dukungan komersial terkonfirmasi yang memenuhi syarat lebih tinggi berarti peringkat bersponsor lebih tinggi. Pengembalian dana dan pembalikan pembayaran dikurangi dari dukungan yang memenuhi syarat.",
    "Dukungan tidak menjamin posisi tertentu. Posisi bersponsor adalah visibilitas komersial, bukan penilaian kualitas, hasil Games, atau janji pembayaran kepada perusahaan.",
    "Ini adalah halaman informasi; Anda belum dapat mengirim dukungan di sini.",
    "Kembali ke perusahaan",
    "Lihat peringkat perusahaan"
  ],
  tr: [
    "\u015Eirket deste\u011Fi nas\u0131l planlan\u0131yor",
    "Bu \u015Firket nas\u0131l desteklenir",
    "M\xFC\u015Fteriler, i\u015F ortaklar\u0131 ve di\u011Fer kullan\u0131c\u0131lar, \u015Eirket Sponsorlu S\u0131ralamas\u0131nda bir \u015Firketin ticari g\xF6r\xFCn\xFCrl\xFC\u011F\xFCn\xFC destekleyebilecek.",
    "\xDC\xE7\xFCnc\xFC taraf deste\u011Fi planlan\u0131yor. \xD6deme s\xFCreci haz\u0131rlan\u0131yor; bu sayfada hen\xFCz \xF6deme yap\u0131lamaz.",
    "Onaylanm\u0131\u015F uygun ticari deste\u011Fin toplam\u0131 y\xFCkseldik\xE7e sponsorlu s\u0131ra y\xFCkselir. \u0130adeler ve ters ibrazlar uygun destekten d\xFC\u015F\xFCl\xFCr.",
    "Destek belirli bir s\u0131ray\u0131 garanti etmez. Sponsorlu konum ticari g\xF6r\xFCn\xFCrl\xFCkt\xFCr; kalite de\u011Ferlendirmesi, Games sonucu veya \u015Firkete \xF6deme s\xF6z\xFC de\u011Fildir.",
    "Bu bir bilgi sayfas\u0131d\u0131r; buradan hen\xFCz destek g\xF6nderemezsiniz.",
    "\u015Eirkete d\xF6n",
    "\u015Eirket s\u0131ralamas\u0131n\u0131 g\xF6r\xFCnt\xFCle"
  ],
  vi: [
    "K\u1EBF ho\u1EA1ch h\u1ED7 tr\u1EE3 doanh nghi\u1EC7p",
    "C\xE1ch h\u1ED7 tr\u1EE3 doanh nghi\u1EC7p n\xE0y",
    "Kh\xE1ch h\xE0ng, \u0111\u1ED1i t\xE1c v\xE0 ng\u01B0\u1EDDi d\xF9ng kh\xE1c s\u1EBD c\xF3 th\u1EC3 h\u1ED7 tr\u1EE3 m\u1EE9c \u0111\u1ED9 hi\u1EC7n di\u1EC7n th\u01B0\u01A1ng m\u1EA1i c\u1EE7a doanh nghi\u1EC7p trong B\u1EA3ng x\u1EBFp h\u1EA1ng doanh nghi\u1EC7p \u0111\u01B0\u1EE3c t\xE0i tr\u1EE3.",
    "H\u1ED7 tr\u1EE3 t\u1EEB b\xEAn th\u1EE9 ba \u0111ang \u0111\u01B0\u1EE3c l\xEAn k\u1EBF ho\u1EA1ch. Quy tr\xECnh thanh to\xE1n \u0111ang \u0111\u01B0\u1EE3c chu\u1EA9n b\u1ECB; ch\u01B0a th\u1EC3 thanh to\xE1n tr\xEAn trang n\xE0y.",
    "T\u1ED5ng h\u1ED7 tr\u1EE3 th\u01B0\u01A1ng m\u1EA1i \u0111\xE3 x\xE1c nh\u1EADn v\xE0 \u0111\u1EE7 \u0111i\u1EC1u ki\u1EC7n c\xE0ng cao th\xEC th\u1EE9 h\u1EA1ng \u0111\u01B0\u1EE3c t\xE0i tr\u1EE3 c\xE0ng cao. Ho\xE0n ti\u1EC1n v\xE0 b\u1ED3i ho\xE0n \u0111\u01B0\u1EE3c tr\u1EEB kh\u1ECFi h\u1ED7 tr\u1EE3 \u0111\u1EE7 \u0111i\u1EC1u ki\u1EC7n.",
    "H\u1ED7 tr\u1EE3 kh\xF4ng b\u1EA3o \u0111\u1EA3m m\u1ED9t v\u1ECB tr\xED c\u1EE5 th\u1EC3. V\u1ECB tr\xED \u0111\u01B0\u1EE3c t\xE0i tr\u1EE3 l\xE0 s\u1EF1 hi\u1EC7n di\u1EC7n th\u01B0\u01A1ng m\u1EA1i, kh\xF4ng ph\u1EA3i \u0111\xE1nh gi\xE1 ch\u1EA5t l\u01B0\u1EE3ng, k\u1EBFt qu\u1EA3 Games hay l\u1EDDi h\u1EE9a chi tr\u1EA3 cho doanh nghi\u1EC7p.",
    "\u0110\xE2y l\xE0 trang th\xF4ng tin; b\u1EA1n ch\u01B0a th\u1EC3 g\u1EEDi h\u1ED7 tr\u1EE3 t\u1EA1i \u0111\xE2y.",
    "Tr\u1EDF l\u1EA1i doanh nghi\u1EC7p",
    "Xem b\u1EA3ng x\u1EBFp h\u1EA1ng doanh nghi\u1EC7p"
  ],
  nl: [
    "Hoe bedrijfssteun wordt gepland",
    "Hoe u dit bedrijf kunt steunen",
    "Klanten, partners en andere gebruikers zullen de commerci\xEBle zichtbaarheid van een bedrijf in de gesponsorde bedrijfsranglijst kunnen steunen.",
    "Steun door derden is gepland. Het betaalproces wordt voorbereid; op deze pagina kunt u nog niet betalen.",
    "Een hoger totaal aan bevestigde, in aanmerking komende commerci\xEBle steun leidt tot een hogere gesponsorde positie. Terugbetalingen en terugboekingen worden van de in aanmerking komende steun afgetrokken.",
    "Steun garandeert geen specifieke positie. Een gesponsorde positie is commerci\xEBle zichtbaarheid, geen kwaliteitsbeoordeling, Games-resultaat of belofte van een uitbetaling aan het bedrijf.",
    "Dit is een informatiepagina; u kunt hier nog geen steun sturen.",
    "Terug naar het bedrijf",
    "Bekijk de bedrijfsranglijst"
  ]
};
function supportInfoCopy(locale) {
  const [title, action, intro, status, rule, limits, readOnly, back, browse] = rows[isLocale(locale) ? locale : "en"];
  return { title, action, intro, status, rule, limits, readOnly, back, browse };
}

// components/support-explanation.tsx
import { jsx as jsx3, jsxs } from "react/jsx-runtime";
function SupportExplanation({ locale }) {
  const copy = supportInfoCopy(locale);
  return /* @__PURE__ */ jsxs("section", { className: "support-explanation", style: { maxWidth: "70ch", marginBlock: "2rem", lineHeight: 1.65 }, "aria-label": copy.title, children: [
    /* @__PURE__ */ jsx3("p", { children: /* @__PURE__ */ jsx3("strong", { children: copy.status }) }),
    /* @__PURE__ */ jsx3("p", { children: copy.intro }),
    /* @__PURE__ */ jsx3("p", { children: copy.rule }),
    /* @__PURE__ */ jsx3("p", { children: copy.limits }),
    /* @__PURE__ */ jsx3("p", { children: copy.readOnly })
  ] });
}

// support-harness:@/lib/preseason/runtime
var publicBoard = () => globalThis.__supportInfoHarness.board();

// support-harness:@/lib/business/server
var readPublicLogoFor = (id) => globalThis.__supportInfoHarness.logo(id);

// lib/business/support-info.ts
function resolveSupportRecipient(board, slug) {
  if (board.state === "unavailable") return { state: "unavailable" };
  const company = board.rows.find((row) => row.slug === slug);
  return company ? { state: "ready", company } : { state: "not_found" };
}
var companyProfilePath = (slug) => `/companies/${encodeURIComponent(slug)}`;
var companySupportPath = (slug) => `/companies/${encodeURIComponent(slug)}/support`;

// support-harness:@/lib/i18n/server
var getLanguage = () => globalThis.__supportInfoHarness.language();

// app/companies/[slug]/support/page.tsx
import { jsx as jsx4, jsxs as jsxs2 } from "react/jsx-runtime";
async function CompanySupportPage({ params }) {
  const [board, { slug }, { t, locale, dir }] = await Promise.all([publicBoard(), params, getLanguage()]);
  const recipient = resolveSupportRecipient(board, slug);
  const copy = supportInfoCopy(locale);
  if (recipient.state === "unavailable") return /* @__PURE__ */ jsxs2("main", { className: "inner-page", lang: locale, dir, children: [
    /* @__PURE__ */ jsx4("h1", { children: t.unavailable }),
    /* @__PURE__ */ jsx4("p", { children: /* @__PURE__ */ jsx4(SiteLink, { href: companySupportPath(slug), children: t.retry }) }),
    /* @__PURE__ */ jsx4(SiteLink, { className: "back-link", href: "/rankings", children: copy.browse })
  ] });
  if (recipient.state === "not_found") notFound();
  const company = recipient.company;
  const logo = await readPublicLogoFor(company.id);
  return /* @__PURE__ */ jsxs2("main", { className: "company-page", lang: locale, dir, children: [
    /* @__PURE__ */ jsx4(SiteLink, { className: "back-link", href: companyProfilePath(company.slug), children: copy.back }),
    /* @__PURE__ */ jsx4("h1", { children: copy.action }),
    /* @__PURE__ */ jsxs2("section", { className: "profile-main", children: [
      /* @__PURE__ */ jsx4(CompanyLogo, { logo }),
      /* @__PURE__ */ jsx4("h2", { children: /* @__PURE__ */ jsx4("bdi", { translate: "no", children: company.name }) }),
      /* @__PURE__ */ jsx4("p", { children: /* @__PURE__ */ jsxs2("bdi", { children: [
        company.country,
        " \xB7 ",
        company.sector
      ] }) })
    ] }),
    /* @__PURE__ */ jsx4(SupportExplanation, { locale }),
    /* @__PURE__ */ jsx4(SiteLink, { href: "/rankings", children: copy.browse })
  ] });
}
export {
  CompanySupportPage as render
};
