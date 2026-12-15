-- ============================================================================
-- FIX: Grant table privileges for jurnal_bk & sekolah_registry and reload schema cache
-- File: supabase/migrations/20261215_fix_jurnal_bk_and_sekolah_registry_grants.sql
-- Reason: Missing anon/authenticated table GRANTs caused PostgREST to return
-- HTTP 401 (42501 permission denied), triggering spontaneous client logouts
-- when navigating to menus that query jurnal_bk or sekolah_registry.
-- ============================================================================

DO $$
DECLARE
    tbl text;
    tables text[] := ARRAY['jurnal_bk', 'sekolah_registry'];
BEGIN
    FOREACH tbl IN ARRAY tables
    LOOP
        IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = tbl) THEN
            EXECUTE format('GRANT ALL ON TABLE public.%I TO anon, authenticated, service_role;', tbl);
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
