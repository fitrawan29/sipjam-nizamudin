-- ============================================================================
-- SIPJAM Monthly KPI Aggregation RPC (Zero-Row-Scan Egress Reduction)
-- Returns compact JSON (< 2 KB) instead of shipping thousands of raw rows
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_school_monthly_kpi_summary(
  p_sekolah_id uuid,
  p_month_prefix text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
STABLE
AS $$
DECLARE
  v_prefix text := left(coalesce(p_month_prefix, to_char(now() AT TIME ZONE 'Asia/Makassar', 'YYYY-MM')), 7);
  v_guru jsonb;
  v_siswa jsonb;
  v_jurnal_count integer := 0;
BEGIN
  SELECT jsonb_build_object(
    'total', count(*),
    'hadir', count(*) FILTER (WHERE lower(coalesce(status_hadir, status, '')) IN ('hadir', 'tepat waktu')),
    'terlambat', count(*) FILTER (WHERE lower(coalesce(status_hadir, status, '')) LIKE '%terlambat%'),
    'sakit', count(*) FILTER (WHERE lower(coalesce(status_hadir, status, '')) = 'sakit'),
    'izin', count(*) FILTER (WHERE lower(coalesce(status_hadir, status, '')) LIKE 'izin%' OR lower(coalesce(status_hadir, status, '')) LIKE 'dinas%'),
    'alpa', count(*) FILTER (WHERE lower(coalesce(status_hadir, status, '')) IN ('alpa', 'alpha', 'tanpa keterangan'))
  )
  INTO v_guru
  FROM public.presensi_guru
  WHERE sekolah_id = p_sekolah_id
    AND left(coalesce(tanggal::text, ''), 7) = v_prefix;

  SELECT jsonb_build_object(
    'total', count(*),
    'hadir', count(*) FILTER (WHERE upper(coalesce(status, '')) IN ('H', 'HADIR')),
    'terlambat', count(*) FILTER (WHERE upper(coalesce(status, '')) IN ('T', 'TERLAMBAT')),
    'sakit', count(*) FILTER (WHERE upper(coalesce(status, '')) IN ('S', 'SAKIT')),
    'izin', count(*) FILTER (WHERE upper(coalesce(status, '')) IN ('I', 'IZIN')),
    'alpa', count(*) FILTER (WHERE upper(coalesce(status, '')) IN ('A', 'ALPA', 'ALPHA'))
  )
  INTO v_siswa
  FROM public.presensi_siswa
  WHERE sekolah_id = p_sekolah_id
    AND left(coalesce(tanggal::text, ''), 7) = v_prefix;

  SELECT count(*)::integer
  INTO v_jurnal_count
  FROM public.jurnal_pembelajaran
  WHERE sekolah_id = p_sekolah_id
    AND left(coalesce(tanggal::text, ''), 7) = v_prefix;

  RETURN jsonb_build_object(
    'month', v_prefix,
    'sekolah_id', p_sekolah_id,
    'guru', coalesce(v_guru, '{}'::jsonb),
    'siswa', coalesce(v_siswa, '{}'::jsonb),
    'jurnal_count', coalesce(v_jurnal_count, 0)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_school_monthly_kpi_summary(uuid, text) TO anon, authenticated;
