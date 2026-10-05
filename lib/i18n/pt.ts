import { parseCatalog } from "./parse.ts";
export const pt=parseCatalog("pt",`
language: Idioma
rankings: Classificação
countries: Países
sectors: Setores
entry: Empresas fundadoras
chapter: O CAPÍTULO FUNDADOR
titleA: Seu lugar no
titleB: palco mundial.
hero: O mundo vai notar você. A questão é se antes da sua concorrência. Primeiro, um ranking por apoio pago; depois, competições em que a habilidade decide.
discover: Quero aparecer
preparing: Lançamento em breve. Grandes coisas levam um momento.
ambition: POUCOS NOMES. UM PÓDIO.
explore: Ver o pódio
board: Classificação patrocinada de fundadores
boardDesc: Visibilidade global ordenada pelo apoio promocional elegível confirmado.
all: Todas as empresas
empty: O pódio está vazio. Por enquanto.
emptyDesc: Assim que as primeiras empresas forem aprovadas e pagarem, você as verá aqui. Não inventamos ninguém, nem a ordem.
unavailable: Indisponível no momento
retry: Tente novamente em instantes.
sponsored: PATROCINADO / COMERCIAL
disclosure: A posição reflete o apoio promocional pago elegível confirmado, não a qualidade da empresa. Mais apoio significa posição superior. Empates consideram a confirmação mais antiga do total atual e depois o ID da empresa. Reembolsos e estornos removem apoio inelegível. Pagamentos não compram resultados de Games nem o troféu anual.
next: O PRÓXIMO CAPÍTULO · EM DESENVOLVIMENTO
gamesTitle: Inteligência. Estratégia. Habilidade.
gamesDesc: Origin Games reunirá empresas verificadas em desafios competitivos. Os jogos estão em desenvolvimento; não há partidas ou resultados ativos. Jogar e desafiar empresas exigirá cadastro e vínculo empresarial verificado.
gamesRule: Aqui o dinheiro já não ajuda. O apoio de pré-temporada compra visibilidade, não um resultado de Games nem o troféu anual.
joinTitle: Alguém será o primeiro. Por que não você?
joinDesc: As empresas fundadoras colocam o Origin Trophy em movimento e são as primeiras a ocupar um lugar no ranking patrocinado. Você chegou cedo. Isso é raro.
step1: Verifique sua empresa
step1Desc: Verifique seu e-mail profissional, os dados da empresa e sua autorização para representá-la.
step2: Escolha seu apoio
step2Desc: Confira o mínimo de entrada, as condições e o efeito de contribuições adicionais antes de pagar.
step3: Entre na classificação patrocinada
step3Desc: Empresas aprovadas aparecem após a confirmação de um pagamento elegível.
closed: As inscrições ainda não estão abertas
closedDesc: O cadastro seguro e os pagamentos estão em preparação. Este site não recebe pagamentos.
prices: Mínimos previstos: 25 EUR para as primeiras 10 empresas pagantes, 50 EUR para empresas 11–100 e depois 100 EUR. Founding Ten reconhece a ordem de entrada, não a posição, e não concede crédito na classificação nem vantagem em Games. Apoio elegível adicional pode melhorar a posição. As condições finais e a versão de preços serão mostradas antes do pagamento.
terms: Condições de participação
privacy: Privacidade
commercial: Informação comercial
preseason: Regras da pré-temporada
refunds: Reembolsos
verification: Verificação de empresas
draft: RASCUNHO PRÉ-LANÇAMENTO · SUJEITO A REVISÃO
draftDesc: Esta página descreve o produto planejado. As condições finais revisadas serão publicadas antes de abrir inscrições e pagamentos.
termsText: Identidade do operador, contatos, condições contratuais e solução de disputas serão publicados antes da participação paga. A pré-temporada oferece visibilidade promocional identificada; Games e o troféu competitivo anual são separados.
privacyText: Responsável, fornecedores, finalidades, prazos de retenção e contatos de privacidade estão sendo documentados. Esta versão não recebe solicitações nem pagamentos. A hospedagem pode tratar dados técnicos de requisições. O idioma escolhido fica em um cookie de preferência; a política final descreverá esses processos.
adsText: Publicidade é separada do apoio à classificação. Comprar anúncios não gera crédito, salvo quando a oferta identifica explicitamente um componente separado de apoio elegível.
eligibilityText: A entrada paga exige e-mail profissional verificado, análise da empresa e autorização do representante. Categorias elegíveis e datas da campanha serão publicadas antes dos pagamentos.
refundsText: Esta versão não recebe pagamentos. Condições de reembolso, cancelamento, faturamento e tributos serão publicadas antes dos pagamentos. Reembolsos e estornos confirmados removem o apoio inelegível correspondente; o histórico de auditoria permanece.
verificationText: Controle do e-mail, vínculo com o domínio, dados da entidade e autorização do representante são verificações separadas. Um e-mail verificado não comprova sozinho autoridade empresarial. Um perfil verificado indica análise concluída pela plataforma, não avaliação independente de qualidade, solvência ou desempenho competitivo.
position: Posição patrocinada
company: Empresa
support: Apoio elegível
companyCount: Empresas
clear: Limpar filtros
filtered: Visualização filtrada · As posições mantêm a classificação mundial
back: Voltar
download: Baixar cartão de visibilidade patrocinada
verified: Empresa verificada
countriesDesc: Explore a visibilidade patrocinada confirmada por país.
sectorsDesc: Explore a visibilidade patrocinada confirmada por setor.
install: Adicionar à tela inicial
installDesc: Tenha Origin Trophy no seu telefone.
ios: No Safari, abra Compartilhar e escolha Adicionar à Tela de Início.
installed: Origin Trophy está sendo adicionado ao dispositivo.
installLater: Você pode adicionar Origin Trophy pelo menu do navegador.
skip: Pular introdução
replay: Repetir introdução
chooseTitle: Qual é o seu lugar?
chooseBusiness: Uma empresa
chooseBusinessDesc: Uma marca que quer ser vista
choosePerson: Uma pessoa
choosePersonDesc: Alguém que quer ser visto
chooseLater: Só estou espiando
peopleNav: Pessoas
peopleHero: A maioria só assiste. Você não. Um ranking de pessoas por apoio pago, separado das empresas.
peopleBoard: Ranking patrocinado de pessoas
peopleEmpty: O primeiro lugar está livre. Surpreendentemente.
peopleEmptyDesc: As pessoas têm o seu próprio ranking, nunca misturado com empresas. Ainda não há ninguém listado e não mostramos perfis de exemplo.
peopleOpening: Os perfis de pessoas abrem em breve. Já pode criar a sua conta. Você vai ver.
peopleCta: Criar conta
peopleDisclosure: A posição reflete o apoio promocional pago elegível confirmado, não o valor, o talento ou a popularidade de uma pessoa. Mais apoio significa posição superior. Empates consideram a confirmação mais antiga do total atual e depois o ID do perfil. Reembolsos e estornos removem apoio inelegível. Pagamentos não compram resultados de Games nem o troféu anual.
disclosureLead: Sim, aqui dá para comprar uma posição. Talento, não.
visionImagine: Imagine.
visionFree: O primeiro lugar mundial ainda está livre.
visionTaken: O primeiro lugar mundial está ocupado. Por quanto tempo?
visionWin: Número um. Agora mantenha.
visionYou: VOCÊ
visionContinue: Continuar para o site
visionPeople: Pessoas na Terra
visionOne: Só um será o primeiro.
previewPrompt: Experimente: escreva o nome da sua empresa.
previewPlaceholder: Nome da empresa
previewNote: Apenas uma prévia na sua tela. Nada é salvo nem publicado.
previewTag: PRÉVIA
foundingOpen: Vagas Founding Ten livres
waitlistTitle: Um e-mail quando o Founding Ten abrir.
waitlistDesc: Os pagamentos abrem como um evento de lançamento, depois do anúncio. Deixe seu e-mail e escreveremos quando isso acontecer. Entrar na lista não cobra nada e não reserva nada.
waitlistEmail: E-mail
waitlistKind: Eu sou
waitlistKindCompany: Uma empresa
waitlistKindPerson: Uma pessoa
waitlistCompany: Nome da empresa (opcional)
waitlistConsent: Enviem-me um e-mail quando o Founding Ten abrir.
waitlistSubmit: Entrar na lista de espera
waitlistSending: Enviando…
waitlistThanks: Obrigado. Enviaremos um link de confirmação para este endereço. Você entra na lista quando confirmar.
waitlistInvalidEmail: Informe um endereço de e-mail válido.
waitlistConsentNeeded: Marque a caixa se quiser que escrevamos para você.
waitlistFailed: Algo deu errado e nada foi salvo. Tente novamente.
waitlistBusy: Muitas tentativas. Aguarde um pouco e tente novamente.
waitlistNote: Usamos seu endereço apenas para escrever sobre a abertura do Founding Ten, e cada mensagem traz um link para cancelar a inscrição.
waitlistConfirmTitle: Confirme seu e-mail
waitlistConfirmCta: Confirmar meu e-mail
waitlistConfirmed: Confirmado. Escreveremos quando o Founding Ten abrir.
waitlistConfirmFailed: Este link é inválido, expirou ou já foi usado.
waitlistUnsubscribeTitle: Cancelar inscrição
waitlistUnsubscribeCta: Cancelar inscrição
waitlistUnsubscribed: Inscrição cancelada. Não escreveremos mais sobre o Founding Ten.
waitlistUnsubscribeFailed: Este link de cancelamento não é válido.
waitlistUnsubscribeLink: Mudou de ideia? Cancelar inscrição
waitlistPolicy: Lista de espera: se você pedir para receber um e-mail quando o Founding Ten abrir, guardamos seu endereço de e-mail, se você é empresa ou pessoa, um nome de empresa opcional, seu idioma e quando e com qual texto você concordou. Enviamos um e-mail de confirmação e, depois que você confirmar, escreveremos sobre a abertura. Cada mensagem traz um link para cancelar a inscrição. O cancelamento interrompe novos e-mails e mantemos um registro de que ele ocorreu. A política final indicará os prazos de retenção.
`);
