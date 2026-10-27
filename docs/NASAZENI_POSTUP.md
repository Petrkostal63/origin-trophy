# Nasazení krok za krokem (pro Petra)

Podrobný technický popis je v `docs/DEPLOYMENT.md`; tohle je zkrácený postup na tvém počítači. Všechny příkazy spouštěj v terminálu ve složce projektu.

## 0. Jednou předem

- Nainstalovaný Node 22 a Git.
- Přihlášení do Cloudflare: `npx wrangler login` (otevře prohlížeč, potvrdíš účet).
- Aktuální kód: `git checkout main && git pull` a pak `npm ci`.

## 1. Kontrola, že je všechno v pořádku

    npm run check
    npm run lint
    npm test
    npm run build

Všechno musí doběhnout bez chyby (testy: `fail 0`). Pokud ne, nic nenasazuj a pošli mi výpis.

## 2. Záloha databáze (bod návratu)

    npx wrangler d1 time-travel info origin-trophy-preview

Vypíše „bookmark“. **Zkopíruj si ho** – kdyby se něco pokazilo, tímto se databáze vrátí:
`npx wrangler d1 time-travel restore origin-trophy-preview --bookmark <bookmark>`

## 3. Migrace databáze (náhled, který teď běží)

    npm run cf:preview:migrate

Použije nové migrace 0022 až 0048 (nebo ty, které ještě chybí) – každá se buď provede celá, nebo vůbec.
**Nikdy nespouštěj `npm run cf:migrate`** – to je pro produkci, která zatím neběží.

## 4. Nasazení webu a e-mailového workeru

    npm run cf:preview:deploy
    npm run cf:mail:preview:deploy
    npm run cf:verify-gate

Poslední příkaz ověří, že web je pořád za přihlášením Access (jen pro tebe). Musí projít.

## 5. Tajné klíče (jen pokud ještě nejsou nastavené)

Každý se nastaví příkazem, který se na hodnotu zeptá (hodnotu nikam nepiš ani neposílej):

    npx wrangler secret put STRIPE_TEST_SECRET_KEY --config dist/server/wrangler.preview.json
    npx wrangler secret put STRIPE_TEST_WEBHOOK_SECRET --config dist/server/wrangler.preview.json
    npx wrangler secret put RESEND_API_KEY --config dist/mail/wrangler.preview.json
    npx wrangler secret put RESEND_WEBHOOK_SECRET --config dist/server/wrangler.preview.json

Klíče najdeš: Stripe → Developers → API keys a Webhooks (testovací režim); Resend → API Keys a Webhooks.

## 6. Proklikání

Na `https://origin-trophy.petrko63.workers.dev` (na počítači i na mobilu):

1. úvodní stránka, `/rankings`, `/people` se načtou;
2. registrace, potvrzovací e-mail dorazí;
3. přihláška firmy, schválení v `/review`, testovací platba kartou `4242 4242 4242 4242` (jakékoli datum a CVC), firma se objeví v žebříčku;
4. rezervace jména jednotlivce, zápis, schválení, testovací platba;
5. `/review/overview` ukazuje platby.

Cokoli nefunguje → napiš mi, co jsi dělal a co se stalo (ideálně snímek obrazovky).

## 7. Ostrý provoz (až budeš chtít spustit)

To je samostatný krok a dělá se až po:
- schválení platebních podmínek (v kódu `BUSINESS_PAYMENT_TERMS_FINAL=true`, u jednotlivců `PERSON_PAYMENT_TERMS_FINAL=true` – udělám ti na to PR, až řekneš),
- ostrém Stripe (živé klíče `STRIPE_LIVE_SECRET_KEY`, `STRIPE_LIVE_WEBHOOK_SECRET`, zapnuté e-mailové doklady),
- doméně `origintrophy.com` a ověřené doméně v Resend (`mail.origintrophy.com`, DNS záznamy SPF, DKIM, DMARC).

Pak se postupuje podle `docs/DEPLOYMENT.md`, kapitola „The domain, then public launch“ – projdeme to spolu.
