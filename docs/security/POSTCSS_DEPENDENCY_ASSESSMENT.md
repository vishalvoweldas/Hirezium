# Hirezium — PostCSS Dependency Assessment (Stage 7.1)

**Status:** **ACCEPTED RISK (Build-Time Only)** — Scoped override tested and **reverted** due to npm `ELSPROBLEMS` pin conflict.

## 1. Actual Installed Dependency Tree (`npm ls postcss`)

```text
hirezium@1.0.0 C:\Hirezium
+-- autoprefixer@10.4.23
| `-- postcss@8.5.34 deduped
+-- next@15.5.31
| `-- postcss@8.4.31          <-- nested exact pin from next@15.5.31
+-- postcss@8.5.34            <-- patched top-level peer
`-- tailwindcss@3.4.19
  +-- postcss-import@15.1.0   (--> 8.5.34 deduped)
  +-- postcss-js@4.1.0        (--> 8.5.34 deduped)
  +-- postcss-load-config     (--> 8.5.34 deduped)
  +-- postcss-nested@6.2.0    (--> 8.5.34 deduped)
  `-- postcss@8.5.34 deduped
```

## 2. Verified Advisories Reported on `postcss <=8.5.22`

- `GHSA-qx2v-qp2m-jg93` (Moderate) — XSS via unescaped `</style>` in CSS stringify output (`<8.5.10`)
- `GHSA-6g55-p6wh-862q` (High) — Arbitrary file read via attacker-controlled `sourceMappingURL` in CSS comments (`<=8.5.11`)
- `GHSA-fxqj-rqcc-2cmp` (Moderate) — Incomplete fix for `sourceMappingURL` when `from` is unset (`<=8.5.22`)
- `GHSA-r28c-9q8g-f849` (High) — Path traversal in previous source map auto-loading (`<=8.5.17`)

## 3. Applicability to Hirezium

- **Reachability:** Build-time only (`next build` compiles trusted repository CSS files). Hirezium never passes untrusted user-supplied CSS or external `sourceMappingURL` comments into Next.js's nested PostCSS processor at runtime.
- **Top-level `postcss`:** Already patched at **`8.5.34`**.

## 4. Scoped Override Experiment Result

Tested adding `"overrides": { "next": { "postcss": "8.5.34" } }` on branch `security/stage-7-1-release-readiness`, removed `node_modules/next/node_modules/postcss`, and ran `npm install --prefer-offline`.
- **Result:** npm **restored** `postcss@8.4.31` and emitted `npm error code ELSPROBLEMS — invalid: postcss@8.4.31 C:\Hirezium\node_modules\next\node_modules\postcss`.
- **Action taken:** Reverted `"overrides"` from `package.json` to preserve a clean, reproducible lockfile.
- **Remediation path:** Track upgrade to Next.js 16 (see `NEXTJS_16_MIGRATION_PLAN.md`) and verify the actual PostCSS dependency tree after upgrading — do not assume Next.js 16 fixes it without running `npm ls postcss` and `npm audit --omit=dev`.
