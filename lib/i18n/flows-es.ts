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
paymentJoinNote: El pago no está abierto. Una empresa aprobada ve desbloquearse su paso de pago en la página de la solicitud, pero el proceso de pago no está construido y las condiciones de pago, reembolso y cancelación no son definitivas, así que no se puede iniciar ningún pago y nada en este sitio recoge datos de tarjeta.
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
paymentGapsTitle: Por qué aún no se puede completar el pago
paymentGapCheckout: El proceso de pago aún no está construido. No se puede iniciar ningún pago, no se recogen datos de tarjeta en ningún sitio y nada en esta página cobra dinero.
paymentGapTerms: Las condiciones de pago, reembolso y cancelación no están ultimadas. Origin Trophy no cobrará a ninguna empresa antes de que existan y las hayas aceptado.
paymentNoAmount: Aquí no se muestra ningún precio a propósito: el nivel de entrada lo calcula el servidor cuando se construya el proceso de pago, y dar una cifra antes no sería vinculante.
paymentRoleReadOnly: Tu rol en esta empresa es Lector, de solo lectura. Iniciar un pago quedará limitado a un Propietario o un Administrador, y ni siquiera eso bastará: el paso de esta empresa debe desbloquearlo la aprobación del equipo de revisión, y el pago debe estar abierto por nuestra parte.
paymentRoleMayPayLocked: Tu rol en esta empresa es Propietario o Administrador, el rol que exigirá un pago. Por sí solo no desbloquea nada: el paso permanece cerrado para esta empresa hasta que lo apruebe el equipo de revisión, y cerrado para todos los roles hasta entonces. Además, el pago debe estar abierto por nuestra parte, y no lo está.
paymentRoleMayPayUnlocked: Tu rol en esta empresa es Propietario o Administrador, el rol que exigirá un pago. Aun así, eso no significa que se pueda pagar: la aprobación de la empresa es solo una de las condiciones, y las enumeradas arriba son nuestras y aún no se cumplen.
paymentNothingCreated: No se ha pedido, cobrado ni reservado nada, y esta página no ha creado ni prometido ninguna posición en el ranking.
unauthorized: Debes iniciar sesión para hacer eso.
emailUnverifiedGate: Primero confirma el correo de tu cuenta.
languageSaveFailed: Has iniciado sesión, pero no se pudo guardar el idioma de tus correos. Inténtalo de nuevo o
languageSaveContinue: continúa a tu cuenta
languageSaveRetryCta: Reintentar guardar el idioma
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
`);
