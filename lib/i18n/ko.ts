import { parseCatalog } from "./parse.ts";
export const ko=parseCatalog("ko",`
language: 언어
rankings: 순위
countries: 국가
sectors: 업종
entry: 창립 기업 참여
chapter: 창립의 시작
titleA: 세계 무대 위,
titleB: 당신의 자리.
hero: 세상은 당신을 알아볼 것입니다. 문제는 경쟁자보다 먼저냐는 것이죠. 먼저 유료 후원에 따른 순위, 이후에는 실력이 결정하는 대회.
discover: 주목받고 싶어요
preparing: 곧 시작합니다. 큰일은 한순간에 이루어지지 않죠.
ambition: 몇 개의 이름. 하나의 시상대.
explore: 시상대 보기
board: 창립 기업 후원 순위
boardDesc: 확인된 적격 홍보 지원금에 따른 글로벌 노출 순위입니다.
all: 모든 기업 보기
empty: 시상대는 비어 있습니다. 아직은.
emptyDesc: 첫 기업들이 승인을 받고 결제를 마치면 이곳에서 보게 됩니다. 우리는 누구도, 어떤 순위도 지어내지 않습니다.
unavailable: 현재 이용할 수 없습니다
retry: 잠시 후 다시 시도해 주세요.
sponsored: 후원 / 상업적 노출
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
prices: 예정 최소 금액: 첫 결제 기업 10곳은 25 EUR, 11–50번째 기업은 50 EUR, 이후는 100 EUR입니다. Founding Ten은 순위가 아닌 참여 순서를 인정하며 순위 지원금이나 Games 혜택을 부여하지 않습니다. 추가 적격 지원금은 순위를 높일 수 있습니다. 최종 약관과 적용 가격 버전은 결제 전에 표시됩니다.
terms: 참여 약관
privacy: 개인정보
commercial: 상업적 고지
preseason: 프리시즌 규칙
refunds: 환불
verification: 기업 검증
draft: 출시 전 초안 · 검토 예정
draftDesc: 이 페이지는 계획 중인 제품을 설명합니다. 검토된 최종 약관은 등록과 결제 시작 전에 공개됩니다.
termsText: 운영자 신원, 연락처, 계약 조건 및 분쟁 처리 절차는 유료 참여 시작 전에 공개됩니다. 프리시즌은 고지된 홍보 노출을 제공하며 향후 Games 및 연간 경쟁 트로피와 별개입니다.
privacyText: 데이터 관리자, 제공업체, 목적, 보관 기간 및 개인정보 연락처를 정리 중입니다. 이 버전은 신청이나 결제를 받지 않습니다. 호스팅은 기술 요청 데이터를 처리할 수 있습니다. 선택한 언어는 환경설정 쿠키에 저장되며 최종 정책에서 이 과정을 설명합니다.
adsText: 광고는 순위 지원과 분리됩니다. 제안에 별도의 적격 지원 요소가 명시되지 않는 한 광고 구매는 순위 지원금을 늘리지 않습니다.
eligibilityText: 유료 참여에는 검증된 업무 이메일, 기업 심사 및 대표 권한 확인이 필요합니다. 최종 자격 범주와 캠페인 날짜는 결제 시작 전에 공개됩니다.
refundsText: 이 버전은 결제를 받지 않습니다. 환불, 취소, 청구 및 세금 조건은 결제 시작 전에 공개됩니다. 확인된 환불과 지불 거절은 해당 부적격 지원금을 차감하며 결제와 순위 감사 기록은 보존됩니다.
verificationText: 이메일함 관리, 기업 도메인 관계, 법인 정보 및 대표 권한은 별도 검사입니다. 이메일 확인만으로 기업 대표 권한이 증명되지는 않습니다. 검증된 프로필은 플랫폼 심사 완료를 뜻하며 품질, 지급 능력 또는 경쟁 실적에 대한 독립 평가가 아닙니다.
position: 후원 순위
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
install: 홈 화면에 추가
installDesc: 휴대전화에서 Origin Trophy를 만나세요.
ios: Safari에서 공유를 열고 홈 화면에 추가를 선택하세요.
installed: Origin Trophy를 기기에 추가하고 있습니다.
installLater: 브라우저 메뉴에서 Origin Trophy를 추가할 수 있습니다.
skip: 소개 건너뛰기
replay: 소개 다시 보기
chooseTitle: 당신의 자리는 어디인가요?
chooseBusiness: 기업
chooseBusinessDesc: 주목받고 싶은 브랜드
choosePerson: 개인
choosePersonDesc: 주목받고 싶은 사람
chooseLater: 잠깐 구경만
peopleNav: 개인
peopleHero: 대부분은 그저 구경만 합니다. 당신은 아니죠. 유료 후원에 따라 순위가 정해지는 개인 순위표로, 기업과는 분리되어 있습니다.
peopleBoard: 개인 후원 순위
peopleEmpty: 1위 자리가 비어 있습니다. 놀랍게도.
peopleEmptyDesc: 개인은 기업과 섞이지 않는 별도의 순위표를 가집니다. 아직 등록된 사람이 없으며 예시 프로필도 보여주지 않습니다.
peopleOpening: 개인 프로필이 곧 열립니다. 계정은 지금 바로 만들 수 있습니다. 두고 보세요.
peopleCta: 계정 만들기
peopleDisclosure: 순위는 개인의 가치, 재능, 인기가 아닌 확인된 적격 유료 홍보 지원금 총액을 반영합니다. 지원금이 많을수록 후원 순위가 높습니다. 금액이 같으면 현재 총액이 먼저 확인된 시각, 그다음 프로필 ID를 적용합니다. 환불 및 지불 거절은 부적격 지원금을 차감합니다. 결제로 향후 Games 결과나 연간 트로피를 살 수 없습니다.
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
foundingOpen: 남은 Founding Ten 자리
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
