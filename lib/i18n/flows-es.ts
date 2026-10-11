import { parseFlows } from "./parse.ts";
export const flowsEs=parseFlows("es",`
signIn: Iniciar sesión
signUp: Crear cuenta
signOut: Cerrar sesión
account: Cuenta
register: Registro
email: Correo electrónico
password: Contraseña
signInTitle: Inicia sesión en Origin Trophy
signInIntro: Usa el correo y la contraseña con los que te registraste.
signUpTitle: Crea tu cuenta de Origin Trophy
signUpIntro: Tu correo de acceso puede ser una dirección personal. El correo laboral de la empresa, que es distinto, lo confirmarás más adelante, durante la solicitud de empresa.
passwordHint: Al menos 12 caracteres. La longitud importa más que los símbolos.
submitting: Procesando…
retry: Reintentar
signInCta: Iniciar sesión
signUpCta: Crear cuenta
haveAccount: ¿Ya tienes una cuenta?
noAccount: ¿Aún no tienes cuenta?
signUpAccepted: Revisa tu bandeja de entrada. Si esa dirección aún no está registrada, va en camino una confirmación.
signUpNeutral: Respondemos igual tanto si la dirección ya está registrada como si no, para que esta página no sirva para descubrir quién tiene una cuenta.
signedOut: Has cerrado sesión.
invalidCredentials: No se aceptó esa combinación de correo y contraseña.
secondFactor: Código de verificación
secondFactorHint: El código de seis dígitos de tu aplicación de autenticación.
secondFactorWanted: Introduce el código de verificación de tu aplicación de autenticación.
emailRequired: Introduce el correo electrónico de tu cuenta.
passwordRequired: Introduce tu contraseña.
passwordTooShort: Tu contraseña debe tener al menos 12 caracteres.
credentialsRejected: No se aceptó ese correo o esa contraseña. Usa un correo válido y una contraseña de al menos 12 caracteres.
genericFailure: Algo salió mal. No se guardó nada.
rateLimited: Demasiados intentos. Espera un momento e inténtalo de nuevo.
offline: No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.
verifyEmailTitle: Confirma tu correo
verifyEmailIntro: Abre el enlace de confirmación que te enviamos. También puedes pegar aquí el código de ese mensaje.
verifyEmailCta: Confirmar correo
verifyEmailDone: El correo de tu cuenta está confirmado.
verifyEmailFailed: Ese enlace de confirmación no es válido, ha caducado o ya se usó.
verifyEmailResend: Enviar una nueva confirmación
verifyEmailPending: El correo de tu cuenta aún no está confirmado.
verifyEmailVerified: Correo de la cuenta confirmado
tokenLabel: Código de confirmación
forgotPassword: ¿Olvidaste tu contraseña?
forgotTitle: Restablece tu contraseña
forgotIntro: Introduce el correo con el que te registraste. Si pertenece a una cuenta, te enviamos un enlace para elegir una contraseña nueva. El enlace funciona una sola vez y caduca en una hora.
forgotCta: Enviar enlace de restablecimiento
resetRequested: Si esa dirección pertenece a una cuenta, va en camino un enlace de restablecimiento. Revisa tu bandeja de entrada y, si no está, la carpeta de spam.
resetTitle: Elige una contraseña nueva
resetIntro: Elige una contraseña nueva para tu cuenta. Cuando cambie, se cerrarán todas las sesiones iniciadas.
resetCodeLabel: Código de restablecimiento
newPassword: Contraseña nueva
resetCta: Guardar contraseña nueva
resetDone: Tu contraseña se cambió y se cerraron todas las sesiones. Inicia sesión con la contraseña nueva.
resetInvalid: Este enlace ya no funciona: se usó, caducó o lo reemplazó uno más reciente. Pide uno nuevo.
resetRequestAgain: Pedir un enlace nuevo
mailDeferred: El envío de correo aún no está activado, así que ahora mismo no se puede enviar ningún mensaje. Es trabajo programado, no un error por tu parte.
accountTitle: Tu cuenta
accountEmail: Correo de la cuenta
accountWorkEmail: Correo laboral de la empresa
accountNotVerified: Sin confirmar
accountVerified: Confirmado
joinTitleNew: Participa en Origin Trophy
joinIntroNew: Dos mundos de participantes, clasificados por separado y nunca mezclados.
joinBusiness: Empresas
joinBusinessDesc: Compañías, marcas y organizaciones. Este es el camino abierto ahora.
joinBusinessCta: Iniciar una solicitud de empresa
joinBusinessResume: Retomar tu solicitud de empresa
joinPeople: Personas
joinPeopleDesc: Particulares, creadores, deportistas y figuras públicas. Próximamente: la incorporación de personas no está abierta y aquí todavía no se puede iniciar nada.
joinPeopleBadge: Próximamente
joinSignInFirst: Inicia sesión para empezar una solicitud de empresa.
joinVerifyFirst: Confirma el correo de tu cuenta antes de empezar una solicitud de empresa.
joinBusinessChanges: Terminar los cambios que pidió el equipo de revisión
joinBusinessView: Ver tu solicitud de empresa enviada
joinChangesNote: El equipo de revisión pidió cambios antes de que esta solicitud pueda avanzar.
joinSubmittedNote: Esta solicitud se ha enviado. Ábrela para ver su estado actual.
applicationTitle: Solicitud de empresa
applicationIntro: Se guarda sobre la marcha. Puedes cerrar esta página y volver más tarde.
legalName: Razón social de la empresa
legalNameHint: Exactamente como está registrada.
registrationNumber: Número de registro de la empresa
registrationNumberHint: El identificador con el que la empresa está registrada, exactamente como figura en el registro.
displayName: Nombre público
displayNameHint: Cómo aparece la empresa en el ranking.
domain: Dominio oficial de la empresa
domainHint: Solo el dominio, por ejemplo example.com. Si pegas una dirección completa, quitamos https://, www. y la ruta por ti.
workEmail: Correo laboral de ese dominio
workEmailHint: Debe ser un buzón del dominio indicado arriba. Es distinto de tu correo de acceso.
country: País principal
countryHint: Código de país de dos letras, por ejemplo CZ.
sector: Sector
website: Sitio web
websiteHint: La dirección completa, por ejemplo https://www.example.com. Si omites https://, lo añadimos.
summary: Descripción pública breve
summaryHint: Opcional. Se muestra en el perfil público una vez aprobada.
attestation: Estoy autorizado o autorizada para representar a esta empresa y los datos anteriores son exactos.
attestationRecorded: Declaración del representante registrada
attestationNeedsDetails: Rellena los datos obligatorios de la empresa antes de confirmar esto.
attestationWithdrawn: Cambiaste datos que cubría la declaración, así que se retiró. Confírmala de nuevo.
saveDraft: Guardar borrador
saved: Borrador guardado
savedAt: Último guardado
resumed: Se retomó tu solicitud guardada.
conflict: Esta solicitud se modificó en otro lugar. Recarga para obtener la última versión antes de volver a guardar.
reload: Recargar
missing: Aún falta:
fieldInvalid: Revisa este campo.
claimTitle: Confirma el correo laboral de la empresa
claimIntro: La condición de empresa nace de demostrar que puedes leer un buzón del dominio de la empresa. Tu correo de acceso no basta, y confirmarlo no confirma a la empresa.
claimSend: Enviar confirmación al correo laboral
claimSent: Confirmación en cola para el correo laboral.
claimPending: Confirmación pendiente
claimVerified: Correo laboral confirmado
claimUnverified: Aún sin confirmar
claimManual: Revisión manual solicitada
claimNeedsEmail: Primero introduce el dominio de la empresa y un correo laboral de ese dominio.
claimVerifyTitle: Confirma el correo laboral de la empresa
claimVerifyCta: Confirmar correo laboral
claimVerifyDone: El correo laboral de la empresa está confirmado.
claimVerifyFailed: Ese enlace de confirmación no es válido, ha caducado o ya se usó. Pide uno nuevo desde la solicitud.
manualTitle: ¿No puedes usar el camino automático?
manualIntro: Algunas empresas no pueden recibir una confirmación en el dominio indicado: un buzón compartido que nadie lee, un dominio que no admite correo externo, personal con otro dominio. Describe la situación y el equipo de revisión la estudiará. Es una solicitud, no una aprobación, y por sí sola no concede nada.
manualReason: Por qué no puede funcionar la confirmación automática
manualCta: Solicitar revisión manual
manualDone: Revisión manual solicitada. El equipo de revisión se pondrá en contacto.
manualTooShort: Describe la situación en al menos 20 caracteres.
submitTitle: Enviar a revisión
termsTitle: Condiciones de participación de empresas
termsLead: Para enviar una solicitud hay que aceptar las condiciones de participación de empresas vigentes. Esta aceptación es independiente de la declaración del representante y de cualquier confirmación sobre el logotipo.
termsReadLink: Leer las condiciones de participación de empresas (se abre en una pestaña nueva)
termsVersionLabel: Versión
termsRequired: Lee y acepta las condiciones de participación de empresas antes de enviar.
submitNeedsTerms: Acepta las condiciones de participación de empresas antes de enviar.
submitTermsStale: Las condiciones de participación de empresas cambiaron mientras esta página estaba abierta. Recarga la página, lee la versión actual y acéptala antes de enviar.
submitIntro: Al enviar, esta solicitud pasa al equipo de revisión. Se crea el registro de la empresa, pasas a ser su propietario y el correo laboral confirmado queda registrado como tu prueba para esta empresa.
submitCta: Enviar solicitud
submitDone: Solicitud enviada. El equipo de revisión la examinará.
submitBlocked: Completa la solicitud y confirma el correo laboral antes de enviar.
submitIncomplete: Aún faltan algunos datos obligatorios.
submitNeedsAttestation: Confirma la declaración del representante antes de enviar.
submitNeedsWorkEmail: Confirma el correo laboral de la empresa antes de enviar.
submitDomainTaken: Ya hay otra empresa registrada en este dominio. Contacta con soporte si es la tuya.
submitNameTaken: Ese nombre público ya está en uso. Elige otro.
changesTitle: El equipo de revisión pidió cambios
changesLead: El equipo de revisión examinó esta solicitud y pidió cambios antes de que pueda avanzar.
changesNotesLabel: Lo que pidió el equipo de revisión
changesWhatNow: Corrige los datos de abajo y vuelve a enviar la solicitud a revisión. No se publica nada mientras esté abierta.
changesLockedFields: El dominio de la empresa y el correo laboral confirmado quedan fijos una vez creado el registro de la empresa, así que se muestran abajo pero no se pueden editar. Corrige todo lo demás y reenvía.
fieldLocked: Fijo tras el envío: no se puede editar.
claimLocked: El dominio de la empresa y el correo laboral no se pueden cambiar después de enviar la solicitud.
resubmitCta: Reenviar a revisión
resubmitDone: Reenviada a revisión.
submittedTitle: Enviada a revisión
submittedLead: Esta solicitud se ha enviado y espera revisión.
submittedIntro: Esta solicitud se ha enviado y ya no se puede editar aquí. El equipo de revisión decide qué ocurre a continuación. Si pide cambios, esta página se reabre con exactamente lo que pidió, y puedes corregir y reenviar.
submittedCompany: Registro de la empresa
alreadySubmitted: Esta solicitud ya se ha enviado, así que ya no se puede cambiar aquí.
brandTitle: Logotipo de la empresa
brandIntro: Sube el logotipo que debe mostrar el ranking. El equipo de revisión lo comprueba antes de que aparezca en público, y no se muestra nada públicamente hasta que lo apruebe.
brandNotYetTitle: Logotipo de la empresa
brandNotYet: El logotipo pertenece al registro de la empresa, así que esta sección se abre cuando se haya enviado la solicitud.
brandNone: Todavía no se ha enviado ningún logotipo.
brandStatePending: Esperando revisión
brandStateApproved: Aprobado
brandStateRejected: No aceptado
brandStateSuperseded: Sustituido
brandPendingNote: Este logotipo espera al equipo de revisión. Mientras espera, no se muestra en público.
brandApprovedNote: Este logotipo está aprobado y puede mostrarse en los espacios públicos de Origin Trophy.
brandRejectedNote: El equipo de revisión no aceptó este logotipo. Lee lo que indicó y sube uno de reemplazo.
brandRejectedLabel: Lo que indicó el equipo de revisión
brandLivePrefix: Publicado actualmente:
brandReplacingNote: Tu logotipo publicado sigue visible mientras se revisa este reemplazo.
brandChoose: Elegir un archivo de imagen
brandLimits: PNG, JPEG o WebP. Hasta 256 KB, entre 64 y 4096 píxeles por lado.
brandSelected: Seleccionado:
brandPermissionLabel: Tu confirmación
brandPermissionRequired: Confirma la declaración antes de subir.
brandSubmitCta: Enviar logotipo a revisión
brandReplaceCta: Reemplazar y enviar a revisión
brandSubmitted: Logotipo enviado. El equipo de revisión lo examinará.
brandPreviewAlt: El logotipo enviado para esta empresa
brandNoFile: Primero elige un archivo de imagen.
brandTooLarge: Ese archivo pesa más de 256 KB. Exporta una versión más pequeña e inténtalo de nuevo.
brandUnsupported: Ese archivo no es una imagen PNG, JPEG ni WebP. No se aceptan archivos SVG.
brandMalformed: No se pudo leer ese archivo como imagen.
brandTooSmall: Esa imagen mide menos de 64 píxeles por un lado.
brandTooManyPixels: Esa imagen mide más de 4096 píxeles por un lado.
brandStale: Esta página está desactualizada. Recárgala y lee de nuevo la declaración antes de subir.
brandConflict: El logotipo de esta empresa cambió en otro lugar. Recarga antes de volver a subir.
brandStorageDown: El almacenamiento de logotipos no está disponible ahora mismo. No se guardó nada; inténtalo de nuevo en unos instantes.
paymentTitle: Paso de pago
paymentJoinNote: Una empresa aprobada paga en la página de su solicitud. Los pagos están en modo de prueba hasta que se publiquen las condiciones de pago definitivas: todavía no se cobra dinero real.
paymentNotYet: El paso de pago pertenece al registro de la empresa, así que se abre cuando se haya enviado la solicitud y la haya aprobado el equipo de revisión.
paymentStateUnavailable: No disponible
paymentUnavailable: No se pudo leer ahora el paso de pago de esta empresa. Por eso esta página no puede decir si está abierto, qué faltaría ni qué podría hacer tu rol con él. No se ha cambiado, pedido ni cobrado nada. Recarga la página; si sigue fallando, contacta con soporte.
paymentStateLocked: Bloqueado
paymentStateUnlocked: Desbloqueado
paymentLockedIntro: Aquí se hará el pago de entrada de la empresa cuando el equipo de revisión apruebe la solicitud. Todavía no está abierto.
paymentUnlockedIntro: El equipo de revisión aprobó esta empresa, así que el paso de pago está desbloqueado para ella.
paymentLockedWhy: Lo que aún falta
paymentBlockerApplicationMissing: Esta empresa no tiene registro de solicitud. Contacta con soporte.
paymentBlockerNotAccepted: El equipo de revisión aún no ha aprobado esta solicitud.
paymentBlockerCompanyNotVerified: Esta empresa no está en estado verificado.
paymentBlockerParticipantMissing: Esta empresa no tiene registro de participante. Contacta con soporte.
paymentBlockerNotBusiness: El registro de participante de esta empresa no es de un participante empresa.
paymentBlockerParticipantNotActive: El registro de participante de esta empresa no está activo ni verificado.
paymentBlockerUnknown: El servidor no ha desbloqueado el paso de pago de esta empresa.
paymentGapsTitle: Lo que sigue limitado por nuestra parte
paymentNoAmount: El precio de entrada se muestra aquí cuando el paso esté abierto para esta empresa.
paymentRoleReadOnly: Tu rol en esta empresa es Lector, de solo lectura: solo un Propietario o un Administrador puede pagar por esta empresa.
paymentRoleMayPayLocked: Tu rol en esta empresa es Propietario o Administrador, el rol que exige un pago. No desbloquea nada por sí solo: el paso sigue cerrado para esta empresa hasta que el equipo de revisión lo apruebe.
paymentRoleMayPayUnlocked: Tu rol en esta empresa es Propietario o Administrador, así que puedes pagar por esta empresa.
paymentNothingCreated: No se cobra nada hasta que confirmes el pago en la página del proveedor de pagos, y tu puesto solo aparece cuando el proveedor lo confirma.
unauthorized: Debes iniciar sesión para hacer eso.
emailUnverifiedGate: Primero confirma el correo de tu cuenta.
stateDraft: Sin enviar
stateSubmitted: Esperando revisión
stateUnderReview: En revisión
stateChangesRequested: Cambios solicitados
stateAccepted: Aceptada
stateRejected: No aceptada
fieldInvalidDomain: Introduce solo el dominio de la empresa, por ejemplo example.com.
fieldInvalidWebsite: Introduce una dirección web completa, por ejemplo https://www.example.com.
claimAlreadyVerified: El correo laboral de este dominio ya está confirmado. No hace falta confirmarlo de nuevo.
claimVerifiedField: Confirmado. Si lo cambias, habrá que confirmar de nuevo el correo laboral.
claimEditedReverify: El dominio de la empresa o el correo laboral cambió después de confirmarse. Guarda el borrador y confirma de nuevo el correo laboral antes de enviar.
claimEditedSaveFirst: Guarda primero el borrador. La confirmación se envía al correo laboral guardado.
submitNeedsReverify: El dominio de la empresa o el correo laboral cambió después de confirmarse. Confirma de nuevo el correo laboral antes de enviar.
paymentGapLive: Los pagos están en modo de prueba: todavía no se cobra dinero real. Los pagos reales se abrirán cuando las condiciones de pago definitivas estén publicadas y activadas.
paymentGapProvider: El proveedor de pagos aún no está conectado a este sitio, así que no se puede abrir un pago.
paymentGapTermsDraft: Las condiciones de pago son un borrador pendiente de revisión legal. Una empresa las acepta para un pago de prueba; las condiciones definitivas se mostrarán y se aceptarán de nuevo antes de cualquier pago real.
checkoutQuoteUnavailable: No se pudo leer el precio en este momento, así que el pago no se puede abrir. Recarga la página en un momento.
checkoutSettling: Un pago de esta empresa terminó sin un pago confirmado. Si se pagó, la confirmación del proveedor aún está en camino y la entrada aparecerá aquí cuando llegue; si no, se podrá iniciar un nuevo pago después de las
checkoutTitle: Tu entrada
checkoutTierFoundingTen: Founding Ten
checkoutTierEarlyFounders: Early Founders
checkoutTierStandard: Estándar
checkoutMinimum: Mínimo para tu nivel
checkoutFoundingOpen: Puestos Founding Ten aún no ocupados por un pago confirmado
checkoutAmountLabel: Importe en euros
checkoutAmountHint: Al menos el mínimo. Todo el importe cuenta como apoyo: un total confirmado más alto da una posición patrocinada más alta. No es un premio ni una valoración de calidad.
checkoutTermsTitle: Condiciones de pago (borrador para revisión legal)
checkoutMethods: Tarjeta, Apple Pay o Google Pay, en la página segura de Stripe. Modo de prueba: no se cobra dinero real.
checkoutPay: Continuar al pago seguro
checkoutResume: Ya hay un pago abierto para esta empresa, que mantiene su precio hasta las
checkoutResumeCta: Continuar ese pago
checkoutWorking: Abriendo la página de pago segura…
checkoutProcessing: Gracias. El proveedor de pagos aún no ha confirmado el pago: volver a esta página no es una confirmación. Es un pago de prueba: una vez confirmado se registra solo para pruebas y nunca aparece en el ranking público.
checkoutCancelled: El pago se cerró sin pagar, así que no se cobró nada. El puesto de esta empresa sigue reservado hasta la hora indicada abajo; continúa el pago para usarlo.
checkoutEntered: El pago de entrada de esta empresa está confirmado.
checkoutClosed: La campaña está cerrada, así que ahora no se puede pagar ninguna entrada.
checkoutPricingMissing: Aún no hay ningún precio configurado, así que ahora no se puede pagar ninguna entrada.
checkoutErrorAmount: Introduce un importe en euros, por ejemplo 25 o 25.50.
checkoutErrorBelowMinimum: El importe es inferior al mínimo para tu nivel.
checkoutErrorTooLarge: El importe supera lo que admite un solo pago.
checkoutErrorTerms: Acepta las condiciones de pago para continuar.
checkoutErrorStale: Las condiciones de pago han cambiado. Recarga la página, léelas de nuevo y acepta la versión actual.
checkoutErrorQuoteChanged: El último puesto al precio anterior se ocupó mientras decidías, así que el mínimo cambió. Revisa el nuevo mínimo y continúa.
checkoutErrorProvider: El proveedor de pagos no respondió. No se cobró nada; inténtalo de nuevo en un momento.
checkoutErrorUnavailable: Los pagos no se pueden abrir en este sitio ahora mismo. No se cobró nada.
checkoutErrorForbidden: Solo un Propietario o un Administrador de esta empresa aprobada puede pagar por ella.
checkoutErrorEntered: El pago de entrada de esta empresa ya está confirmado.
checkoutErrorGeneric: Algo salió mal. No se cobró nada.
checkoutErrorRateLimited: Demasiados intentos en poco tiempo. No se cobró nada; espera unos minutos e inténtalo de nuevo.
checkoutErrorTooMany: Esta empresa ha iniciado hoy tres intentos de pago que no terminaron en un pago confirmado. No se cobró nada; mañana se podrá iniciar uno nuevo. Los pagos correctos no cuentan para este límite.
checkoutReentry: Un pago de esta empresa fue revertido por una disputa bancaria resuelta en su contra, así que un nuevo pago necesita antes nuestra aprobación. Un operador la concede a mano; no se cobró nada y no se reserva nada para esta empresa.
checkoutErrorReentry: No se puede iniciar un nuevo pago hasta que aprobemos el regreso de esta empresa tras la disputa bancaria. No se cobró nada.
checkoutErrorSettling: Puede que un pago de esta empresa aún se esté confirmando. No se inició nada nuevo; recarga la página dentro de un rato.
topupTitle: Añadir apoyo
topupIntro: Tu empresa ya tiene su entrada. Una ampliación añade más apoyo promocional: un total confirmado más alto da una posición patrocinada más alta. Eso es visibilidad comercial, no una valoración de calidad, un premio ni un resultado oficial de los Games o del Trophy, y nada de eso se puede comprar.
topupCurrent: Apoyo confirmado actual
topupCurrentRank: Posición actual en el ranking de prueba
topupMinimum: Ampliación mínima
topupAmountLabel: Importe personalizado en euros
topupAmountHint: Al menos el mínimo. Solo cuentan los pagos confirmados, y un reembolso o una disputa perdida retira solo el apoyo de ese pago.
topupPresetsLabel: Elige un importe
topupSuggested: Sugerido
topupDisputeOpen: Hay una disputa abierta en uno de los pagos de esta empresa, así que no se puede iniciar ninguna ampliación hasta que se resuelva. No se cobró nada.
topupPreviewTitle: Efecto provisional de esta ampliación
topupProvisional: Provisional: calculado ahora a partir del apoyo confirmado de otras empresas. Tu posición solo se fija cuando se confirma el pago, y el apoyo de otras empresas puede cambiar antes.
topupProposed: Ampliación propuesta
topupAfter: Apoyo si se confirma
topupRankNow: Posición ahora
topupRankAfter: Posición si se confirma
topupNotListed: No figura en el ranking: esta empresa no es elegible ahora mismo para una posición, así que no se muestra ninguna.
topupNoPosition: aún ninguna
topupPreviewWorking: Calculando el efecto provisional…
topupPreviewUnavailable: No se pudo calcular el efecto provisional en este momento. Aun así puedes pagar; nada de esto cambia el importe.
topupNoEntry: Las ampliaciones están disponibles cuando se confirma el pago de entrada de esta empresa. Todavía no hay una entrada a la que añadir apoyo.
topupDisabled: Las ampliaciones están desactivadas para esta campaña.
topupClosed: La campaña está cerrada, así que ahora no se puede pagar ninguna ampliación.
topupPricingMissing: No hay configuración de precios disponible, así que ahora no se puede pagar ninguna ampliación.
topupUnavailable: No se pudieron leer las condiciones de la ampliación en este momento. Recarga la página en un momento.
topupSettling: Un pago de ampliación de esta empresa terminó sin un pago confirmado. Si se pagó, la confirmación del proveedor aún está en camino y el apoyo aparecerá aquí cuando llegue; si no, se podrá iniciar una nueva ampliación después de las
topupResume: Ya hay una ampliación abierta para esta empresa, que mantiene sus condiciones hasta las
topupResumeCta: Continuar esa ampliación
topupPay: Continuar al pago seguro de la ampliación
topupProcessing: Gracias. El proveedor de pagos aún no ha confirmado la ampliación: volver a esta página no es una confirmación, y ninguna posición cambia hasta que se confirme. Es un pago de prueba: se registra solo para pruebas y nunca aparece en el ranking público.
topupCancelled: El pago de la ampliación se cerró sin pagar, así que no se cobró nada. Sigue abierto hasta la hora indicada abajo; continúalo para usarlo.
topupViewerOnly: Tu rol en esta empresa es Lector, de solo lectura: solo un Propietario o un Administrador puede añadir apoyo.
topupErrorBelowMinimum: El importe es inferior a la ampliación mínima.
topupErrorNoEntry: Esta empresa no tiene una entrada confirmada a la que añadir apoyo.
topupErrorDisabled: Las ampliaciones están desactivadas para esta campaña. No se cobró nada.
topupErrorQuoteChanged: Las condiciones de la ampliación cambiaron mientras decidías. Revísalas y continúa.
topupErrorPendingDiffers: Ya hay abierta una ampliación de otro importe para esta empresa, así que no se inició nada nuevo y no se cobró nada. El importe de abajo es el de esa ampliación abierta; continúala o espera a que caduque para iniciar otro importe.
topupErrorTooMany: Esta empresa ha iniciado hoy tres intentos de pago (entrada y ampliaciones juntas) que no terminaron en un pago confirmado. No se cobró nada; mañana se podrá iniciar uno nuevo. Los pagos correctos no cuentan para este límite.
topupErrorDisputeOpen: Hay una disputa abierta en uno de los pagos de esta empresa, así que no se puede iniciar ninguna ampliación hasta que se resuelva. No se cobró nada.
topupDailyCap: Esta empresa ha alcanzado su límite diario de ampliaciones: en cualquier periodo de 24 horas cuentan las ampliaciones pagadas, o aún abiertas o en confirmación. El límite protege contra las pruebas con tarjetas. No se cobró nada. Se podrá iniciar una nueva ampliación cuando una anterior tenga más de 24 horas, o pide al soporte una excepción temporal.
topupErrorDailyCap: Esta empresa ha alcanzado su límite diario de ampliaciones (pagadas, abiertas o en confirmación en las últimas 24 horas), que protege contra las pruebas con tarjetas. No se cobró nada. Se podrá iniciar una nueva ampliación cuando una anterior tenga más de 24 horas, o pide al soporte una excepción temporal.
topupLeftOne: Hoy queda 1 ampliación
topupLeftMany: Hoy quedan {n} ampliaciones
topupLeftNone: Hoy no quedan ampliaciones
signUpUnavailable: El registro no está disponible temporalmente. Inténtalo de nuevo más tarde.
verificationMailDeferred: Tu cuenta se ha creado, pero ahora no se ha podido enviar el correo de confirmación. Inicia sesión y pide una nueva confirmación desde tu cuenta.
`);
