import { parseCatalog } from "./parse.ts";
export const ko=parseCatalog("ko",`
language: 언어
rankings: 순위
countries: 국가
sectors: 업종
entry: 창립 기업 참여
chapter: 창립의 시작
titleA: 세계 무대 위,
titleB: 당신의 회사.
hero: 세상은 당신의 회사를 알아볼 것입니다. 문제는 경쟁자보다 먼저냐는 것이죠. 먼저 유료 후원에 따른 순위, 이후에는 실력이 결정하는 대회.
discover: 주목받고 싶어요
preparing: 곧 시작합니다. 아직 결제는 열리지 않았고, 규칙은 미리 확인할 수 있습니다.
ambition: 하나의 세계. 하나의 시상대.
storyNav: 이야기
storyTitle: 하나의 세계. 하나의 시상대.
storyLede: Origin Trophy는 기업과 개인을 위한 두 개의 순위가 있는 하나의 세계 무대입니다. 후원이 순서를 정하는 프리시즌으로 시작해, 오직 결과만이 중요한 경기로 이어집니다.
storyPreseasonTitle: 프리시즌
storyPreseason: 먼저 후원 순위가 있는 프리시즌이 시작됩니다. 순위가 열리면 그 자리를 후원할 수 있으며, 분명히 말씀드립니다. 이것은 노출이지 품질에 대한 평가가 아닙니다. 확인된 후원만 반영되며, 환불되면 다시 차감됩니다.
storyGamesTitle: Origin Games
storyGames: 이후 경기가 시작됩니다. 그곳에서는 결과를 살 수 없고, 오직 실력만이 결정합니다. 후원 순위와 경기 결과는 절대 섞이지 않습니다.
storyFoundingTitle: 창립 챕터
storyFounding: 처음 10개 기업은 Founding Ten 배지를 영구히 간직합니다. 이는 합류한 순서를 나타낼 뿐, 순위의 자리를 뜻하지 않습니다.
storyRulesTitle: 우리가 굽히지 않는 규칙
storyRule1: 순서는 확인된 후원으로 정해지며, 같을 때는 그 금액에 먼저 도달한 쪽이 위에 섭니다.
storyRule2: 지어낸 기업, 숫자, 활동은 없습니다.
storyRule3: 승인된 로고만 표시합니다.
storyRule4: 경기 결과는 살 수 없습니다.
explore: 시상대 보기
board: 창립 기업 후원 순위
boardDesc: 확인된 적격 홍보 지원금에 따른 글로벌 노출 순위입니다.
all: 모든 기업 보기
empty: 시상대가 비어 있습니다. 1위 자리는 비어 있습니다.
emptyDesc: 첫 기업들이 승인을 받고 결제를 마치면 이곳에서 보게 됩니다. 우리는 누구도, 어떤 순위도 지어내지 않습니다.
unavailable: 현재 이용할 수 없습니다
retry: 잠시 후 다시 시도해 주세요.
sponsored: 후원 / 상업적 노출
adLabel: 광고
skipToContent: 본문으로 건너뛰기
disclosure: 순위는 기업 품질이 아닌 확인된 적격 유료 홍보 지원금 총액을 반영합니다. 지원금이 많을수록 후원 순위가 높습니다. 금액이 같으면 현재 총액이 먼저 확인된 시각, 그다음 기업 ID를 적용합니다. 환불 및 지불 거절은 부적격 지원금을 차감합니다. 결제로 향후 Games 결과나 연간 트로피를 살 수 없습니다.
next: 다음 장 · 개발 중
gamesTitle: 지능. 전략. 실력.
gamesDesc: Origin Games는 검증된 기업 간 경쟁 도전을 제공합니다. 게임은 개발 중이며 진행 중인 경기나 결과는 없습니다. 플레이와 다른 기업에 대한 도전에는 등록 및 검증된 기업 구성원 자격이 필요합니다.
gamesRule: 여기서는 돈이 통하지 않습니다. 프리시즌 후원은 노출을 살 뿐, Games 결과나 연간 트로피를 사지 못합니다.
joinTitle: 누군가는 첫 번째가 됩니다. 왜 당신은 안 되나요?
joinDesc: 창립 기업들이 Origin Trophy를 움직이고, 가장 먼저 후원 순위에 이름을 올립니다. 당신은 일찍 왔습니다. 흔한 일이 아니죠.
step1: 기업 확인
step1Desc: 업무 이메일, 기업 정보 및 대표 권한을 확인합니다.
step2: 지원금 선택
step2Desc: 결제 전에 최소 참여 금액, 약관 및 추가 지원금의 순위 영향을 확인하세요.
step3: 후원 순위 참여
step3Desc: 승인 기업은 적격 결제가 확인된 후 표시됩니다.
closed: 아직 등록이 시작되지 않았습니다
closedDesc: 안전한 등록 및 결제 처리를 준비 중입니다. 이 사이트는 현재 결제를 받지 않습니다.
prices: 예정 최소 금액: 첫 결제 기업 10곳은 25 EUR, 11–100번째 기업은 50 EUR, 이후는 100 EUR입니다. Founding Ten은 순위가 아닌 참여 순서를 인정하며 순위 지원금이나 Games 혜택을 부여하지 않습니다. 추가 적격 지원금은 순위를 높일 수 있습니다. 최종 약관과 적용 가격 버전은 결제 전에 표시됩니다.
terms: 참여 약관
privacy: 개인정보
commercial: 상업적 고지
preseason: 프리시즌 규칙
refunds: 환불
verification: 기업 검증
prohibited: 금지된 업종과 콘텐츠
draft: 출시 전 초안 · 검토 예정
draftDesc: 이 페이지는 계획 중인 제품을 설명합니다. 검토된 최종 약관은 등록과 결제 시작 전에 공개됩니다.
termsText: 운영자 신원, 연락처, 계약 조건 및 분쟁 처리 절차는 유료 참여 시작 전에 공개됩니다. 프리시즌은 고지된 홍보 노출을 제공하며 향후 Games 및 연간 경쟁 트로피와 별개입니다.
privacyText: 데이터 관리자, 제공업체, 목적, 보관 기간 및 개인정보 연락처를 정리 중입니다. 이 버전은 신청이나 결제를 받지 않습니다. 호스팅은 기술 요청 데이터를 처리할 수 있습니다. 선택한 언어는 환경설정 쿠키에 저장되며 최종 정책에서 이 과정을 설명합니다.
adsText: 광고는 순위 지원과 분리됩니다. 제안에 별도의 적격 지원 요소가 명시되지 않는 한 광고 구매는 순위 지원금을 늘리지 않습니다.
eligibilityText: 유료 참여에는 검증된 업무 이메일, 기업 심사 및 대표 권한 확인이 필요합니다. 최종 자격 범주와 캠페인 날짜는 결제 시작 전에 공개됩니다.
refundsText: 이 버전은 결제를 받지 않습니다. 환불, 취소, 청구 및 세금 조건은 결제 시작 전에 공개됩니다. 확인된 환불과 지불 거절은 해당 부적격 지원금을 차감하며 결제와 순위 감사 기록은 보존됩니다.
verificationText: 이메일함 관리, 기업 도메인 관계, 법인 정보 및 대표 권한은 별도 검사입니다. 이메일 확인만으로 기업 대표 권한이 증명되지는 않습니다. 검증된 프로필은 플랫폼 심사 완료를 뜻하며 품질, 지급 능력 또는 경쟁 실적에 대한 독립 평가가 아닙니다.
position: 후원 순위
bestPosition: 최고 달성 순위
latestMoves: 최근 변동
company: 기업
support: 적격 지원금
companyCount: 기업 수
clear: 필터 해제
filtered: 필터 보기 · 세계 순위 유지
back: 뒤로
download: 후원 노출 카드 다운로드
verified: 검증된 기업
countriesDesc: 국가별 확인된 후원 노출을 살펴보세요.
sectorsDesc: 업종별 확인된 후원 노출을 살펴보세요.
leads: 선두
yourCountry: 내 국가
countryEmpty: {country}에는 아직 순위에 오른 기업이 없습니다. 가장 먼저 순위에 오르는 기업이 그 국가의 선두가 됩니다.
noCountries: 아직 순위에 오른 국가가 없습니다.
noSectors: 아직 순위에 오른 업종이 없습니다. 가장 먼저 순위에 오르는 기업이 그 업종의 선두가 됩니다.
countryPosition: 국가 내
sectorPosition: 업종 내
placeAbove: 한 계단 위
placeBelow: 한 계단 아래
supportGap: 후원 차이
share: 공유
copyLink: 링크 복사
linkCopied: 링크가 복사되었습니다
badgeTitle: 기업 웹사이트용 배지
badgeHelp: 기업은 자사 웹사이트에 후원 순위를 표시할 수 있습니다. 배지는 이 페이지로 연결되며 자동으로 업데이트됩니다.
badgeCopy: 코드 복사
badgeCopied: 코드가 복사되었습니다
newTab: 새 탭에서 열립니다
supportTie: 후원이 같으면 먼저 도달한 기업이 더 높은 순위입니다.
install: 홈 화면에 추가
installDesc: 휴대전화에서 Origin Trophy를 만나세요.
ios: Safari에서 공유를 열고 홈 화면에 추가를 선택하세요.
installed: Origin Trophy를 기기에 추가하고 있습니다.
installLater: 브라우저 메뉴에서 Origin Trophy를 추가할 수 있습니다.
skip: 소개 건너뛰기
replay: 소개 다시 보기
chooseTitle: 당신의 자리는 어디인가요?
chooseBusiness: 기업
chooseBusinessDesc: 기업 순위에 자리를 확보하세요. {first} EUR부터.
choosePerson: 개인
choosePersonDesc: 기업과 분리된 개인만의 순위.
chooseLater: 잠깐 구경만
peopleNav: 개인
peopleTitleA: 세계 무대 위,
peopleTitleB: 당신의 자리.
businessNav: 기업
siteDescription: 기업과 개인을 위한 후원 세계 순위. 하나의 세계. 하나의 시상대.
arrivalDesc: 순위는 확인된 유료 후원으로 정해집니다. 기업과 개인은 각자의 순위가 있습니다.
iAmCompany: 기업으로 왔습니다
peopleHero: 대부분은 그저 구경만 합니다. 당신은 아니죠. 유료 후원에 따라 순위가 정해지는 개인 순위표로, 기업과는 분리되어 있습니다.
peopleBoard: 개인 후원 순위
peopleEmpty: 1위 자리가 비어 있습니다. 놀랍게도.
peopleEmptyDesc: 개인은 기업과 섞이지 않는 별도의 순위표를 가집니다. 아직 등록된 사람이 없으며 예시 프로필도 보여주지 않습니다.
peopleOpening: 개인 프로필이 곧 열립니다. 계정은 지금 바로 만들 수 있습니다. 두고 보세요.
peopleCta: 계정 만들기
peopleDisclosure: 순위는 개인의 가치, 재능, 인기가 아닌 확인된 적격 유료 홍보 지원금 총액을 반영합니다. 지원금이 많을수록 후원 순위가 높습니다. 금액이 같으면 현재 총액이 먼저 확인된 시각, 그다음 프로필 ID를 적용합니다. 환불 및 지불 거절은 부적격 지원금을 차감합니다. 결제로 향후 Games 결과나 연간 트로피를 살 수 없습니다.
peopleReport: 누군가 당신의 이름을 쓰거나 다른 사람을 사칭하고 있나요? office@origintrophy.com 으로 알려 주세요. 확인 후 필요하면 이름을 삭제합니다.
disclosureLead: 네, 여기서는 순위를 살 수 있습니다. 재능은 아니지만요.
visionImagine: 상상해 보세요.
visionFree: 세계 1위 자리는 아직 비어 있습니다.
visionTaken: 세계 1위 자리는 주인이 있습니다. 얼마나 갈까요?
visionWin: 1위. 이제 지켜내세요.
visionYou: 당신
visionContinue: 사이트로 계속
visionPeople: 지구상의 사람들
visionOne: 1위는 단 하나뿐입니다.
previewPrompt: 직접 해 보세요: 회사 이름을 입력하세요.
previewPlaceholder: 회사 이름
previewNote: 화면에서만 보이는 미리보기입니다. 아무것도 저장하거나 공개하지 않습니다.
previewTag: 미리보기
previewYourCompany: 내 회사
previewClear: 이름 지우기
previewTryIt: 회사 이름으로 해 보기
previewShownHere: 회사 이름으로 보여 드립니다. 이 화면에서만요.
foundingOpen: 남은 Founding Ten 자리
heroEyebrow: 창립 시즌
homeTitleA: 경쟁사보다 먼저
homeTitleB: 눈에 띄세요.
homeLede: 기업을 위한 후원 순위입니다. 후원이 많을수록 순위가 높아집니다. 순위는 살 수 있지만 품질은 살 수 없습니다.
claim: 자리 확보하기
seeBoard: 순위 보기
foundingTitle: 첫 {limit}개 기업은 {first} EUR부터. 이후 {next}, 그다음 {later}.
foundingBody: 예정 가격: 첫 10개 기업은 25 EUR, 11~100번째 기업은 50 EUR, 이후 100 EUR입니다. Founding Ten 배지는 계속 남지만 순위를 더하지는 않습니다. 최소 참가금은 순위를 보장하지 않습니다. 최종 조건은 결제 전에 확인할 수 있습니다.
foundingLeft: 총 {limit}자리 중 {open}자리 남음, {price} EUR.
foundingThen: 다음은 {next} EUR.
foundingFull: Founding Ten은 마감되었습니다.
foundingNow: 지금은 {next} EUR.
foundingRule: 자리는 결제가 확인된 뒤에 계산됩니다.
chooseBusinessDescSoon: 기업 순위에 자리를 확보하세요. 예정 참가비는 {first} EUR부터.
chooseBusinessDescBare: 기업 순위에 자리를 확보하세요.
foundingTitleShort: 첫 {limit}개 기업은 {first} EUR부터. 이후 가격이 오릅니다.
foundingTitleSoon: 첫 {limit}개 기업은 예정가 {first} EUR. 이후 가격이 오릅니다.
foundingTitleBare: 첫 {limit}개 기업. 이후 가격이 오릅니다.
foundingSoon: Founding Ten: 현재 {limit}자리 중 {taken}자리 확정. 곧 열립니다.
emptyNote: 승인과 결제가 끝난 뒤에만 게시합니다.
emptyClaim: 1위 자리 {price} EUR부터
waitlistTitle: Founding Ten이 열리면 이메일 한 통을 보내 드립니다.
waitlistDesc: 결제는 발표 이후 출시 이벤트로 열립니다. 이메일을 남겨 주시면 그때 안내드립니다. 목록에 등록해도 비용은 없고 아무것도 예약되지 않습니다.
waitlistEmail: 이메일
waitlistKind: 구분
waitlistKindCompany: 기업
waitlistKindPerson: 개인
waitlistCompany: 기업명(선택)
waitlistConsent: Founding Ten이 열리면 이메일을 보내 주세요.
waitlistSubmit: 대기 목록 등록
waitlistSending: 보내는 중…
waitlistThanks: 감사합니다. 이 주소로 확인 링크를 보내 드립니다. 확인하셔야 목록에 등록됩니다.
waitlistInvalidEmail: 올바른 이메일 주소를 입력해 주세요.
waitlistConsentNeeded: 이메일을 받으려면 체크박스를 선택해 주세요.
waitlistFailed: 문제가 발생하여 아무것도 저장되지 않았습니다. 다시 시도해 주세요.
waitlistBusy: 시도 횟수가 너무 많습니다. 잠시 후 다시 시도해 주세요.
waitlistNote: 주소는 Founding Ten 오픈 안내에만 사용하며, 모든 메일에 수신 거부 링크가 포함됩니다.
waitlistConfirmTitle: 이메일 확인
waitlistConfirmCta: 내 이메일 확인
waitlistConfirmed: 확인되었습니다. Founding Ten이 열리면 안내드리겠습니다.
waitlistConfirmFailed: 이 링크는 유효하지 않거나 만료되었거나 이미 사용되었습니다.
waitlistUnsubscribeTitle: 수신 거부
waitlistUnsubscribeCta: 수신 거부
waitlistUnsubscribed: 수신 거부되었습니다. Founding Ten에 관한 메일을 더 보내지 않습니다.
waitlistUnsubscribeFailed: 이 수신 거부 링크는 유효하지 않습니다.
waitlistUnsubscribeLink: 마음이 바뀌셨나요? 수신 거부
waitlistPolicy: 대기 목록: Founding Ten이 열릴 때 이메일을 요청하시면 이메일 주소, 기업 또는 개인 여부, 선택 입력한 기업명, 언어, 동의한 시점과 문구를 저장합니다. 확인 메일을 한 통 보내며, 확인 후 오픈 소식을 안내드립니다. 모든 메일에 수신 거부 링크가 있습니다. 수신 거부 시 이후 메일은 중단되며, 거부했다는 기록은 보관합니다. 최종 정책에 보관 기간을 명시합니다.
rankHero: 세상이 당신을 보는 곳.
foundingHall: 가장 먼저 온 기업을 위한 열 자리. 각 기업은 Founding Ten 배지를 영구히 간직합니다. 이 배지는 순위가 아니라 참여 순서를 기립니다.
perksTitle: 랭킹에 오르면 얻는 것
perk1: 세계 랭킹에
perk1Desc: 회사 이름이 누구나 어디서든 볼 수 있는 공개 랭킹에 올라갑니다. 상위 세 곳은 시상대에 섭니다.
perk2: 회사 전용 페이지
perk2Desc: 로고, 소개, 국가와 업종을 담은 전용 페이지에 플랫폼이 확인한 기업 표시가 붙습니다.
perk3: 내 나라에서 첫 번째
perk3Desc: 랭킹은 국가별, 업종별로도 볼 수 있습니다. 내 나라, 내 업종의 첫 번째 기업이 되는 일은 여기서 시작됩니다.
perk4: 공유용 카드
perk4Desc: LinkedIn, 웹사이트, 보도자료에 바로 쓰는 순위 이미지. 클릭 한 번이면 됩니다.
perk5: Founding Ten 배지
perk5Desc: 가장 먼저 결제한 열 개 기업이 영구히 간직합니다. 가장 많이 낸 곳이 아니라 가장 먼저 온 곳의 것입니다.
perk6: 20개 언어로
perk6Desc: Origin Trophy는 20개 언어를 지원하므로 전 세계 사람들이 당신의 회사를 찾을 수 있습니다.
tiersTitle: 빠를수록 좋습니다
tierRange: {from}~{through}번째 기업
tierOpen: {from}번째 기업부터
tierFrom: {price}부터
tierBadge: + 영구 Founding Ten 배지
tierNote: 계획된 최소 참가 금액입니다. 최소 금액은 참가를 보장할 뿐 순위를 보장하지 않습니다. 순위는 확인된 적격 후원 총액으로 정해집니다. 최종 조건과 유효한 가격표는 결제 전에 확인할 수 있습니다.
flowAuthSignIn: 로그인
flowAuthSignUp: 계정 만들기
flowAuthRegister: 가입
flowAuthEmail: 이메일
flowAuthPassword: 비밀번호
flowAuthSignInTitle: Origin Trophy 로그인
flowAuthSignInIntro: 가입할 때 사용한 이메일과 비밀번호를 입력하세요.
flowAuthSignUpTitle: Origin Trophy 계정 만들기
flowAuthSignUpIntro: 로그인 이메일은 개인 주소여도 됩니다. 나중에 기업 신청 과정에서 별도의 회사 업무 이메일을 확인합니다.
flowAuthPasswordHint: 12자 이상. 기호보다 길이가 더 중요합니다.
flowAuthSubmitting: 처리 중…
flowAuthSignInCta: 로그인
flowAuthSignUpCta: 계정 만들기
flowAuthHaveAccount: 이미 계정이 있나요?
flowAuthNoAccount: 아직 계정이 없나요?
flowAuthSignUpAccepted: 받은편지함을 확인하세요. 이 주소가 아직 등록되지 않았다면 확인 메일이 도착할 예정입니다.
flowAuthSignUpNeutral: 주소가 등록되었는지와 관계없이 같은 답변을 하므로 이 페이지로 누가 계정을 갖고 있는지 알아낼 수 없습니다.
flowAuthInvalidCredentials: 이 이메일과 비밀번호 조합이 승인되지 않았습니다.
flowAuthSecondFactor: 인증 코드
flowAuthSecondFactorHint: 인증 앱의 6자리 코드입니다.
flowAuthSecondFactorWanted: 인증 앱의 인증 코드를 입력하세요.
flowAuthEmailRequired: 계정의 이메일 주소를 입력하세요.
flowAuthPasswordRequired: 비밀번호를 입력하세요.
flowAuthPasswordTooShort: 비밀번호는 12자 이상이어야 합니다.
flowAuthCredentialsRejected: 이 이메일 주소 또는 비밀번호가 승인되지 않았습니다. 유효한 이메일 주소와 12자 이상의 비밀번호를 사용하세요.
flowAuthGenericFailure: 문제가 발생했습니다. 아무것도 저장되지 않았습니다.
flowAuthRateLimited: 시도 횟수가 너무 많습니다. 잠시 후 다시 시도하세요.
flowAuthOffline: 서버에 연결할 수 없습니다. 연결 상태를 확인하고 다시 시도하세요.
flowAuthForgotPassword: 비밀번호를 잊으셨나요?
flowAuthMailDeferred: 이메일 전송은 아직 활성화되지 않아 지금은 메시지를 보낼 수 없습니다. 예정된 작업이며 사용자의 잘못이 아닙니다.
flowAuthLocaleSaveFailed: 로그인되었지만 이메일 언어를 저장하지 못했습니다.
flowAuthContinueAccount: 계정으로 계속 이동
flowAuthRetryLocaleSave: 언어 저장 다시 시도
flowAuthServiceUnavailable: 로그인과 가입을 일시적으로 이용할 수 없습니다. 나중에 다시 시도하세요.
flowAuthSignUpUnavailable: 가입을 일시적으로 이용할 수 없습니다. 나중에 다시 시도해 주세요.
flowAuthVerificationMailDeferred: 계정은 만들어졌지만 지금은 확인 이메일을 보낼 수 없었습니다. 로그인한 뒤 계정에서 확인 메일을 다시 요청해 주세요.
flowResetAccount: 계정
flowResetForgotTitle: 비밀번호 재설정
flowResetForgotIntro: 가입할 때 사용한 이메일을 입력하세요. 계정에 연결된 주소라면 새 비밀번호를 설정할 링크를 보내드립니다. 링크는 한 번만 사용할 수 있으며 한 시간 후 만료됩니다.
flowResetForgotCta: 재설정 링크 보내기
flowResetResetRequested: 이 주소가 계정에 연결되어 있다면 재설정 링크가 전송됩니다. 받은편지함에 없으면 스팸 폴더도 확인하세요.
flowResetResetTitle: 새 비밀번호 설정
flowResetResetIntro: 계정의 새 비밀번호를 설정하세요. 변경하면 로그인된 모든 세션에서 로그아웃됩니다.
flowResetResetCodeLabel: 재설정 코드
flowResetNewPassword: 새 비밀번호
flowResetResetCta: 새 비밀번호 저장
flowResetResetDone: 비밀번호가 변경되었고 모든 세션에서 로그아웃되었습니다. 새 비밀번호로 로그인하세요.
flowResetResetInvalid: 이 링크는 더 이상 사용할 수 없습니다. 이미 사용되었거나, 만료되었거나, 새 링크로 교체되었습니다. 새 링크를 요청하세요.
flowResetResetRequestAgain: 새 링크 요청
flowResetEmail: 이메일
flowResetEmailRequired: 계정의 이메일 주소를 입력하세요.
flowResetPasswordTooShort: 비밀번호는 12자 이상이어야 합니다.
flowResetPasswordHint: 12자 이상. 기호보다 길이가 더 중요합니다.
flowResetSubmitting: 처리 중…
flowResetSignInCta: 로그인
flowResetMailDeferred: 이메일 전송은 아직 활성화되지 않아 지금은 메시지를 보낼 수 없습니다. 예정된 작업이며 사용자의 잘못이 아닙니다.
flowResetRateLimited: 시도 횟수가 너무 많습니다. 잠시 후 다시 시도하세요.
flowResetOffline: 서버에 연결할 수 없습니다. 연결 상태를 확인하고 다시 시도하세요.
flowResetGenericFailure: 문제가 발생했습니다. 아무것도 저장되지 않았습니다.
`);
