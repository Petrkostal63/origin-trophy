import type { LegalTranslation } from "./types.ts";

export const es:LegalTranslation={
notice:"Esta es una traducción a título informativo. Solo las versiones checa e inglesa son vinculantes; si difieren, prevalece la checa.",
termsNotice:"Esta es una traducción a título informativo. Solo la versión inglesa es vinculante, y es la que se acepta al enviar una solicitud.",
original:"Leer la versión vinculante",
privacy:String.raw`
# Política de privacidad

Vigente desde el 26 de octubre de 2026. Esta es una traducción; prevalece la versión checa.

## 1. Responsable

1.1. El responsable es **Petr Košťál**, empresario individual registrado según la Ley checa de actividades comerciales, número de identificación (IČO) **09724184**, domicilio comercial **Kněžská 28, 580 01 Šlapanov, República Checa** («nosotros»). Contacto para asuntos de datos personales: **office@origintrophy.com**.

1.2. No hemos designado un delegado de protección de datos, ya que no estamos obligados.

1.3. Esta política explica qué datos tratamos sobre ti, por qué, con qué base jurídica, a quién los comunicamos y qué derechos tienes. Seguimos el Reglamento (UE) 2016/679 (RGPD) y la Ley checa n.º 110/2019 sobre el tratamiento de datos personales.

## 2. Qué datos tratamos y por qué

| Finalidad | Datos | Base jurídica | Conservación |
|---|---|---|---|
| Cuenta e inicio de sesión, verificación del correo, seguridad | correo, hash de la contraseña, datos de verificación, registros de seguridad (por ejemplo inicios de sesión fallidos) | ejecución del contrato; interés legítimo (seguridad) | durante la vida de la cuenta y 30 días tras su cierre; registros de seguridad como máximo 12 meses |
| Solicitud de empresa y revisión | nombre y datos de la empresa, país, sector, sitio web oficial, nombre y cargo del representante, verificación del dominio o del correo de trabajo, logotipo aprobado, versión de las condiciones aceptadas | ejecución del contrato (medidas precontractuales); interés legítimo (comprobar la autenticidad, prevenir abusos) | durante la inclusión y 3 años después de su fin |
| Pagos | importe, fecha, estado del pago, identificadores de Stripe, nivel de precio, reembolsos y disputas, datos de facturación; **no guardamos números de tarjeta, los trata Stripe** | ejecución del contrato; obligación legal (contabilidad, impuestos) | registros fiscales y contables 10 años |
| Clasificación y registro de auditoría | apoyo, recálculos de la clasificación, decisiones del operador | interés legítimo (transparencia, prevención del fraude); obligación legal | 10 años después del pago al que se refiere el registro |
| Soporte y reembolsos | contenido del mensaje, correo, detalles de la solicitud | ejecución del contrato; interés legítimo | 3 años tras su resolución |
| Correos de servicio (verificación, pagos, seguridad, estado de la solicitud) | correo, contenido del mensaje, estado de entrega | ejecución del contrato; interés legítimo | con la cuenta; registros de entrega como máximo 12 meses |
| Avisos de clasificación a miembros de la empresa (superada, top tres, primer puesto) | correo, nombre de la empresa, posición, estado de entrega | ejecución del contrato (información sobre el servicio pagado); se puede desactivar en la cuenta | con la cuenta; registros de entrega 12 meses como máximo |
| Aviso al dominio de la empresa tras aprobación automática | nombre de la empresa, dominio, fecha | interés legítimo (evitar la suplantación) | con el registro de la solicitud |
| Entradas de personas en la clasificación | nombre público (a menudo un seudónimo), país, ámbito, confirmación de ser mayor de 18 y de actuar por cuenta propia, foto opcional con confirmación del derecho a usarla y sus datos técnicos (tipo, tamaño, suma de control), tus envíos y las decisiones de revisión con sus motivos | ejecución del contrato; interés legítimo (moderación, prevención de suplantación) | con la cuenta; la foto hasta que se sustituya o se cierre la cuenta; envíos y decisiones de revisión en el registro de auditoría 10 años desde la decisión |
| Lista de espera | correo, si eres empresa o particular, nombre de empresa opcional, idioma, fecha y texto del consentimiento | **consentimiento** | hasta que se retire el consentimiento, como máximo 3 años desde que se dio; constancia de la baja el tiempo necesario para acreditarla |
| Correos de marketing (novedades) | correo, preferencias, fecha y texto del consentimiento, estado de entrega | **consentimiento separado** | hasta que se retire el consentimiento |
| País del visitante mostrado en la portada | Cloudflare deduce el país de la dirección IP y solo se usa para construir la respuesta; **no lo guardamos** | interés legítimo | no se conserva |
| Funcionamiento y seguridad del sitio | dirección IP, datos del dispositivo y del navegador, registros técnicos | interés legítimo | como máximo 30 días |

2.2. El consentimiento de marketing está **separado** de la cuenta y de los mensajes de servicio y no es condición para usar el servicio. Los mensajes de servicio, seguridad y pago son necesarios para operar y no se desactivan al darse de baja del marketing.

2.3. Los datos de la empresa, o el nombre público de un particular, se muestran públicamente según las reglas del tablero (nombre, logotipo aprobado, país, sector, posición patrocinada y apoyo). Los datos de inicio de sesión y de pago nunca se muestran públicamente. De los particulares nunca se muestra la identidad real, solo el nombre público elegido. De una persona también se muestra la foto aprobada, si la añadió; una persona revisa cada nombre y foto antes de mostrarlos.

2.4. Por favor, no introduzcas en los formularios categorías especiales de datos (por ejemplo de salud) ni datos innecesarios.

## 3. Quién recibe los datos

Solo compartimos datos con los proveedores que necesitamos para operar, mediante acuerdos de tratamiento de datos.

| Destinatario | Función | Finalidad |
|---|---|---|
| **Cloudflare, Inc.** | encargado | alojamiento de la aplicación y la base de datos (base de datos bajo jurisdicción de la UE), protección y entrega del sitio, DNS, deducción del país a partir de la IP, evaluación asistida por IA de las solicitudes de empresas (Workers AI: datos de la empresa y texto de su sitio web, no el correo del solicitante) |
| **Resend, Inc.** | encargado | envío de correos de servicio y de lista de espera |
| **Stripe** (Stripe Payments Europe, Ltd.) | encargado, y responsable independiente para sus propias obligaciones (prevención del fraude, regulación) | procesamiento de pagos, reembolsos, disputas |
| **Google Ireland Ltd.** (Google Workspace) | encargado | buzón operativo y correspondencia de soporte |
| Contable y asesor fiscal | encargado o responsable independiente | contabilidad e impuestos |
| Autoridades públicas | destinatario | cuando lo exija la ley |

No vendemos datos personales.

3.2. **Transferencias fuera de la UE/EEE:** algunos proveedores (Cloudflare, Resend, Stripe, Google) pueden tratar datos en Estados Unidos. Nos basamos en la decisión de adecuación de la Comisión Europea (EU-US Data Privacy Framework) para los proveedores certificados y, en otro caso, en cláusulas contractuales tipo.

## 4. Conservación

4.1. Solo conservamos los datos durante los plazos de la tabla anterior. Después los eliminamos o anonimizamos.

4.2. **Cerrar una cuenta no elimina los registros que debemos conservar por ley o para defender reclamaciones**, por ejemplo registros contables y fiscales, registros de pagos, reembolsos y disputas, o el registro de auditoría de la clasificación. Esos datos se conservan de forma restringida y solo para ese fin.

4.3. Conservamos los consentimientos y su retirada el tiempo necesario para demostrar que diste o retiraste el consentimiento.

## 5. Tus derechos

Tienes derecho de **acceso** a tus datos, de **rectificación**, de **supresión** (salvo los datos que debemos conservar), de **limitación** del tratamiento, de **portabilidad** de los datos facilitados en virtud de un contrato o consentimiento, de **oposición** al tratamiento basado en el interés legítimo y a la mercadotecnia directa, y a **retirar el consentimiento** en cualquier momento (la retirada no afecta al tratamiento anterior). Envía tus solicitudes a **office@origintrophy.com**. Normalmente respondemos en el plazo de un mes y podemos pedirte que acredites tu identidad.

5.2. Puedes darte de baja de los correos de marketing y de la lista de espera mediante el enlace de cada mensaje. La baja es gratuita y no afecta a los mensajes de servicio.

5.3. Tienes derecho a **presentar una reclamación ante una autoridad de control**: en la República Checa, la Oficina de Protección de Datos Personales (Úřad pro ochranu osobních údajů), Pplk. Sochora 27, 170 00 Praga 7, www.uoou.gov.cz, o la autoridad de tu lugar de residencia.

5.4. No tomamos decisiones basadas únicamente en el tratamiento automatizado con efectos jurídicos o significativamente similares. La clasificación se calcula según la regla publicada a partir de pagos confirmados, no de una evaluación sobre ti. Las solicitudes pueden aprobarse automáticamente cuando todas las comprobaciones se superan con claridad; un rechazo siempre lo decide una persona, y puedes pedir en office@origintrophy.com que una persona revise cualquier decisión automática.

## 6. Seguridad

Protegemos los datos con medidas técnicas y organizativas: transporte cifrado, hashes de contraseñas en lugar de contraseñas, acceso restringido del operador, mensajes verificados de los proveedores de pago y correo, registros de auditoría y claves secretas separadas del código. Te informaremos de una brecha de seguridad que te ponga en riesgo, tal como exige la ley.

## 7. Cookies

Solo usamos cookies esenciales: inicio de sesión (ot_session), protección de formularios (ot_csrf) y recordar el idioma elegido (ot-language) y si eres empresa o particular (ot-world). Tu navegador también guarda, en el almacenamiento local, si activaste los sonidos de la interfaz. No usamos cookies analíticas ni publicitarias. Si alguna vez las introducimos, primero te pediremos el consentimiento.

## 8. Edad

El servicio es para empresas y adultos. Solo una persona mayor de 18 años puede crear una cuenta individual, y no tratamos a sabiendas datos de personas más jóvenes.

## 9. Cambios

Te informaremos con antelación de un cambio importante en el sitio o por correo. La versión vigente siempre se publica aquí con su fecha de entrada en vigor.
`,
policies:{
commercial:String.raw`
# Aviso comercial

Vigente desde el 26 de octubre de 2026. Prevalece la versión checa; esta es una traducción.

## Qué es el tablero patrocinado

El tablero de empresas de Origin Trophy es **visibilidad comercial pagada**. El orden lo fija el apoyo promocional elegible confirmado total que ha pagado una empresa. Más apoyo significa una posición patrocinada más alta.

## Qué no significa una posición

- No es una valoración de la calidad, solvencia, fiabilidad o éxito de una empresa.
- No es una recomendación independiente ni un resultado competitivo.
- Los futuros resultados de los Origin Games y el trofeo anual no se pueden comprar. Solo los decide el rendimiento.

## Cómo se calcula el orden

- Solo cuenta el apoyo confirmado. Un pago que aún espera confirmación no cuenta.
- En caso de empate, se queda delante la empresa que alcanzó antes su importe actual. Si eso no decide, decide el identificador interno de la empresa.
- Los pagos reembolsados y retrocedidos se retiran del apoyo.

## Publicidad

La publicidad está separada del apoyo al tablero. Comprar publicidad nunca mueve a una empresa en el tablero. El apoyo al tablero, la publicidad y los futuros Games se llevan en registros separados.

## Operador

Origin Trophy lo gestiona Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, República Checa. Contacto: office@origintrophy.com. Inscrito en el Registro Mercantil de Oficios checo.
`,
preseason:String.raw`
# Reglas de la pretemporada

Vigente desde el 26 de octubre de 2026. Prevalece la versión checa; esta es una traducción.

## Quién puede participar

- Una empresa con correo de trabajo verificado, datos verificados y una persona facultada para representarla.
- Cada solicitud se revisa antes del pago: se aprueba automáticamente cuando todas las comprobaciones automáticas se superan con claridad; si no, decide una persona. Sin aprobación no es posible pagar.
- Solo quien está facultado para representar a una empresa puede solicitar por ella, y es responsable de los datos que envía.

## Entrada e importes mínimos

| Orden de entrada | Entrada mínima | Además |
|---|---|---|
| 1.ª a 10.ª empresa | 25 € | insignia Founding Ten |
| 11.ª a 100.ª empresa | 50 € | |
| desde la 101.ª empresa | 100 € | |

- El mínimo asegura la entrada al tablero, no una posición. La posición la decide solo el apoyo confirmado total.
- El orden de entrada sigue el momento en que se confirma cada pago.
- Ves el importe exacto y las condiciones antes de pagar. Se aplica la lista de precios mostrada en el momento del pago.

## Añadir apoyo

Se puede añadir apoyo en cualquier momento. Por seguridad, como máximo se pueden iniciar 3 recargas en 24 horas.

## Founding Ten

Las diez primeras empresas por orden de entrada confirmada reciben la insignia Founding Ten. Premia el orden de entrada, nunca el importe, y no es una posición en el tablero. Si el pago de entrada se reembolsa por completo o se pierde una disputa, el puesto termina como si la empresa nunca hubiera entrado: las empresas siguientes suben y la empresa puede volver a entrar.

## Qué se muestra

El tablero muestra el nombre, el país, el sector y el apoyo confirmado de la empresa. El logotipo solo aparece una vez aprobado. Cada empresa tiene su propia página y una tarjeta para compartir.

## Cambios

Podemos cambiar estas reglas para pagos futuros y anunciaremos un cambio con antelación en el sitio. Las nuevas reglas nunca se aplican retroactivamente a pagos confirmados.
`,
refunds:String.raw`
# Reembolsos y cancelación

Vigente desde el 26 de octubre de 2026. Prevalece la versión checa; esta es una traducción.

## Cuándo se abren los pagos

Los pagos aún no están abiertos. Estas condiciones se aplican desde el momento en que los abramos. Antes de cada pago ves el importe y las condiciones.

## Para qué es un pago

La entrada y el apoyo pagan un servicio de visibilidad. El servicio empieza cuando la empresa aparece en el tablero, inmediatamente después de confirmarse el pago. Las empresas compran como parte de su actividad, por lo que no se aplica el plazo de desistimiento de 14 días que la ley da a los consumidores.

## Cuándo reembolsamos

- **Un pago hecho por error o duplicado:** escribe a office@origintrophy.com en un plazo de 14 días y lo reembolsamos íntegramente.
- **Un error por nuestra parte** (por ejemplo, la empresa no apareció en el tablero tras pagar): reembolsamos el pago íntegramente.
- Cualquier otra solicitud se estudia de forma individual.

Los reembolsos vuelven por el mismo camino por el que llegó el dinero, a través del proveedor de pagos Stripe.

## Qué hace un reembolso en el tablero

- Un importe reembolsado o retrocedido se retira del apoyo, y la empresa puede bajar.
- Si se reembolsa toda la entrada, la empresa sale del tablero y pierde su puesto entre las primeras entradas (incluidas las Founding Ten). Puede volver a entrar.
- El historial de pagos y reembolsos permanece en nuestros registros, como exige la contabilidad. Nunca se muestra públicamente.

## Disputas bancarias

Si una empresa disputa un pago con su banco, el apoyo sigue contando hasta que se resuelva la disputa. Si la empresa gana, el apoyo se retira. Escríbenos primero; así la mayoría de las cosas se resuelven más rápido.

## Contacto

Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, República Checa, office@origintrophy.com. Inscrito en el Registro Mercantil de Oficios checo.
`,
verification:String.raw`
# Verificación de empresas

Vigente desde el 19 de octubre de 2026. Prevalece la versión checa; esta es una traducción.

## Qué verificamos

- **El correo de la cuenta:** confirmado mediante un enlace que enviamos.
- **Un correo de trabajo:** una dirección en el dominio de la empresa, confirmada mediante un enlace.
- **Los datos de la empresa:** el nombre, el país, el sector y otros datos de la solicitud.
- **El derecho a representar a la empresa:** confirmado por la persona que envía la solicitud.

## Cómo se aprueban las solicitudes

Cada solicitud pasa primero por comprobaciones automáticas. Cuando todas se superan con claridad, la empresa se aprueba automáticamente. Cuando no son concluyentes, decide una persona: aprueba la solicitud, la devuelve para cambios o la rechaza. El resultado se envía por correo.

Las comprobaciones automáticas confirman sobre todo que el solicitante controla un buzón en el dominio de la empresa, que el dominio no es nuevo y el sitio web funciona, y que el nombre de la empresa coincide y nadie más lo tiene aquí. Para empresas checas comparamos los datos con el registro ARES. Para empresas de otros lugares, el sitio web de la empresa debe mostrar su nombre y, además, su número de registro o una copia de esa página en el archivo de internet de más de seis meses de antigüedad. Una IA también evalúa el sitio web. Solo puede dejar pasar una solicitud o enviarla a una persona; nunca sustituye a las demás comprobaciones. Para ello transmitimos los datos de la empresa de la solicitud y el texto de su sitio web, no el correo del solicitante. La IA funciona en Cloudflare (Workers AI); si cambiamos de proveedor, lo diremos en la política de privacidad. El número de aprobaciones automáticas por día está limitado.

## Qué ven los visitantes

La página de cada empresa indica en qué se basa su verificación:

- **Empresa verificada:** una persona aprobó la solicitud.
- **Comprobada en el registro checo (ARES):** el registro ARES confirmó los datos de la empresa checa; el solicitante confirmó su derecho a representarla y comprobamos automáticamente su buzón en el dominio de la empresa.
- **Dominio verificado:** la empresa se aprobó automáticamente por su dominio y su sitio web de larga trayectoria, sin confirmación en un registro nacional.

## Qué significa y qué no significa la verificación

- Una empresa verificada significa que la plataforma ha completado sus comprobaciones en la medida descrita arriba.
- No es una valoración independiente de la calidad, la solvencia o el rendimiento.
- Un buzón verificado por sí solo no prueba el derecho a actuar en nombre de una empresa. Por eso el solicitante siempre lo confirma expresamente y, en una aprobación manual, también lo valora una persona.

## Logotipos

Un logotipo solo aparece públicamente después de que la empresa confirme que puede mostrarse y un revisor lo apruebe. Hasta entonces, solo lo ve la empresa.

## Cuando algo no está bien

Si descubrimos que los datos son falsos o que alguien solicitó sin tener derecho, podemos rechazar la solicitud o retirar a la empresa del tablero. Si tu empresa apareció sin tu conocimiento, escribe a office@origintrophy.com.
`,
prohibited:String.raw`
# Sectores y contenidos prohibidos

En vigor desde el 26 de octubre de 2026. Prevalece la versión checa; esto es una traducción.

## Empresas que no pueden unirse al tablero

- Bienes o servicios ilegales.
- La venta de armas o explosivos.
- Drogas.
- Servicios para adultos o sexuales.
- Juego de azar sin licencia.
- Esquemas piramidales o de marketing multinivel y promesas de enriquecimiento rápido.
- Servicios financieros no registrados y venta de tokens cripto.
- Odio o extremismo.
- Productos falsificados.
- Todo lo que infrinja sanciones.

## Contenidos que no pueden aparecer en nombres, logotipos, textos y enlaces

- Suplantar a otra persona o empresa.
- Marcas o logotipos ajenos sin derecho a usarlos.
- Contenido de odio.
- Contenido explícito.
- Afirmaciones engañosas.
- Enlaces a malware o phishing.

## Qué hacemos

- Rechazamos la solicitud, ocultamos el perfil de la empresa o la retiramos del tablero.
- Si la empresa no incumplió estas reglas, reembolsamos según la política de reembolsos.
- Si retiramos una empresa porque incumplió estas reglas, el servicio termina y sus pagos no se reembolsan, salvo la parte del servicio aún no prestada cuando la ley exija un reembolso.
- Si una empresa disputa un pago con su banco, sigue vigente la regla de la política de reembolsos: el apoyo cuenta hasta que se resuelva la disputa y se retira si la empresa gana.

## Cómo denunciar

Si ves una empresa o un contenido que incumple estas reglas, escribe a office@origintrophy.com, nuestro punto único de contacto según el Reglamento de Servicios Digitales de la UE (en checo o inglés). Indica el enlace de la página, qué está mal y por qué, y tu nombre y correo. Confirmamos la recepción y decidimos; si ocultamos o retiramos algo, explicamos el motivo a la empresa, que puede pedir una revisión.
`,
},
terms:{
  title:"Condiciones de participación para empresas",
  lead:"Estas son las condiciones para enviar una solicitud de empresa a Origin Trophy. Están escritas para leerse, no para saltárselas. Aceptarlas es obligatorio cada vez que se envía una solicitud o se vuelve a enviar a revisión.",
  sections:[
    {heading:"1. Qué cubren estas condiciones",points:[
      "Cubren el envío de una solicitud de empresa a Origin Trophy para su revisión y el reenvío de una solicitud corregida después de que un revisor haya pedido cambios.",
      "Enviar es una petición de revisión. No es una aprobación.",
      "Enviar no compra nada, y no se cobra ningún pago al enviar una solicitud.",
      "Enviar no garantiza ni que la empresa se publique ni ninguna posición en ninguna clasificación de Origin Trophy."]},
    {heading:"2. De qué eres responsable",points:[
      "La información de la empresa en la solicitud debe ser exacta.",
      "Debes estar autorizado para enviarla en nombre de la empresa que nombra.",
      "Confirmas ambas cosas por separado, en la declaración del representante del formulario de solicitud. Estas condiciones no sustituyen esa declaración, que sigue siendo obligatoria."]},
    {heading:"3. Revisión y publicación",points:[
      "Un revisor puede aprobar la solicitud, pedirte cambios o rechazarla.",
      "Una vez que un revisor la ha aprobado, y solo mientras el estado de publicación, verificación y moderación de la empresa lo permita, Origin Trophy puede mostrar públicamente los datos de perfil aprobados de la solicitud: el nombre público, el país, el sector, la descripción y el sitio web.",
      "Nada de la solicitud se muestra públicamente antes de esa aprobación.",
      "El logotipo de la empresa no está cubierto aquí. Solo se publica en virtud de la confirmación separada que das al subirlo, y solo después de que un revisor apruebe ese archivo exacto. Estas condiciones no añaden ningún otro derecho a usar el logotipo, el nombre de la empresa ni ninguna marca."]},
    {heading:"4. Clasificación patrocinada",points:[
      "Origin Trophy publica una clasificación patrocinada de empresas. La posición se ordena por el total actual de apoyo promocional elegible confirmado: un total mayor significa una posición más alta.",
      "Los reembolsos, retrocesiones, anulaciones y la pérdida de elegibilidad retiran el apoyo afectado de ese total cuando corresponda, y la posición se recalcula con lo que quede.",
      "Las posiciones cambian a medida que cambian los totales de otras empresas. Ninguna posición está garantizada y ninguna es permanente.",
      "Una posición en la clasificación patrocinada es visibilidad comercial pagada. No es una puntuación de calidad, ni una recomendación editorial, ni una clasificación de talento o fama, ni el resultado de ninguna competición.",
      "Empresas y personas son clasificaciones separadas y nunca se combinan.",
      "El apoyo pagado nunca puede comprar un resultado en los Origin Games ni en el trofeo competitivo anual. Están separados de la clasificación patrocinada y no se pueden comprar."]},
    {heading:"5. Estas no son condiciones de pago",points:[
      "Enviar una solicitud no cobra ningún pago ni recoge datos de pago o de tarjeta.",
      "Antes de que Origin Trophy cobre algo a una empresa, muestra el precio aplicable y las condiciones separadas de pago, reembolso y cancelación, que deben aceptarse por separado.",
      "Esas condiciones de pago, reembolso y cancelación están separadas de este documento, y aceptar este documento no es aceptarlas."]},
    {heading:"6. Qué se registra al aceptar",points:[
      "La versión exacta de estas condiciones, el momento en que las aceptaste, la solicitud para la que se aceptaron y la cuenta con la que habías iniciado sesión.",
      "Cada envío y cada reenvío registra su propia aceptación de la versión vigente en ese momento. Una aceptación anterior nunca se reutiliza para un envío posterior.",
      "Si este documento cambia, la nueva versión debe aceptarse antes de poder volver a enviar una solicitud. Las solicitudes enviadas bajo una versión anterior conservan la versión con la que se enviaron realmente."]},
  ],
  outsideHeading:"Qué queda fuera de este documento",
  outsidePoints:[
    "Las condiciones de pago, reembolso y cancelación. Son condiciones separadas y deben mostrarse y aceptarse antes de cualquier cobro.",
    "Las condiciones de privacidad y protección de datos.",
    "La identidad del operador, los datos de contacto y los procedimientos de resolución de disputas.",
    "Aceptar este documento no es aceptar ninguna de ellas, y este documento no las fija."],
},
};
