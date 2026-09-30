# Customer email preview

This preview uses the real renderer/catalog proposed by PR #73.
It is a local review artifact, not a production sending surface.

Generate it:

```powershell
node --experimental-strip-types scripts/preview-email-templates.ts
```

Or pass an absolute output filename as the final argument. Default:
`outputs/email-templates/index.html` (gitignored).

Open the generated HTML in a browser. No server, provider key, account,
database or email address is required. It embeds all rendered messages.

The viewer supports:
- all 23 catalog IDs and the 20 product locales;
- subject and template version;
- HTML and plain-text views;
- mobile-width view, search and individual HTML download;
- explicit English fallback warning for the seven untranslated families.

Sample company, amounts, dates and reference are labeled preview data.
Links use `example.invalid`; no auth token, customer record or real transaction
is generated. HTML runs in a sandboxed iframe; embedded JSON is escaped.
The generator imports only rendering/catalog/localization code, not mail
delivery or auth/database services.

PR #73's larger catalog and PR #79's account-locale/welcome projector are
different pending implementation lines. This preview does not merge them or
claim all messages are wired. Welcome is `account_verified_welcome` here versus
`account_welcome` in #79; settle the mapping before integration.
Rendering and structural language tests are not linguistic approval. Arabic
wording can be inspected, but catalog HTML RTL layout still needs reconciliation
with #79's explicit direction handling.

No new product rule, price, marketing consent, payment or payout is enabled.
