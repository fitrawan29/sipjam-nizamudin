-- ==============================================================================
-- Migration: 20261214_mapel_kode_isolation.sql
-- Description: Non-destructive subject code (kode_mapel) & grade-level mapping
--              with composite (kode_mapel, kelas) isolation across parallel
--              classes and grades (X, XI, XII) without altering legacy text data.
-- ==============================================================================

-- 1. Enrich data_mapel with structured code & official display name
ALTER TABLE public.data_mapel
  ADD COLUMN IF NOT EXISTS kode_mapel TEXT,
  ADD COLUMN IF NOT EXISTS kode_induk TEXT,
  ADD COLUMN IF NOT EXISTS tingkat TEXT,
  ADD COLUMN IF NOT EXISTS nama_resmi TEXT;

-- 2. Deterministic helper to derive (kode_induk, tingkat, kode_mapel, nama_resmi)
CREATE OR REPLACE FUNCTION public.derive_mapel_meta(
  p_raw_mapel TEXT,
  p_kelas TEXT DEFAULT NULL
)
RETURNS TABLE (
  kode_induk TEXT,
  tingkat TEXT,
  kode_mapel TEXT,
  nama_resmi TEXT
)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_raw TEXT := trim(COALESCE(p_raw_mapel, ''));
  v_kls TEXT := trim(COALESCE(p_kelas, ''));
  v_core TEXT;
  v_lower TEXT;
  v_tingkat TEXT := NULL;
  v_induk TEXT;
  v_resmi TEXT;
BEGIN
  IF v_raw = '' OR v_raw = '-' OR lower(v_raw) = 'jurnal kegiatan' THEN
    RETURN QUERY SELECT NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT;
    RETURN;
  END IF;

  -- Infer tingkat from p_kelas first, then p_raw_mapel
  IF v_kls ~* '(^|[^a-z0-9])(xii|12)($|[^a-z0-9])' OR v_kls ~* '^(xii|12)[a-z0-9_-]' THEN
    v_tingkat := '12';
  ELSIF v_kls ~* '(^|[^a-z0-9])(xi|11)($|[^a-z0-9])' OR v_kls ~* '^(xi|11)[a-z0-9_-]' THEN
    v_tingkat := '11';
  ELSIF v_kls ~* '(^|[^a-z0-9])(x|10)($|[^a-z0-9])' OR v_kls ~* '^(x|10)[a-z0-9_-]' THEN
    v_tingkat := '10';
  ELSIF v_raw ~* '(^|[^a-z0-9])(xii|12)($|[^a-z0-9])' OR v_raw ~* '^(xii|12)[a-z0-9_-]' THEN
    v_tingkat := '12';
  ELSIF v_raw ~* '(^|[^a-z0-9])(xi|11)($|[^a-z0-9])' OR v_raw ~* '^(xi|11)[a-z0-9_-]' THEN
    v_tingkat := '11';
  ELSIF v_raw ~* '(^|[^a-z0-9])(x|10)($|[^a-z0-9])' OR v_raw ~* '^(x|10)[a-z0-9_-]' THEN
    v_tingkat := '10';
  END IF;

  -- Extract core subject name after underscore prefix (e.g. "X Merdeka_MTK" -> "MTK")
  IF position('_' IN v_raw) > 0 THEN
    v_core := trim(regexp_replace(v_raw, '^.*_', ''));
  ELSE
    v_core := v_raw;
  END IF;

  -- Strip trailing grade/class suffixes
  v_core := trim(regexp_replace(
    v_core,
    '\s*[-–(]?\s*(kelas\s+)?(XII|XI|X|10|11|12)(\s+merdeka)?(\s+[A-Z0-9]+)?\)?\s*$',
    '',
    'i'
  ));
  IF v_core = '' THEN
    v_core := v_raw;
  END IF;

  v_lower := lower(regexp_replace(v_core, '\s+', ' ', 'g'));

  -- Canonical subject mapping (MTK vs MTL strictly separated)
  IF v_lower IN ('mtl', 'matematika tingkat lanjut', 'matematika lanjut', 'mtk lanjut', 'mtk tl') THEN
    v_induk := 'MTL';
    v_resmi := 'Matematika Tingkat Lanjut';
  ELSIF v_lower IN ('mtk', 'mat', 'matematika', 'matematika wajib', 'matematika umum', 'math') THEN
    v_induk := 'MTK';
    v_resmi := 'Matematika Wajib';
  ELSIF v_lower IN ('b. indo', 'b.indo', 'b indo', 'bahasa indonesia', 'bhs indonesia', 'bhs. indonesia') THEN
    v_induk := 'BINDO';
    v_resmi := 'Bahasa Indonesia';
  ELSIF v_lower IN ('b. ing', 'b.ing', 'b ing', 'bahasa inggris', 'bhs inggris', 'bhs. inggris', 'english') THEN
    v_induk := 'BING';
    v_resmi := 'Bahasa Inggris';
  ELSIF v_lower IN ('biologi', 'bio') THEN
    v_induk := 'BIO';
    v_resmi := 'Biologi';
  ELSIF v_lower IN ('ekonomi', 'eko', 'ips ekonomi') THEN
    v_induk := 'EKO';
    v_resmi := 'Ekonomi';
  ELSIF v_lower IN ('fisika', 'fis') THEN
    v_induk := 'FIS';
    v_resmi := 'Fisika';
  ELSIF v_lower IN ('geografi', 'geo') THEN
    v_induk := 'GEO';
    v_resmi := 'Geografi';
  ELSIF v_lower IN ('informatika', 'inf') THEN
    v_induk := 'INF';
    v_resmi := 'Informatika';
  ELSIF v_lower IN ('kimia', 'kim') THEN
    v_induk := 'KIM';
    v_resmi := 'Kimia';
  ELSIF v_lower IN ('pai bp', 'pai & bp', 'pai dan bp', 'pai', 'pendidikan agama islam', 'pendidikan agama islam dan budi pekerti') THEN
    v_induk := 'PAIBP';
    v_resmi := 'Pendidikan Agama Islam dan Budi Pekerti';
  ELSIF v_lower IN ('pjok', 'penjas', 'penjasorkes', 'pendidikan jasmani', 'pendidikan jasmani, olahraga, dan kesehatan') THEN
    v_induk := 'PJOK';
    v_resmi := 'Pendidikan Jasmani, Olahraga, dan Kesehatan';
  ELSIF v_lower IN ('pp', 'pancasila', 'pendidikan pancasila', 'pkn', 'ppkn', 'pendidikan kewarganegaraan') THEN
    v_induk := 'PP';
    v_resmi := 'Pendidikan Pancasila';
  ELSIF v_lower IN ('sb', 'sbk', 'seni budaya', 'seni teater', 'seni rupa', 'seni musik', 'seni tari') THEN
    v_induk := 'SB';
    v_resmi := 'Seni Budaya';
  ELSIF v_lower IN ('sejarah', 'sej', 'sejarah indonesia') THEN
    v_induk := 'SEJ';
    v_resmi := 'Sejarah';
  ELSIF v_lower IN ('sosiologi', 'sos') THEN
    v_induk := 'SOS';
    v_resmi := 'Sosiologi';
  ELSIF v_lower IN ('muatan lokal', 'mulok') THEN
    v_induk := 'MULOK';
    v_resmi := 'Muatan Lokal';
  ELSE
    v_induk := upper(left(regexp_replace(v_core, '[^a-zA-Z0-9]+', '', 'g'), 8));
    IF v_induk = '' THEN
      v_induk := 'MAPEL';
    END IF;
    v_resmi := initcap(v_core);
  END IF;

  RETURN QUERY SELECT
    v_induk,
    v_tingkat,
    CASE WHEN v_tingkat IS NOT NULL THEN v_induk || '-' || v_tingkat ELSE v_induk END,
    v_resmi;
END;
$$;

-- 3. Backfill data_mapel (replace timestamp placeholders, preserve nama_mapel & nama_mata_pelajaran)
WITH derived AS (
  SELECT
    dm.id,
    m.kode_induk,
    m.tingkat,
    m.kode_mapel,
    m.nama_resmi
  FROM public.data_mapel dm
  CROSS JOIN LATERAL public.derive_mapel_meta(
    COALESCE(NULLIF(trim(dm.nama_mata_pelajaran), ''), dm.nama_mapel),
    COALESCE(NULLIF(trim(dm.kategori), ''), dm.kelompok)
  ) m
)
UPDATE public.data_mapel dm
SET
  kode_induk = COALESCE(NULLIF(trim(dm.kode_induk), ''), d.kode_induk),
  tingkat = COALESCE(NULLIF(trim(dm.tingkat), ''), d.tingkat),
  nama_resmi = COALESCE(NULLIF(trim(dm.nama_resmi), ''), d.nama_resmi),
  kode_mapel = CASE
    WHEN dm.kode_mapel IS NULL OR trim(dm.kode_mapel) = '' OR trim(dm.kode_mapel) ~ '^[0-9]{10,}$'
      THEN d.kode_mapel
    ELSE trim(dm.kode_mapel)
  END
FROM derived d
WHERE dm.id = d.id;

CREATE UNIQUE INDEX IF NOT EXISTS idx_uq_data_mapel_sekolah_kode
  ON public.data_mapel (sekolah_id, kode_mapel)
  WHERE kode_mapel IS NOT NULL AND trim(kode_mapel) <> '';

-- 4. Fix guru_mapel: add kode_mapel & include kelas in unique constraint (unlocks parallel classes!)
ALTER TABLE public.guru_mapel
  ADD COLUMN IF NOT EXISTS kode_mapel TEXT;

UPDATE public.guru_mapel gm
SET kode_mapel = COALESCE(
  (SELECT dm.kode_mapel FROM public.data_mapel dm
   WHERE dm.id = gm.mapel_id AND dm.sekolah_id = gm.sekolah_id LIMIT 1),
  (SELECT dm.kode_mapel FROM public.data_mapel dm
   WHERE dm.sekolah_id = gm.sekolah_id
     AND (dm.nama_mata_pelajaran = gm.nama_mapel OR dm.nama_mapel = gm.nama_mapel)
   LIMIT 1),
  (SELECT m.kode_mapel FROM public.derive_mapel_meta(gm.nama_mapel, gm.kelas) m)
)
WHERE gm.kode_mapel IS NULL OR trim(gm.kode_mapel) = '';

ALTER TABLE public.guru_mapel
  DROP CONSTRAINT IF EXISTS uq_guru_mapel_sekolah,
  DROP CONSTRAINT IF EXISTS uq_guru_mapel;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.guru_mapel'::regclass
      AND conname = 'uq_guru_mapel_sekolah_kelas'
  ) THEN
    ALTER TABLE public.guru_mapel
      ADD CONSTRAINT uq_guru_mapel_sekolah_kelas
      UNIQUE (sekolah_id, nip, nama_mapel, kelas);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_guru_mapel_sekolah_kode_kelas
  ON public.guru_mapel (sekolah_id, kode_mapel, kelas);

-- Update trigger sync_guru_mapel_from_data_guru to respect (sekolah_id, nip, nama_mapel, kelas) & populate kode_mapel
CREATE OR REPLACE FUNCTION public.sync_guru_mapel_from_data_guru()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    item text;
    trimmed_item text;
    k text;
    m_singkat text;
    m_id text;
    m_kode text;
BEGIN
    DELETE FROM public.guru_mapel WHERE guru_id = NEW.id;

    IF NEW.mata_pelajaran IS NOT NULL AND trim(NEW.mata_pelajaran) <> '' THEN
        FOREACH item IN ARRAY string_to_array(NEW.mata_pelajaran, ',')
        LOOP
            trimmed_item := trim(item);
            IF trimmed_item <> '' THEN
                IF position('_' IN trimmed_item) > 0 THEN
                    k := trim(split_part(trimmed_item, '_', 1));
                    m_singkat := trim(regexp_replace(trimmed_item, '^[^_]*_', ''));
                ELSE
                    k := '';
                    m_singkat := trimmed_item;
                END IF;

                SELECT id, kode_mapel INTO m_id, m_kode
                FROM public.data_mapel
                WHERE (
                    nama_mata_pelajaran = trimmed_item
                    OR nama_mapel = trimmed_item
                    OR kode_mapel = trimmed_item
                )
                  AND (sekolah_id = NEW.sekolah_id OR sekolah_id IS NULL)
                LIMIT 1;

                IF m_kode IS NULL THEN
                    SELECT dm.kode_mapel INTO m_kode
                    FROM public.derive_mapel_meta(trimmed_item, k) dm;
                END IF;

                INSERT INTO public.guru_mapel (
                    sekolah_id,
                    guru_id,
                    nip,
                    nama_guru,
                    mapel_id,
                    kode_mapel,
                    nama_mapel,
                    mapel_singkat,
                    kelas
                )
                VALUES (
                    NEW.sekolah_id,
                    NEW.id,
                    NEW.nip,
                    NEW.nama_guru,
                    m_id,
                    m_kode,
                    trimmed_item,
                    m_singkat,
                    k
                )
                ON CONFLICT (sekolah_id, nip, nama_mapel, kelas) DO UPDATE
                SET guru_id = EXCLUDED.guru_id,
                    nama_guru = EXCLUDED.nama_guru,
                    mapel_id = EXCLUDED.mapel_id,
                    kode_mapel = COALESCE(EXCLUDED.kode_mapel, public.guru_mapel.kode_mapel),
                    mapel_singkat = EXCLUDED.mapel_singkat;
            END IF;
        END LOOP;
    END IF;

    RETURN NEW;
END;
$function$;

-- 5. Add nullable kode_mapel + composite indexes + idempotent backfill to transactional tables
-- 5a. jadwal_pelajaran
ALTER TABLE public.jadwal_pelajaran
  ADD COLUMN IF NOT EXISTS kode_mapel TEXT;

WITH derived AS (
  SELECT jp.id, m.kode_mapel
  FROM public.jadwal_pelajaran jp
  CROSS JOIN LATERAL public.derive_mapel_meta(
    COALESCE(NULLIF(trim(jp.mata_pelajaran), ''), jp.mapel),
    jp.kelas
  ) m
  WHERE (jp.kode_mapel IS NULL OR trim(jp.kode_mapel) = '')
    AND m.kode_mapel IS NOT NULL
)
UPDATE public.jadwal_pelajaran jp
SET kode_mapel = d.kode_mapel
FROM derived d
WHERE jp.id = d.id;

CREATE INDEX IF NOT EXISTS idx_jadwal_pelajaran_sekolah_kode_kelas
  ON public.jadwal_pelajaran (sekolah_id, kode_mapel, kelas);

-- 5b. jurnal_pembelajaran
ALTER TABLE public.jurnal_pembelajaran
  ADD COLUMN IF NOT EXISTS kode_mapel TEXT;

WITH derived AS (
  SELECT j.id, m.kode_mapel
  FROM public.jurnal_pembelajaran j
  CROSS JOIN LATERAL public.derive_mapel_meta(j.mapel, j.kelas) m
  WHERE (j.kode_mapel IS NULL OR trim(j.kode_mapel) = '')
    AND COALESCE(trim(j.kelas), '-') <> '-'
    AND COALESCE(trim(j.mapel), '-') NOT IN ('', '-', 'Jurnal Kegiatan')
    AND m.kode_mapel IS NOT NULL
)
UPDATE public.jurnal_pembelajaran j
SET kode_mapel = d.kode_mapel
FROM derived d
WHERE j.id = d.id;

CREATE INDEX IF NOT EXISTS idx_jurnal_pembelajaran_sekolah_kode_kelas
  ON public.jurnal_pembelajaran (sekolah_id, kode_mapel, kelas);

-- 5c. capaian_pembelajaran
ALTER TABLE public.capaian_pembelajaran
  ADD COLUMN IF NOT EXISTS kode_mapel TEXT;

UPDATE public.capaian_pembelajaran cp
SET kode_mapel = COALESCE(
  (SELECT gm.kode_mapel FROM public.guru_mapel gm WHERE gm.id = cp.guru_mapel_id LIMIT 1),
  (SELECT m.kode_mapel FROM public.derive_mapel_meta(cp.nama_mapel, cp.kelas) m)
)
WHERE cp.kode_mapel IS NULL OR trim(cp.kode_mapel) = '';

CREATE INDEX IF NOT EXISTS idx_cp_sekolah_kode_kelas
  ON public.capaian_pembelajaran (sekolah_id, kode_mapel, kelas);

-- 5d. tujuan_pembelajaran
ALTER TABLE public.tujuan_pembelajaran
  ADD COLUMN IF NOT EXISTS kode_mapel TEXT;

UPDATE public.tujuan_pembelajaran tp
SET kode_mapel = COALESCE(
  (SELECT cp.kode_mapel FROM public.capaian_pembelajaran cp WHERE cp.id = tp.cp_id LIMIT 1),
  (SELECT m.kode_mapel FROM public.derive_mapel_meta(tp.nama_mapel, tp.kelas) m)
)
WHERE tp.kode_mapel IS NULL OR trim(tp.kode_mapel) = '';

CREATE INDEX IF NOT EXISTS idx_tp_sekolah_kode_kelas
  ON public.tujuan_pembelajaran (sekolah_id, kode_mapel, kelas);

-- 5e. asesmen_kolom (backfill from linked tujuan_pembelajaran first, then nama_mapel+kelas)
ALTER TABLE public.asesmen_kolom
  ADD COLUMN IF NOT EXISTS kode_mapel TEXT;

UPDATE public.asesmen_kolom ak
SET kode_mapel = COALESCE(
  (SELECT tp.kode_mapel FROM public.tujuan_pembelajaran tp WHERE tp.id = ak.tp_id LIMIT 1),
  (SELECT m.kode_mapel FROM public.derive_mapel_meta(ak.nama_mapel, ak.kelas) m)
)
WHERE ak.kode_mapel IS NULL OR trim(ak.kode_mapel) = '';

CREATE INDEX IF NOT EXISTS idx_asesmen_kolom_sekolah_kode_kelas
  ON public.asesmen_kolom (sekolah_id, kode_mapel, kelas);

-- 5f. nilai_siswa (backfill from asesmen_kolom/tp first, then mapel+kelas)
ALTER TABLE public.nilai_siswa
  ADD COLUMN IF NOT EXISTS kode_mapel TEXT;

UPDATE public.nilai_siswa ns
SET kode_mapel = COALESCE(
  (SELECT ak.kode_mapel FROM public.asesmen_kolom ak WHERE ak.id = ns.asesmen_id LIMIT 1),
  (SELECT tp.kode_mapel FROM public.tujuan_pembelajaran tp WHERE tp.id = ns.tp_id LIMIT 1),
  (SELECT m.kode_mapel FROM public.derive_mapel_meta(ns.mapel, ns.kelas) m)
)
WHERE ns.kode_mapel IS NULL OR trim(ns.kode_mapel) = '';

CREATE INDEX IF NOT EXISTS idx_nilai_siswa_sekolah_kode_kelas
  ON public.nilai_siswa (sekolah_id, kode_mapel, kelas);

-- 6. Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
