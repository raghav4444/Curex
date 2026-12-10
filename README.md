# Curex — AetherRx Multi-Tenant Pharmacy Digital Platform

**Your pharmacy. Your identity. One intelligent platform.**

AetherRx (`Curex`) is a production-oriented, multi-tenant Next.js + TypeScript + PostgreSQL SaaS platform giving independent pharmacies their own branded public website, secure pharmacy operations operating system, real-time batch-level FEFO inventory intelligence, and platform governance control center.

---

## Key Capabilities

1. **Multi-Tenant Architecture & Tenant Isolation**
   - Subdomain (`store-name.aetherrx.in`) and verified custom domain (`www.store-name.in`) routing via edge middleware + `store_domains` lookup, alongside `/s/[slug]` path previews.
   - PostgreSQL Row-Level Security (`FORCE ROW LEVEL SECURITY`) with `SET LOCAL app.current_store_id` inside `withTenantTransaction`, plus strict server-side RBAC (`SUPER_ADMIN`, `STORE_OWNER`, `STORE_MANAGER`, `PHARMACIST`, `INVENTORY_STAFF`) that never trusts client-supplied `storeId`.

2. **Pharmacy Admin Business Operating System (`/dashboard`)**
   - Live PostgreSQL KPIs (Total Medicines, Available Units, Low Stock, Expiring Soon, Inventory Cost Valuation).
   - **FEFO Batch Horizon Radar** and advisory First-Expiring-First-Out pick allocator (never auto-dispenses).
   - Transactional stock mutations (`SELECT ... FOR UPDATE` row locks preventing negative stock under concurrent updates) with SHA-256 hash-chained `audit_events`.
   - Bulk CSV & XLSX import wizard with auto-mapped headers, duplicate detection, and per-row error reporting.
   - **Live Side-by-Side Website Studio** (`/dashboard/studio`) with theme presets, real-time WCAG AA contrast validation, responsive Desktop/Phone preview, draft saving, verification-gated publishing, and one-click rollback.
   - Procurement & PO receiving, Enquiries & Rx-verified Pickup Holds, Valuation Reports & CSV Export, Private Signed Licence Documents, and Store Settings / Billing.

3. **Independent Branded Public Storefronts (`/s/[slug]`)**
   - Five structured pages: **Home**, **Medicine Stock** (PostgreSQL `pg_trgm` typo-tolerant search + filters + advisory pickup holds), **Licence & Certificates** (verified Form 20/21 + redacted personal identifiers), **About Us**, and **Contact** (tap-to-call, WhatsApp, email, and rate-limited honeypot-protected enquiry form).

4. **Platform Super Admin Governance (`/super-admin`)**
   - Mandatory TOTP MFA gated console for approving/suspending/restoring pharmacies, inspecting signed drug licences, managing billing & support tickets, verifying SHA-256 audit chain integrity, and issuing time-boxed diagnostic `support_access_grants` instead of silent impersonation.

---

## Monorepo Structure

```text
├── apps/
│   ├── web/                 # Next.js 15 App Router, middleware, SSR storefronts, Admin OS, API v1
│   └── worker/              # Background job processor (queued imports & expiry sweeps)
├── packages/
│   ├── auth/                # scrypt passwords, HMAC sessions, TOTP MFA, RBAC, CSRF, file magic-byte scanner
│   ├── config/              # Brand tokens, theme presets, Indian drug schedules, plans, EN/HI i18n
│   ├── database/            # Drizzle ORM schema, SQL migrations, PostgreSQL RLS, trigram search, seed
│   ├── inventory/           # FEFO advisor, atomic stock engine, CSV/XLSX parser, dashboard queries
│   ├── observability/       # Privacy-aware structured logger & SHA-256 audit hash chain verifier
│   ├── ui/                  # Shared restrained liquid-glass UI primitives
│   └── validation/          # Zod schemas & WCAG contrast calculator
├── infrastructure/          # Local Postgres bootstrap, AES-256 backup/restore scripts, Docker & Caddy
├── tests/                   # Unit, PostgreSQL integration, negative security, performance & Playwright E2E
└── docs/                    # Architecture, Indian regulatory compliance, API v1 & disaster recovery docs
```

---

## Local Setup & Verification

```bash
# 1. Start PostgreSQL and configure .env from .env.example
./infrastructure/bootstrap-pg.sh
cp .env.example .env

# 2. Install workspace dependencies
pnpm install

# 3. Run SQL migrations & seed realistic demo pharmacies
pnpm db:migrate
pnpm db:seed

# 4. Run typecheck, unit, PostgreSQL integration, security & performance suites
pnpm typecheck
pnpm test
npx vitest run tests/performance

# 5. Build and start Next.js + background worker
pnpm build
pnpm dev
```

### Seeded Accounts (Local Development)

- **Store Owner (`Arogya Care Dispensary`)**: `owner@arogyacare.in` / `AetherRx#2026`
- **Pharmacist (`Arogya Care Dispensary`)**: `pharmacist@arogyacare.in` / `AetherRx#2026`
- **Store Owner (`Prana Botanical & Clinical`)**: `owner@pranaapothecary.in` / `AetherRx#2026`
- **Pending Verification Store (`Navjeevan Medicals`)**: `owner@navjeevanmeds.in` / `AetherRx#2026`
- **Platform Super Admin (MFA Required)**: `superadmin@aetherrx.in` / `AetherRx#2026` (Test TOTP Secret: `JBSWY3DPEHPK3PXP`)
