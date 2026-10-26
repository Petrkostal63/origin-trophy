import type { LegalTranslation } from "./types.ts";

export const fr:LegalTranslation={
notice:"Ceci est une traduction fournie pour information. Seules les versions tchèque et anglaise font foi ; en cas de divergence, la version tchèque prévaut.",
termsNotice:"Ceci est une traduction fournie pour information. Seule la version anglaise fait foi, et c'est elle qui est acceptée lors de l'envoi d'une candidature.",
original:"Lire la version qui fait foi",
privacy:String.raw`
# Politique de confidentialité

En vigueur à partir du 26 octobre 2026. Ceci est une traduction ; la version tchèque prévaut.

## 1. Responsable du traitement

1.1. Le responsable du traitement est **Petr Košťál**, entrepreneur individuel enregistré selon la loi tchèque sur les activités commerciales, numéro d'identification (IČO) **09724184**, établissement **Kněžská 28, 580 01 Šlapanov, République tchèque** (« nous »). Contact pour les questions de données personnelles : **office@origintrophy.com**.

1.2. Nous n'avons pas désigné de délégué à la protection des données, car nous n'y sommes pas tenus.

1.3. Cette politique explique quelles données nous traitons à votre sujet, pourquoi, sur quelle base juridique, à qui nous les communiquons et quels sont vos droits. Nous appliquons le règlement (UE) 2016/679 (RGPD) et la loi tchèque n° 110/2019 Rec. sur le traitement des données personnelles.

## 2. Quelles données nous traitons et pourquoi

| Finalité | Données | Base juridique | Conservation |
|---|---|---|---|
| Compte et connexion, vérification de l'e-mail, sécurité | e-mail, empreinte du mot de passe, données de vérification, journaux de sécurité (par exemple connexions échouées) | exécution du contrat ; intérêt légitime (sécurité) | pendant la vie du compte et 30 jours après sa fermeture ; journaux de sécurité 12 mois au maximum |
| Candidature d'entreprise et vérification | nom et informations de l'entreprise, pays, secteur, site officiel, nom et fonction du représentant, vérification du domaine ou de l'e-mail professionnel, logo approuvé, version des conditions acceptées | exécution du contrat (mesures précontractuelles) ; intérêt légitime (vérification de l'authenticité, prévention des abus) | pendant l'inscription et 3 ans après sa fin |
| Paiements | montant, date, statut du paiement, identifiants Stripe, palier de prix, remboursements et litiges, données de facturation ; **nous ne stockons pas les numéros de carte, Stripe les traite** | exécution du contrat ; obligation légale (comptabilité, fiscalité) | pièces fiscales et comptables 10 ans |
| Classement et piste d'audit | soutien, recalculs du classement, décisions de l'opérateur | intérêt légitime (transparence, prévention de la fraude) ; obligation légale | 10 ans après le paiement concerné |
| Assistance et remboursements | contenu du message, e-mail, détails de la demande | exécution du contrat ; intérêt légitime | 3 ans après la résolution |
| E-mails de service (vérification, paiements, sécurité, état de la candidature) | e-mail, contenu du message, statut de remise | exécution du contrat ; intérêt légitime | avec le compte ; journaux de remise 12 mois au maximum |
| Avis de classement aux membres de l'entreprise (dépassée, top trois, première place) | e-mail, nom de l'entreprise, position, statut de remise | exécution du contrat (information sur le service payé) ; désactivable dans les paramètres du compte | avec le compte ; données de remise 12 mois au plus |
| Avis au domaine de l'entreprise après approbation automatique | nom de l'entreprise, domaine, date | intérêt légitime (prévention de l'usurpation) | avec le dossier de candidature |
| Inscriptions des particuliers au classement | nom public (souvent un pseudonyme), pays, domaine, confirmation d’avoir 18 ans et d’agir pour soi, photo facultative avec confirmation du droit de l’utiliser et ses données techniques (type, taille, somme de contrôle), vos envois et les décisions de modération avec leurs motifs | exécution du contrat ; intérêt légitime (modération, prévention de l’usurpation d’identité) | avec le compte ; la photo jusqu’à son remplacement ou la clôture du compte ; envois et décisions de modération dans la piste d’audit 10 ans à compter de la décision |
| Liste d'attente | e-mail, si vous êtes une entreprise ou un particulier, nom d'entreprise facultatif, langue, date et texte du consentement | **consentement** | jusqu'au retrait du consentement, au maximum 3 ans après qu'il a été donné ; une trace de la désinscription aussi longtemps que nécessaire pour la prouver |
| E-mails marketing (actualités) | e-mail, préférences, date et texte du consentement, statut de remise | **consentement distinct** | jusqu'au retrait du consentement |
| Pays du visiteur affiché sur la page d'accueil | Cloudflare déduit le pays de l'adresse IP et il sert uniquement à construire la réponse ; **nous ne le stockons pas** | intérêt légitime | non conservé |
| Fonctionnement et sécurité du site | adresse IP, données de l'appareil et du navigateur, journaux techniques | intérêt légitime | 30 jours au maximum |

2.2. Le consentement marketing est **distinct** du compte et des messages de service et n'est pas une condition d'utilisation du service. Les messages de service, de sécurité et de paiement sont nécessaires au fonctionnement et ne sont pas désactivés par la désinscription du marketing.

2.3. Les informations de l'entreprise, ou le nom public d'un particulier, sont affichés publiquement selon les règles du tableau (nom, logo approuvé, pays, secteur, position sponsorisée et soutien). Les données de connexion et de paiement ne sont jamais affichées publiquement. Pour les particuliers, l'identité réelle n'est jamais affichée, seulement le nom public choisi. Pour un particulier, la photo approuvée est aussi affichée s’il en a ajouté une ; une personne vérifie chaque nom et chaque photo avant affichage.

2.4. Merci de ne pas saisir dans les formulaires de catégories particulières de données (par exemple de santé) ni de données inutiles.

## 3. Qui reçoit les données

Nous ne partageons les données qu'avec les prestataires nécessaires au fonctionnement, dans le cadre d'accords de traitement des données.

| Destinataire | Rôle | Finalité |
|---|---|---|
| **Cloudflare, Inc.** | sous-traitant | hébergement de l'application et de la base de données (base de données sous juridiction de l'UE), protection et diffusion du site, DNS, déduction du pays à partir de l'adresse IP, évaluation assistée par IA des candidatures d'entreprises (Workers AI : informations de l'entreprise et texte du site, pas l'e-mail du demandeur) |
| **Resend, Inc.** | sous-traitant | envoi des e-mails de service et de liste d'attente |
| **Stripe** (Stripe Payments Europe, Ltd.) | sous-traitant, et responsable indépendant pour ses propres obligations (prévention de la fraude, réglementation) | traitement des paiements, remboursements, litiges |
| **Google Ireland Ltd.** (Google Workspace) | sous-traitant | boîte mail opérationnelle et correspondance d'assistance |
| Comptable et conseiller fiscal | sous-traitant ou responsable indépendant | comptabilité et fiscalité |
| Autorités publiques | destinataire | lorsque la loi l'exige |

Nous ne vendons pas de données personnelles.

3.2. **Transferts hors de l'UE/EEE :** certains prestataires (Cloudflare, Resend, Stripe, Google) peuvent traiter des données aux États-Unis. Nous nous appuyons sur la décision d'adéquation de la Commission européenne (EU-US Data Privacy Framework) pour les prestataires certifiés, et sinon sur les clauses contractuelles types.

## 4. Conservation

4.1. Nous ne conservons les données que pendant les durées du tableau ci-dessus. Ensuite, nous les supprimons ou les anonymisons.

4.2. **La fermeture d'un compte ne supprime pas les pièces que nous devons conserver en vertu de la loi ou pour la défense de droits en justice**, par exemple les pièces comptables et fiscales, les traces des paiements, remboursements et litiges, ou la piste d'audit du classement. Ces données sont conservées sous forme restreinte, pour cette seule finalité.

4.3. Nous conservons les consentements et leur retrait aussi longtemps que nécessaire pour prouver que vous avez donné ou retiré votre consentement.

## 5. Vos droits

Vous avez le droit d'**accès** à vos données, de **rectification**, d'**effacement** (sauf les données que nous devons conserver), de **limitation** du traitement, de **portabilité** des données fournies dans le cadre d'un contrat ou d'un consentement, d'**opposition** au traitement fondé sur l'intérêt légitime et à la prospection, et de **retirer votre consentement** à tout moment (le retrait n'affecte pas le traitement antérieur). Adressez vos demandes à **office@origintrophy.com**. Nous répondons normalement dans un délai d'un mois et pouvons vous demander de confirmer votre identité.

5.2. Vous pouvez vous désinscrire des e-mails marketing et de la liste d'attente via le lien présent dans chaque message. La désinscription est gratuite et n'affecte pas les messages de service.

5.3. Vous avez le droit d'**introduire une réclamation auprès d'une autorité de contrôle** : en République tchèque, l'Office pour la protection des données personnelles (Úřad pro ochranu osobních údajů), Pplk. Sochora 27, 170 00 Prague 7, www.uoou.gov.cz, ou l'autorité de votre lieu de résidence.

5.4. Nous ne prenons pas de décisions fondées exclusivement sur un traitement automatisé produisant des effets juridiques ou similaires significatifs. Le classement est calculé selon la règle publiée à partir des paiements confirmés, et non d'une évaluation de votre personne. Les candidatures peuvent être approuvées automatiquement lorsque tous les contrôles sont clairement réussis ; un refus est toujours décidé par une personne, et vous pouvez demander à office@origintrophy.com qu'une personne réexamine toute décision automatique.

## 6. Sécurité

Nous protégeons les données par des mesures techniques et organisationnelles : transport chiffré, empreintes de mots de passe au lieu des mots de passe, accès opérateur restreint, messages vérifiés des prestataires de paiement et d'e-mail, journaux d'audit et clés secrètes tenues à l'écart du code. Nous vous informerons d'une violation de sécurité qui vous expose à un risque, comme l'exige la loi.

## 7. Cookies

Nous n'utilisons que des cookies essentiels : connexion (ot_session), protection des formulaires (ot_csrf) et mémorisation de la langue choisie (ot-language) et du fait que vous êtes une entreprise ou un particulier (ot-world). Votre navigateur conserve aussi, dans le stockage local, si vous avez activé les sons de l'interface. Nous n'utilisons aucun cookie d'analyse ou de publicité. Si nous en introduisons un jour, nous vous demanderons d'abord votre consentement.

## 8. Âge

Le service s'adresse aux entreprises et aux adultes. Seule une personne de plus de 18 ans peut créer un compte personnel, et nous ne traitons pas sciemment de données de personnes plus jeunes.

## 9. Modifications

Nous vous informerons à l'avance d'une modification importante sur le site ou par e-mail. La version en vigueur est toujours publiée ici avec sa date d'effet.
`,
policies:{
commercial:String.raw`
# Mention commerciale

En vigueur à partir du 26 octobre 2026. La version tchèque prévaut ; ceci est une traduction.

## Ce qu'est le tableau sponsorisé

Le tableau des entreprises d'Origin Trophy est une **visibilité commerciale payée**. L'ordre est fixé par le soutien promotionnel éligible confirmé total qu'une entreprise a payé. Plus de soutien signifie une position sponsorisée plus haute.

## Ce qu'une position ne signifie pas

- Ce n'est pas une évaluation de la qualité, de la solvabilité, de la fiabilité ou du succès d'une entreprise.
- Ce n'est ni une recommandation indépendante ni un résultat de compétition.
- Les futurs résultats des Origin Games et le trophée annuel ne s'achètent pas. Seule la performance les décide.

## Comment l'ordre est calculé

- Seul le soutien confirmé compte. Un paiement encore en attente de confirmation ne compte pas.
- En cas d'égalité, l'entreprise qui a atteint son montant actuel en premier reste devant. Si cela ne suffit pas, l'identifiant interne de l'entreprise départage.
- Les paiements remboursés ou contestés sont retirés du soutien.

## Publicité

La publicité est distincte du soutien au tableau. Acheter de la publicité ne fait jamais bouger une entreprise au tableau. Soutien au tableau, publicité et futurs Games sont tenus dans des registres séparés.

## Opérateur

Origin Trophy est exploité par Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, République tchèque. Contact : office@origintrophy.com. Inscrit au registre tchèque des métiers.
`,
preseason:String.raw`
# Règles de la pré-saison

En vigueur à partir du 26 octobre 2026. La version tchèque prévaut ; ceci est une traduction.

## Qui peut participer

- Une entreprise dont l'e-mail professionnel est vérifié, les informations vérifiées et qui dispose d'une personne habilitée à la représenter.
- Chaque candidature est vérifiée avant le paiement : elle est approuvée automatiquement lorsque tous les contrôles automatiques sont clairement réussis ; sinon, une personne décide. Sans approbation, aucun paiement n'est possible.
- Seule une personne habilitée à représenter une entreprise peut candidater pour elle, et elle est responsable des informations transmises.

## Entrée et montants minimaux

| Ordre d'entrée | Entrée minimale | En plus |
|---|---|---|
| 1re à 10e entreprise | 25 € | badge Founding Ten |
| 11e à 100e entreprise | 50 € | |
| à partir de la 101e entreprise | 100 € | |

- Le minimum garantit l'entrée au tableau, pas une position. La position dépend uniquement du soutien confirmé total.
- L'ordre d'entrée suit le moment où chaque paiement est confirmé.
- Vous voyez le montant exact et les conditions avant de payer. La grille tarifaire affichée au moment du paiement s'applique.

## Ajouter du soutien

Le soutien peut être ajouté à tout moment. Pour des raisons de sécurité, au maximum 3 recharges peuvent être lancées en 24 heures.

## Founding Ten

Les dix premières entreprises dans l'ordre d'entrée confirmée reçoivent le badge Founding Ten. Il récompense l'ordre d'entrée, jamais le montant, et ce n'est pas une position au tableau. Si le paiement d'entrée est remboursé en totalité ou si un litige est perdu, la place prend fin comme si l'entreprise n'était jamais entrée : les entreprises suivantes remontent, et l'entreprise peut entrer à nouveau.

## Ce qui est affiché

Le tableau affiche le nom, le pays, le secteur et le soutien confirmé de l'entreprise. Un logo n'apparaît qu'une fois approuvé. Chaque entreprise a sa propre page et une carte à partager.

## Modifications

Nous pouvons modifier ces règles pour les paiements futurs et annoncerons un changement à l'avance sur le site. De nouvelles règles ne s'appliquent jamais rétroactivement aux paiements confirmés.
`,
refunds:String.raw`
# Remboursements et annulation

En vigueur à partir du 26 octobre 2026. La version tchèque prévaut ; ceci est une traduction.

## Quand les paiements ouvrent

Les paiements ne sont pas encore ouverts. Ces conditions s'appliquent dès leur ouverture. Avant chaque paiement, vous voyez le montant et les conditions.

## À quoi sert un paiement

L'entrée et le soutien paient un service de visibilité. Le service commence lorsque l'entreprise apparaît au tableau, immédiatement après la confirmation du paiement. Les entreprises achètent dans le cadre de leur activité, le délai de rétractation de 14 jours que la loi accorde aux consommateurs ne s'applique donc pas.

## Quand nous remboursons

- **Un paiement effectué par erreur ou en double :** écrivez à office@origintrophy.com dans les 14 jours et nous le remboursons intégralement.
- **Une erreur de notre part** (par exemple, l'entreprise n'est pas apparue au tableau après avoir payé) : nous remboursons le paiement intégralement.
- Toute autre demande est examinée au cas par cas.

Les remboursements reviennent par le même chemin que l'argent, via le prestataire de paiement Stripe.

## Ce qu'un remboursement change au tableau

- Un montant remboursé ou contesté est retiré du soutien, et l'entreprise peut descendre.
- Si l'entrée entière est remboursée, l'entreprise quitte le tableau et perd sa place parmi les premières entrées (y compris les Founding Ten). Elle peut entrer à nouveau.
- L'historique des paiements et remboursements reste dans nos registres, comme l'exige la comptabilité. Il n'est jamais affiché publiquement.

## Litiges bancaires

Si une entreprise conteste un paiement auprès de sa banque, le soutien continue de compter jusqu'à la décision. Si l'entreprise obtient gain de cause, le soutien est retiré. Écrivez-nous d'abord ; la plupart des choses se règlent plus vite ainsi.

## Contact

Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, République tchèque, office@origintrophy.com. Inscrit au registre tchèque des métiers.
`,
verification:String.raw`
# Vérification des entreprises

En vigueur à partir du 19 octobre 2026. La version tchèque prévaut ; ceci est une traduction.

## Ce que nous vérifions

- **L'e-mail du compte :** confirmé par un lien que nous envoyons.
- **Un e-mail professionnel :** une adresse sur le domaine de l'entreprise, confirmée par un lien.
- **Les informations de l'entreprise :** le nom, le pays, le secteur et les autres informations de la candidature.
- **Le droit de représenter l'entreprise :** confirmé par la personne qui envoie la candidature.

## Comment les candidatures sont approuvées

Chaque candidature passe d'abord par des contrôles automatiques. Lorsque tous réussissent clairement, l'entreprise est approuvée automatiquement. Lorsqu'ils ne sont pas certains, une personne décide : elle approuve la candidature, la renvoie pour modifications ou la rejette. Le résultat est envoyé par e-mail.

Les contrôles automatiques confirment surtout que le demandeur contrôle une boîte mail sur le domaine de l'entreprise, que le domaine n'est pas récent et que le site fonctionne, et que le nom de l'entreprise correspond et que personne d'autre ne le détient ici. Pour les entreprises tchèques, nous comparons les informations avec le registre ARES. Pour les entreprises ailleurs, le site de l'entreprise doit afficher son nom, ainsi que son numéro d'immatriculation ou une copie de cette page dans l'archive d'internet datant de plus de six mois. Une IA évalue aussi le site. Elle peut seulement laisser passer une candidature ou l'envoyer à une personne ; elle ne remplace jamais les autres contrôles. Pour cela, nous transmettons les informations de l'entreprise issues de la candidature et le texte de son site, pas l'e-mail du demandeur. L'IA fonctionne chez Cloudflare (Workers AI) ; si nous changeons de prestataire, nous le dirons dans la politique de confidentialité. Le nombre d'approbations automatiques par jour est limité.

## Ce que voient les visiteurs

La page de chaque entreprise indique sur quoi repose sa vérification :

- **Entreprise vérifiée :** une personne a approuvé la candidature.
- **Vérifiée dans le registre tchèque (ARES) :** le registre ARES a confirmé les informations de l'entreprise tchèque ; le demandeur a confirmé son droit de la représenter, et nous avons vérifié automatiquement sa boîte mail sur le domaine de l'entreprise.
- **Domaine vérifié :** l'entreprise a été approuvée automatiquement sur la base de son domaine et de son site établi de longue date, sans confirmation dans un registre national.

## Ce que la vérification signifie et ne signifie pas

- Une entreprise vérifiée signifie que la plateforme a effectué ses contrôles dans la mesure décrite ci-dessus.
- Ce n'est pas une évaluation indépendante de la qualité, de la solvabilité ou de la performance.
- Une boîte mail vérifiée seule ne prouve pas le droit d'agir pour une entreprise. Le demandeur le confirme donc toujours expressément, et lors d'une approbation manuelle, une personne l'apprécie aussi.

## Logos

Un logo n'apparaît publiquement qu'après que l'entreprise a confirmé qu'il peut l'être et qu'un vérificateur l'a approuvé. D'ici là, seule l'entreprise le voit.

## Quand quelque chose ne va pas

Si nous constatons que des informations sont fausses ou que quelqu'un a candidaté sans en avoir le droit, nous pouvons rejeter la candidature ou retirer l'entreprise du tableau. Si votre entreprise est apparue à votre insu, écrivez à office@origintrophy.com.
`,
prohibited:String.raw`
# Secteurs et contenus interdits

En vigueur le 26 octobre 2026. La version tchèque prévaut ; ceci est une traduction.

## Entreprises qui ne peuvent pas rejoindre le classement

- Biens ou services illégaux.
- La vente d'armes ou d'explosifs.
- Les drogues.
- Les services pour adultes ou sexuels.
- Les jeux d'argent sans licence.
- Les systèmes pyramidaux ou de marketing multiniveau et les promesses d'enrichissement rapide.
- Les services financiers non enregistrés et la vente de jetons crypto.
- La haine ou l'extrémisme.
- Les produits contrefaits.
- Tout ce qui viole des sanctions.

## Contenus interdits dans les noms, logos, textes et liens

- L'usurpation d'une autre personne ou entreprise.
- Les marques ou logos d'autrui sans droit.
- Les contenus haineux.
- Les contenus explicites.
- Les allégations trompeuses.
- Les liens vers des logiciels malveillants ou de l'hameçonnage.

## Ce que nous faisons

- Nous refusons la candidature, masquons le profil de l'entreprise ou la retirons du classement.
- Si l'entreprise n'a pas enfreint ces règles, nous remboursons selon la politique de remboursement.
- Si nous retirons une entreprise parce qu'elle a enfreint ces règles, le service prend fin et ses paiements ne sont pas remboursés, sauf pour la partie du service non encore fournie lorsque la loi exige un remboursement.
- Si une entreprise conteste un paiement auprès de sa banque, la règle de la politique de remboursement demeure : le soutien compte jusqu'à la décision du litige et il est retiré si l'entreprise gagne.

## Comment signaler

Si vous voyez une entreprise ou un contenu qui enfreint ces règles, écrivez à office@origintrophy.com, notre point de contact unique au titre du règlement européen sur les services numériques (en tchèque ou en anglais). Indiquez le lien de la page, ce qui ne va pas et pourquoi, ainsi que votre nom et votre e-mail. Nous accusons réception et décidons ; si nous masquons ou retirons quelque chose, nous en indiquons la raison à l'entreprise, qui peut demander un réexamen.
`,
},
terms:{
  title:"Conditions de participation des entreprises",
  lead:"Voici les conditions d'envoi d'une candidature d'entreprise à Origin Trophy. Elles sont écrites pour être lues, pas pour être survolées. Leur acceptation est requise à chaque envoi d'une candidature et à chaque nouvel envoi pour vérification.",
  sections:[
    {heading:"1. Ce que couvrent ces conditions",points:[
      "Elles couvrent l'envoi d'une candidature d'entreprise à Origin Trophy pour vérification, et le renvoi d'une candidature corrigée après qu'un vérificateur a demandé des modifications.",
      "L'envoi est une demande de vérification. Ce n'est pas une approbation.",
      "L'envoi n'achète rien, et aucun paiement n'est prélevé lors de l'envoi d'une candidature.",
      "L'envoi ne garantit ni la publication de l'entreprise ni aucune position dans un classement d'Origin Trophy."]},
    {heading:"2. Ce dont vous êtes responsable",points:[
      "Les informations sur l'entreprise dans la candidature doivent être exactes.",
      "Vous devez être autorisé à l'envoyer au nom de l'entreprise qu'elle désigne.",
      "Vous confirmez ces deux points séparément, dans la déclaration du représentant du formulaire de candidature. Ces conditions ne remplacent pas cette déclaration, qui reste requise."]},
    {heading:"3. Vérification et publication",points:[
      "Un vérificateur peut approuver la candidature, vous demander des modifications ou la rejeter.",
      "Une fois qu'un vérificateur l'a approuvée, et seulement tant que l'état de publication, de vérification et de modération de l'entreprise le permet, Origin Trophy peut afficher publiquement les informations de profil approuvées issues de la candidature : le nom public, le pays, le secteur, la description et le site web.",
      "Rien de la candidature n'est affiché publiquement avant cette approbation.",
      "Le logo de l'entreprise n'est pas couvert ici. Il n'est publié qu'en vertu de la confirmation distincte que vous donnez lors de son envoi, et seulement après qu'un vérificateur a approuvé ce fichier précis. Ces conditions n'ajoutent aucun autre droit d'utiliser le logo, le nom de l'entreprise ou une marque."]},
    {heading:"4. Classement sponsorisé",points:[
      "Origin Trophy publie un classement sponsorisé des entreprises. La position est ordonnée selon le total actuel du soutien promotionnel éligible confirmé : un total plus élevé signifie une position plus haute.",
      "Les remboursements, rétrofacturations, annulations et pertes d'éligibilité retirent le soutien concerné de ce total lorsque c'est requis, et la position est recalculée à partir de ce qui reste.",
      "Les positions évoluent avec les totaux des autres entreprises. Aucune position n'est garantie, et aucune n'est permanente.",
      "Une position au classement sponsorisé est une visibilité commerciale payée. Ce n'est ni une note de qualité, ni une recommandation éditoriale, ni un classement de talent ou de notoriété, ni le résultat d'une compétition.",
      "Entreprises et personnes sont des classements séparés et ne sont jamais combinés.",
      "Le soutien payé ne peut jamais acheter un résultat aux Origin Games ni au trophée annuel de compétition. Ceux-ci sont distincts du classement sponsorisé et ne s'achètent pas."]},
    {heading:"5. Ce ne sont pas des conditions de paiement",points:[
      "L'envoi d'une candidature ne prélève aucun paiement et ne collecte aucune donnée de paiement ou de carte.",
      "Avant qu'Origin Trophy facture quoi que ce soit à une entreprise, il affiche le prix applicable et les conditions distinctes de paiement, de remboursement et d'annulation, et ces conditions doivent être acceptées séparément.",
      "Ces conditions de paiement, de remboursement et d'annulation sont distinctes de ce document, et accepter ce document ne revient pas à les accepter."]},
    {heading:"6. Ce qui est enregistré lors de l'acceptation",points:[
      "La version exacte de ces conditions, le moment où vous les avez acceptées, la candidature pour laquelle elles ont été acceptées et le compte avec lequel vous étiez connecté.",
      "Chaque envoi et chaque nouvel envoi enregistre sa propre acceptation de la version en vigueur à ce moment. Une acceptation antérieure n'est jamais réutilisée pour un envoi ultérieur.",
      "Si ce document change, la nouvelle version doit être acceptée avant qu'une candidature puisse être renvoyée. Les candidatures envoyées sous une version antérieure conservent la version sous laquelle elles ont réellement été envoyées."]},
  ],
  outsideHeading:"Ce qui n'entre pas dans ce document",
  outsidePoints:[
    "Les conditions de paiement, de remboursement et d'annulation. Ce sont des conditions distinctes, qui doivent être affichées et acceptées avant tout prélèvement.",
    "Les conditions de confidentialité et de protection des données.",
    "L'identité de l'opérateur, ses coordonnées et les procédures de règlement des litiges.",
    "Accepter ce document ne revient à accepter aucune d'entre elles, et ce document ne les fixe pas."],
},
};
