-- Migration: Free Tier 1-Year Sustainability (Schema Parity + Composite Indexes + Stale Ephemeral Cleanup)
-- Idempotent across all SIPJAM cluster databases (DB_URL_NIZAMUDIN, DB_URL_SMANTUTUYAN, etc.).
-- Note: Existing base64 images are migrated to each database's target Google Drive via `npm run db:migrate-media`.

-- 1. Guarantee optional columns exist across all DBs to eliminate PGRST204/42703 400 error logs & retry bursts
ALTER TABLE public.data_guru
  ADD COLUMN IF NOT EXISTS wajib_hadir_hanya_mengajar BOOLEAN DEFAULT false;

ALTER TABLE public.jadwal_pelajaran
  ADD COLUMN IF NOT EXISTS mapel TEXT;

ALTER TABLE public.jurnal_pembelajaran
  ADD COLUMN IF NOT EXISTS kegiatan_pembelajaran TEXT,
  ADD COLUMN IF NOT EXISTS lokasi TEXT,
  ADD COLUMN IF NOT EXISTS lokasi_kbm TEXT;

ALTER TABLE public.pengaturan
  ADD COLUMN IF NOT EXISTS aturan_kehadiran_guru TEXT,
  ADD COLUMN IF NOT EXISTS guru_hanya_mengajar TEXT,
  ADD COLUMN IF NOT EXISTS jam_pulang_jumat TEXT,
  ADD COLUMN IF NOT EXISTS email_tujuan_upload TEXT;

-- 2. Composite indexes for frequent scoped lookups (prevent sequential scans)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'jurnal_bk') THEN
    CREATE INDEX IF NOT EXISTS idx_jurnal_bk_sekolah_tanggal
      ON public.jurnal_bk(sekolah_id, tanggal DESC);
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'push_subscriptions') THEN
    CREATE INDEX IF NOT EXISTS idx_push_subscriptions_sekolah_user
      ON public.push_subscriptions(sekolah_id, user_id);
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'pengumuman_dibaca') THEN
    CREATE INDEX IF NOT EXISTS idx_pengumuman_dibaca_sekolah_user
      ON public.pengumuman_dibaca(sekolah_id, user_id);
  END IF;
END $$;

-- 3. Expand ephemeral cleanup helper to prune stale push subscriptions (> 90 days) as well as expired piket locks
CREATE OR REPLACE FUNCTION public.cleanup_stale_ephemeral_data()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  deleted_locks INTEGER := 0;
  deleted_subs INTEGER := 0;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'piket_form_lock') THEN
    DELETE FROM public.piket_form_lock
    WHERE expires_at < (NOW() - INTERVAL '1 day');
    GET DIAGNOSTICS deleted_locks = ROW_COUNT;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'push_subscriptions') THEN
    DELETE FROM public.push_subscriptions
    WHERE COALESCE(updated_at, created_at) < (NOW() - INTERVAL '90 days');
    GET DIAGNOSTICS deleted_subs = ROW_COUNT;
  END IF;

  RETURN deleted_locks + deleted_subs;
END;
$$;

-- 4. Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
