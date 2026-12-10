-- AetherRx (Curex) Initial Multi-Tenant PostgreSQL Schema with Trigram Search & RLS

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Identity & Security
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  name text NOT NULL,
  phone text,
  password_hash text NOT NULL,
  platform_role text NOT NULL DEFAULT 'USER' CHECK (platform_role IN ('SUPER_ADMIN', 'USER')),
  email_verified_at timestamptz,
  mfa_enabled boolean NOT NULL DEFAULT false,
  preferred_locale text NOT NULL DEFAULT 'en' CHECK (preferred_locale IN ('en', 'hi')),
  is_active boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx ON users (lower(email));

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  csrf_secret text NOT NULL,
  active_store_id uuid,
  mfa_verified_at timestamptz,
  ip_address text,
  user_agent text,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS sessions_token_hash_idx ON sessions (token_hash);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

CREATE TABLE IF NOT EXISTS mfa_factors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'TOTP',
  secret_ciphertext text NOT NULL,
  verified_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mfa_factors_user_idx ON mfa_factors (user_id);

CREATE TABLE IF NOT EXISTS passkey_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  credential_id text NOT NULL,
  public_key text NOT NULL,
  label text NOT NULL,
  counter integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS passkey_cred_idx ON passkey_credentials (credential_id);

CREATE TABLE IF NOT EXISTS auth_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('EMAIL_VERIFY', 'PASSWORD_RESET')),
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS auth_tokens_hash_idx ON auth_tokens (token_hash);

CREATE TABLE IF NOT EXISTS login_histories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  email_attempted text NOT NULL,
  success boolean NOT NULL,
  suspicious boolean NOT NULL DEFAULT false,
  reason text,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_histories_user_idx ON login_histories (user_id, created_at DESC);

-- 2. Tenancy & Stores
CREATE TABLE IF NOT EXISTS stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  name text NOT NULL,
  legal_entity_name text NOT NULL,
  tagline text NOT NULL DEFAULT 'Trusted neighborhood pharmacy & verified stock discovery',
  gstin text,
  email text NOT NULL,
  phone text NOT NULL,
  whatsapp_phone text,
  address_line1 text NOT NULL,
  address_line2 text,
  city text NOT NULL,
  state text NOT NULL,
  postal_code text NOT NULL,
  country text NOT NULL DEFAULT 'IN',
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  latitude text,
  longitude text,
  operating_hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  service_areas jsonb NOT NULL DEFAULT '[]'::jsonb,
  verification_status text NOT NULL DEFAULT 'PENDING_VERIFICATION'
    CHECK (verification_status IN ('PENDING_VERIFICATION', 'UNDER_REVIEW', 'VERIFIED', 'CORRECTIONS_REQUIRED', 'SUSPENDED')),
  operational_status text NOT NULL DEFAULT 'ACTIVE' CHECK (operational_status IN ('ACTIVE', 'SUSPENDED')),
  website_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  verified_at timestamptz,
  suspended_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS stores_slug_idx ON stores (lower(slug));

CREATE TABLE IF NOT EXISTS store_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  hostname text NOT NULL,
  type text NOT NULL DEFAULT 'SUBDOMAIN' CHECK (type IN ('SUBDOMAIN', 'CUSTOM')),
  verified boolean NOT NULL DEFAULT false,
  verification_txt_token text NOT NULL,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS store_domains_host_idx ON store_domains (lower(hostname));
CREATE INDEX IF NOT EXISTS store_domains_store_idx ON store_domains (store_id);

CREATE TABLE IF NOT EXISTS store_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('STORE_OWNER', 'STORE_MANAGER', 'PHARMACIST', 'INVENTORY_STAFF')),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INVITED', 'DISABLED')),
  invited_by_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS store_memberships_unique_idx ON store_memberships (store_id, user_id);
CREATE INDEX IF NOT EXISTS store_memberships_user_idx ON store_memberships (user_id);

-- 3. Verification, Licences & Pharmacists
CREATE TABLE IF NOT EXISTS licences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  licence_type text NOT NULL CHECK (licence_type IN ('FORM_20', 'FORM_21', 'FORM_20B', 'FORM_21B', 'FORM_20F')),
  licence_number text NOT NULL,
  issuing_authority text NOT NULL,
  issued_on date NOT NULL,
  expires_on date NOT NULL,
  document_storage_key text NOT NULL,
  document_original_name text NOT NULL,
  document_mime_type text NOT NULL,
  document_sha256 text NOT NULL,
  verification_status text NOT NULL DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED', 'EXPIRED')),
  public_redacted_display boolean NOT NULL DEFAULT true,
  reviewer_notes text,
  verified_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS licences_store_idx ON licences (store_id);

CREATE TABLE IF NOT EXISTS pharmacists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  registration_number text NOT NULL,
  state_council text NOT NULL,
  qualification text NOT NULL,
  registration_expires_on date NOT NULL,
  certificate_storage_key text,
  is_pharmacist_in_charge boolean NOT NULL DEFAULT true,
  verification_status text NOT NULL DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
  show_publicly boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pharmacists_store_idx ON pharmacists (store_id);

CREATE TABLE IF NOT EXISTS verification_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  reviewer_user_id uuid NOT NULL REFERENCES users(id),
  decision text NOT NULL CHECK (decision IN ('APPROVED', 'CORRECTIONS_REQUIRED', 'REJECTED', 'SUSPENDED', 'RESTORED')),
  notes text NOT NULL,
  checklist jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS verification_reviews_store_idx ON verification_reviews (store_id);

-- 4. Catalog & Medicines
CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS categories_store_slug_idx ON categories (store_id, slug);

CREATE TABLE IF NOT EXISTS medicines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  sku text NOT NULL,
  barcode text,
  name text NOT NULL,
  generic_name text,
  brand_manufacturer text NOT NULL,
  form text NOT NULL,
  strength text NOT NULL,
  pack_size text NOT NULL,
  hsn_code text,
  gst_rate_percent integer NOT NULL DEFAULT 12 CHECK (gst_rate_percent >= 0 AND gst_rate_percent <= 28),
  schedule_class text NOT NULL DEFAULT 'OTC' CHECK (schedule_class IN ('OTC', 'SCHEDULE_G', 'SCHEDULE_H', 'SCHEDULE_H1', 'SCHEDULE_X')),
  prescription_required boolean NOT NULL DEFAULT false,
  mrp_paise integer NOT NULL CHECK (mrp_paise >= 0),
  selling_price_paise integer NOT NULL CHECK (selling_price_paise >= 0 AND selling_price_paise <= mrp_paise),
  purchase_price_paise integer NOT NULL CHECK (purchase_price_paise >= 0),
  reorder_threshold integer NOT NULL DEFAULT 20 CHECK (reorder_threshold >= 0),
  description text,
  image_url text,
  visibility text NOT NULL DEFAULT 'PUBLISHED' CHECK (visibility IN ('PUBLISHED', 'HIDDEN', 'ARCHIVED')),
  hide_public_stock_count boolean NOT NULL DEFAULT true,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS medicines_store_sku_idx ON medicines (store_id, sku);
CREATE INDEX IF NOT EXISTS medicines_store_visibility_idx ON medicines (store_id, visibility) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS medicines_store_name_idx ON medicines (store_id, name);
CREATE INDEX IF NOT EXISTS medicines_name_trgm_idx ON medicines USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS medicines_generic_trgm_idx ON medicines USING gin (coalesce(generic_name, '') gin_trgm_ops);
CREATE INDEX IF NOT EXISTS medicines_brand_trgm_idx ON medicines USING gin (brand_manufacturer gin_trgm_ops);
CREATE INDEX IF NOT EXISTS medicines_fts_idx ON medicines USING gin (
  to_tsvector('english', coalesce(name, '') || ' ' || coalesce(generic_name, '') || ' ' || coalesce(brand_manufacturer, '') || ' ' || coalesce(strength, ''))
);

-- 5. Batch-Level Inventory, Suppliers & Procurement
CREATE TABLE IF NOT EXISTS suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name text NOT NULL,
  gstin text,
  drug_licence_no text,
  contact_name text,
  phone text NOT NULL,
  email text,
  lead_time_days integer NOT NULL DEFAULT 2 CHECK (lead_time_days >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS suppliers_store_idx ON suppliers (store_id);

CREATE TABLE IF NOT EXISTS stock_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  medicine_id uuid NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  supplier_id uuid REFERENCES suppliers(id) ON DELETE SET NULL,
  batch_number text NOT NULL,
  expiry_date date NOT NULL,
  quantity_on_hand integer NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  quantity_reserved integer NOT NULL DEFAULT 0 CHECK (quantity_reserved >= 0 AND quantity_reserved <= quantity_on_hand),
  purchase_price_paise integer NOT NULL CHECK (purchase_price_paise >= 0),
  mrp_paise integer NOT NULL CHECK (mrp_paise >= 0),
  rack_location text,
  is_disposed boolean NOT NULL DEFAULT false,
  received_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS stock_batches_unique_idx ON stock_batches (store_id, medicine_id, batch_number);
CREATE INDEX IF NOT EXISTS stock_batches_fefo_idx ON stock_batches (store_id, medicine_id, expiry_date ASC);

CREATE TABLE IF NOT EXISTS stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  medicine_id uuid NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  batch_id uuid NOT NULL REFERENCES stock_batches(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  movement_type text NOT NULL CHECK (
    movement_type IN (
      'OPENING', 'PURCHASE_RECEIPT', 'ADJUSTMENT_ADD', 'ADJUSTMENT_SUB',
      'DAMAGED', 'RETURN_SUPPLIER', 'RETURN_CUSTOMER', 'EXPIRED_DISPOSAL',
      'RESERVATION_HOLD', 'RESERVATION_RELEASE'
    )
  ),
  quantity_delta integer NOT NULL,
  balance_after integer NOT NULL CHECK (balance_after >= 0),
  unit_cost_paise integer NOT NULL CHECK (unit_cost_paise >= 0),
  reason_code text NOT NULL,
  notes text,
  idempotency_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS stock_movements_idemp_idx ON stock_movements (store_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS stock_movements_store_created_idx ON stock_movements (store_id, created_at DESC);

CREATE TABLE IF NOT EXISTS inventory_alert_rules (
  store_id uuid PRIMARY KEY REFERENCES stores(id) ON DELETE CASCADE,
  low_stock_default_threshold integer NOT NULL DEFAULT 20 CHECK (low_stock_default_threshold >= 0),
  expiry_warning_days jsonb NOT NULL DEFAULT '[90, 60, 30, 7]'::jsonb,
  slow_moving_days integer NOT NULL DEFAULT 45 CHECK (slow_moving_days >= 1),
  email_alerts_enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cycle_counts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  title text NOT NULL,
  status text NOT NULL DEFAULT 'IN_PROGRESS' CHECK (status IN ('IN_PROGRESS', 'RECONCILED')),
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  reconciled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cycle_counts_store_idx ON cycle_counts (store_id);

CREATE TABLE IF NOT EXISTS import_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  file_name text NOT NULL,
  status text NOT NULL DEFAULT 'VALIDATED' CHECK (status IN ('VALIDATED', 'QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED')),
  idempotency_key text NOT NULL,
  total_rows integer NOT NULL DEFAULT 0,
  valid_rows integer NOT NULL DEFAULT 0,
  error_rows integer NOT NULL DEFAULT 0,
  duplicate_rows integer NOT NULL DEFAULT 0,
  column_mapping jsonb NOT NULL DEFAULT '{}'::jsonb,
  errors_preview jsonb NOT NULL DEFAULT '[]'::jsonb,
  raw_rows_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS import_jobs_idemp_idx ON import_jobs (store_id, idempotency_key);
CREATE INDEX IF NOT EXISTS import_jobs_store_idx ON import_jobs (store_id);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  supplier_id uuid NOT NULL REFERENCES suppliers(id),
  po_number text NOT NULL,
  status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'ORDERED', 'RECEIVED', 'CANCELLED')),
  expected_date date,
  total_cost_paise integer NOT NULL DEFAULT 0,
  notes text,
  received_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS purchase_orders_number_idx ON purchase_orders (store_id, po_number);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id uuid NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  medicine_id uuid NOT NULL REFERENCES medicines(id),
  quantity_ordered integer NOT NULL CHECK (quantity_ordered > 0),
  unit_cost_paise integer NOT NULL CHECK (unit_cost_paise >= 0),
  batch_number text,
  expiry_date date
);
CREATE INDEX IF NOT EXISTS po_items_po_idx ON purchase_order_items (purchase_order_id);

-- 6. Website Studio
CREATE TABLE IF NOT EXISTS store_themes (
  store_id uuid PRIMARY KEY REFERENCES stores(id) ON DELETE CASCADE,
  draft_snapshot jsonb NOT NULL,
  published_snapshot jsonb,
  published_version_number integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS website_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  version_number integer NOT NULL,
  snapshot jsonb NOT NULL,
  published_by_user_id uuid NOT NULL REFERENCES users(id),
  note text NOT NULL DEFAULT 'Published storefront update',
  rollback_from_version_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS website_versions_store_num_idx ON website_versions (store_id, version_number);

-- 7. Customer Activity & Notifications
CREATE TABLE IF NOT EXISTS enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  medicine_id uuid REFERENCES medicines(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  customer_email text,
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'IN_PROGRESS', 'RESOLVED', 'SPAM')),
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS enquiries_store_created_idx ON enquiries (store_id, created_at DESC);

CREATE TABLE IF NOT EXISTS reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  medicine_id uuid NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  reference_code text NOT NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  requested_quantity integer NOT NULL CHECK (requested_quantity > 0 AND requested_quantity <= 20),
  has_prescription_declared boolean NOT NULL DEFAULT false,
  pharmacist_verified_at timestamptz,
  pharmacist_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'PENDING_VERIFICATION'
    CHECK (status IN ('PENDING_VERIFICATION', 'READY_FOR_PICKUP', 'FULFILLED', 'CANCELLED', 'EXPIRED')),
  notes text,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS reservations_ref_idx ON reservations (store_id, reference_code);
CREATE INDEX IF NOT EXISTS reservations_store_status_idx ON reservations (store_id, status);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid REFERENCES stores(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  channel text NOT NULL DEFAULT 'IN_APP' CHECK (channel IN ('IN_APP', 'EMAIL', 'WHATSAPP_TEMPLATE')),
  category text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS notifications_dedupe_idx ON notifications (dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS notifications_store_idx ON notifications (store_id, created_at DESC);

-- 8. Billing
CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  plan_code text NOT NULL DEFAULT 'GROWTH' CHECK (plan_code IN ('ESSENTIAL', 'GROWTH', 'ENTERPRISE')),
  billing_cycle text NOT NULL DEFAULT 'MONTHLY' CHECK (billing_cycle IN ('MONTHLY', 'ANNUAL')),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('TRIALING', 'ACTIVE', 'GRACE_PERIOD', 'PAST_DUE', 'CANCELLED')),
  trial_ends_at timestamptz,
  current_period_start timestamptz NOT NULL,
  current_period_end timestamptz NOT NULL,
  grace_ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_store_idx ON subscriptions (store_id);

CREATE TABLE IF NOT EXISTS invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  subscription_id uuid NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  invoice_number text NOT NULL,
  amount_paise integer NOT NULL CHECK (amount_paise >= 0),
  gst_paise integer NOT NULL CHECK (gst_paise >= 0),
  total_paise integer NOT NULL CHECK (total_paise >= 0),
  status text NOT NULL DEFAULT 'PAID' CHECK (status IN ('ISSUED', 'PAID', 'FAILED', 'VOID')),
  idempotency_key text NOT NULL,
  paid_at timestamptz,
  due_date timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS invoices_number_idx ON invoices (invoice_number);
CREATE UNIQUE INDEX IF NOT EXISTS invoices_idemp_idx ON invoices (idempotency_key);

-- 9. Governance & Audit
CREATE TABLE IF NOT EXISTS audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid REFERENCES stores(id) ON DELETE SET NULL,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  prev_hash text NOT NULL,
  event_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_events_store_created_idx ON audit_events (store_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS audit_events_hash_idx ON audit_events (event_hash);

CREATE TABLE IF NOT EXISTS security_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid REFERENCES stores(id) ON DELETE SET NULL,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  severity text NOT NULL DEFAULT 'INFO' CHECK (severity IN ('INFO', 'WARN', 'HIGH', 'CRITICAL')),
  event_type text NOT NULL,
  summary text NOT NULL,
  ip_address text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS security_events_created_idx ON security_events (created_at DESC);

CREATE TABLE IF NOT EXISTS support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  assigned_to_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  ticket_number text NOT NULL,
  subject text NOT NULL,
  category text NOT NULL DEFAULT 'OPERATIONS',
  priority text NOT NULL DEFAULT 'NORMAL',
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'ESCALATED', 'RESOLVED')),
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS support_tickets_number_idx ON support_tickets (ticket_number);

CREATE TABLE IF NOT EXISTS support_access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  super_admin_user_id uuid NOT NULL REFERENCES users(id),
  approved_by_owner_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  ticket_id uuid REFERENCES support_tickets(id) ON DELETE SET NULL,
  reason text NOT NULL,
  scope text NOT NULL DEFAULT 'READ_ONLY_DIAGNOSTICS',
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS support_access_store_idx ON support_access_grants (store_id);

CREATE TABLE IF NOT EXISTS platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS backup_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  storage_path text NOT NULL,
  sha256 text NOT NULL,
  size_bytes integer NOT NULL,
  verified_restore_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- ROW-LEVEL SECURITY (DEFENSE IN DEPTH TENANT ISOLATION)
-- Enforces store_id scoping inside PostgreSQL even for table owner sessions.
-- Application transactions explicitly execute SET LOCAL app.current_store_id
-- or SET LOCAL app.bypass_rls = 'on' (for verified platform/public lookups).
-- ============================================================================
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'store_domains',
    'store_memberships',
    'licences',
    'pharmacists',
    'verification_reviews',
    'categories',
    'medicines',
    'suppliers',
    'stock_batches',
    'stock_movements',
    'inventory_alert_rules',
    'cycle_counts',
    'import_jobs',
    'purchase_orders',
    'store_themes',
    'website_versions',
    'enquiries',
    'reservations',
    'notifications',
    'subscriptions',
    'invoices',
    'support_tickets',
    'support_access_grants'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I', tbl);
    EXECUTE format($pol$
      CREATE POLICY tenant_isolation_policy ON %I
      USING (
        current_setting('app.bypass_rls', true) = 'on'
        OR (
          NULLIF(current_setting('app.current_store_id', true), '') IS NOT NULL
          AND store_id = current_setting('app.current_store_id', true)::uuid
        )
      )
      WITH CHECK (
        current_setting('app.bypass_rls', true) = 'on'
        OR (
          NULLIF(current_setting('app.current_store_id', true), '') IS NOT NULL
          AND store_id = current_setting('app.current_store_id', true)::uuid
        )
      )
    $pol$, tbl);
  END LOOP;
END $$;
