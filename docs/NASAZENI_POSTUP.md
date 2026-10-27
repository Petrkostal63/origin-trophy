# Nasazení krok za krokem (pro Petra)

Podrobný technický popis je v `docs/DEPLOYMENT.md`; tohle je zkrácený postup pro aktualizaci **náhledu** (`https://origin-trophy.petrko63.workers.dev`, jen pro tebe za přihlášením Access). Příkazy spouštěj v terminálu ve složce projektu, **v tomto pořadí**.

> Nikdy nespouštěj `npm run cf:migrate` ani `npm run cf:mail:deploy` – to jsou produkční příkazy. První by změnil produkční databázi, druhý by přepojil sdílenou e-mailovou frontu na produkci.

## 0. Jednou předem

- Node **22.13 nebo novější** a Git.
- Přihlášení do Cloudflare: `npx wrangler login` (otevře prohlížeč, potvrdíš účet).
- Aktuální kód: `git checkout main && git pull` a pak `npm ci`.

## 1. E-maily (Resend) – bez toho registrace nepošle potvrzovací e-mail

1. Účet na resend.com.
2. Přidej doménu `mail.origintrophy.com` a do DNS u správce domény vlož záznamy, které Resend ukáže (SPF, DKIM, DMARC). Počkej, až Resend napíše „Verified“.
3. Vytvoř API klíč (Resend → API Keys).

## 2. Tajné klíče (před nasazením)

Každý příkaz se na hodnotu zeptá; hodnotu nikam nepiš ani neposílej:

    npx wrangler secret put RESEND_API_KEY --name origin-trophy-mail
    npx wrangler secret put STRIPE_TEST_SECRET_KEY --name origin-trophy
    npx wrangler secret put STRIPE_TEST_WEBHOOK_SECRET --name origin-trophy
    npx wrangler secret put RESEND_WEBHOOK_SECRET --name origin-trophy

Kde je najdeš a co kam zaregistrovat:
- **Stripe** (testovací režim) → Developers → API keys: `sk_test_…` je `STRIPE_TEST_SECRET_KEY`. Developers → Webhooks → přidej adresu `https://origin-trophy.petrko63.workers.dev/api/payments/stripe-test`; její „Signing secret“ `whsec_…` je `STRIPE_TEST_WEBHOOK_SECRET`. **Bez webhooku se testovací platba nikdy nepotvrdí.**
- **Resend** → Webhooks → přidej `https://origin-trophy.petrko63.workers.dev/api/webhooks/resend`; jeho tajemství je `RESEND_WEBHOOK_SECRET`.

## 3. Kontrola, že je všechno v pořádku

    npm run check
    npm run lint
    npm test
    npm run build

Všechno musí doběhnout bez chyby (testy: `fail 0`). Pokud ne, nic nenasazuj a pošli mi výpis.

## 4. Záloha databáze (bod návratu) – těsně před migrací

    npx wrangler d1 time-travel info origin-trophy-preview

Vypíše „bookmark“. **Zkopíruj si ho.** Kdyby se něco pokazilo:
`npx wrangler d1 time-travel restore origin-trophy-preview --bookmark <bookmark>`

## 5. Migrace a nasazení (přesně v tomto pořadí)

    npm run cf:preview:migrate
    npm run cf:mail:preview:deploy
    npm run cf:preview:deploy
    npm run cf:verify-gate -- https://origin-trophy.petrko63.workers.dev --team origintrophy

1. migrace databáze (chybějící 0022–0048; každá se provede celá, nebo vůbec),
2. nejdřív e-mailový worker,
3. pak web,
4. ověření, že web je pořád jen za tvým přihlášením. Musí projít.

## 6. Proklikání (počítač i mobil)

1. úvodní stránka, `/rankings`, `/people` se načtou;
2. registrace – potvrzovací e-mail dorazí (jen když je hotový krok 1);
3. přihláška firmy – může se **schválit automaticky** (automatická kontrola běží v e-mailovém workeru), jinak ji schválíš v `/review`; pak testovací platba kartou `4242 4242 4242 4242` (jakékoli budoucí datum a CVC) a firma se během chvíle objeví v žebříčku;
4. rezervace jména jednotlivce, zápis, schválení v `/review`, testovací platba;
5. `/review/overview` ukazuje platby.

Cokoli nefunguje → napiš mi, co jsi dělal a co se stalo (ideálně snímek obrazovky).

## 7. Ostrý provoz (až budeš chtít spustit)

Samostatný krok, až po:
- schválení platebních podmínek (v kódu `BUSINESS_PAYMENT_TERMS_FINAL=true`, u jednotlivců `PERSON_PAYMENT_TERMS_FINAL=true` – udělám ti na to PR, až řekneš),
- ostrém Stripe (`STRIPE_LIVE_SECRET_KEY`, `STRIPE_LIVE_WEBHOOK_SECRET`, zapnuté e-mailové doklady zákazníkům),
- doméně `origintrophy.com` na Cloudflare.

Pak podle `docs/DEPLOYMENT.md`, kapitola „The domain, then public launch“ – projdeme to spolu.
