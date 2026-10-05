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
prices: Mínimos previstos: 25 EUR para as primeiras 10 empresas pagantes, 50 EUR para empresas 11–50 e depois 100 EUR. Founding Ten reconhece a ordem de entrada, não a posição, e não concede crédito na classificação nem vantagem em Games. Apoio elegível adicional pode melhorar a posição. As condições finais e a versão de preços serão mostradas antes do pagamento.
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
flowAuthSignIn: Iniciar sessão
flowAuthSignUp: Criar conta
flowAuthRegister: Registar
flowAuthEmail: Email
flowAuthPassword: Palavra-passe
flowAuthSignInTitle: Iniciar sessão no Origin Trophy
flowAuthSignInIntro: Usa o email e a palavra-passe com que te registaste.
flowAuthSignUpTitle: Cria a tua conta Origin Trophy
flowAuthSignUpIntro: O email de acesso pode ser pessoal. Mais tarde confirmarás um email profissional separado, durante a candidatura da empresa.
flowAuthPasswordHint: Pelo menos 12 caracteres. O comprimento importa mais do que os símbolos.
flowAuthSubmitting: A processar…
flowAuthSignInCta: Iniciar sessão
flowAuthSignUpCta: Criar conta
flowAuthHaveAccount: Já tens conta?
flowAuthNoAccount: Ainda não tens conta?
flowAuthSignUpAccepted: Verifica a caixa de entrada. Se esse endereço ainda não estiver registado, uma confirmação está a caminho.
flowAuthSignUpNeutral: Respondemos da mesma forma, esteja o endereço registado ou não. Esta página não permite descobrir quem tem conta.
flowAuthInvalidCredentials: Esta combinação de email e palavra-passe não foi aceite.
flowAuthSecondFactor: Código de verificação
flowAuthSecondFactorHint: O código de seis dígitos da tua aplicação de autenticação.
flowAuthSecondFactorWanted: Introduz o código de verificação da tua aplicação de autenticação.
flowAuthEmailRequired: Introduz o endereço de email da tua conta.
flowAuthPasswordRequired: Introduz a tua palavra-passe.
flowAuthPasswordTooShort: A palavra-passe deve ter pelo menos 12 caracteres.
flowAuthCredentialsRejected: Este email ou palavra-passe não foi aceite. Usa um endereço de email válido e uma palavra-passe com pelo menos 12 caracteres.
flowAuthGenericFailure: Algo correu mal. Nada foi guardado.
flowAuthRateLimited: Demasiadas tentativas. Espera um momento e tenta novamente.
flowAuthOffline: Não foi possível contactar o servidor. Verifica a ligação e tenta novamente.
flowAuthForgotPassword: Esqueceste-te da palavra-passe?
flowAuthMailDeferred: O envio de emails ainda não está ativo, por isso não é possível enviar uma mensagem neste momento. É trabalho previsto, não um erro teu.
flowAuthLocaleSaveFailed: Tens sessão iniciada, mas não foi possível guardar o idioma dos teus emails.
flowAuthContinueAccount: continuar para a tua conta
flowAuthRetryLocaleSave: Voltar a guardar o idioma
flowAuthServiceUnavailable: O início de sessão e o registo estão temporariamente indisponíveis. Tenta novamente mais tarde.
flowResetAccount: Conta
flowResetForgotTitle: Redefinir a palavra-passe
flowResetForgotIntro: Introduza o email com que se registou. Se pertencer a uma conta, enviamos uma ligação para escolher uma nova palavra-passe. A ligação só pode ser usada uma vez e expira numa hora.
flowResetForgotCta: Enviar ligação de redefinição
flowResetResetRequested: Se esse endereço pertencer a uma conta, a ligação de redefinição está a caminho. Verifique a caixa de entrada e, se não estiver lá, a pasta de spam.
flowResetResetTitle: Escolher uma nova palavra-passe
flowResetResetIntro: Escolha uma nova palavra-passe para a sua conta. Quando mudar, todas as sessões iniciadas serão terminadas.
flowResetResetCodeLabel: Código de redefinição
flowResetNewPassword: Nova palavra-passe
flowResetResetCta: Guardar nova palavra-passe
flowResetResetDone: A palavra-passe foi alterada e todas as sessões foram terminadas. Inicie sessão com a nova palavra-passe.
flowResetResetInvalid: Esta ligação já não funciona: já foi usada, expirou ou foi substituída por uma mais recente. Peça uma nova.
flowResetResetRequestAgain: Pedir uma nova ligação
flowResetEmail: Email
flowResetEmailRequired: Introduz o endereço de email da tua conta.
flowResetPasswordTooShort: A palavra-passe deve ter pelo menos 12 caracteres.
flowResetPasswordHint: Pelo menos 12 caracteres. O comprimento importa mais do que os símbolos.
flowResetSubmitting: A processar…
flowResetSignInCta: Iniciar sessão
flowResetMailDeferred: O envio de emails ainda não está ativo, por isso não é possível enviar uma mensagem neste momento. É trabalho previsto, não um erro teu.
flowResetRateLimited: Demasiadas tentativas. Espera um momento e tenta novamente.
flowResetOffline: Não foi possível contactar o servidor. Verifica a ligação e tenta novamente.
flowResetGenericFailure: Algo correu mal. Nada foi guardado.
`);
