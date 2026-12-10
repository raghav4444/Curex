-- Enforce PostgreSQL Row-Level Security even when application connects as cluster admin/owner
-- by switching to a NOBYPASSRLS role inside tenant-scoped transactions.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'aetherrx_tenant_guard') THEN
    CREATE ROLE aetherrx_tenant_guard NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO aetherrx_tenant_guard;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO aetherrx_tenant_guard;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO aetherrx_tenant_guard;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO aetherrx_tenant_guard;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO aetherrx_tenant_guard;
