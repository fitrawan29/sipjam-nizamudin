-- ============================================================================
-- FIX: Grant table privileges for Ruang Kolaborasi Ortu tables & reload schema cache
-- File: supabase/migrations/20261201_fix_kolaborasi_ortu_grants_schema_cache.sql
-- ============================================================================

DO $$
DECLARE
    tbl text;
    tables text[] := ARRAY['orang_tua_siswa', 'kolaborasi_topik', 'kolaborasi_pesan', 'izin_siswa_ortu'];
BEGIN
    FOREACH tbl IN ARRAY tables
    LOOP
        IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = tbl) THEN
            EXECUTE format('GRANT ALL ON TABLE public.%I TO anon, authenticated, service_role;', tbl);
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
