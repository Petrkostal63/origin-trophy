# Origin Trophy interaction audit template

Use this during the launch-completeness pass. One row per visible interaction.

| Route | Element / label | Expected action | Actual target | Auth/role | Backend mutation? | Loading | Success | Error | Mobile/PWA | Analytics | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

Allowed `Status` values:

- `working-tested`
- `working-needs-test`
- `dead-fix-required`
- `future-labelled`
- `intentionally-noninteractive`

No `dead-fix-required` item may remain on a launch-critical route before public launch.
