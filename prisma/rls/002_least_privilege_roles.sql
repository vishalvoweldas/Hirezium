-- =============================================================================
-- Hirezium Least-Privilege Database Role Separation
-- =============================================================================
-- Run as database owner/superuser during controlled provisioning ONLY.
-- Replace <STRONG_RANDOM_PASSWORD> via secret manager — never commit credentials.
--
-- Architecture:
--   - Schema migrations: run with owner role via DIRECT (non-pooled) URL
--   - Application runtime: connects with `hirezium_app_runtime` (NOBYPASSRLS,
--     no DDL, no SUPERUSER, no table ownership) via pooled DATABASE_URL
-- =============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hirezium_app_runtime') THEN
        CREATE ROLE hirezium_app_runtime
            WITH LOGIN
            PASSWORD '<STRONG_RANDOM_PASSWORD>'
            NOSUPERUSER
            NOCREATEDB
            NOCREATEROLE
            NOREPLICATION
            NOBYPASSRLS;
    END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO hirezium_app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO hirezium_app_runtime;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO hirezium_app_runtime;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO hirezium_app_runtime;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO hirezium_app_runtime;

-- Explicitly forbid DDL and TRUNCATE for the runtime role
REVOKE CREATE ON SCHEMA public FROM hirezium_app_runtime;
REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM hirezium_app_runtime;
