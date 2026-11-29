-- Add optional/nullable student identity columns for Official Kurikulum Merdeka Rapor
-- All columns are nullable so existing records and CSV imports remain 100% compatible.

ALTER TABLE public.data_siswa
  ADD COLUMN IF NOT EXISTS nis TEXT,
  ADD COLUMN IF NOT EXISTS tempat_lahir TEXT,
  ADD COLUMN IF NOT EXISTS tanggal_lahir TEXT,
  ADD COLUMN IF NOT EXISTS status_keluarga TEXT,
  ADD COLUMN IF NOT EXISTS anak_ke TEXT,
  ADD COLUMN IF NOT EXISTS alamat TEXT,
  ADD COLUMN IF NOT EXISTS sekolah_asal TEXT,
  ADD COLUMN IF NOT EXISTS diterima_kelas TEXT,
  ADD COLUMN IF NOT EXISTS diterima_tanggal TEXT,
  ADD COLUMN IF NOT EXISTS nama_ayah TEXT,
  ADD COLUMN IF NOT EXISTS nama_ibu TEXT,
  ADD COLUMN IF NOT EXISTS alamat_ortu TEXT,
  ADD COLUMN IF NOT EXISTS pekerjaan_ayah TEXT,
  ADD COLUMN IF NOT EXISTS pekerjaan_ibu TEXT,
  ADD COLUMN IF NOT EXISTS nama_wali TEXT,
  ADD COLUMN IF NOT EXISTS alamat_wali TEXT,
  ADD COLUMN IF NOT EXISTS pekerjaan_wali TEXT,
  ADD COLUMN IF NOT EXISTS telp_wali TEXT;
