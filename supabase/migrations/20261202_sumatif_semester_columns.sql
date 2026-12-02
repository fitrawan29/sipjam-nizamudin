-- ==============================================================================
-- Migration: 20261202_sumatif_semester_columns.sql
-- Description: Support semester-level Sumatif columns (Mid Semester & Nilai Semester)
--              for Ganjil/Genap within asesmen_kolom & nilai_siswa.
-- Principle: Minimal Schema Diff & Full Backward Compatibility
-- ==============================================================================

-- 1. Allow tp_id to be NULL for semester-level Sumatif columns
ALTER TABLE public.asesmen_kolom
    ALTER COLUMN tp_id DROP NOT NULL;

ALTER TABLE public.nilai_siswa
    ALTER COLUMN tp_id DROP NOT NULL;

-- 2. Add semester-scope metadata to asesmen_kolom
ALTER TABLE public.asesmen_kolom
    ADD COLUMN IF NOT EXISTS jenis_sumatif TEXT DEFAULT 'tp'
        CHECK (jenis_sumatif IN ('tp', 'mid_semester', 'semester')),
    ADD COLUMN IF NOT EXISTS nama_mapel TEXT,
    ADD COLUMN IF NOT EXISTS kelas TEXT,
    ADD COLUMN IF NOT EXISTS semester TEXT,
    ADD COLUMN IF NOT EXISTS tahun_ajaran TEXT;

-- 3. Index for fast lookup of semester-level Sumatif columns
CREATE INDEX IF NOT EXISTS idx_asesmen_semester_scope
    ON public.asesmen_kolom(sekolah_id, nama_mapel, kelas, semester, tahun_ajaran)
    WHERE tp_id IS NULL;
