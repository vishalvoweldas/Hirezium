# Hirezium — Stage 7.2 File Security Inventory (Repo-Wide)

Complete scan across `app/api/`, `lib/`, and `scripts/` for `uploadToCloudinary`, `deleteFromCloudinary`, `generateSignedUrl`, `generateSignedCdnUrl`, `extractResumeText`, `parseUploadedFile`, `XLSX.read`, `XLSX.write`, and `formData()`.

| Route / Script | File Types | Auth / Authz | Scan Gate | Checksum | Storage / Access | Failure Handling | Status |
|---|---|---|---|---|---|---|---|
| `POST /api/upload/resume` | PDF, DOC, DOCX (5MB) | `requireAuth` (owner) | `registerPendingFileUpload` → `scanFileBuffer` → parse/AI **only if `CLEAN`** | SHA-256 | Cloudinary `authenticated` raw | `422` `QUARANTINED`; skips parsing on `SCAN_FAILED`/`PENDING_SCAN` | **PASS** (automated + source) |
| `GET /api/resume/view` (+ `/api/resumes/view`) | PDF, DOC, DOCX | `requireAuth` + `canUserAccessResume` | `checkFileScanAccess` (`403` non-`CLEAN`) | Bound in `FileScanRecord` | Server-side stream via `safeOutboundFetch` (internal `7200s` URL never sent to client) | Fail closed `403` / `502` | **PASS** (automated route test) |
| `GET /api/resume/sign` | PDF, DOC, DOCX | `requireAuth` + `canUserAccessResume` | `checkFileScanAccess` (`403` non-`CLEAN`) | Bound in `FileScanRecord` | `300s` short-lived signed URL | Fail closed `403` | **PASS** (automated route test) |
| `POST /api/analytics/placements/upload` | XLSX, XLS (5MB) | `requireRole([ADMIN, RECRUITER])` | `scanFileBuffer` **before** `XLSX.read()` | Pre-scan buffer | In-memory SheetJS | `422` `QUARANTINED` / `503` `SCAN_FAILED` | **PASS** (source inspection) |
| `POST /api/jobs/[id]/stages/upload` | XLSX, XLS, CSV, PDF (10MB) | `requireRole([ADMIN, RECRUITER])` + job owner | `scanFileBuffer` **before** `parseUploadedFile()` | File hash (`fileHash`) | In-memory parse | `422` `QUARANTINED` / `503` `SCAN_FAILED` | **PASS** (source inspection) |
| `DELETE /api/auth/delete-account` | Cloudinary resumes | `requireAuth` + password reauth | N/A (deletion) | N/A | `deleteFromCloudinary` (skips shared assets) | Best-effort logged cleanup | **PASS** (automated unit) |
| `GET /api/export/applicants/[jobId]` | XLSX, PDF export | `requireRole([ADMIN, RECRUITER])` + job owner | Links point to gated `/api/resume/view` | N/A | Generated buffer + formula sanitization | `sanitizeSpreadsheetRow` | **PASS** (source inspection) |
| `POST /api/admin/reports/export` | XLSX export | `requireRole([ADMIN])` | Links point to gated `/api/resume/view` | N/A | Generated buffer | Admin-only export | **PASS** (source inspection) |
| `lib/excel-parser.ts` (client/server helper) | XLSX, XLS, CSV | Caller route | Caller-gated | N/A | Browser preview / API | SheetJS `0.20.3` | **PASS** (unit round-trip) |
| `scripts/backfill-resumes.ts` *(CLI-only)* | PDF, DOC, DOCX | Local operator CLI | **NO scan gate** | N/A | Signed URL → `extractResumeTextWithStatus` | Non-web operator tool | **GAP NOTED** *(gate before running on untrusted legacy resumes)* |

## Key Finding From Repo-Wide Scan

- **0** alternate public HTTP file-access routes bypass `checkFileScanAccess()` or `scanFileBuffer()`.
- **1** CLI-only maintenance script (`scripts/backfill-resumes.ts`) fetches legacy Cloudinary resumes and calls `extractResumeTextWithStatus()` directly — documented here so operators add a scan gate or run only after ClamAV scanning is active.
