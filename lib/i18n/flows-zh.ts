import { parseFlows } from "./parse.ts";
export const flowsZh=parseFlows("zh",`
signIn: 登录
signUp: 创建账户
signOut: 退出登录
account: 账户
register: 注册
email: 邮箱
password: 密码
signInTitle: 登录 Origin Trophy
signInIntro: 请使用注册时的邮箱和密码。
signUpTitle: 创建你的 Origin Trophy 账户
signUpIntro: 登录邮箱可以是个人邮箱。公司单独的工作邮箱稍后在企业申请时确认。
passwordHint: 至少 12 个字符。长度比符号更重要。
submitting: 处理中…
retry: 重试
signInCta: 登录
signUpCta: 创建账户
haveAccount: 已有账户？
noAccount: 还没有账户？
signUpAccepted: 请查看收件箱。如果该地址尚未注册，确认邮件已在路上。
signUpNeutral: 无论地址是否已注册，我们的答复都一样，因此无法通过本页面查出谁有账户。
signedOut: 你已退出登录。
invalidCredentials: 该邮箱和密码的组合未被接受。
secondFactor: 验证码
secondFactorHint: 验证器应用中的六位数验证码。
secondFactorWanted: 请输入验证器应用中的验证码。
emailRequired: 请输入账户的邮箱地址。
passwordRequired: 请输入密码。
passwordTooShort: 密码至少需要 12 个字符。
credentialsRejected: 该邮箱或密码未被接受。请使用有效的邮箱地址和至少 12 个字符的密码。
genericFailure: 出了点问题。未保存任何内容。
rateLimited: 尝试次数过多。请稍等片刻后重试。
offline: 无法连接服务器。请检查网络连接后重试。
verifyEmailTitle: 确认你的邮箱
verifyEmailIntro: 请打开我们发给你的确认链接。你也可以把邮件中的验证码粘贴到这里。
verifyEmailCta: 确认邮箱
verifyEmailDone: 你的账户邮箱已确认。
verifyEmailFailed: 该确认链接无效、已过期或已被使用。
verifyEmailResend: 重新发送确认邮件
verifyEmailPending: 你的账户邮箱尚未确认。
verifyEmailVerified: 账户邮箱已确认
tokenLabel: 确认码
forgotPassword: 忘记密码？
forgotTitle: 重置密码
forgotIntro: 请输入注册时使用的邮箱。如果它属于某个账户，我们会发送用于设置新密码的链接。链接只能使用一次，一小时后失效。
forgotCta: 发送重置链接
resetRequested: 如果该地址属于某个账户，重置链接已在路上。请查看收件箱，如果没有，再看看垃圾邮件文件夹。
resetTitle: 设置新密码
resetIntro: 为你的账户设置新密码。密码更改后，所有已登录的会话都会被退出。
resetCodeLabel: 重置码
newPassword: 新密码
resetCta: 保存新密码
resetDone: 你的密码已更改，所有会话均已退出。请用新密码登录。
resetInvalid: 该链接已失效：它已被使用、已过期，或已被更新的链接取代。请重新申请。
resetRequestAgain: 重新申请链接
mailDeferred: 邮件发送尚未开启，因此目前无法发送任何邮件。这是计划中的工作，不是你这边的错误。
accountTitle: 你的账户
accountEmail: 账户邮箱
accountWorkEmail: 企业工作邮箱
accountNotVerified: 未确认
accountVerified: 已确认
joinTitleNew: 参与 Origin Trophy
joinIntroNew: 两个参与者世界，分别排名，绝不混合。
joinBusiness: 企业
joinBusinessDesc: 公司、品牌和组织。这是目前开放的路径。
joinBusinessCta: 开始企业申请
joinBusinessResume: 继续你的企业申请
joinPeople: 个人
joinPeopleDesc: 个人、创作者、运动员和公众人物。即将开放：个人入驻尚未开放，这里暂时无法开始任何操作。
joinPeopleBadge: 即将开放
joinSignInFirst: 登录后才能开始企业申请。
joinVerifyFirst: 开始企业申请前，请先确认你的账户邮箱。
joinBusinessChanges: 完成审核团队要求的修改
joinBusinessView: 查看你已提交的企业申请
joinChangesNote: 审核团队要求先做修改，这份申请才能继续推进。
joinSubmittedNote: 这份申请已提交。打开即可查看当前状态。
applicationTitle: 企业申请
applicationIntro: 边填边保存。你可以关闭此页面，之后再回来。
legalName: 公司法定名称
legalNameHint: 与注册信息完全一致。
registrationNumber: 公司注册号
registrationNumberHint: 公司注册时使用的标识，须与登记册上的写法完全一致。
displayName: 公开显示名称
displayNameHint: 公司在榜单上的显示方式。
domain: 公司官方域名
domainHint: 只填域名，例如 example.com。如果你粘贴了完整地址，我们会替你去掉 https://、www. 和路径。
workEmail: 该域名下的工作邮箱
workEmailHint: 必须是上方域名下的邮箱。与你的登录邮箱不同。
country: 主要国家
countryHint: 两位国家代码，例如 CZ。
sector: 行业
website: 网站
websiteHint: 完整地址，例如 https://www.example.com。如果漏掉 https://，我们会自动补上。
summary: 简短公开介绍
summaryHint: 选填。审核通过后显示在公开资料页。
attestation: 我有权代表这家公司，且以上信息准确无误。
attestationRecorded: 代表声明已记录
attestationNeedsDetails: 确认此项前，请先填写必填的公司信息。
attestationWithdrawn: 你修改了声明所涵盖的信息，因此声明已被撤回。请重新确认。
saveDraft: 保存草稿
saved: 草稿已保存
savedAt: 上次保存
resumed: 已恢复你保存的申请。
conflict: 这份申请已在别处被修改。请先重新加载获取最新版本，再保存。
reload: 重新加载
missing: 仍需填写：
fieldInvalid: 请检查此字段。
claimTitle: 确认公司工作邮箱
claimIntro: 企业身份来自于证明你能读取公司域名下的邮箱。登录邮箱不够，确认它也不等于确认公司。
claimSend: 向工作邮箱发送确认邮件
claimSent: 工作邮箱的确认邮件已进入发送队列。
claimPending: 确认待处理
claimVerified: 工作邮箱已确认
claimUnverified: 尚未确认
claimManual: 已申请人工审核
claimNeedsEmail: 请先填写公司域名及该域名下的工作邮箱。
claimVerifyTitle: 确认公司工作邮箱
claimVerifyCta: 确认工作邮箱
claimVerifyDone: 公司工作邮箱已确认。
claimVerifyFailed: 该确认链接无效、已过期或已被使用。请在申请页面重新申请。
manualTitle: 无法使用自动方式？
manualIntro: 有些公司无法在所申报的域名上收到确认邮件：共用邮箱无人查看、域名不接收外部邮件、员工使用其他域名。请说明情况，审核团队会进行查看。这只是申请，不是批准，本身不会授予任何权限。
manualReason: 自动确认为什么无法进行
manualCta: 申请人工审核
manualDone: 已申请人工审核。审核团队会跟进。
manualTooShort: 请用至少 20 个字符说明情况。
submitTitle: 提交审核
termsTitle: 企业参与条款
termsLead: 提交申请需要接受现行的企业参与条款。此项同意独立于代表声明和任何 Logo 确认。
termsReadLink: 阅读企业参与条款（在新标签页打开）
termsVersionLabel: 版本
termsRequired: 提交前请阅读并接受企业参与条款。
submitNeedsTerms: 提交前请接受企业参与条款。
submitTermsStale: 此页面打开期间，企业参与条款已更新。请重新加载页面，阅读现行版本并接受后再提交。
submitIntro: 提交会把这份申请交给审核团队。它会创建公司记录，使你成为所有者，并把已确认的工作邮箱记为你对这家公司的证明。
submitCta: 提交申请
submitDone: 申请已提交。审核团队会查看。
submitBlocked: 提交前请先完成申请并确认工作邮箱。
submitIncomplete: 仍缺少一些必填信息。
submitNeedsAttestation: 提交前请确认代表声明。
submitNeedsWorkEmail: 提交前请确认公司工作邮箱。
submitDomainTaken: 另一家公司已在此域名上注册。如果那是你的公司，请联系支持团队。
submitNameTaken: 该公开显示名称已被使用。请换一个。
changesTitle: 审核团队要求修改
changesLead: 审核团队查看了这份申请，并要求先做修改，申请才能继续推进。
changesNotesLabel: 审核团队的要求
changesWhatNow: 请更正下方信息，并将申请退回重新审核。申请处于开启状态时不会公开任何内容。
changesLockedFields: 公司记录创建后，公司域名和已确认的工作邮箱即被固定，因此下方会显示但无法编辑。请更正其他所有内容后退回。
fieldLocked: 提交后固定，无法编辑。
claimLocked: 申请提交后，公司域名和工作邮箱无法更改。
resubmitCta: 退回重新审核
resubmitDone: 已退回重新审核。
submittedTitle: 已提交审核
submittedLead: 这份申请已提交，正在等待审核。
submittedIntro: 这份申请已提交，无法再在此处编辑。接下来由审核团队决定。如果他们要求修改，此页面会重新打开，并列出确切要求，你可以更正后退回。
submittedCompany: 公司记录
alreadySubmitted: 这份申请已提交，无法再在此处更改。
brandTitle: 公司 Logo
brandIntro: 上传榜单要展示的 Logo。审核团队会在其公开显示之前检查，批准之前不会在任何公开位置展示。
brandNotYetTitle: 公司 Logo
brandNotYet: Logo 属于公司记录，因此申请提交后才会开放此部分。
brandNone: 尚未提交 Logo。
brandStatePending: 等待审核
brandStateApproved: 已批准
brandStateRejected: 未被接受
brandStateSuperseded: 已被替换
brandPendingNote: 此 Logo 正在等待审核团队处理。等待期间不会公开显示。
brandApprovedNote: 此 Logo 已获批准，可显示在 Origin Trophy 的公开位置。
brandRejectedNote: 审核团队没有接受此 Logo。请阅读其说明，然后上传替换文件。
brandRejectedLabel: 审核团队的说明
brandLivePrefix: 当前已发布：
brandReplacingNote: 在审核这个替换文件期间，你已发布的 Logo 会继续显示。
brandChoose: 选择图片文件
brandLimits: PNG、JPEG 或 WebP。不超过 256 KB，每边 64 至 4096 像素。
brandSelected: 已选择：
brandPermissionLabel: 你的确认
brandPermissionRequired: 上传前请确认声明。
brandSubmitCta: 提交 Logo 审核
brandReplaceCta: 替换并提交审核
brandSubmitted: Logo 已提交。审核团队会查看。
brandPreviewAlt: 为这家公司提交的 Logo
brandNoFile: 请先选择图片文件。
brandTooLarge: 该文件超过 256 KB。请导出更小的版本后重试。
brandUnsupported: 该文件不是 PNG、JPEG 或 WebP 图片。不接受 SVG 文件。
brandMalformed: 无法将该文件读取为图片。
brandTooSmall: 该图片有一边小于 64 像素。
brandTooManyPixels: 该图片有一边大于 4096 像素。
brandStale: 此页面已过期。请重新加载，并在上传前再次阅读声明。
brandConflict: 这家公司的 Logo 已在别处更改。请先重新加载再上传。
brandStorageDown: Logo 存储目前不可用。未保存任何内容，请稍后重试。
paymentTitle: 付款步骤
paymentJoinNote: 已获批准的企业在其申请页面上付款。在最终付款条款发布之前，付款处于测试模式：目前不会扣取任何真实资金。
paymentNotYet: 付款步骤属于公司记录，因此要等申请提交并经审核团队批准后才会开放。
paymentStateUnavailable: 不可用
paymentUnavailable: 刚才无法读取这家公司的付款步骤。因此本页面无法说明它是否开放、还需要什么，或你的角色能对它做什么。未更改、订购或扣收任何内容。请重新加载页面；如果持续失败，请联系支持团队。
paymentStateLocked: 已锁定
paymentStateUnlocked: 已解锁
paymentLockedIntro: 审核团队批准申请后，企业入驻付款将在这里进行。目前尚未开放。
paymentUnlockedIntro: 审核团队已批准这家企业，因此该公司的付款步骤已解锁。
paymentLockedWhy: 仍然需要什么
paymentBlockerApplicationMissing: 这家公司没有申请记录。请联系支持团队。
paymentBlockerNotAccepted: 审核团队尚未批准这份申请。
paymentBlockerCompanyNotVerified: 这家公司尚未处于已验证状态。
paymentBlockerParticipantMissing: 这家公司没有参与者记录。请联系支持团队。
paymentBlockerNotBusiness: 这家公司的参与者记录不是企业参与者。
paymentBlockerParticipantNotActive: 这家公司的参与者记录未激活且未验证。
paymentBlockerUnknown: 服务器尚未为这家公司解锁付款步骤。
paymentGapsTitle: 我们这一侧仍有哪些限制
paymentNoAmount: 当此企业的步骤开放后，入场价格会显示在这里。
paymentRoleReadOnly: 你在这家公司的角色是查看者，只读：只有所有者或管理员才能为这家公司付款。
paymentRoleMayPayLocked: 你在这家公司的角色是所有者或管理员，也就是付款所需的角色。它本身不会解锁任何内容：在审核人员批准之前，这家公司的该步骤保持关闭。
paymentRoleMayPayUnlocked: 你在这家公司的角色是所有者或管理员，因此可以为这家公司付款。
paymentNothingCreated: 在你于支付服务商页面确认付款之前，不会扣取任何款项；只有服务商确认后，你的席位才会出现。
unauthorized: 你需要先登录才能这样做。
emailUnverifiedGate: 请先确认你的账户邮箱。
stateDraft: 未提交
stateSubmitted: 等待审核
stateUnderReview: 审核中
stateChangesRequested: 已要求修改
stateAccepted: 已通过
stateRejected: 未通过
fieldInvalidDomain: 只需填写公司域名，例如 example.com。
fieldInvalidWebsite: 请填写完整的网址，例如 https://www.example.com。
claimAlreadyVerified: 该域名下的工作邮箱已确认，无需再次确认。
claimVerifiedField: 已确认。如果你更改它，工作邮箱需要重新确认。
claimEditedReverify: 公司域名或工作邮箱在确认后被更改。请保存草稿，并在提交前重新确认工作邮箱。
claimEditedSaveFirst: 请先保存草稿。确认邮件会发送到已保存的工作邮箱。
submitNeedsReverify: 公司域名或工作邮箱在确认后被更改。提交前请重新确认工作邮箱。
paymentGapLive: 付款处于测试模式：目前不会扣取任何真实资金。待最终付款条款发布并启用后，才会开放真实付款。
paymentGapProvider: 支付服务商尚未接入本站，因此无法打开结账页面。
paymentGapTermsDraft: 付款条款目前是供法务审核的草稿。企业为测试付款接受这些条款；在任何真实付款之前，最终条款将再次显示并需要再次接受。
checkoutQuoteUnavailable: 暂时无法读取价格，因此无法打开付款。请稍后重新加载页面。
checkoutSettling: 此企业的一次结账结束时没有已确认的付款。如果已经付款，服务商的确认仍在途中，确认一到，入场记录就会显示在这里；否则，可在以下时间之后发起新的付款：
checkoutTitle: 你的入场
checkoutTierFoundingTen: Founding Ten
checkoutTierEarlyFounders: Early Founders
checkoutTierStandard: 标准
checkoutMinimum: 你所在档位的最低金额
checkoutFoundingOpen: 尚未被已确认付款占用的 Founding Ten 名额
checkoutAmountLabel: 欧元金额
checkoutAmountHint: 不低于最低金额。全部金额都计为支持：已确认的总额越高，赞助排位越靠前。这不是奖项，也不是质量评级。
checkoutTermsTitle: 付款条款（供法务审核的草稿）
checkoutMethods: 在 Stripe 的安全页面使用银行卡、Apple Pay 或 Google Pay。测试模式：不会扣取任何真实资金。
checkoutPay: 继续前往安全付款
checkoutResume: 此企业已有一笔付款处于打开状态，其价格保留至
checkoutResumeCta: 继续这笔付款
checkoutWorking: 正在打开安全付款页面…
checkoutProcessing: 谢谢。支付服务商尚未确认这笔付款——回到本页面并不代表已确认。这是一笔测试付款：确认后仅作测试记录，绝不会出现在公开榜单上。
checkoutCancelled: 结账已在未付款的情况下关闭，因此没有扣款。此企业的席位会保留至下方所示时间；继续付款即可使用它。
checkoutEntered: 此企业的入场付款已确认。
checkoutClosed: 活动已关闭，因此现在无法支付任何入场费。
checkoutPricingMissing: 尚未配置价格，因此现在无法支付任何入场费。
checkoutErrorAmount: 请输入欧元金额，例如 25 或 25.50。
checkoutErrorBelowMinimum: 金额低于你所在档位的最低金额。
checkoutErrorTooLarge: 金额超出单笔付款可承载的上限。
checkoutErrorTerms: 请接受付款条款后再继续。
checkoutErrorStale: 付款条款已更改。请重新加载页面，再次阅读并接受当前版本。
checkoutErrorQuoteChanged: 在你考虑期间，按原价格的最后一个席位已被占用，因此最低金额已变化。请查看新的最低金额后继续。
checkoutErrorProvider: 支付服务商没有响应。没有扣款；请稍后再试。
checkoutErrorUnavailable: 本站目前无法打开付款。没有扣款。
checkoutErrorForbidden: 只有这家已获批准企业的所有者或管理员才能为其付款。
checkoutErrorEntered: 此企业的入场付款已确认。
checkoutErrorGeneric: 出了点问题。没有扣款。
checkoutErrorRateLimited: 短时间内尝试次数过多。没有扣款；请等待几分钟后重试。
checkoutErrorTooMany: 今天此企业已发起三次未以已确认付款告终的结账尝试。没有扣款；明天可以发起新的一次。成功的付款不计入此限制。
checkoutReentry: 此企业的一笔付款因银行争议裁定不利于它而被撤回，因此新的结账需要先经过我们的批准。该批准由运营人员手动给出；没有扣款，也没有为此企业保留任何内容。
checkoutErrorReentry: 在我们批准此企业在银行争议之后重新进入之前，无法发起新的结账。没有扣款。
checkoutErrorSettling: 此企业的一次结账可能仍在确认中。没有发起任何新内容；请稍后重新加载页面。
topupTitle: 追加支持
topupIntro: 你的企业已经拥有入场资格。追加会增加更多推广支持：已确认的总额越高，赞助排位越靠前。这是商业曝光，并非质量评级、奖项，也不是 Games 或 Trophy 的官方结果，而这些都无法购买。
topupCurrent: 当前已确认的支持
topupCurrentRank: 在测试榜单上的当前排位
topupMinimum: 最低追加金额
topupAmountLabel: 自定义欧元金额
topupAmountHint: 不低于最低金额。只有已确认的付款才会计入，退款或败诉的争议只会收回那一笔付款对应的支持。
topupPresetsLabel: 选择金额
topupSuggested: 推荐
topupDisputeOpen: 此企业的一笔付款上有未结的争议，因此在争议裁定之前无法发起追加。没有扣款。
topupPreviewTitle: 本次追加的暂定影响
topupProvisional: 暂定：现在根据其他企业已确认的支持计算。你的排位只在付款确认后才会确定，而其他企业的支持在此之前可能发生变化。
topupProposed: 拟追加金额
topupAfter: 确认后的支持
topupRankNow: 当前排位
topupRankAfter: 确认后的排位
topupNotListed: 未列入榜单：此企业目前不具备排位资格，因此不显示排位。
topupNoPosition: 暂无
topupPreviewWorking: 正在计算暂定影响…
topupPreviewUnavailable: 暂时无法计算暂定影响。你仍然可以付款；这里的任何内容都不会改变金额。
topupNoEntry: 此企业的入场付款确认后即可追加。目前还没有可以追加支持的入场记录。
topupDisabled: 此活动已关闭追加功能。
topupClosed: 活动已关闭，因此现在无法支付任何追加款项。
topupPricingMissing: 没有可用的价格配置，因此现在无法支付任何追加款项。
topupUnavailable: 暂时无法读取追加条款。请稍后重新加载页面。
topupSettling: 此企业的一次追加结账结束时没有已确认的付款。如果已经付款，服务商的确认仍在途中，确认一到，支持就会显示在这里；否则，可在以下时间之后发起新的追加：
topupResume: 此企业已有一笔追加处于打开状态，其条款保留至
topupResumeCta: 继续这笔追加
topupPay: 继续前往安全的追加付款
topupProcessing: 谢谢。支付服务商尚未确认这笔追加——回到本页面并不代表已确认，在确认之前任何排位都不会变化。这是一笔测试付款：仅作测试记录，绝不会出现在公开榜单上。
topupCancelled: 追加结账已在未付款的情况下关闭，因此没有扣款。它会保持打开至下方所示时间；继续即可使用它。
topupViewerOnly: 你在这家公司的角色是查看者，只读：只有所有者或管理员才能追加支持。
topupErrorBelowMinimum: 金额低于最低追加金额。
topupErrorNoEntry: 此企业没有可以追加支持的已确认入场记录。
topupErrorDisabled: 此活动已关闭追加功能。没有扣款。
topupErrorQuoteChanged: 在你考虑期间，追加条款发生了变化。请查看后继续。
topupErrorPendingDiffers: 此企业已有一笔不同金额的追加处于打开状态，因此没有发起任何新的内容，也没有扣款。下方金额属于那笔打开的追加；请继续它，或等它过期后再发起其他金额。
topupErrorTooMany: 今天此企业已发起三次未以已确认付款告终的结账尝试（入场与追加合计）。没有扣款；明天可以发起新的一次。成功的付款不计入此限制。
topupErrorDisputeOpen: 此企业的一笔付款上有未结的争议，因此在争议裁定之前无法发起追加。没有扣款。
topupDailyCap: 此企业已达到每日追加上限：在任意 24 小时内，已付款、仍处于打开状态或正在确认中的追加都计入上限。该上限用于防范盗刷试卡。没有扣款。当较早的一笔追加超过 24 小时后，即可发起新的追加；也可以联系支持团队申请临时例外。
topupErrorDailyCap: 此企业已达到每日追加上限（最近 24 小时内已付款、打开或正在确认中的追加），该上限用于防范盗刷试卡。没有扣款。当较早的一笔追加超过 24 小时后，即可发起新的追加；也可以联系支持团队申请临时例外。
topupLeftOne: 今天还剩 1 次追加
topupLeftMany: 今天还剩 {n} 次追加
topupLeftNone: 今天没有剩余的追加次数
signUpUnavailable: 注册暂时不可用。请稍后再试。
verificationMailDeferred: 你的账户已创建，但确认邮件目前无法发送。请登录后在账户中重新发送确认邮件。
`);
