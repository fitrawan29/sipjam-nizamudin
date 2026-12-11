-- Migration: Egress & Log Ingestion Optimization (Schema Parity + Composite Indexes + Oversized Avatar Guard)
-- Idempotent across all SIPJAM databases (SMA Nizamudin & SMAN 1 Tutuyan).

-- 1. Eliminate recurring 400 Bad Request logs from optional columns missing on older DB instances
ALTER TABLE public.sekolah
  ADD COLUMN IF NOT EXISTS status_kepala_sekolah TEXT DEFAULT 'Definitif';

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS kota_kabupaten TEXT;

CREATE INDEX IF NOT EXISTS idx_users_kota_kabupaten
  ON public.users(kota_kabupaten);

-- 2. Composite indexes to speed up high-frequency scoped queries and prevent sequential scans
CREATE INDEX IF NOT EXISTS idx_pengaturan_sekolah_key
  ON public.pengaturan(sekolah_id, key);

CREATE INDEX IF NOT EXISTS idx_data_guru_sekolah_nama
  ON public.data_guru(sekolah_id, nama_guru);

CREATE INDEX IF NOT EXISTS idx_jadwal_pelajaran_sekolah_hari
  ON public.jadwal_pelajaran(sekolah_id, hari);

CREATE INDEX IF NOT EXISTS idx_presensi_guru_sekolah_ts
  ON public.presensi_guru(sekolah_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_presensi_siswa_sekolah_tanggal
  ON public.presensi_siswa(sekolah_id, tanggal);

CREATE INDEX IF NOT EXISTS idx_jurnal_pembelajaran_sekolah_tanggal
  ON public.jurnal_pembelajaran(sekolah_id, tanggal);

-- 3. Trim legacy oversized base64 avatars (>150 KB) that inflate session check egress;
--    users fall back cleanly to built-in SVG avatars and new uploads are canvas-compressed (<30 KB).
UPDATE public.users
SET avatar = NULL
WHERE avatar LIKE 'data:image/%'
  AND length(avatar) > 150000;

-- 4. Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
