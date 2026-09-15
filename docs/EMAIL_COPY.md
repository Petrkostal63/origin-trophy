# Origin Trophy email copy — v1 launch pack

Last updated: 2026-09-15

Default language for launch: English. Copy must remain concise, premium and factual. Do not imply editorial endorsement, official world-champion status or competitive merit from sponsored ranking position.

Use placeholders in `{{double_braces}}`. Every template also needs a plain-text rendering with the same meaning.

---

## Shared footer

**Origin Trophy**  
Verified companies. Visible competition. One global stage.

Need help? `support@origintrophy.com`

For transactional messages do not include marketing unsubscribe copy. Marketing templates must include `{{unsubscribe_url}}` and, when available, `{{preferences_url}}`.

---

## account.verify_email

**Subject:** Verify your email for Origin Trophy

**Preheader:** Confirm your email to continue setting up your Origin Trophy account.

**Headline:** Confirm your email

Hi {{first_name}},

Use the button below to verify `{{email}}` and continue your Origin Trophy setup.

**CTA:** Verify email

`{{verification_url}}`

This link expires in {{expiry_minutes}} minutes and can be used once. If you did not create an Origin Trophy account, you can ignore this message.

---

## account.email_verified

**Subject:** Your Origin Trophy email is verified

**Preheader:** Your account is ready for the next step.

**Headline:** Email verified

Hi {{first_name}},

Your email has been confirmed successfully. You can now continue your company application and verification process.

**CTA:** Continue to Origin Trophy

`{{dashboard_url}}`

---

## account.password_reset_requested

**Subject:** Reset your Origin Trophy password

**Preheader:** Use this secure link to choose a new password.

**Headline:** Reset your password

We received a request to reset the password for your Origin Trophy account.

**CTA:** Reset password

`{{reset_url}}`

This link expires in {{expiry_minutes}} minutes and can be used once. If you did not request a reset, do not use this link.

---

## account.password_changed

**Subject:** Your Origin Trophy password was changed

**Preheader:** A security change was completed on your account.

**Headline:** Password changed

Hi {{first_name}},

Your Origin Trophy account password was changed on {{changed_at}}.

If this was you, no action is required. If you did not make this change, contact `support@origintrophy.com` immediately.

**CTA:** Open Origin Trophy

`{{dashboard_url}}`

---

## account.security_notice

**Subject:** Security notice for your Origin Trophy account

**Preheader:** Review a recent security-sensitive account change.

**Headline:** Security notice

Hi {{first_name}},

A security-sensitive action was completed on your account:

**{{security_event_label}}**  
{{security_event_time}}

If you recognize this action, no further action is required. If not, contact `support@origintrophy.com` immediately.

**CTA:** Review account

`{{account_url}}`

---

## company.application_received

**Subject:** We received {{company_name}}’s Origin Trophy application

**Preheader:** Your application has been submitted for review.

**Headline:** Application received

Hi {{first_name}},

We have received the Origin Trophy application for **{{company_name}}**.

Current status: **Submitted for review**

We will notify you if we need changes or when the application moves to the next stage.

**CTA:** View application

`{{application_url}}`

---

## company.changes_requested

**Subject:** Changes are needed for {{company_name}}’s application

**Preheader:** Review the requested updates and resubmit when ready.

**Headline:** Action required

Hi {{first_name}},

We reviewed the application for **{{company_name}}** and need a few updates before we can continue.

**Requested changes**

{{requested_changes}}

Internal reviewer notes are never included here; only customer-safe requested changes should be shown.

**CTA:** Update application

`{{application_url}}`

---

## company.approved

**Subject:** {{company_name}} has been approved for Origin Trophy

**Preheader:** Your company can now continue to the next launch step.

**Headline:** Company approved

Hi {{first_name}},

**{{company_name}}** has completed the current Origin Trophy review stage.

{{next_step_copy}}

**CTA:** {{next_step_cta}}

`{{next_step_url}}`

Approval confirms eligibility for the current platform step. It does not represent an independent quality endorsement or an Origin Games result.

---

## company.rejected

**Subject:** Update on {{company_name}}’s Origin Trophy application

**Preheader:** Your application review is complete.

**Headline:** Application update

Hi {{first_name}},

We are unable to approve **{{company_name}}** for the current Origin Trophy pre-season at this time.

Reason category: **{{public_reason}}**

{{optional_public_explanation}}

If the application is eligible for reconsideration, you can contact our team for guidance.

**CTA:** Contact support

`mailto:support@origintrophy.com`

---

## company.domain_verified

**Subject:** Company verification completed for {{company_name}}

**Preheader:** Your work/company verification has been accepted.

**Headline:** Verification completed

Hi {{first_name}},

The current company/work-email verification step for **{{company_name}}** has been completed successfully.

**CTA:** Continue application

`{{application_url}}`

---

## company.brand_asset_approved

**Subject:** {{company_name}}’s logo is approved for Origin Trophy

**Preheader:** Your approved brand asset can now be used in eligible public placements.

**Headline:** Brand asset approved

Hi {{first_name}},

The submitted logo/brand asset for **{{company_name}}** has been approved for eligible Origin Trophy profile, ranking and podium placements.

**CTA:** View company profile

`{{company_url}}`

---

## payment.confirmed

**Subject:** Origin Trophy payment confirmed — {{company_name}}

**Preheader:** Your confirmed payment has been recorded.

**Headline:** Payment confirmed

Hi {{first_name}},

We have confirmed the following Origin Trophy payment for **{{company_name}}**:

- Amount: **{{amount}} {{currency}}**
- Type: **{{payment_type_label}}**
- Pricing tier: **{{pricing_tier}}**
- Reference: **{{payment_reference}}**
- Confirmed: **{{confirmed_at}}**

{{ranking_effect_copy}}

**CTA:** View company dashboard

`{{dashboard_url}}`

This message confirms payment state. It is not an invoice unless an invoice document is separately issued.

---

## payment.failed

**Subject:** Origin Trophy payment was not completed

**Preheader:** You can safely retry the payment from your company dashboard.

**Headline:** Payment not completed

Hi {{first_name}},

The payment for **{{company_name}}** was not completed.

No ranking credit is granted unless a payment is confirmed and eligible in the Origin Trophy ledger.

**CTA:** Retry payment

`{{checkout_url}}`

If you believe the payment succeeded, do not repeatedly pay. Check your dashboard or contact `billing@origintrophy.com`.

---

## payment.top_up_confirmed

**Subject:** Support top-up confirmed — {{company_name}}

**Preheader:** Your confirmed sponsored-support total and position have been recalculated.

**Headline:** Top-up confirmed

Hi {{first_name}},

Your eligible promotional-support top-up for **{{company_name}}** has been confirmed.

- Top-up: **{{amount}} {{currency}}**
- Confirmed eligible support: **{{support_total}} {{currency}}**
- Current sponsored rank: **#{{rank}}**

Sponsored position is based on total confirmed eligible promotional support under the current pre-season rules. It is not an independent quality ranking or an Origin Games result.

**CTA:** View sponsored ranking

`{{ranking_url}}`

---

## payment.refund_confirmed

**Subject:** Origin Trophy refund update — {{company_name}}

**Preheader:** Your payment ledger and sponsored ranking may have been recalculated.

**Headline:** Refund recorded

Hi {{first_name}},

A refund/adjustment has been recorded for **{{company_name}}**.

- Amount affected: **{{amount}} {{currency}}**
- Reference: **{{payment_reference}}**
- Effective: **{{effective_at}}**

Only confirmed eligible promotional support counts toward sponsored ranking, so your current position may have changed.

**CTA:** View dashboard

`{{dashboard_url}}`

---

## ranking.overtaken

**Subject:** {{company_name}} has moved to #{{new_rank}}

**Preheader:** The Sponsored Founding Board has changed.

**Headline:** The board moved

Hi {{first_name}},

Another eligible company has moved ahead of **{{company_name}}** on the Sponsored Founding Board.

Current sponsored rank: **#{{new_rank}}**

{{gap_copy}}

Sponsored position reflects confirmed eligible promotional support, not independent company quality or future Origin Games performance.

**CTA:** View ranking

`{{ranking_url}}`

{{optional_top_up_copy}}

---

## ranking.entered_top_three

**Subject:** {{company_name}} is now in the Origin Trophy sponsored top 3

**Preheader:** Your company has entered the current pre-season podium.

**Headline:** Welcome to the podium

Hi {{first_name}},

**{{company_name}}** is now **#{{rank}}** on the Origin Trophy Sponsored Founding Board.

Your approved company logo is eligible for the current top-three podium placement while this position is held.

Sponsored position reflects confirmed eligible promotional support and is clearly disclosed as commercial placement. It is separate from future Origin Games competition and the official Trophy.

**CTA:** View the podium

`{{ranking_url}}`

**Secondary CTA:** Share your position

`{{share_url}}`

---

## ranking.new_number_one

**Subject:** {{company_name}} is now #1 on the Sponsored Founding Board

**Preheader:** Your company has taken the current sponsored top position.

**Headline:** You took #1

Hi {{first_name}},

**{{company_name}}** is now **#1** on the Origin Trophy Sponsored Founding Board.

Your company is currently featured in the leading sponsored podium position under the pre-season rules.

This is a commercial/sponsored position based on confirmed eligible promotional support. It does not represent an independent quality award or the future Origin Games champion.

**CTA:** View #1 position

`{{ranking_url}}`

**Secondary CTA:** Share the moment

`{{share_url}}`

---

## ranking.left_top_three

**Subject:** Origin Trophy podium update — {{company_name}}

**Preheader:** Your current sponsored position has changed.

**Headline:** Podium update

Hi {{first_name}},

**{{company_name}}** is now **#{{new_rank}}** on the Sponsored Founding Board and is no longer in the current top three.

The board changes whenever confirmed eligible promotional-support totals change.

**CTA:** View ranking

`{{ranking_url}}`

---

## support.message_received

**Subject:** We received your Origin Trophy message

**Preheader:** Your message has been recorded by the Origin Trophy team.

**Headline:** Message received

Hi {{first_name}},

Thanks for contacting Origin Trophy. We have received your message regarding **{{topic}}**.

Reference: **{{support_reference}}**

We will respond using the contact details you provided. No response-time guarantee is implied unless a specific support plan states otherwise.

**CTA:** Visit Origin Trophy

`{{site_url}}`

---

## newsletter.confirm_subscription

**Subject:** Confirm your Origin Trophy updates

**Preheader:** One click confirms your marketing subscription.

**Headline:** Confirm your subscription

You asked to receive Origin Trophy news and launch updates at `{{email}}`.

**CTA:** Confirm subscription

`{{confirm_url}}`

If you did not request these updates, ignore this email and you will not be subscribed.

---

## newsletter.welcome

**Subject:** Welcome to Origin Trophy updates

**Preheader:** You are subscribed to Origin Trophy news and launch updates.

**Headline:** You’re in

Thanks for subscribing to Origin Trophy updates.

We will use this channel for selected launch news, founding-company stories, podium developments and future Origin Games announcements.

**CTA:** Explore Origin Trophy

`{{site_url}}`

Manage preferences: `{{preferences_url}}`  
Unsubscribe: `{{unsubscribe_url}}`

---

# Copy guardrails

- Never call the Sponsored Founding Board an independent ranking of company quality.
- Never call sponsored #1 the world champion, official champion or Trophy winner.
- Never imply a payment is a wager, bet, stake or prize contribution.
- Never promise guaranteed reach, impressions, response times or commercial outcomes unless the underlying product explicitly guarantees them.
- Never put internal review notes or sensitive provider error detail into customer emails.
- Never send ranking movement notifications before the ranking state is committed and recalculated.
- Keep transactional emails focused on the service event; promotional content belongs in consented marketing mail.
- Use `Origin Trophy` consistently; avoid unnecessary all-caps, hype, emojis or casino/esports language.
