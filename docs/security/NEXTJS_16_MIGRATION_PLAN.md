# Hirezium — Next.js 16 Migration Plan

**Status:** **P2 Planned Work** *(Do NOT upgrade production branch during Stage 7.1.)*

## Why Track Now

- Current version: `Next.js 15.5.31` (React `19`).
- `next lint` already emits a deprecation warning indicating removal in Next.js 16 (requires migration to ESLint CLI via `@next/codemod@canary next-lint-to-eslint-cli .`).
- Nested `postcss@8.4.31` was pinned by Next.js 15 (see `POSTCSS_DEPENDENCY_ASSESSMENT.md`). **Do not assume Next.js 16 fixes PostCSS without verifying `npm ls postcss` and `npm audit --omit=dev` after upgrading.**

## Migration Prerequisites

1. Dedicated branch (`chore/nextjs-16-migration`).
2. Confirm compatibility for: React 19, App Router layouts/routes, root `middleware.ts` (note: check any `middleware` → `proxy` rename or Edge runtime notes in Next.js 16 release notes), `instrumentation.ts`, `prisma@5.22.0` (or Prisma 6 evaluation), `framer-motion`, and ESLint 9 flat config.
3. Update `next` + `eslint-config-next` together; remove temporary `overrides` only if nested `postcss` is verified `>= 8.5.23`.

## Verification Gates

- `npm ls postcss` & `npm audit --omit=dev`
- `npx tsc --noEmit`
- ESLint CLI check
- `npm run build` (verify `0` `.map` files in `.next/static`)
- All Stage 2–7.1 security scripts
- Full real-browser QA across Candidate, Recruiter, and Admin portals.

## Rollback Strategy

- Revert `package.json`, `package-lock.json`, and ESLint config commits and redeploy previous verified Next.js `15.5.31` build artifact. Zero database schema changes required.
