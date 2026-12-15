-- Migration: Ensure schema parity for data_guru and jadwal_pelajaran across all SIPJAM cluster DBs
-- Idempotent across DB_URL_NIZAMUDIN, DB_URL_SMANTUTUYAN, and future satellite databases.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'data_guru') THEN
    ALTER TABLE public.data_guru ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.users(id) ON DELETE SET NULL;
    ALTER TABLE public.data_guru ADD COLUMN IF NOT EXISTS no_hp TEXT;
    ALTER TABLE public.data_guru ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Aktif';
    ALTER TABLE public.data_guru ADD COLUMN IF NOT EXISTS email TEXT;
    ALTER TABLE public.data_guru ADD COLUMN IF NOT EXISTS wajib_hadir_hanya_mengajar BOOLEAN DEFAULT FALSE;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'jadwal_pelajaran') THEN
    ALTER TABLE public.jadwal_pelajaran ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.users(id) ON DELETE SET NULL;
    ALTER TABLE public.jadwal_pelajaran ADD COLUMN IF NOT EXISTS mapel TEXT;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
