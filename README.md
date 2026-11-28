# Hirezium

> **Where Talent Meets Opportunity.**

A modern, production-grade, two-sided recruitment SaaS platform built with **Next.js 15 (App Router)**, **React 19**, **TypeScript 5**, **Tailwind CSS**, and **Prisma ORM** with **PostgreSQL**.

Hirezium establishes a balanced digital recruitment ecosystem designed equally for **job seekers** (50%) and **employers / recruiters** (50%). It streamlines discovery, candidate outreach, multi-stage hiring workflows, and real-time candidate tracking without the friction of legacy job boards or traditional staffing agencies.

---

## 🌟 Key Capabilities

### 👥 Candidate-Centric Experience
- **Smart Job Discovery**: Browse open positions with real-time keyword search and multidimensional filters (department, employment type, location, work mode, experience level).
- **Streamlined Applications**: 1-click application modal with Cloudinary-backed resume uploading (PDF, DOCX).
- **Candidate Hub**: Dedicated portal (`/candidate`) to manage profiles, track active application statuses in real time, view saved jobs, and configure account settings.
- **Visual Stage Progress Tracker**: Clear progress indicators showing current interview stage progression (Stage 1 through 10, Selected, or Rejected).

### 🏢 Recruiter & Employer Suite
- **Multi-Stage Hiring Pipeline**: Create job postings with 1 to 10 customizable interview/evaluation rounds.
- **Automated Stage Progression via Excel**: Upload `.xlsx` result sheets to advance qualifying candidates to the next round, automatically update statuses, and dispatch real-time email notifications.
- **Applicant Tracking System (ATS)**: Centralized pipeline view to filter candidates by stage, review resumes, inspect candidate details, and download applicant rosters.
- **Bulk Communication Engine**: Compose and dispatch personalized email campaigns directly to candidate lists using Excel/CSV uploads with dynamic merge tags (`{{CandidateName}}`, etc.).
- **Placement Analytics**: Interactive charts powered by Recharts tracking conversion funnels, stage breakdowns, and year-over-year placement performance.

### 🛡️ Admin Governance & Security
- **Recruiter Approval Workflow**: Recruiter registrations require administrative review and verification before job postings can go live.
- **Stateless Session Security**: JWT-based session management with Bcrypt password hashing and role-based route middleware.
- **Type-Safe Validation**: Comprehensive Zod schemas guarding all API endpoints, client forms, and data mutations.

---

## 🎨 Design System & Brand Palette

Hirezium follows a modern, accessible recruitment SaaS design system characterized by clean layouts, restrained glassmorphism on dark panels, subtle borders, and high-contrast call-to-actions.

| Color Name | Hex Code | Purpose |
| :--- | :--- | :--- |
| **Deep Navy** | `#061D29` | Primary dark surface, hero cards, global headers |
| **Midnight Teal** | `#0B3048` | Secondary dark backgrounds, card containers |
| **Neon Lime** | `#B9F12F` | Primary CTA buttons, badges, visual accents |
| **Lime Hover** | `#CCFF33` | Interactive button hover and focus states |
| **Off White** | `#FAF9F6` | Primary light page background |
| **Light Section Background** | `#F8F7F3` | Alternating section backgrounds, light cards |
| **Dark Secondary Text** | `#A9BEC7` | Muted typography on dark panels |
| **Light Secondary Text** | `#536B7B` | Muted typography on light panels |

---

## 📐 Application Routes

### Public Pages
- `/` — Homepage featuring dual hero CTAs, live platform statistics, partner ticker, interactive 6-step recruitment workflow, testimonials, and dual action banners.
- `/jobs` — Job exploration directory with search filters and dynamic pagination.
- `/jobs/[id]` — Detailed job opening page with company details, role requirements, and direct application modal.
- `/hire-talent` — Employer portal for submitting hiring specifications and recruitment campaigns.
- `/services` — Comprehensive breakdown of Hirezium's recruitment marketing, candidate outreach, and ATS capabilities.
- `/about-us` — Redesigned two-sided platform identity ("One Platform. Endless Possibilities.", Mission & Vision, Core Values, Audience Breakdown).
- `/contact-us` — Direct inquiry form, office locations, communication channels, and FAQ accordion.
- `/login` & `/signup` — Authentication entry points with role selection (Candidate vs. Recruiter).
- `/forgot-password` & `/reset-password` — Secure password recovery flow with expiring tokens.

### Candidate Dashboard (`/candidate/*`)
- `/candidate/dashboard` — Overview of active applications, application milestones, and recommended jobs.
- `/candidate/applications` — Real-time tracking of submitted applications with stage progression badges.
- `/candidate/saved` — Bookmarked jobs library.
- `/candidate/profile` — Comprehensive candidate profile builder (experience, skills, CTC, resume management).
- `/candidate/settings` — Account security, email preferences, and password settings.

### Recruiter Dashboard (`/dashboard/recruiter/*`)
- `/dashboard/recruiter` — Recruiter metrics overview (active jobs, total applications, pending evaluations).
- `/dashboard/recruiter/jobs` — Job management table (activate, pause, edit, view applicants).
- `/dashboard/recruiter/jobs/new` — Job creation wizard with configurable stages (1–10 rounds).
- `/dashboard/recruiter/jobs/[id]/edit` — Edit active job details and stage configuration.
- `/dashboard/recruiter/applicants` — Multi-job applicant review directory.
- `/dashboard/recruiter/applicants/[jobId]/stages` — Candidate stage management and Excel stage progression upload.
- `/dashboard/recruiter/email` — Bulk email campaign dispatcher with file upload and dynamic placeholders.
- `/dashboard/recruiter/analytics` — Visual analytics on candidate conversion and placement trends.
- `/dashboard/placements/manage` — Placement statistics management.

### Admin Dashboard (`/dashboard/admin/*`)
- `/dashboard/admin` — System overview, user distribution, and security metrics.
- `/dashboard/admin/recruiters` — Recruiter account verification and approval queue.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework** | [Next.js 15](https://nextjs.org/) (App Router, Server Actions, API Route Handlers) |
| **User Interface** | [React 19](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/), [Radix UI](https://www.radix-ui.com/), [Lucide React](https://lucide.dev/) |
| **Data & ORM** | [Prisma ORM 5.22](https://www.prisma.io/), [PostgreSQL](https://www.postgresql.org/) ([Neon Serverless](https://neon.tech/)) |
| **Authentication** | JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, HttpOnly Cookies |
| **Validation** | [Zod](https://zod.dev/) (Type-safe schema validation across client and server) |
| **File Storage** | [Cloudinary](https://cloudinary.com/) (Secure authenticated PDF/DOCX resume storage) |
| **Email Delivery** | [Nodemailer](https://nodemailer.com/) (Transactional emails, status updates, bulk outreach) |
| **Data Processing** | [SheetJS (xlsx)](https://sheetjs.com/) (Excel applicant export and stage upload parsing) |
| **Visualizations** | [Recharts](https://recharts.org/) (Placement and conversion charts) |
| **SEO & Crawlers** | Native App Router `robots.ts`, `sitemap.ts`, Open Graph, JSON-LD Schema |

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js**: `v18.18.0` or higher (Node 20+ recommended)
- **Package Manager**: `npm` (v9+)
- **Database**: PostgreSQL database instance (e.g. Neon, Supabase, or local PostgreSQL)
- **Storage**: Free Cloudinary account for resume uploads
- **Email**: SMTP server or Gmail account with an App Password

### 2. Installation
```bash
# Clone the repository
git clone https://github.com/vishalvoweldas/Hirezium.git
cd Hirezium

# Install dependencies
npm install
```

### 3. Environment Configuration
Copy `.env.example` to `.env` and fill in your credentials:
```bash
cp .env.example .env
```

```env
# Database
DATABASE_URL="postgresql://username:password@ep-example.pooler.neon.tech/hirezium?sslmode=require"

# Authentication
JWT_SECRET="your-ultra-secure-random-secret-key-min-32-chars"

# Cloudinary
CLOUDINARY_CLOUD_NAME="your-cloud-name"
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME="your-cloud-name"
CLOUDINARY_API_KEY="your-api-key"
CLOUDINARY_API_SECRET="your-api-secret"

# SMTP Email
EMAIL_HOST="smtp.gmail.com"
EMAIL_PORT="587"
EMAIL_USER="your-email@gmail.com"
EMAIL_PASSWORD="your-google-app-password"
EMAIL_FROM="Hirezium <noreply@hirezium.com>"

# App URL
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### 4. Database Setup
Synchronize the Prisma schema with your database and generate the Prisma Client:
```bash
npx prisma generate
npx prisma db push
```

*(Optional)* Seed sample job openings and demo profiles:
```bash
npx tsx prisma/seed.ts
```

### 5. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🧪 Testing & Verification Suites

Hirezium includes an automated test and verification suite in `scripts/`:

```bash
# 1. Verify TypeScript types (Zero errors required)
npx tsc --noEmit

# 2. Run ESLint code quality checks
npm run lint

# 3. Verify static asset casing and existence (23 assets checked)
npx tsx scripts/validate_assets.ts

# 4. Verify candidate and recruiter workflows (Isolated, zero database writes)
npx tsx scripts/verify_workflows_isolated.ts

# 5. Run full production smoke test suite against running server (27 tests)
npx tsx scripts/run_production_test_suite.ts

# 6. Automated server lifecycle test (starts server, runs all checks, terminates)
npx tsx scripts/test_with_server.ts
```

---

## 📦 Production Build

```bash
# Build optimized production bundle
npm run build

# Start production server
npm run start
```

---

## 📚 Further Documentation

- [Setup & Deployment Guide](file:///c:/Users/ADMIN/Hirezium/SETUP_GUIDE.md) — Comprehensive environment and production deployment instructions.
- [Stage Upload & Excel Progression Guide](file:///c:/Users/ADMIN/Hirezium/STAGE_UPLOAD_GUIDE.md) — Detailed guide for recruiters on multi-stage candidate workflows and spreadsheet formatting.

---

## 👤 Author & Maintainer

- **GitHub**: [@vishalvoweldas](https://github.com/vishalvoweldas)
- **Repository**: [https://github.com/vishalvoweldas/Hirezium.git](https://github.com/vishalvoweldas/Hirezium.git)
- **Contact**: `vishalvoweldas67@gmail.com`

---

## 📄 License

This project is licensed under the MIT License.
