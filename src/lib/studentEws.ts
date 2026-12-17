export interface StudentEwsThresholds {
  alpaMin: number;
  terlambatMin: number;
  bolosMin: number;
}

export const DEFAULT_STUDENT_EWS_THRESHOLDS: StudentEwsThresholds = {
  alpaMin: 3,
  terlambatMin: 4,
  bolosMin: 2,
};

export interface StudentEwsAlert {
  nama: string;
  nisn: string;
  kelas: string;
  alpa: number;
  terlambat: number;
  bolos: number;
  sakit: number;
  izin: number;
  noHpOrtu?: string;
  severity: 'critical' | 'warning';
  reasons: string[];
}

export function evaluateStudentEws(
  rekapRows: any[] | null | undefined,
  thresholds: StudentEwsThresholds = DEFAULT_STUDENT_EWS_THRESHOLDS
): StudentEwsAlert[] {
  if (!Array.isArray(rekapRows) || rekapRows.length === 0) return [];

  const alerts: StudentEwsAlert[] = [];

  for (const row of rekapRows) {
    if (!row) continue;
    const alpa = Number(row.alpa || 0);
    const terlambat = Number(row.terlambat || 0);
    const bolos = Number(row.bolos || 0);
    const sakit = Number(row.sakit || 0);
    const izin = Number(row.izin || 0);

    const reasons: string[] = [];
    if (alpa >= thresholds.alpaMin) reasons.push(`Alpa ${alpa}x`);
    if (terlambat >= thresholds.terlambatMin) reasons.push(`Terlambat ${terlambat}x`);
    if (bolos >= thresholds.bolosMin) reasons.push(`Bolos ${bolos}x`);

    if (reasons.length === 0) continue;

    const severity: 'critical' | 'warning' =
      alpa >= thresholds.alpaMin || bolos >= thresholds.bolosMin ? 'critical' : 'warning';

    alerts.push({
      nama: String(row.nama_siswa || row.nama || 'Siswa'),
      nisn: String(row.nisn || ''),
      kelas: String(row.kelas || ''),
      alpa,
      terlambat,
      bolos,
      sakit,
      izin,
      noHpOrtu: row.no_hp_ortu || row.no_hp_wali || row.no_wa_ortu || '',
      severity,
      reasons,
    });
  }

  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return b.alpa + b.bolos * 2 + b.terlambat - (a.alpa + a.bolos * 2 + a.terlambat);
  });
}

export function buildStudentEwsWhatsAppUrl(
  alert: StudentEwsAlert,
  periodLabel: string,
  schoolName = 'Sekolah'
): string {
  const rawPhone = String(alert.noHpOrtu || '').replace(/\D+/g, '');
  const normalizedPhone = rawPhone.startsWith('0')
    ? `62${rawPhone.slice(1)}`
    : rawPhone.startsWith('62')
    ? rawPhone
    : rawPhone;

  const message = [
    `Assalamu'alaikum / Selamat pagi Bapak/Ibu Orang Tua/Wali dari *${alert.nama}* (Kelas ${alert.kelas || '-'}).`,
    '',
    `Melalui sistem presensi *${schoolName}*, kami menginformasikan catatan kehadiran ananda pada periode *${periodLabel || 'bulan berjalan'}*:`,
    `• Ringkasan perhatian: *${alert.reasons.join(', ')}*`,
    `• Rincian: Alpa ${alert.alpa}x, Terlambat ${alert.terlambat}x, Sakit ${alert.sakit}x, Izin ${alert.izin}x`,
    '',
    'Mohon konfirmasi dan kerja sama Bapak/Ibu untuk pembinaan kehadiran ananda. Terima kasih.',
  ].join('\n');

  const encoded = encodeURIComponent(message);
  return normalizedPhone ? `https://wa.me/${normalizedPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
