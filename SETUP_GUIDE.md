# Hirezium — Setup & Deployment Guide

Welcome to the **Hirezium** setup and deployment guide. This document provides step-by-step instructions for configuring, developing, testing, and deploying the Hirezium recruitment platform.

---

## 📋 System Prerequisites

Ensure your development environment meets the following specifications before beginning:

| Requirement | Minimum Version | Recommended Version |
| :--- | :--- | :--- |
| **Node.js** | `v18.18.0` | `v20.x` LTS or `v22.x` LTS |
| **npm** | `v9.0.0` | `v10.x` |
| **PostgreSQL** | `14.x` | `16.x` or serverless [Neon PostgreSQL](https://neon.tech/) |
| **Operating System** | Windows 10/11, macOS, Linux | Any standard OS |
| **Cloudinary** | Free tier account | Active Cloudinary cloud for resume storage |
| **SMTP Provider** | Any SMTP host | Gmail with App Password, AWS SES, or Brevo |

---

## 🛠️ Step 1: Clone the Repository & Install Dependencies

```bash
# Clone the repository
git clone https://github.com/vishalvoweldas/Hirezium.git

# Navigate to project root
cd Hirezium

# Install dependencies
npm install
```

> [!NOTE]
> The `npm install` command automatically runs `prisma generate` via the `postinstall` hook defined in `package.json`.

---

## 🔐 Step 2: Environment Configuration

Copy the template configuration file `.env.example` to create your active `.env` file:

```bash
# On Windows (PowerShell)
Copy-Item .env.example .env

# On macOS / Linux
cp .env.example .env
```

Open `.env` in your editor and configure the variables detailed below:

```env
# -----------------------------------------------------------------------------
# DATABASE CONFIGURATION
# -----------------------------------------------------------------------------
# Neon PostgreSQL serverless connection string with pooled connection and SSL
DATABASE_URL="postgresql://user:password@ep-example-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require"

# -----------------------------------------------------------------------------
# AUTHENTICATION & SECURITY
# -----------------------------------------------------------------------------
# Secret used for signing and verifying JWT tokens (minimum 32 characters)
JWT_SECRET="your-super-secret-random-jwt-token-key-min-32-chars"

# -----------------------------------------------------------------------------
# CLOUDINARY STORAGE (RESUMES & STATIC MEDIA)
# -----------------------------------------------------------------------------
# Obtain these credentials from your Cloudinary Dashboard (https://cloudinary.com)
CLOUDINARY_CLOUD_NAME="your-cloud-name"
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME="your-cloud-name"
CLOUDINARY_API_KEY="your-api-key"
CLOUDINARY_API_SECRET="your-api-secret"

# -----------------------------------------------------------------------------
# SMTP EMAIL CONFIGURATION (NODEMAILER)
# -----------------------------------------------------------------------------
EMAIL_HOST="smtp.gmail.com"
EMAIL_PORT="587"
EMAIL_USER="your-email@gmail.com"
# For Gmail, generate an App Password at: https://myaccount.google.com/apppasswords
EMAIL_PASSWORD="your-16-character-app-password"
EMAIL_FROM="Hirezium <noreply@hirezium.com>"

# -----------------------------------------------------------------------------
# APPLICATION BASE URL
# -----------------------------------------------------------------------------
# Used for generating absolute links in emails (e.g. password reset, application alerts)
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### Generating a Secure `JWT_SECRET`

You can generate a cryptographically strong 64-character secret with Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Gmail SMTP Setup

If using Gmail for automated notifications:
1. Log in to your Google Account.
2. Ensure **2-Step Verification** is enabled.
3. Visit [Google Account App Passwords](https://myaccount.google.com/apppasswords).
4. Create an app named **Hirezium** and copy the generated 16-character password into `EMAIL_PASSWORD`.

---

## 🗄️ Step 3: Database Synchronization

Hirezium uses **Prisma ORM** to manage schemas and database models.

```bash
# 1. Verify database connectivity
npx tsx scripts/test_db_conn.ts

# 2. Generate Prisma Client bindings
npx prisma generate

# 3. Synchronize Prisma schema with PostgreSQL
npx prisma db push
```

### Optional: Seed Demo Data
To populate your development database with initial job categories, mock jobs, and test accounts:

```bash
npx tsx prisma/seed.ts
```

> [!CAUTION]
> Do NOT run `prisma/seed.ts` or destructive database resets on a production database holding live candidate applications.

---

## 🧪 Step 4: Code Quality & Automated Test Suites

Before starting the server or committing changes, verify code quality and execute the automated test suites:

### 1. Static Type Checking & Linting
```bash
# Verify TypeScript types (Zero errors required)
npx tsc --noEmit

# Run Next.js ESLint
npm run lint
```

### 2. Static Asset Verification
Validates that all 23 referenced static brand assets, icons, and hero illustrations exist on disk and match case-sensitively:
```bash
npx tsx scripts/validate_assets.ts
```

### 3. Isolated Workflow Verification (Zero Database Writes)
Runs a 17-point test suite validating auth models, Zod schemas, role protection, API routes, and application stages in an isolated environment without modifying live records:
```bash
npx tsx scripts/verify_workflows_isolated.ts
```

### 4. Full Production Server Lifecycle Smoke Test
Spawns the Next.js production server, tests 27 live endpoints across public, candidate, recruiter, and admin domains, and safely terminates:
```bash
npx tsx scripts/test_with_server.ts
```

---

## 💻 Step 5: Running in Development Mode

```bash
npm run dev
```

Navigate to [http://localhost:3000](http://localhost:3000) in your web browser.

### Key Local URLs
- **Homepage**: `http://localhost:3000/`
- **Job Board**: `http://localhost:3000/jobs`
- **Candidate Hub**: `http://localhost:3000/candidate/dashboard`
- **Recruiter Dashboard**: `http://localhost:3000/dashboard/recruiter`
- **Admin Dashboard**: `http://localhost:3000/dashboard/admin`
- **Prisma Studio** (Database GUI):
  ```bash
  npx prisma studio
  ```
  Accessible at `http://localhost:5555`.

---

## 🚀 Step 6: Production Build & Deployment

### 1. Compile Optimized Production Bundle
```bash
npm run build
```

This will compile all 73 application routes, `robots.ts`, and `sitemap.ts`. Verify that the build exits with status code `0`.

### 2. Start the Production Server
```bash
npm run start
```

### 3. Deployment Checklist (e.g. Vercel, Railway, Node.js Host)

- [ ] **Environment Variables**: Add all `.env` keys to your hosting platform's dashboard.
- [ ] **NEXT_PUBLIC_APP_URL**: Set to the canonical production URL (e.g., `https://hirezium.com`).
- [ ] **DATABASE_URL**: Ensure connection pooling is enabled if using serverless PostgreSQL (such as Neon's `-pooler` connection string).
- [ ] **Build Command**: Set to `npm run build` (or `npx prisma generate && next build`).
- [ ] **Install Command**: Set to `npm install`.
- [ ] **Output Directory**: Default Next.js `.next` folder.

---

## ❓ Frequently Asked Questions & Troubleshooting

### Q1: `PrismaClientInitializationError` / Cannot connect to database
- Verify that your `DATABASE_URL` contains `?sslmode=require` if using Neon, Supabase, or AWS RDS.
- Run `npx tsx scripts/test_db_conn.ts` to test the raw database handshake and inspect error output.
- Check firewall settings and ensure outbound port `5432` is not blocked.

### Q2: Windows EPERM / Permission Error during build
- On Windows, anti-virus or sandboxed shells may temporarily lock `.next/trace` or `.next/server`.
- Run the build command directly in a standard PowerShell terminal or elevated terminal.
- Clear the `.next` build cache: `Remove-Item -Recurse -Force .next`.

### Q3: Candidate resume upload fails
- Check `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.
- In your Cloudinary settings, verify that your account allows raw file uploads (PDF/DOCX) or unsigned/signed uploads according to your configuration in `lib/cloudinary.ts`.

### Q4: Emails are not delivering
- For Gmail: Ensure you are using an **App Password** (16 characters, without spaces), NOT your regular personal account password.
- Verify `EMAIL_PORT=587` with TLS, or `EMAIL_PORT=465` with SSL.
- Check the terminal output when an action occurs (e.g. stage upload or candidate registration) to view Nodemailer error logs.

### Q5: Candidate Stage Progression fails when uploading Excel
- Refer to the [Stage Upload Guide](file:///c:/Users/ADMIN/Hirezium/STAGE_UPLOAD_GUIDE.md) for full formatting requirements.
- Ensure the file is a standard `.xlsx` spreadsheet with candidate email addresses located in **Column A** (the first column).
