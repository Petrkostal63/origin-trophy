import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Agent worktrees are full copies of the repository, linted in their own checkout.
    ".claude/**",
  ]),
  {
    files: ["components/ui/**/*.{ts,tsx}", "hooks/use-mobile.ts"],
    rules: {
      // These files are vendored verbatim from shadcn@4.17.0. Keep the
      // registry source intact while applying the stricter rules to Site code.
      "@typescript-eslint/no-unused-vars": "off",
      "react-hooks/purity": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
  {
    rules: {
      // Clicking a next/link on the built local Worker preview did not navigate. Site
      // navigation is a native anchor; see components/site-link.tsx.
      "no-restricted-imports": ["error", {
        paths: [{
          name: "next/link",
          message: "Use SiteLink from @/components/site-link: next/link clicks did not navigate on the built local Worker preview.",
        }],
      }],
    },
  },
]);

export default eslintConfig;
