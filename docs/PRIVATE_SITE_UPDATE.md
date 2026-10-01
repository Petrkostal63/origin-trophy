# Founder-private website update, 2026-10-01

The founder requested publication of the updated website and approved the new branding. The existing Sites project is appgprj_6aa811cd63e4819184f7ddd6908add59, with origintrophy.com live and custom access restricted to its single owner, without other viewers or groups. Preserve that audience.

Source: codex/private-web-update, based on PR #82 at 620f217823883fc22c1857e95fd909a2d85d4e36. It includes the already accepted main foundation fe46b65d0dae16f7e53a6ad00eb3d7d5fe1cbbbd. The previous Sites source 05914fea7634cae3bfbc5dcc2529927610f38cf5 is an ancestor, so the publishing source can be advanced without a force push or discarding history.

The current painted-ring assets were copied from Claude's uncommitted p09 worktree without editing that worktree. This branch completes the intro's use of that exact artwork and retains the favicon/app mask safe area. The service-worker icon cache advances to v5; no navigation/auth/payment/ranking caching is added. Windows file paths in the generator use fileURLToPath.

The Founding Ten decoration is capped to 40 proportional segments without changing the actual configurable limit or the confirmed counts printed beside it. Invalid inputs omit the decoration. This closes #82's unbounded allocation review finding.

The /email-preview/index.html asset is the sample-only 23-template, 20-locale viewer generated from PR #86 at a01dbcd8d7a2ae559a97af6ad17d071042e8f856, with its embedded mark replaced by the current painted-ring PNG. scripts/import-mail-preview.mjs documents that import. This is a preview, not evidence of production message transport or full localization of every fallback family.

No unaccepted new mail delivery/encryption migration, staff authorization, live payments or payouts are integrated here. #86's durable provider changes and #85's staff review workspace still require their independent review. Cloudflare CLI was unauthenticated during preparation; do not describe a Sites deployment as a Cloudflare mail-worker deployment.

Deploy only the exact committed/pushed source and its matching dist archive through Sites' private publish operation. Do not change site audience, runtime secrets or production domain/DNS. Retain the prior saved version for rollback. After publication verify the exact deployment provenance, owner-only access, homepage and preview logo.
