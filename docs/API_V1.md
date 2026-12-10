# AetherRx API v1 Contract

All endpoints return JSON and use a standardized error envelope on non-2xx responses:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable explanation",
    "details": {}
  }
}
```

Mutating authenticated endpoints require a valid `aetherrx_session` HTTP-only cookie and a matching `x-csrf-token` header matching the session's `csrfSecret`.

## Authentication & Security
- `POST /api/v1/auth/login` — Email/password login + optional `totpCode` (mandatory for `SUPER_ADMIN`). Rate-limited (15/min).
- `POST /api/v1/auth/register` — Creates Store Owner + Tenant Store + Default Subdomain + Draft Website Theme + 14-day Trial Subscription.
- `POST /api/v1/auth/logout` — Revokes DB session and clears cookies.
- `GET /api/v1/auth/session` — Returns verified user, role, memberships, CSRF secret, and login history.
- `POST /api/v1/auth/security` — Password reset requests/confirmations, TOTP MFA enrollment, and EN/HI locale persistence.

## Store & Tenancy
- `GET /api/v1/stores` — Public verified storefront directory (or full list for Super Admin).
- `GET /api/v1/stores/current` — Active store details, domains, licences, and pharmacists.
- `PATCH /api/v1/stores/current` — Update business profile, hours, service areas, or add custom domain.

## Medicines, Batches & FEFO Inventory
- `GET /api/v1/medicines` — Paginated tenant-scoped catalog search (`q`, `visibility`, `categoryId`).
- `POST /api/v1/medicines` — Transactional medicine + optional initial batch creation (`sellingPricePaise <= mrpPaise` enforced).
- `GET /api/v1/medicines/:id` & `PATCH /api/v1/medicines/:id` — Detail, batches, FEFO recommendation, edit/archive/restore.
- `POST /api/v1/inventory/adjustments` — Row-locked (`SELECT ... FOR UPDATE`) atomic stock movement preventing negative stock and recording SHA-256 audit events.
- `GET /api/v1/inventory/imports` & `POST /api/v1/inventory/imports` — CSV/XLSX parser, column mapping, duplicate detection, row error preview, and idempotent commit/worker queuing.
- `GET /api/v1/inventory/alerts` & `POST /api/v1/inventory/alerts` — Dashboard metrics, 90/60/30/7d expiry horizon, slow-moving stock, alert rules, and cycle count reconciliation.
- `GET /api/v1/inventory/fefo` — Advisory FEFO pick allocation calculator.

## Website Studio & Public Storefront
- `GET /api/v1/website/draft` & `PATCH /api/v1/website/draft` — Draft editor state & revision history (enforces WCAG AA `>= 4.5:1` contrast).
- `POST /api/v1/website/publish` — Publishes draft or rolls back to a historical `website_versions` snapshot (blocked unless store & drug licences are `VERIFIED` and non-expired).
- `GET /api/v1/storefront/:slug/medicines` — Public `pg_trgm` typo-tolerant medicine availability endpoint (never exposes purchase cost, internal stock counts, or expired batches).
- `POST /api/v1/enquiries` / `GET` / `PATCH` — Rate-limited honeypot-protected storefront enquiries & inbox management.
- `POST /api/v1/reservations` / `GET` / `PATCH` — Advisory pickup holds enforcing Schedule H/H1 prescription confirmation and pharmacist verification before fulfillment.

## Documents, Procurement, Reports, Billing & Governance
- `POST /api/v1/documents/upload` & `GET /api/v1/documents/upload` — Magic-byte + malware signature validated licence uploads and short-lived HMAC-signed private download URLs.
- `GET /api/v1/reports/inventory` — Inventory cost/MRP valuation & CSV download (`?format=csv`).
- `GET / POST /api/v1/suppliers`, `GET / POST /api/v1/purchase-orders`, `GET / POST / PATCH /api/v1/staff`
- `GET / POST /api/v1/billing/subscriptions`, `POST /api/v1/billing/webhooks` (HMAC-SHA256 verified, idempotent)
- `GET /api/v1/admin/overview`, `POST /api/v1/admin/stores/:id/verify`, `POST /api/v1/admin/stores/:id/suspend`, `GET /api/v1/admin/audit`, `GET / POST /api/v1/admin/support-access`, `PATCH /api/v1/admin/settings`
