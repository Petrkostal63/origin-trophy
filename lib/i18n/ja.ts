import { parseCatalog } from "./parse.ts";
export const ja=parseCatalog("ja",`
language: 言語
rankings: ランキング
countries: 国
sectors: 業種
entry: 創設企業として参加
chapter: 創設の章
titleA: 世界の舞台に、
titleB: 御社の名前を。
hero: 世界は御社に気づく。問題は、ライバルより先かどうかだ。まずは有料サポートによるランキング、やがて実力で決まる競技へ。
discover: 見られたい
preparing: まもなく始動。支払いはまだ受け付けていない。ルールは事前に確認できる。
ambition: ひとつの世界。ひとつの表彰台。
storyNav: ストーリー
storyTitle: ひとつの世界。ひとつの表彰台。
storyLede: Origin Trophy は、企業と個人それぞれのランキングを持つ、ひとつの世界の舞台です。サポートが順位を決めるプレシーズンから始まり、結果だけが物を言うゲームへと続きます。
storyPreseasonTitle: プレシーズン
storyPreseason: まずはスポンサーランキングのあるプレシーズンから始まります。公開後は、そこでの位置をサポートできますが、はっきり申し上げます。それは露出であって、品質の評価ではありません。確認済みのサポートだけが数えられ、返金されれば差し引かれます。
storyGamesTitle: Origin Games
storyGames: その後、ゲームが始まります。そこでは結果を買うことはできず、実力だけが決めます。スポンサーランキングとゲームの結果が混ざることはありません。
storyFoundingTitle: 創設の章
storyFounding: 最初の10社は Founding Ten バッジをずっと保持します。それは参加した順番を示すもので、ランキングの順位ではありません。
storyRulesTitle: 曲げないルール
storyRule1: 順位は確認済みのサポートで決まります。同額の場合は、先にその額に達した方が上位です。
storyRule2: 架空の企業、数字、活動は一切ありません。
storyRule3: 承認されたロゴだけを表示します。
storyRule4: ゲームの結果は買えません。
explore: 表彰台を見る
board: 創設企業スポンサーランキング
boardDesc: 確認済みの対象プロモーション支援額に基づく世界での表示順位。
all: すべての企業
empty: 表彰台は空いている。1位の席は空席。
emptyDesc: 最初の企業が承認され支払いを終えると、ここに表示されます。誰も、どんな順位も、でっち上げません。
unavailable: 現在ご利用いただけません
retry: しばらくしてから再度お試しください。
sponsored: スポンサー / 商業表示
adLabel: 広告
skipToContent: 本文へ移動
disclosure: 順位は確認済みの対象有料プロモーション支援総額を示し、企業の品質評価ではありません。支援額が多いほど上位になります。同額の場合は現在の総額に達した確認日時が早い企業、次に企業IDを優先します。返金やチャージバックは対象外支援として差し引かれます。支払いで将来のGamesの結果や年間トロフィーを購入することはできません。
next: 次の章 · 開発中
gamesTitle: 知性。戦略。技量。
gamesDesc: Origin Gamesは確認済み企業同士の競技チャレンジを実現します。ゲームは開発中で、実施中の試合や結果はまだありません。プレイや他社への挑戦には登録と確認済みの企業メンバー資格が必要になります。
gamesRule: ここではお金は役に立たない。プレシーズンの支援で得られるのは表示機会であって、Gamesの結果や年間トロフィーではない。
joinTitle: 誰かが最初になる。あなたでは、なぜいけない？
joinDesc: 創設企業が Origin Trophy を動かし、いち早くスポンサーランキングに名を連ねます。あなたは早く来た。それは滅多にないことです。
step1: 企業を確認
step1Desc: 業務用メール、企業情報、企業を代表する権限を確認します。
step2: 支援額を選択
step2Desc: 支払う前に最低参加額、条件、追加支援による順位への影響を確認します。
step3: スポンサーランキングに参加
step3Desc: 承認企業は対象支払いの確認後に掲載されます。
closed: 登録はまだ開始していません
closedDesc: 安全な登録と決済を準備中です。このサイトでは現在支払いを受け付けていません。
prices: 予定最低額：最初の支払企業10社は25 EUR、11～100社目は50 EUR、その後は100 EUR。Founding Tenは参加順を表すもので順位ではなく、ランキング支援額やGamesの優位性を付与しません。追加の対象支援で順位が上がる場合があります。最終条件と適用価格版は支払い前に表示されます。
terms: 参加条件
privacy: プライバシー
commercial: 商業情報の開示
preseason: プレシーズン規則
refunds: 返金
verification: 企業確認
prohibited: 禁止される事業とコンテンツ
draft: 公開前の草案 · 審査対象
draftDesc: このページは計画中のサービスを説明しています。審査済みの最終条件は登録・支払い開始前に公開します。
termsText: 運営者情報、連絡先、契約条件、紛争解決手順は有料参加開始前に公開します。プレシーズンでは明示された広告表示機会を提供し、将来のGamesと年間競技トロフィーは別のものです。
privacyText: データ管理者、提供者、目的、保存期間、プライバシー窓口を整理中です。この版は申請や支払いを受け付けません。ホスティングが技術的なリクエストデータを処理する場合があります。選択言語は設定Cookieに保存され、最終方針でこれらの処理を説明します。
adsText: 広告はランキング支援と分離されています。別の対象支援部分が明示された提供内容を除き、広告購入はランキングに加算されません。
eligibilityText: 有料参加には業務用メールの確認、企業審査、代表権限の確認が必要です。最終的な参加資格区分とキャンペーン日程は決済開始前に公開します。
refundsText: この版は支払いを受け付けません。返金、キャンセル、請求、税に関する条件は決済開始前に公開します。確認済みの返金・チャージバックは該当する対象外支援を差し引き、支払いと順位の監査履歴は保持します。
verificationText: メールボックスの管理、企業ドメインとの関係、法人情報、代表権限は別々に確認します。メール確認だけでは企業の代表権限を証明できません。確認済み掲載はプラットフォーム審査の完了を示し、品質、支払能力、競技成績の独立評価ではありません。
position: スポンサー順位
bestPosition: これまでの最高順位
latestMoves: 最近の変動
company: 企業
support: 対象支援額
companyCount: 企業数
clear: 絞り込みを解除
filtered: 絞り込み表示 · 世界順位を維持
back: 戻る
download: スポンサー表示カードをダウンロード
verified: 確認済み企業
countriesDesc: 国別に確認済みのスポンサー表示をご覧ください。
sectorsDesc: 業種別に確認済みのスポンサー表示をご覧ください。
leads: 首位
yourCountry: あなたの国・地域
countryEmpty: {country}の企業はまだランキングにありません。最初にランキングに載った企業がその国・地域の先頭に立ちます。
noCountries: ランキングにはまだ国・地域がありません。
noSectors: ランキングにはまだ業種がありません。最初にランキングに載った企業がその業種の先頭に立ちます。
countryPosition: 国・地域内
sectorPosition: 業種内
placeAbove: ひとつ上
placeBelow: ひとつ下
supportGap: サポートの差
share: 共有
copyLink: リンクをコピー
linkCopied: リンクをコピーしました
badgeTitle: 企業サイト用バッジ
badgeHelp: 企業は自社サイトにスポンサー順位を表示できます。バッジはこのページにリンクし、自動で更新されます。
badgeCopy: コードをコピー
badgeCopied: コードをコピーしました
newTab: 新しいタブで開きます
supportTie: サポートが同額：先にその額に達した企業が上位です。
install: ホーム画面に追加
installDesc: Origin Trophyをスマートフォンに。
ios: Safariで「共有」を開き、「ホーム画面に追加」を選択してください。
installed: Origin Trophyを端末に追加しています。
installLater: ブラウザーのメニューからOrigin Trophyを追加できます。
skip: イントロをスキップ
replay: イントロを再生
chooseTitle: あなたの居場所は？
chooseBusiness: 企業
chooseBusinessDesc: 企業ランキングに席を確保する。{first} EURから。
choosePerson: 個人
choosePersonDesc: 企業とは別の、個人だけのランキング。
chooseLater: ちょっと覗くだけ
peopleNav: 個人
peopleTitleA: 世界の舞台に、
peopleTitleB: あなたの場所を。
businessNav: 企業
siteDescription: 企業と個人のためのスポンサー世界ランキング。ひとつの世界。ひとつの表彰台。
arrivalDesc: 順位は確認済みの有料サポートで決まります。企業と個人には、それぞれ別のランキングがあります。
iAmCompany: 企業として利用する
peopleHero: ほとんどの人は見ているだけ。あなたは違う。有料サポートで順位が決まる個人ランキングで、企業とは分かれています。
peopleBoard: 個人スポンサーランキング
peopleEmpty: 一位の席は空いている。意外にも。
peopleEmptyDesc: 個人は企業と混ざらない独自のランキングを持ちます。まだ誰も掲載されておらず、サンプルのプロフィールも表示していません。
peopleOpening: 個人プロフィールはまもなく公開。アカウントは今すぐ作れます。いずれわかります。
peopleCta: アカウントを作成
peopleDisclosure: 順位は確認済みの対象有料プロモーション支援総額を示し、個人の価値・才能・人気の評価ではありません。支援額が多いほど上位になります。同額の場合は現在の総額に達した確認日時が早い方、次にプロフィールIDを優先します。返金やチャージバックは対象外支援として差し引かれます。支払いで将来のGamesの結果や年間トロフィーを購入することはできません。
peopleReport: あなたの名前が使われている、または誰かが他人になりすましていますか？ office@origintrophy.com までご連絡ください。確認のうえ、必要なら名前を削除します。
disclosureLead: そう、ここでは順位は買える。才能は買えない。
visionImagine: 想像してみて。
visionFree: 世界一位の席はまだ空いている。
visionTaken: 世界一位の席は埋まっている。いつまで？
visionWin: 一位。さあ、守り抜け。
visionYou: あなた
visionContinue: サイトへ進む
visionPeople: 世界の人口
visionOne: 一位になれるのは、ただひとり。
previewPrompt: 試してみてください：会社名を入力。
previewPlaceholder: 会社名
previewNote: この画面だけのプレビューです。保存も公開もされません。
previewTag: プレビュー
previewYourCompany: あなたの会社
previewClear: 名前を消去
previewTryIt: 自社の名前で試してみる
previewShownHere: 御社の名前で表示しています。この画面の中だけです。
foundingOpen: Founding Ten の空き枠
heroEyebrow: 創設シーズン
homeTitleA: 競合より先に、
homeTitleB: あなたが見つかる。
homeLede: 企業のスポンサー付きランキング。支援が多いほど、順位は上がる。買えるのは順位であって、品質ではない。
claim: 席を確保する
seeBoard: ランキングを見る
foundingTitle: 最初の{limit}社は{first} EURから。次は{next}、その次は{later}。
foundingBody: 予定価格：最初の10社は25 EUR、11〜100社目は50 EUR、その後は100 EUR。Founding Ten バッジは手元に残るが、順位は加わらない。最低エントリーは順位の保証ではない。最終条件は支払い前に確認できる。
foundingLeft: 全{limit}枠のうち残り{open}枠、{price} EUR。
foundingThen: 次は{next} EUR。
foundingFull: Founding Ten は満席。
foundingNow: 現在は{next} EUR。
foundingRule: 席は支払いが確認された時点で数える。
chooseBusinessDescSoon: 企業ランキングに席を確保する。参加費は{first} EURからの予定。
chooseBusinessDescBare: 企業ランキングに席を確保する。
foundingTitleShort: 最初の{limit}社は{first} EURから。その後は価格が上がる。
foundingTitleSoon: 最初の{limit}社は予定価格{first} EUR。その後は価格が上がる。
foundingTitleBare: 最初の{limit}社。その後は価格が上がる。
foundingSoon: Founding Ten：現時点で{limit}枠のうち{taken}枠が確定。まもなく開始。
emptyNote: 掲載は、承認と支払いのあとから。
emptyClaim: 1位の席を{price} EURから
waitlistTitle: Founding Ten の開始時に、メールを1通お送りします。
waitlistDesc: お支払いは、発表後に開始イベントとして開きます。メールアドレスを残していただければ、その時にご連絡します。リストへの登録は無料で、何も確保されません。
waitlistEmail: メールアドレス
waitlistKind: 区分
waitlistKindCompany: 企業
waitlistKindPerson: 個人
waitlistCompany: 企業名（任意）
waitlistConsent: Founding Ten が始まったらメールを送ってください。
waitlistSubmit: 待機リストに登録
waitlistSending: 送信中…
waitlistThanks: ありがとうございます。このアドレスに確認リンクをお送りします。確認が完了するとリストに載ります。
waitlistInvalidEmail: 有効なメールアドレスを入力してください。
waitlistConsentNeeded: メールを希望する場合はチェックを入れてください。
waitlistFailed: 問題が発生し、何も保存されていません。もう一度お試しください。
waitlistBusy: 試行回数が多すぎます。しばらく待ってからもう一度お試しください。
waitlistNote: アドレスは Founding Ten の開始のご連絡にのみ使用し、すべてのメールに配信停止リンクを付けます。
waitlistConfirmTitle: メールアドレスの確認
waitlistConfirmCta: メールアドレスを確認する
waitlistConfirmed: 確認しました。Founding Ten が始まったらご連絡します。
waitlistConfirmFailed: このリンクは無効か、期限切れ、または使用済みです。
waitlistUnsubscribeTitle: 配信停止
waitlistUnsubscribeCta: 配信を停止する
waitlistUnsubscribed: 配信を停止しました。今後 Founding Ten についてのメールは送りません。
waitlistUnsubscribeFailed: この配信停止リンクは無効です。
waitlistUnsubscribeLink: 気が変わりましたか？配信停止
waitlistPolicy: 待機リスト：Founding Ten の開始時にメールを希望された場合、メールアドレス、企業か個人か、任意の企業名、言語、同意した日時と文言を保存します。確認メールを1通お送りし、確認後に開始のご連絡をします。すべてのメールに配信停止リンクがあります。配信停止すると以後のメールは止まり、停止した記録は保管します。最終的なポリシーで保存期間を明記します。
rankHero: 世界があなたを見つける場所。
foundingHall: 最初の企業のための10の枠。各社は Founding Ten バッジを永久に保持します。バッジが示すのは参加の順番であり、ランキングの順位ではありません。
perksTitle: ランキングに載ることで得られるもの
perk1: 世界のランキングに
perk1Desc: 社名が公開ランキングに掲載され、世界中の誰でもどこからでも閲覧できます。上位3社は表彰台に立ちます。
perk2: 自社専用のページ
perk2Desc: ロゴ、紹介文、国、業種を専用ページに掲載。プラットフォームが確認済みの企業として表示されます。
perk3: 自国で最初の一社に
perk3Desc: ランキングは国別・業種別にも表示できます。自国や自分の業界で最初の企業になる第一歩はここから。
perk4: シェア用カード
perk4Desc: LinkedIn、自社サイト、プレスリリースにそのまま使える順位の画像。ワンクリックで。
perk5: Founding Ten バッジ
perk5Desc: 最初に支払った10社が永久に保持します。最も多く支払った企業ではなく、最初に来た企業のものです。
perk6: 20の言語で
perk6Desc: Origin Trophy は20の言語に対応しているので、世界中の人があなたの会社を見つけられます。
tiersTitle: 早いほどお得
tierRange: {from}〜{through}社目
tierOpen: {from}社目以降
tierFrom: {price}から
tierBadge: + Founding Ten バッジ（永久）
tierNote: 予定している最低参加額です。最低額で得られるのは参加であって順位ではありません。順位は確認済みの対象サポート総額で決まります。最終的な条件と有効な料金表は、お支払い前に確認できます。
flowAuthSignIn: サインイン
flowAuthSignUp: アカウントを作成
flowAuthRegister: 登録
flowAuthEmail: メールアドレス
flowAuthPassword: パスワード
flowAuthSignInTitle: Origin Trophy にサインイン
flowAuthSignInIntro: 登録時のメールアドレスとパスワードを使ってください。
flowAuthSignUpTitle: Origin Trophy のアカウントを作成
flowAuthSignUpIntro: ログイン用メールは個人のアドレスでも構いません。企業の申請時に、別の業務用メールを確認します。
flowAuthPasswordHint: 12文字以上。記号より長さが重要です。
flowAuthSubmitting: 処理中…
flowAuthSignInCta: サインイン
flowAuthSignUpCta: アカウントを作成
flowAuthHaveAccount: すでにアカウントをお持ちですか？
flowAuthNoAccount: まだアカウントをお持ちでないですか？
flowAuthSignUpAccepted: 受信トレイを確認してください。このアドレスが未登録なら、確認メールが届きます。
flowAuthSignUpNeutral: アドレスが登録済みかどうかに関係なく同じ返答をするため、このページで誰がアカウントを持っているかを調べることはできません。
flowAuthInvalidCredentials: このメールアドレスとパスワードの組み合わせは受け付けられませんでした。
flowAuthSecondFactor: 認証コード
flowAuthSecondFactorHint: 認証アプリの6桁のコード。
flowAuthSecondFactorWanted: 認証アプリの認証コードを入力してください。
flowAuthEmailRequired: アカウントのメールアドレスを入力してください。
flowAuthPasswordRequired: パスワードを入力してください。
flowAuthPasswordTooShort: パスワードは12文字以上にしてください。
flowAuthCredentialsRejected: このメールアドレスまたはパスワードは受け付けられませんでした。有効なメールアドレスと12文字以上のパスワードを使ってください。
flowAuthGenericFailure: 問題が発生しました。何も保存されていません。
flowAuthRateLimited: 試行回数が多すぎます。少し待ってから再試行してください。
flowAuthOffline: サーバーに接続できませんでした。接続を確認して再試行してください。
flowAuthForgotPassword: パスワードを忘れましたか？
flowAuthMailDeferred: メール送信はまだ有効になっていないため、現在はメッセージを送れません。予定されている作業であり、あなたの操作ミスではありません。
flowAuthLocaleSaveFailed: サインイン済みですが、メールの言語を保存できませんでした。
flowAuthContinueAccount: アカウントへ進む
flowAuthRetryLocaleSave: 言語の保存を再試行
flowAuthServiceUnavailable: サインインと登録は一時的に利用できません。後で再試行してください。
flowAuthSignUpUnavailable: 登録は一時的に利用できません。後でもう一度お試しください。
flowAuthVerificationMailDeferred: アカウントは作成されましたが、確認メールを今は送信できませんでした。サインインして、アカウントから確認メールを再送してください。
flowResetAccount: アカウント
flowResetForgotTitle: パスワードをリセット
flowResetForgotIntro: 登録に使ったメールアドレスを入力してください。アカウントに紐づく場合、新しいパスワードを設定するリンクを送信します。リンクは一度だけ使え、1時間で期限切れになります。
flowResetForgotCta: リセットリンクを送信
flowResetResetRequested: このアドレスがアカウントに紐づく場合、リセットリンクを送信します。受信トレイにない場合は迷惑メールフォルダーも確認してください。
flowResetResetTitle: 新しいパスワードを設定
flowResetResetIntro: アカウントの新しいパスワードを設定してください。変更すると、ログイン中のすべてのセッションがログアウトされます。
flowResetResetCodeLabel: リセットコード
flowResetNewPassword: 新しいパスワード
flowResetResetCta: 新しいパスワードを保存
flowResetResetDone: パスワードが変更され、すべてのセッションがログアウトされました。新しいパスワードでログインしてください。
flowResetResetInvalid: このリンクは使用できなくなりました。すでに使用された、有効期限が切れた、または新しいリンクに置き換えられたためです。新しいリンクを申請してください。
flowResetResetRequestAgain: 新しいリンクを申請
flowResetEmail: メールアドレス
flowResetEmailRequired: アカウントのメールアドレスを入力してください。
flowResetPasswordTooShort: パスワードは12文字以上にしてください。
flowResetPasswordHint: 12文字以上。記号より長さが重要です。
flowResetSubmitting: 処理中…
flowResetSignInCta: サインイン
flowResetMailDeferred: メール送信はまだ有効になっていないため、現在はメッセージを送れません。予定されている作業であり、あなたの操作ミスではありません。
flowResetRateLimited: 試行回数が多すぎます。少し待ってから再試行してください。
flowResetOffline: サーバーに接続できませんでした。接続を確認して再試行してください。
flowResetGenericFailure: 問題が発生しました。何も保存されていません。
`);
