# Hirezium — Password Policy Assessment (Stage 7.1)

**Status:** **IMPLEMENTED & VERIFIED**  
**Standard Reference:** NIST SP 800-63B-4

## Updated Policy

| Control | Previous (Stage 3) | Updated (Stage 7.1) |
|---|---|---|
| Minimum length (password-only) | 10 characters | **15 characters** |
| Arbitrary composition rules (upper/digit/symbol) | None | **None** (encourages memorable passphrases) |
| Maximum length (bcrypt truncation guard) | 72 UTF-8 bytes | **72 UTF-8 bytes** (`Buffer.byteLength`) |
| Common / compromised password blocklist | Curated blocklist | **Curated blocklist** (case-insensitive) |
| Repeated single-char check | Rejected | **Rejected** |
| Existing legacy password login | Preserved | **Preserved** (policy applies ONLY to new/changed/reset passwords) |
| Session invalidation on change/reset | `tokenVersion` increment | **`tokenVersion` increment** |

## Changed Files

- `lib/password-policy.ts`: `PASSWORD_MIN_LENGTH = 15`
- `app/candidate/settings/page.tsx`: client-side hint updated to `< 15`
- `prisma/seed.ts`: `ADMIN_PASSWORD` requirement updated to `>= 15` chars
- `scripts/verify-security-stage3.ts`: updated tests (`14` chars rejected, `15` chars accepted, legacy 6-char bcrypt login still works)

## Future Enhancement

- Consider optional k-anonymity Have I Been Pwned (HIBP) password-range check for compromised-password screening without transmitting plaintext passwords.
- When mandatory MFA is enabled for Admin/Recruiter accounts (see `MFA_IMPLEMENTATION_ASSESSMENT.md`), 8+ chars with MFA would satisfy NIST SP 800-63B-4, though retaining 15 chars uniformly is simpler and stronger.
