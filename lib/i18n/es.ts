import { parseCatalog } from "./parse.ts";
export const es=parseCatalog("es",`
language: Idioma
rankings: Clasificación
countries: Países
sectors: Sectores
entry: Empresas fundadoras
chapter: EL CAPÍTULO FUNDADOR
titleA: Tu lugar en el
titleB: escenario mundial.
hero: El mundo se fijará en ti. La pregunta es si antes que en tu competencia. Primero, un ranking por apoyo pagado; después, competiciones donde decide la habilidad.
discover: Quiero que me vean
preparing: Lanzamos pronto. Aún no hay pagos y verás las reglas antes de pagar.
ambition: POCOS NOMBRES. UN PODIO.
explore: Ver el podio
board: Clasificación patrocinada de fundadores
boardDesc: Visibilidad global ordenada por apoyo promocional admisible confirmado.
all: Todas las empresas
empty: El podio está vacío. El primer puesto está libre.
emptyDesc: En cuanto las primeras empresas estén aprobadas y hayan pagado, las verás aquí. No inventamos a nadie, ni ningún orden.
unavailable: No disponible en este momento
retry: Vuelve a intentarlo en unos instantes.
sponsored: PATROCINADO / COMERCIAL
disclosure: La posición refleja el apoyo promocional pagado admisible confirmado, no la calidad empresarial. Más apoyo significa una posición superior. En caso de empate, cuenta la confirmación más temprana del total actual y luego el ID de empresa. Los reembolsos y contracargos retiran el apoyo no admisible. Pagar no compra resultados de Games ni el trofeo anual.
next: EL PRÓXIMO CAPÍTULO · EN DESARROLLO
gamesTitle: Inteligencia. Estrategia. Habilidad.
gamesDesc: Origin Games reunirá empresas verificadas en desafíos competitivos. Los juegos están en desarrollo; no hay partidas ni resultados activos. Jugar y desafiar a otras empresas requerirá registro y pertenencia verificada a la empresa.
gamesRule: Aquí el dinero ya no ayuda. El apoyo de pretemporada compra visibilidad, no un resultado de Games ni el trofeo anual.
joinTitle: Alguien será el primero. ¿Por qué no tú?
joinDesc: Las empresas fundadoras ponen en marcha Origin Trophy y son las primeras en ocupar un lugar en el ranking patrocinado. Llegas a tiempo. Eso no pasa a menudo.
step1: Verifica tu empresa
step1Desc: Verifica tu correo laboral, los datos de la empresa y tu autorización para representarla.
step2: Elige tu apoyo
step2Desc: Revisa el mínimo de entrada, las condiciones y el efecto de aportes adicionales antes de pagar.
step3: Entra en la clasificación patrocinada
step3Desc: Las empresas aprobadas aparecen tras confirmar un pago admisible.
closed: El registro aún no está abierto
closedDesc: Estamos preparando el registro seguro y los pagos. Este sitio no cobra ningún pago.
prices: Mínimos previstos: 25 EUR para las primeras 10 empresas de pago, 50 EUR para las empresas 11–50 y después 100 EUR. Founding Ten reconoce el orden de entrada, no el puesto, y no otorga crédito de clasificación ni ventajas en Games. El apoyo admisible adicional puede mejorar la posición. Las condiciones finales y la versión de precios se mostrarán antes del pago.
terms: Condiciones de participación
privacy: Privacidad
commercial: Información comercial
preseason: Reglas de pretemporada
refunds: Reembolsos
verification: Verificación de empresas
draft: BORRADOR PREVIO AL LANZAMIENTO · SUJETO A REVISIÓN
draftDesc: Esta página describe el producto previsto. Las condiciones finales revisadas se publicarán antes de abrir el registro y los pagos.
termsText: La identidad del operador, los contactos, las condiciones contractuales y la resolución de disputas se publicarán antes de la participación de pago. La pretemporada ofrece visibilidad promocional identificada; Games y el trofeo competitivo anual son independientes.
privacyText: Estamos documentando al responsable, los proveedores, las finalidades, la conservación y los contactos de privacidad. Esta versión no recibe solicitudes ni pagos. El alojamiento puede procesar datos técnicos de las peticiones. El idioma elegido se guarda en una cookie de preferencias; la política final describirá estos procesos.
adsText: La publicidad es independiente del apoyo a la clasificación. Comprar un anuncio no añade crédito salvo que la oferta identifique expresamente un componente separado de apoyo admisible.
eligibilityText: La entrada de pago requiere correo laboral verificado, revisión empresarial y autorización del representante. Las categorías admisibles y fechas de campaña se publicarán antes de abrir los pagos.
refundsText: Esta versión no cobra pagos. Las condiciones de reembolso, cancelación, facturación e impuestos se publicarán antes de abrir los pagos. Los reembolsos y contracargos confirmados eliminan el apoyo no admisible correspondiente; el historial de auditoría se conserva.
verificationText: El control del buzón, la vinculación al dominio, los datos de la entidad y la autorización del representante son verificaciones distintas. Un buzón verificado no demuestra por sí solo autoridad empresarial. Una ficha verificada indica revisión de la plataforma, no evaluación independiente de calidad, solvencia o rendimiento competitivo.
position: Posición patrocinada
company: Empresa
support: Apoyo admisible
companyCount: Empresas
clear: Borrar filtros
filtered: Vista filtrada · Las posiciones conservan el rango mundial
back: Volver
download: Descargar tarjeta de visibilidad patrocinada
verified: Empresa verificada
countriesDesc: Explora la visibilidad patrocinada confirmada por país.
sectorsDesc: Explora la visibilidad patrocinada confirmada por sector.
install: Añadir a la pantalla de inicio
installDesc: Lleva Origin Trophy en tu teléfono.
ios: En Safari, abre Compartir y elige Añadir a la pantalla de inicio.
installed: Origin Trophy se está añadiendo a tu dispositivo.
installLater: Puedes añadir Origin Trophy desde el menú del navegador.
skip: Saltar introducción
replay: Repetir introducción
chooseTitle: ¿Cuál es tu lugar?
chooseBusiness: Una empresa
chooseBusinessDesc: Ocupa un puesto en el ranking de empresas. Desde {first} EUR.
choosePerson: Una persona
choosePersonDesc: Tu propio ranking, separado del de las empresas.
chooseLater: Solo echo un vistazo
peopleNav: Personas
peopleHero: La mayoría solo mira. Tú no. Un ranking de personas según el apoyo pagado, separado de las empresas.
peopleBoard: Ranking patrocinado de personas
peopleEmpty: El primer puesto está libre. Sorprendentemente.
peopleEmptyDesc: Las personas tienen su propio ranking, nunca mezclado con empresas. Todavía no figura nadie y no mostramos perfiles de ejemplo.
peopleOpening: Los perfiles de personas abrirán pronto. Ya puedes crear tu cuenta. Ya verás.
peopleCta: Crear una cuenta
peopleDisclosure: La posición refleja el apoyo promocional pagado admisible confirmado, no el valor, el talento ni la popularidad de una persona. Más apoyo significa una posición superior. En caso de empate, cuenta la confirmación más temprana del total actual y luego el ID del perfil. Los reembolsos y contracargos retiran el apoyo no admisible. Pagar no compra resultados de Games ni el trofeo anual.
disclosureLead: Sí, aquí puedes comprar una posición. El talento, no.
visionImagine: Imagínalo.
visionFree: El primer puesto mundial sigue libre.
visionTaken: El primer puesto mundial está ocupado. ¿Por cuánto tiempo?
visionWin: Número uno. Ahora mantenlo.
visionYou: TÚ
visionContinue: Continuar al sitio
visionPeople: Personas en la Tierra
visionOne: Solo uno será el primero.
previewPrompt: Pruébalo: escribe el nombre de tu empresa.
previewPlaceholder: Nombre de la empresa
previewNote: Solo una vista previa en tu pantalla. No se guarda ni se publica nada.
previewTag: VISTA PREVIA
foundingOpen: Plazas Founding Ten libres
heroEyebrow: TEMPORADA FUNDACIONAL
homeTitleA: Que te vean
homeTitleB: antes que a la competencia.
homeLede: Un ranking patrocinado de empresas: más apoyo, mejor posición. La posición se compra, la calidad no. Los Games serán distintos: decide la habilidad, nunca el dinero.
claim: Reclamar tu puesto
seeBoard: Ver el ranking
foundingTitle: Las primeras {limit} empresas desde {first} EUR. Luego {next}, luego {later}.
foundingBody: Precios previstos: 25 EUR para las primeras 10, 50 EUR para las empresas 11 a 50 y después 100 EUR. La insignia Founding Ten se queda contigo y no suma posición. La entrada mínima no es una posición garantizada. Verás las condiciones finales antes de pagar.
foundingLeft: Quedan {open} de {limit} puestos a {price} EUR.
foundingThen: Después, {next} EUR.
foundingFull: Founding Ten está completo.
foundingNow: Ahora, {next} EUR.
foundingRule: Un puesto cuenta cuando el pago está confirmado.
chooseBusinessDescSoon: Ocupa un puesto en el ranking de empresas. Entrada prevista desde {first} EUR.
chooseBusinessDescBare: Ocupa un puesto en el ranking de empresas.
foundingTitleShort: Las primeras {limit} empresas desde {first} EUR. Después el precio sube.
foundingTitleSoon: Las primeras {limit} empresas a {first} EUR previstos. Después el precio sube.
foundingTitleBare: Las primeras {limit} empresas. Después el precio sube.
foundingSoon: Founding Ten: {taken} de {limit} ocupados por ahora. Abrimos pronto.
emptyNote: Te publicaremos solo tras la aprobación y el pago.
emptyClaim: Ocupar el primer puesto desde {price} EUR
`);
