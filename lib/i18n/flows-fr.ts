import { parseFlows } from "./parse.ts";
export const flowsFr=parseFlows("fr",`
signIn: Se connecter
signUp: Créer un compte
signOut: Se déconnecter
account: Compte
register: Inscription
email: E-mail
password: Mot de passe
signInTitle: Connexion à Origin Trophy
signInIntro: Utilisez l’e-mail et le mot de passe de votre inscription.
signUpTitle: Créez votre compte Origin Trophy
signUpIntro: Votre e-mail de connexion peut être une adresse personnelle. Vous confirmerez plus tard, lors de la candidature d’entreprise, un e-mail professionnel distinct.
passwordHint: Au moins 12 caractères. La longueur compte plus que les symboles.
submitting: Traitement en cours…
retry: Réessayer
signInCta: Se connecter
signUpCta: Créer un compte
haveAccount: Vous avez déjà un compte ?
noAccount: Pas encore de compte ?
signUpAccepted: Consultez votre boîte de réception. Si cette adresse n’est pas encore enregistrée, une confirmation est en route.
signUpNeutral: Nous répondons de la même façon, que l’adresse soit déjà enregistrée ou non, afin que cette page ne permette pas de découvrir qui a un compte.
signedOut: Déconnexion effectuée.
invalidCredentials: Cette combinaison d’e-mail et de mot de passe n’a pas été acceptée.
secondFactor: Code de vérification
secondFactorHint: Le code à six chiffres de votre application d’authentification.
secondFactorWanted: Saisissez le code de vérification de votre application d’authentification.
emailRequired: Saisissez l’adresse e-mail de votre compte.
passwordRequired: Saisissez votre mot de passe.
passwordTooShort: Votre mot de passe doit comporter au moins 12 caractères.
credentialsRejected: Cet e-mail ou ce mot de passe n’a pas été accepté. Utilisez une adresse e-mail valide et un mot de passe d’au moins 12 caractères.
genericFailure: Une erreur s’est produite. Rien n’a été enregistré.
rateLimited: Trop de tentatives. Patientez un instant et réessayez.
offline: Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.
verifyEmailTitle: Confirmez votre e-mail
verifyEmailIntro: Ouvrez le lien de confirmation que nous vous avons envoyé. Vous pouvez aussi coller ici le code de ce message.
verifyEmailCta: Confirmer l’e-mail
verifyEmailDone: L’e-mail de votre compte est confirmé.
verifyEmailFailed: Ce lien de confirmation est invalide, expiré ou déjà utilisé.
verifyEmailResend: Envoyer une nouvelle confirmation
verifyEmailPending: L’e-mail de votre compte n’est pas encore confirmé.
verifyEmailVerified: E-mail du compte confirmé
tokenLabel: Code de confirmation
forgotPassword: Mot de passe oublié ?
forgotTitle: Réinitialiser votre mot de passe
forgotIntro: Saisissez l’e-mail de votre inscription. S’il correspond à un compte, nous envoyons un lien pour choisir un nouveau mot de passe. Le lien ne fonctionne qu’une fois et expire au bout d’une heure.
forgotCta: Envoyer le lien de réinitialisation
resetRequested: Si cette adresse correspond à un compte, un lien de réinitialisation est en route. Consultez votre boîte de réception et, s’il n’y est pas, vos courriers indésirables.
resetTitle: Choisissez un nouveau mot de passe
resetIntro: Choisissez un nouveau mot de passe pour votre compte. Une fois modifié, toutes les sessions ouvertes sont fermées.
resetCodeLabel: Code de réinitialisation
newPassword: Nouveau mot de passe
resetCta: Enregistrer le nouveau mot de passe
resetDone: Votre mot de passe a été modifié et toutes les sessions ont été fermées. Connectez-vous avec le nouveau mot de passe.
resetInvalid: Ce lien ne fonctionne plus : il a déjà été utilisé, il a expiré ou un lien plus récent l’a remplacé. Demandez-en un nouveau.
resetRequestAgain: Demander un nouveau lien
mailDeferred: L’envoi d’e-mails n’est pas encore activé, aucun message ne peut donc être envoyé pour le moment. Il s’agit d’un travail prévu, pas d’une erreur de votre côté.
accountTitle: Votre compte
accountEmail: E-mail du compte
accountWorkEmail: E-mail professionnel de l’entreprise
accountNotVerified: Non confirmé
accountVerified: Confirmé
joinTitleNew: Participez à Origin Trophy
joinIntroNew: Deux mondes de participants, classés séparément et jamais mélangés.
joinBusiness: Entreprises
joinBusinessDesc: Sociétés, marques et organisations. C’est la voie ouverte actuellement.
joinBusinessCta: Commencer une candidature d’entreprise
joinBusinessResume: Reprendre votre candidature d’entreprise
joinPeople: Personnes
joinPeopleDesc: Particuliers, créateurs, sportifs et personnalités publiques. Bientôt : l’intégration des personnes n’est pas ouverte et rien ne peut encore être commencé ici.
joinPeopleBadge: Bientôt
joinSignInFirst: Connectez-vous pour commencer une candidature d’entreprise.
joinVerifyFirst: Confirmez l’e-mail de votre compte avant de commencer une candidature d’entreprise.
joinBusinessChanges: Terminer les modifications demandées par l’équipe de vérification
joinBusinessView: Voir votre candidature d’entreprise envoyée
joinChangesNote: L’équipe de vérification a demandé des modifications avant que cette candidature puisse avancer.
joinSubmittedNote: Cette candidature a été envoyée. Ouvrez-la pour voir son état actuel.
applicationTitle: Candidature d’entreprise
applicationIntro: Enregistrée au fur et à mesure. Vous pouvez fermer cette page et y revenir.
legalName: Dénomination sociale de l’entreprise
legalNameHint: Exactement comme enregistrée.
registrationNumber: Numéro d’immatriculation de l’entreprise
registrationNumberHint: L’identifiant sous lequel l’entreprise est immatriculée, exactement comme il figure au registre.
displayName: Nom public affiché
displayNameHint: La façon dont l’entreprise apparaît au classement.
domain: Domaine officiel de l’entreprise
domainHint: Uniquement le domaine, par exemple example.com. Si vous collez une adresse complète, nous retirons https://, www. et le chemin à votre place.
workEmail: E-mail professionnel sur ce domaine
workEmailHint: Doit être une boîte du domaine ci-dessus. Distinct de votre e-mail de connexion.
country: Pays principal
countryHint: Code pays à deux lettres, par exemple CZ.
sector: Secteur
website: Site web
websiteHint: L’adresse complète, par exemple https://www.example.com. Si vous omettez https://, nous l’ajoutons.
summary: Courte description publique
summaryHint: Facultatif. Affichée sur le profil public une fois approuvée.
attestation: J’ai le pouvoir de représenter cette entreprise et les informations ci-dessus sont exactes.
attestationRecorded: Déclaration du représentant enregistrée
attestationNeedsDetails: Renseignez les informations obligatoires de l’entreprise avant de confirmer ceci.
attestationWithdrawn: Vous avez modifié des informations couvertes par la déclaration, elle a donc été retirée. Confirmez-la de nouveau.
saveDraft: Enregistrer le brouillon
saved: Brouillon enregistré
savedAt: Dernier enregistrement
resumed: Votre candidature enregistrée a été reprise.
conflict: Cette candidature a été modifiée ailleurs. Rechargez pour obtenir la dernière version avant d’enregistrer de nouveau.
reload: Recharger
missing: Encore nécessaire :
fieldInvalid: Vérifiez ce champ.
claimTitle: Confirmez l’e-mail professionnel de l’entreprise
claimIntro: Le statut d’entreprise vient de la preuve que vous pouvez lire une boîte du domaine de l’entreprise. Votre e-mail de connexion ne suffit pas, et le confirmer ne confirme pas l’entreprise.
claimSend: Envoyer la confirmation à l’e-mail professionnel
claimSent: Confirmation mise en file d’attente pour l’e-mail professionnel.
claimPending: Confirmation en attente
claimVerified: E-mail professionnel confirmé
claimUnverified: Pas encore confirmé
claimManual: Vérification manuelle demandée
claimNeedsEmail: Saisissez d’abord le domaine de l’entreprise et un e-mail professionnel sur ce domaine.
claimVerifyTitle: Confirmez l’e-mail professionnel de l’entreprise
claimVerifyCta: Confirmer l’e-mail professionnel
claimVerifyDone: L’e-mail professionnel de l’entreprise est confirmé.
claimVerifyFailed: Ce lien de confirmation est invalide, expiré ou déjà utilisé. Demandez-en un nouveau depuis la candidature.
manualTitle: Le parcours automatique est impossible ?
manualIntro: Certaines entreprises ne peuvent pas recevoir de confirmation sur le domaine indiqué : boîte partagée que personne ne lit, domaine qui n’accepte aucun courrier externe, personnel sur un autre domaine. Décrivez la situation et l’équipe de vérification l’examinera. C’est une demande, pas une approbation, et elle n’accorde rien en elle-même.
manualReason: Pourquoi la confirmation automatique ne peut pas fonctionner
manualCta: Demander une vérification manuelle
manualDone: Vérification manuelle demandée. L’équipe de vérification vous recontactera.
manualTooShort: Décrivez la situation en au moins 20 caractères.
submitTitle: Envoyer pour vérification
termsTitle: Conditions de participation des entreprises
termsLead: Envoyer une candidature suppose d’accepter les conditions de participation des entreprises en vigueur. Cette acceptation est distincte de la déclaration du représentant et de toute confirmation relative au logo.
termsReadLink: Lire les conditions de participation des entreprises (s’ouvre dans un nouvel onglet)
termsVersionLabel: Version
termsRequired: Lisez et acceptez les conditions de participation des entreprises avant l’envoi.
submitNeedsTerms: Acceptez les conditions de participation des entreprises avant l’envoi.
submitTermsStale: Les conditions de participation des entreprises ont changé pendant que cette page était ouverte. Rechargez la page, lisez la version actuelle et acceptez-la avant l’envoi.
submitIntro: L’envoi transmet cette candidature à l’équipe de vérification. Il crée la fiche de l’entreprise, fait de vous son propriétaire et enregistre l’e-mail professionnel confirmé comme votre preuve pour cette entreprise.
submitCta: Envoyer la candidature
submitDone: Candidature envoyée. L’équipe de vérification va l’examiner.
submitBlocked: Terminez la candidature et confirmez l’e-mail professionnel avant l’envoi.
submitIncomplete: Certaines informations obligatoires manquent encore.
submitNeedsAttestation: Confirmez la déclaration du représentant avant l’envoi.
submitNeedsWorkEmail: Confirmez l’e-mail professionnel de l’entreprise avant l’envoi.
submitDomainTaken: Une autre entreprise est déjà enregistrée sur ce domaine. Contactez le support si c’est la vôtre.
submitNameTaken: Ce nom public est déjà utilisé. Choisissez-en un autre.
changesTitle: L’équipe de vérification a demandé des modifications
changesLead: L’équipe de vérification a examiné cette candidature et demandé des modifications avant qu’elle puisse avancer.
changesNotesLabel: Ce que l’équipe de vérification a demandé
changesWhatNow: Corrigez les informations ci-dessous et renvoyez la candidature pour vérification. Rien n’est publié tant qu’elle est ouverte.
changesLockedFields: Le domaine de l’entreprise et l’e-mail professionnel confirmé sont figés une fois la fiche de l’entreprise créée ; ils sont affichés ci-dessous mais ne peuvent pas être modifiés. Corrigez tout le reste et renvoyez.
fieldLocked: Figé après l’envoi, non modifiable.
claimLocked: Le domaine de l’entreprise et l’e-mail professionnel ne peuvent plus être modifiés après l’envoi de la candidature.
resubmitCta: Renvoyer pour vérification
resubmitDone: Renvoyée pour vérification.
submittedTitle: Envoyée pour vérification
submittedLead: Cette candidature a été envoyée et attend d’être examinée.
submittedIntro: Cette candidature a été envoyée et ne peut plus être modifiée ici. L’équipe de vérification décide de la suite. Si elle demande des modifications, cette page se rouvre avec exactement ce qui est demandé, et vous pouvez corriger puis renvoyer.
submittedCompany: Fiche de l’entreprise
alreadySubmitted: Cette candidature a déjà été envoyée et ne peut plus être modifiée ici.
brandTitle: Logo de l’entreprise
brandIntro: Téléversez le logo que le classement doit afficher. L’équipe de vérification le contrôle avant qu’il n’apparaisse publiquement, et rien n’est affiché publiquement tant qu’elle ne l’a pas approuvé.
brandNotYetTitle: Logo de l’entreprise
brandNotYet: Le logo appartient à la fiche de l’entreprise ; cette section s’ouvre donc une fois la candidature envoyée.
brandNone: Aucun logo envoyé pour l’instant.
brandStatePending: En attente de vérification
brandStateApproved: Approuvé
brandStateRejected: Non accepté
brandStateSuperseded: Remplacé
brandPendingNote: Ce logo attend l’équipe de vérification. Il n’est pas affiché publiquement pendant ce temps.
brandApprovedNote: Ce logo est approuvé et peut être affiché sur les espaces publics d’Origin Trophy.
brandRejectedNote: L’équipe de vérification n’a pas accepté ce logo. Lisez sa remarque, puis téléversez un remplacement.
brandRejectedLabel: Ce qu’a indiqué l’équipe de vérification
brandLivePrefix: Actuellement publié :
brandReplacingNote: Votre logo publié reste en ligne pendant la vérification de ce remplacement.
brandChoose: Choisir un fichier image
brandLimits: PNG, JPEG ou WebP. 256 Ko maximum, entre 64 et 4096 pixels de chaque côté.
brandSelected: Sélectionné :
brandPermissionLabel: Votre confirmation
brandPermissionRequired: Confirmez la déclaration avant de téléverser.
brandSubmitCta: Envoyer le logo pour vérification
brandReplaceCta: Remplacer et envoyer pour vérification
brandSubmitted: Logo envoyé. L’équipe de vérification va l’examiner.
brandPreviewAlt: Le logo envoyé pour cette entreprise
brandNoFile: Choisissez d’abord un fichier image.
brandTooLarge: Ce fichier dépasse 256 Ko. Exportez une version plus légère et réessayez.
brandUnsupported: Ce fichier n’est pas une image PNG, JPEG ou WebP. Les fichiers SVG ne sont pas acceptés.
brandMalformed: Ce fichier n’a pas pu être lu comme une image.
brandTooSmall: Cette image fait moins de 64 pixels d’un côté.
brandTooManyPixels: Cette image fait plus de 4096 pixels d’un côté.
brandStale: Cette page est périmée. Rechargez-la et relisez la déclaration avant de téléverser.
brandConflict: Le logo de cette entreprise a changé ailleurs. Rechargez avant de téléverser de nouveau.
brandStorageDown: Le stockage des logos est indisponible pour le moment. Rien n’a été enregistré ; réessayez dans quelques instants.
paymentTitle: Étape de paiement
paymentJoinNote: Le paiement n’est pas ouvert. Pour une entreprise approuvée, l’étape de paiement se débloque sur la page de candidature, mais la caisse n’est pas encore construite et les conditions de paiement, de remboursement et d’annulation ne sont pas définitives : aucun paiement ne peut donc être lancé et rien sur ce site ne collecte de données de carte.
paymentNotYet: L’étape de paiement appartient à la fiche de l’entreprise ; elle s’ouvre donc une fois la candidature envoyée et approuvée par l’équipe de vérification.
paymentStateUnavailable: Indisponible
paymentUnavailable: L’étape de paiement de cette entreprise n’a pas pu être lue à l’instant. Cette page ne peut donc pas dire si elle est ouverte, ce qui serait encore nécessaire, ni ce que votre rôle pourrait en faire. Rien n’a été modifié, commandé ni débité. Rechargez la page ; si l’échec persiste, contactez le support.
paymentStateLocked: Verrouillée
paymentStateUnlocked: Déverrouillée
paymentLockedIntro: C’est ici que se fera le paiement d’entrée de l’entreprise une fois la candidature approuvée par l’équipe de vérification. Elle n’est pas encore ouverte.
paymentUnlockedIntro: L’équipe de vérification a approuvé cette entreprise ; l’étape de paiement est donc déverrouillée pour elle.
paymentLockedWhy: Ce qui manque encore
paymentBlockerApplicationMissing: Cette entreprise n’a pas de dossier de candidature. Contactez le support.
paymentBlockerNotAccepted: L’équipe de vérification n’a pas encore approuvé cette candidature.
paymentBlockerCompanyNotVerified: Cette entreprise n’est pas à l’état vérifié.
paymentBlockerParticipantMissing: Cette entreprise n’a pas de fiche de participant. Contactez le support.
paymentBlockerNotBusiness: La fiche de participant de cette entreprise n’est pas celle d’un participant Entreprise.
paymentBlockerParticipantNotActive: La fiche de participant de cette entreprise n’est pas active et vérifiée.
paymentBlockerUnknown: Le serveur n’a pas déverrouillé l’étape de paiement pour cette entreprise.
paymentGapsTitle: Pourquoi le paiement ne peut pas encore être finalisé
paymentGapCheckout: La caisse n’est pas encore construite. Aucun paiement ne peut être lancé, aucune donnée de carte n’est collectée nulle part et rien sur cette page ne prélève d’argent.
paymentGapTerms: Les conditions de paiement, de remboursement et d’annulation ne sont pas finalisées. Origin Trophy ne débitera aucune entreprise avant qu’elles existent et que vous les ayez acceptées.
paymentNoAmount: Aucun prix n’est affiché ici, volontairement : le palier d’entrée sera calculé par le serveur lors de la construction de la caisse, et annoncer un montant avant n’aurait rien de contraignant.
paymentRoleReadOnly: Votre rôle dans cette entreprise est Lecteur, en lecture seule. Lancer un paiement sera réservé à un Propriétaire ou à un Administrateur, et même cela ne suffira pas : l’étape de cette entreprise doit être déverrouillée par l’approbation de l’équipe de vérification, et le paiement doit être ouvert de notre côté.
paymentRoleMayPayLocked: Votre rôle dans cette entreprise est Propriétaire ou Administrateur, le rôle qu’un paiement exigera. Il ne débloque rien à lui seul : l’étape reste fermée pour cette entreprise jusqu’à l’approbation de l’équipe de vérification, et fermée pour tous les rôles d’ici là. Le paiement doit aussi être ouvert de notre côté, et il ne l’est pas.
paymentRoleMayPayUnlocked: Votre rôle dans cette entreprise est Propriétaire ou Administrateur, le rôle qu’un paiement exigera. Cela ne signifie pas pour autant qu’un paiement soit possible : l’approbation de l’entreprise n’est qu’une des conditions, et celles énumérées plus haut dépendent de nous et ne sont pas encore remplies.
paymentNothingCreated: Rien n’a été commandé, débité ni réservé, et cette page n’a créé ni promis aucune position au classement.
unauthorized: Vous devez être connecté pour faire cela.
emailUnverifiedGate: Confirmez d’abord l’e-mail de votre compte.
languageSaveFailed: Connexion réussie, mais la langue de vos e-mails n’a pas pu être enregistrée. Réessayez ou
languageSaveContinue: continuez vers votre compte
languageSaveRetryCta: Réessayer d’enregistrer la langue
stateDraft: Non envoyée
stateSubmitted: En attente de vérification
stateUnderReview: En cours de vérification
stateChangesRequested: Modifications demandées
stateAccepted: Acceptée
stateRejected: Non acceptée
fieldInvalidDomain: Saisissez uniquement le domaine de l’entreprise, par exemple example.com.
fieldInvalidWebsite: Saisissez une adresse web complète, par exemple https://www.example.com.
claimAlreadyVerified: L’e-mail professionnel de ce domaine est déjà confirmé. Inutile de le confirmer de nouveau.
claimVerifiedField: Confirmé. Si vous le modifiez, l’e-mail professionnel devra être confirmé de nouveau.
claimEditedReverify: Le domaine de l’entreprise ou l’e-mail professionnel a changé après sa confirmation. Enregistrez le brouillon, puis confirmez de nouveau l’e-mail professionnel avant l’envoi.
claimEditedSaveFirst: Enregistrez d’abord le brouillon. La confirmation est envoyée à l’e-mail professionnel enregistré.
submitNeedsReverify: Le domaine de l’entreprise ou l’e-mail professionnel a changé après sa confirmation. Confirmez de nouveau l’e-mail professionnel avant l’envoi.
`);
