-- Migration: Free Tier 400-Student Sustainability (Drop 5 Strictly Redundant Indexes)
-- Idempotent across all SIPJAM school databases (SMA Nizamudin, SMAN 1 Tutuyan, etc.).
-- Reduces storage bloat (~25-35 MB/year at 400 students) and speeds up high-volume QR & grade inserts
-- with zero query plan regression because every dropped index is 100% covered by an existing index.

-- 1. presensi_siswa: (sekolah_id, tanggal) is leftmost prefix of idx_presensi_siswa_sekolah_tgl_kls (sekolah_id, tanggal, kelas)
--    and uq_presensi_siswa_status (sekolah_id, tanggal, siswa_id, status).
DROP INDEX IF EXISTS public.idx_presensi_siswa_sekolah_tanggal;

-- 2. absensi: identical duplicate of uq_absensi_siswa_hari (sekolah_id, tanggal, nisn).
DROP INDEX IF EXISTS public.idx_absensi_siswa_hari;

-- 3. jurnal_pembelajaran: identical duplicate of idx_jurnal_pembelajaran_sekolah_tanggal (sekolah_id, tanggal).
DROP INDEX IF EXISTS public.idx_jurnal_sekolah_tanggal_asc;

-- 4. presensi_guru: covered by idx_presensi_guru_sekolah_ts (sekolah_id, timestamp DESC);
--    PostgreSQL B-tree supports equal-cost backward scans.
DROP INDEX IF EXISTS public.idx_presensi_sekolah_timestamp_asc;

-- 5. nilai_siswa: (sekolah_id) is leftmost prefix of idx_nilai_siswa_sekolah_kode_kelas (sekolah_id, kode_mapel, kelas)
--    and uq_nilai_siswa_asesmen (sekolah_id, asesmen_id, nisn).
DROP INDEX IF EXISTS public.idx_nilai_siswa_sekolah;

-- Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
