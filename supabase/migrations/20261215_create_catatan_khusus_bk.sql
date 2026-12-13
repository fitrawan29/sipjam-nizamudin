-- ============================================================================
-- MIGRATION: CREATE CATATAN_KHUSUS_BK (Laporan Catatan Khusus Guru KBM ke BK)
-- File: supabase/migrations/20261215_create_catatan_khusus_bk.sql
-- Description: Stores structured multi-student special notes/violations from
-- Jurnal KBM Guru for Guru BK reporting, follow-up tracking, and visibility
-- to the reporting teacher (Guru Pelapor) and homeroom teacher (Wali Kelas).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.catatan_khusus_bk (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sekolah_id UUID NOT NULL REFERENCES public.sekolah(id) ON DELETE CASCADE,
    jurnal_id UUID REFERENCES public.jurnal_pembelajaran(id) ON DELETE CASCADE,
    guru_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    nama_guru TEXT NOT NULL,
    tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
    kelas TEXT NOT NULL,
    mapel TEXT NOT NULL,
    kategori TEXT NOT NULL,
    peserta_didik JSONB NOT NULL DEFAULT '[]'::jsonb,
    nama_siswa_ringkas TEXT NOT NULL,
    catatan TEXT NOT NULL,
    status_bk TEXT NOT NULL DEFAULT 'Baru' CHECK (status_bk IN ('Baru', 'Diproses', 'Selesai')),
    tindak_lanjut_bk TEXT,
    ditangani_oleh TEXT,
    jurnal_bk_id UUID REFERENCES public.jurnal_bk(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_catatan_khusus_bk_sekolah_tanggal
    ON public.catatan_khusus_bk(sekolah_id, tanggal DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_catatan_khusus_bk_sekolah_status
    ON public.catatan_khusus_bk(sekolah_id, status_bk);
CREATE INDEX IF NOT EXISTS idx_catatan_khusus_bk_sekolah_kategori
    ON public.catatan_khusus_bk(sekolah_id, kategori);
CREATE INDEX IF NOT EXISTS idx_catatan_khusus_bk_sekolah_kelas
    ON public.catatan_khusus_bk(sekolah_id, kelas);
CREATE INDEX IF NOT EXISTS idx_catatan_khusus_bk_jurnal_id
    ON public.catatan_khusus_bk(jurnal_id);
CREATE INDEX IF NOT EXISTS idx_catatan_khusus_bk_guru_id
    ON public.catatan_khusus_bk(guru_id);

-- Row Level Security (RLS)
ALTER TABLE public.catatan_khusus_bk ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "catatan_khusus_bk_read_policy" ON public.catatan_khusus_bk;
CREATE POLICY "catatan_khusus_bk_read_policy" ON public.catatan_khusus_bk
    FOR SELECT
    TO authenticated, anon
    USING (true);

DROP POLICY IF EXISTS "catatan_khusus_bk_write_policy" ON public.catatan_khusus_bk;
CREATE POLICY "catatan_khusus_bk_write_policy" ON public.catatan_khusus_bk
    FOR ALL
    TO authenticated, anon
    USING (true)
    WITH CHECK (true);

GRANT ALL ON public.catatan_khusus_bk TO anon, authenticated, service_role;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
