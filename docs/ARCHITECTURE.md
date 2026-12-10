# AetherRx Architecture Overview

## Multi-Tenancy & Isolation Layers

AetherRx enforces tenant boundaries at **three independent layers**:

1. **Edge Host Routing (`apps/web/src/middleware.ts`)**
   - Subdomains (`<slug>.aetherrx.in`, `<slug>.localhost`) rewrite cleanly to `/s/<slug>/*`.
   - Verified custom domains (`store_domains.verified = true`) rewrite to `/domain-resolve/*`.
   - Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) are injected on every response.

2. **Session & RBAC Enforcement (`packages/auth`, `apps/web/src/lib/http.ts`)**
   - Authenticated sessions issue an HMAC-SHA256 hashed HTTP-only cookie (`aetherrx_session`) paired with a CSRF token (`aetherrx_csrf`).
   - `requireStoreAuth` resolves `activeStoreId` and `activeStoreRole` strictly from database `sessions` + `store_memberships`. Any client-supplied `storeId` in headers, query strings, or JSON bodies is ignored.
   - `requireSuperAdminAuth` additionally verifies `platformRole === 'SUPER_ADMIN'` and an active `mfaVerifiedAt` timestamp.

3. **PostgreSQL Row-Level Security (`packages/database/src/migrations/0001_init.sql`)**
   - All 23 tenant-owned tables enable `FORCE ROW LEVEL SECURITY`.
   - Operational database access executes inside `withTenantTransaction(storeId, fn)`, setting `SET LOCAL app.bypass_rls = 'off'` and `SET LOCAL app.current_store_id = '<storeId>'`.

## Transactional Inventory & Audit Integrity

- Every batch balance mutation runs inside `applyAtomicStockMovement` (`packages/inventory/src/service.ts`).
- `SELECT ... FOR UPDATE` locks the target `stock_batches` row before checking `nextQuantity >= 0` and `nextQuantity >= quantity_reserved`.
- Each mutation records an immutable row in `stock_movements` and appends a SHA-256 hash-linked entry to `audit_events`.
