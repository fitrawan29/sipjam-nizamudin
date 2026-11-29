import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import { computeRaporVerificationCode } from '@/lib/qrSiswa';

export const dynamic = 'force-dynamic';

interface VerifSearchParams {
  n?: string;
  k?: string;
  sm?: string;
  ta?: string;
  c?: string;
  a?: string;
  sid?: string;
}

function formatTa(raw?: string): string {
  if (!raw) return '-';
  if (raw.length === 8 && /^\d+$/.test(raw)) {
    return `${raw.slice(0, 4)}/${raw.slice(4, 8)}`;
  }
  return raw;
}

export default async function VerifRaporPage({
  searchParams,
}: {
  searchParams: Promise<VerifSearchParams>;
}) {
  const sp = await searchParams;
  const nisn = (sp.n || '').trim();
  const kelas = (sp.k || '').trim();
  const semester = sp.sm === '2' ? 'Genap' : sp.sm === '1' ? 'Ganjil' : (sp.sm || '-');
  const tahunAjaran = formatTa((sp.ta || '').trim());
  const code = (sp.c || '').trim().toUpperCase();
  const avgNum = sp.a ? Number(sp.a) : null;
  const sidPrefix = (sp.sid || '').trim();

  let studentName: string | null = null;
  let schoolName: string | null = null;
  let matchedSekolahId: string | null = null;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (supabaseUrl && supabaseAnonKey && nisn) {
    try {
      const sb = createClient(supabaseUrl, supabaseAnonKey);
      const { data: siswaRows } = await sb
        .from('data_siswa')
        .select('nama_siswa, nisn, kelas, sekolah_id')
        .eq('nisn', nisn)
        .limit(5);

      const matchedSiswa = (siswaRows || []).find((row: any) =>
        sidPrefix ? String(row.sekolah_id || '').startsWith(sidPrefix) : true
      ) || (siswaRows || [])[0];

      if (matchedSiswa) {
        studentName = matchedSiswa.nama_siswa || null;
        matchedSekolahId = matchedSiswa.sekolah_id || null;
        if (matchedSekolahId) {
          const { data: sekolahRow } = await sb
            .from('sekolah')
            .select('nama')
            .eq('id', matchedSekolahId)
            .maybeSingle();
          schoolName = sekolahRow?.nama || null;
        }
      }
    } catch {
      // Fallback to parameter-only verification display if DB is unreachable
    }
  }

  const hasRequiredParams = Boolean(nisn && kelas && sp.sm && tahunAjaran !== '-' && code);
  const expectedWithSid = matchedSekolahId
    ? computeRaporVerificationCode({
        nisn,
        kelas,
        semester,
        tahunAjaran,
        sekolahId: matchedSekolahId,
        avgScore: avgNum,
      })
    : null;
  const expectedWithoutSid = computeRaporVerificationCode({
    nisn,
    kelas,
    semester,
    tahunAjaran,
    sekolahId: null,
    avgScore: avgNum,
  });

  const isCodeValid =
    hasRequiredParams &&
    ((expectedWithSid !== null && code === expectedWithSid) || code === expectedWithoutSid);

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center text-lg font-bold ${
              isCodeValid
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-700 border border-amber-200'
            }`}
          >
            {isCodeValid ? '✓' : '!'}
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Verifikasi E-Rapor Kurikulum Merdeka
            </p>
            <h1 className="text-lg font-extrabold text-slate-900">
              {isCodeValid ? 'Dokumen Rapor Terverifikasi' : 'Kode Verifikasi Tidak Cocok'}
            </h1>
          </div>
        </div>

        <div className="mt-5 space-y-3 text-sm">
          {schoolName && (
            <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Satuan Pendidikan</span>
              <span className="font-bold text-right text-slate-900">{schoolName}</span>
            </div>
          )}
          {studentName && (
            <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Nama Peserta Didik</span>
              <span className="font-bold text-right text-slate-900">{studentName}</span>
            </div>
          )}
          <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
            <span className="text-slate-500">NISN</span>
            <span className="font-mono font-semibold text-slate-900">{nisn || '-'}</span>
          </div>
          <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
            <span className="text-slate-500">Kelas</span>
            <span className="font-semibold text-slate-900">{kelas || '-'}</span>
          </div>
          <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
            <span className="text-slate-500">Semester / Tahun Pelajaran</span>
            <span className="font-semibold text-slate-900">
              {semester} • {tahunAjaran}
            </span>
          </div>
          {avgNum !== null && Number.isFinite(avgNum) && (
            <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Rata-Rata Nilai Rapor</span>
              <span className="font-mono font-bold text-emerald-700">{avgNum.toFixed(1)}</span>
            </div>
          )}
          <div className="flex justify-between gap-4 py-1.5">
            <span className="text-slate-500">Kode Verifikasi</span>
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800">
              {code || '-'}
            </span>
          </div>
        </div>

        <p className="mt-5 text-xs text-slate-500 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-3">
          {isCodeValid
            ? 'Tanda tangan QR Code ini valid dan diterbitkan oleh sistem E-Rapor SIPJAM sesuai data akademik tercatat.'
            : 'Parameter verifikasi tidak lengkap atau kode verifikasi tidak cocok dengan data rapor.'}
        </p>

        <div className="mt-6 flex justify-end">
          <Link
            href="/"
            className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition"
          >
            Kembali ke SIPJAM
          </Link>
        </div>
      </div>
    </main>
  );
}
