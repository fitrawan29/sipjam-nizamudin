'use client';

import React from 'react';
import { formatKepalaSekolahLabel } from '@/utils/textUtils';
import { getGoogleDriveThumbnailUrl, transformGoogleDriveUrl } from '@/lib/imageUrl';

export interface RaporIdentitasData {
  nis?: string | null;
  tempat_lahir?: string | null;
  tanggal_lahir?: string | null;
  status_keluarga?: string | null;
  anak_ke?: string | null;
  alamat?: string | null;
  sekolah_asal?: string | null;
  diterima_kelas?: string | null;
  diterima_tanggal?: string | null;
  nama_ayah?: string | null;
  nama_ibu?: string | null;
  alamat_ortu?: string | null;
  pekerjaan_ayah?: string | null;
  pekerjaan_ibu?: string | null;
  nama_wali?: string | null;
  alamat_wali?: string | null;
  pekerjaan_wali?: string | null;
  telp_wali?: string | null;
}

export interface RaporSchoolProfile {
  nama: string;
  npsn?: string | null;
  alamat?: string | null;
  kelurahan?: string | null;
  kecamatan?: string | null;
  kota_kabupaten?: string | null;
  provinsi?: string | null;
  website?: string | null;
  email?: string | null;
  telepon?: string | null;
  logo_url?: string | null;
  nama_kepala_sekolah?: string | null;
  nip_kepala_sekolah?: string | null;
}

export interface RaporStudentProfile {
  id: string;
  nisn: string;
  nama_siswa: string;
  kelas: string;
  gender?: string | null;
  agama?: string | null;
  no_hp_ortu?: string | null;
}

export function resolveKurikulumMerdekaFase(kelas?: string | null): 'E' | 'F' | '-' {
  const k = (kelas || '').trim().toUpperCase();
  if (!k) return '-';
  if (/^(X|10)(\b|[\s\-_.])/i.test(k) && !/^XI/i.test(k)) return 'E';
  if (/^(XI|XII|11|12)(\b|[\s\-_.])/i.test(k)) return 'F';
  return '-';
}

function resolveLogoSrc(raw?: string | null): string {
  if (!raw) return '';
  return getGoogleDriveThumbnailUrl(raw, 600) || transformGoogleDriveUrl(raw);
}

interface RaporSampulPageProps {
  school: RaporSchoolProfile;
  student: RaporStudentProfile;
  identitas: RaporIdentitasData;
}

export function RaporSampulPage({ school, student, identitas }: RaporSampulPageProps) {
  const logoSrc = resolveLogoSrc(school.logo_url);
  const nisDisplay = (identitas.nis || '').trim();
  const nisnDisplay = (student.nisn || '').trim();
  const nisNisn = nisDisplay && nisnDisplay ? `${nisDisplay} / ${nisnDisplay}` : nisDisplay || nisnDisplay || '-';

  return (
    <div
      data-testid="rapor-sampul-page"
      className="neu-inset bg-[var(--neu-inset)] rounded-2xl p-6 sm:p-10 mb-8 flex flex-col items-center justify-between min-h-[760px] text-center print:bg-white print:text-black print:border-2 print:border-black print:rounded-none print:shadow-none print:p-10 print:mb-0 print:min-h-[265mm] print:break-after-page"
    >
      {/* Top: Title */}
      <div className="w-full flex flex-col items-center pt-4">
        <h2 className="text-lg sm:text-xl font-black uppercase tracking-wider text-slate-900 dark:text-white print:text-black">
          RAPOR
        </h2>
        <p className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-slate-800 dark:text-slate-100 print:text-black mt-1">
          PESERTA DIDIK
        </p>
        <p className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-slate-800 dark:text-slate-100 print:text-black mt-0.5">
          SEKOLAH MENENGAH ATAS (SMA)
        </p>
        <p className="text-xs font-bold uppercase tracking-widest text-[#0F766E] dark:text-[#14B8A6] print:text-black mt-2">
          KURIKULUM MERDEKA
        </p>
      </div>

      {/* Center: Logo -> Student Name & NIS/NISN Box */}
      <div className="w-full max-w-md my-8 flex flex-col items-center space-y-5">
        {logoSrc ? (
          <img
            src={logoSrc}
            alt={`Logo ${school.nama}`}
            referrerPolicy="no-referrer"
            className="w-24 h-24 sm:w-28 sm:h-28 object-contain mb-2"
          />
        ) : (
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-slate-400 print:border-black flex items-center justify-center mb-2 text-slate-500 print:text-black">
            <i className="fa-solid fa-graduation-cap text-4xl"></i>
          </div>
        )}

        <div className="w-full">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 print:text-black mb-2">
            Nama Peserta Didik
          </p>
          <div className="border-2 border-slate-400 dark:border-slate-500 print:border-black rounded-lg px-4 py-3 bg-white/80 dark:bg-slate-900/40 print:bg-white">
            <p className="text-sm sm:text-base font-black uppercase text-slate-900 dark:text-white print:text-black break-words">
              {student.nama_siswa || '-'}
            </p>
          </div>
        </div>

        <div className="w-full">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 print:text-black mb-2">
            NIS / NISN
          </p>
          <div className="border-2 border-slate-400 dark:border-slate-500 print:border-black rounded-lg px-4 py-2.5 bg-white/80 dark:bg-slate-900/40 print:bg-white">
            <p className="text-sm font-mono font-bold text-slate-900 dark:text-white print:text-black">
              {nisNisn}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom: School & Ministry */}
      <div className="w-full pb-4 space-y-1.5">
        <p className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-slate-900 dark:text-white print:text-black">
          {school.nama}
        </p>
        {school.npsn && (
          <p className="text-xs font-semibold font-num text-slate-600 dark:text-slate-300 print:text-black">
            NPSN: {school.npsn}
          </p>
        )}
        {school.alamat && (
          <p className="text-[11px] text-slate-600 dark:text-slate-300 print:text-black max-w-md mx-auto leading-snug">
            {school.alamat}
          </p>
        )}
        <p className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 print:text-black pt-3">
          KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH
        </p>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 print:text-black">
          REPUBLIK INDONESIA
        </p>
      </div>
    </div>
  );
}

interface RaporIdentitasPageProps {
  school: RaporSchoolProfile;
  student: RaporStudentProfile;
  identitas: RaporIdentitasData;
  canEdit: boolean;
  effectiveStatus: string;
  onChangeField: (field: keyof RaporIdentitasData, value: string) => void;
}

export function RaporIdentitasPage({
  school,
  student,
  identitas,
  canEdit,
  effectiveStatus,
  onChangeField,
}: RaporIdentitasPageProps) {
  const kepsekLabel = formatKepalaSekolahLabel(effectiveStatus);
  const ttlText = [identitas.tempat_lahir, identitas.tanggal_lahir].filter(Boolean).join(', ') || '-';
  const genderLabel =
    student.gender === 'L' || (student.gender || '').toLowerCase() === 'laki-laki'
      ? 'Laki-laki'
      : student.gender === 'P' || (student.gender || '').toLowerCase() === 'perempuan'
      ? 'Perempuan'
      : student.gender || '-';

  const renderEditableCell = (
    field: keyof RaporIdentitasData,
    placeholder: string,
    fallbackText = '-'
  ) => {
    const val = identitas[field] ?? '';
    return (
      <>
        {canEdit && (
          <input
            type="text"
            value={val}
            onChange={(e) => onChangeField(field, e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            className="neu-input w-full px-2.5 py-1 rounded-lg text-xs text-slate-900 dark:text-white print:hidden"
          />
        )}
        <span className={`${canEdit ? 'hidden print:inline' : 'inline'} text-slate-900 dark:text-white print:text-black`}>
          {val.trim() || fallbackText}
        </span>
      </>
    );
  };

  const nisNisn = [(identitas.nis || '').trim(), (student.nisn || '').trim()].filter(Boolean).join(' / ') || '-';

  return (
    <div
      data-testid="rapor-identitas-page"
      className="neu-inset bg-[var(--neu-inset)] rounded-2xl p-4 sm:p-8 mb-8 print:bg-white print:text-black print:p-0 print:border-none print:shadow-none print:rounded-none print:mb-0 print:break-after-page"
    >
      {/* 1. KETERANGAN SATUAN PENDIDIKAN */}
      <div className="mb-6">
        <h2 className="text-center text-sm sm:text-base font-black uppercase tracking-wider text-slate-900 dark:text-white print:text-black mb-4">
          RAPOR PESERTA DIDIK SEKOLAH MENENGAH ATAS (SMA)
        </h2>
        <div className="overflow-x-auto custom-scroll print:overflow-visible">
          <table className="w-full min-w-[640px] print:min-w-0 text-xs border-collapse print:text-black">
            <tbody>
              {[
                ['Nama Sekolah', school.nama || '-'],
                ['NPSN', school.npsn || '-'],
                ['Alamat Sekolah', school.alamat || '-'],
                ['Kelurahan / Desa', school.kelurahan || '-'],
                ['Kecamatan', school.kecamatan || '-'],
                ['Kabupaten / Kota', school.kota_kabupaten || '-'],
                ['Provinsi', school.provinsi || '-'],
                ['Website', school.website || '-'],
                ['E-mail', school.email || '-'],
              ].map(([label, value]) => (
                <tr key={label} className="border-b border-slate-200/70 dark:border-slate-700/60 print:border-slate-300">
                  <td className="py-1.5 pr-3 w-48 font-semibold text-slate-600 dark:text-slate-300 print:text-black align-top">
                    {label}
                  </td>
                  <td className="py-1.5 w-4 text-center font-semibold print:text-black align-top">:</td>
                  <td className="py-1.5 font-bold text-slate-900 dark:text-white print:text-black align-top">
                    {value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. KETERANGAN TENTANG DIRI PESERTA DIDIK */}
      <div>
        <h3 className="text-center text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white print:text-black mb-3 pt-2 border-t border-slate-300 dark:border-slate-700 print:border-black">
          KETERANGAN TENTANG DIRI PESERTA DIDIK
        </h3>

        {canEdit && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3 print:hidden">
            Data biodata pelengkap bersifat opsional dan otomatis tersimpan ke profil siswa saat diisi.
          </p>
        )}

        <div className="overflow-x-auto custom-scroll print:overflow-visible">
          <table className="w-full min-w-[540px] print:min-w-0 text-xs border-collapse print:text-black">
          <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/50 print:divide-slate-300">
            <tr>
              <td className="py-1.5 w-7 text-slate-500 print:text-black align-top">1.</td>
              <td className="py-1.5 w-48 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Nama Peserta Didik (Lengkap)</td>
              <td className="py-1.5 w-4 text-center align-top">:</td>
              <td className="py-1.5 font-bold text-slate-900 dark:text-white print:text-black">{student.nama_siswa || '-'}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">2.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">NIS / NISN</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5 font-mono">
                {canEdit ? (
                  <div className="flex items-center gap-2 print:hidden">
                    <input
                      type="text"
                      value={identitas.nis ?? ''}
                      onChange={(e) => onChangeField('nis', e.target.value)}
                      placeholder="NIS (opsional)"
                      aria-label="NIS"
                      className="neu-input w-36 px-2.5 py-1 rounded-lg text-xs text-slate-900 dark:text-white"
                    />
                    <span className="text-slate-500">/ {student.nisn || '-'}</span>
                  </div>
                ) : null}
                <span className={`${canEdit ? 'hidden print:inline' : 'inline'} font-bold`}>{nisNisn}</span>
              </td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">3.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Tempat, Tanggal Lahir</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">
                {canEdit ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 print:hidden">
                    <input
                      type="text"
                      value={identitas.tempat_lahir ?? ''}
                      onChange={(e) => onChangeField('tempat_lahir', e.target.value)}
                      placeholder="Tempat Lahir"
                      aria-label="Tempat Lahir"
                      className="neu-input px-2.5 py-1 rounded-lg text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={identitas.tanggal_lahir ?? ''}
                      onChange={(e) => onChangeField('tanggal_lahir', e.target.value)}
                      placeholder="Tanggal Lahir (mis. 15 Mei 2008)"
                      aria-label="Tanggal Lahir"
                      className="neu-input px-2.5 py-1 rounded-lg text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                ) : null}
                <span className={`${canEdit ? 'hidden print:inline' : 'inline'}`}>{ttlText}</span>
              </td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">4.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Jenis Kelamin</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{genderLabel}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">5.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Agama</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{student.agama || '-'}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">6.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Status dalam Keluarga</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{renderEditableCell('status_keluarga', 'mis. Anak Kandung')}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">7.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Anak ke-</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{renderEditableCell('anak_ke', 'mis. 1')}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">8.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Alamat Peserta Didik</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{renderEditableCell('alamat', 'Alamat lengkap peserta didik')}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">9.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Nomor Telepon Rumah / HP</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5 font-num">{student.no_hp_ortu || '-'}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">10.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Sekolah Asal</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{renderEditableCell('sekolah_asal', 'Nama SMP/MTs asal')}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">11.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Diterima di sekolah ini</td>
              <td className="py-1.5 text-center align-top"></td>
              <td className="py-1.5"></td>
            </tr>
            <tr>
              <td className="py-1.5"></td>
              <td className="py-1.5 pl-4 text-slate-600 dark:text-slate-300 print:text-black align-top">a. Di kelas</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{renderEditableCell('diterima_kelas', 'mis. X / 10')}</td>
            </tr>
            <tr>
              <td className="py-1.5"></td>
              <td className="py-1.5 pl-4 text-slate-600 dark:text-slate-300 print:text-black align-top">b. Pada tanggal</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{renderEditableCell('diterima_tanggal', 'mis. 15 Juli 2024')}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">12.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Nama Orang Tua</td>
              <td className="py-1.5 text-center align-top"></td>
              <td className="py-1.5"></td>
            </tr>
            <tr>
              <td className="py-1.5"></td>
              <td className="py-1.5 pl-4 text-slate-600 dark:text-slate-300 print:text-black align-top">a. Ayah</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{renderEditableCell('nama_ayah', 'Nama ayah kandung')}</td>
            </tr>
            <tr>
              <td className="py-1.5"></td>
              <td className="py-1.5 pl-4 text-slate-600 dark:text-slate-300 print:text-black align-top">b. Ibu</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{renderEditableCell('nama_ibu', 'Nama ibu kandung')}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">13.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Alamat Orang Tua</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{renderEditableCell('alamat_ortu', 'Alamat orang tua')}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">14.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Pekerjaan Orang Tua</td>
              <td className="py-1.5 text-center align-top"></td>
              <td className="py-1.5"></td>
            </tr>
            <tr>
              <td className="py-1.5"></td>
              <td className="py-1.5 pl-4 text-slate-600 dark:text-slate-300 print:text-black align-top">a. Ayah</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{renderEditableCell('pekerjaan_ayah', 'Pekerjaan ayah')}</td>
            </tr>
            <tr>
              <td className="py-1.5"></td>
              <td className="py-1.5 pl-4 text-slate-600 dark:text-slate-300 print:text-black align-top">b. Ibu</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{renderEditableCell('pekerjaan_ibu', 'Pekerjaan ibu')}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">15.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Nama Wali Peserta Didik</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{renderEditableCell('nama_wali', 'Nama wali (jika ada)')}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">16.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Alamat Wali Peserta Didik</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{renderEditableCell('alamat_wali', 'Alamat wali (jika ada)')}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-500 print:text-black align-top">17.</td>
              <td className="py-1.5 font-semibold text-slate-700 dark:text-slate-300 print:text-black align-top">Pekerjaan Wali Peserta Didik</td>
              <td className="py-1.5 text-center align-top">:</td>
              <td className="py-1.5">{renderEditableCell('pekerjaan_wali', 'Pekerjaan wali (jika ada)')}</td>
            </tr>
          </tbody>
        </table>
        </div>

        {/* Pas Foto 3x4 + Kepala Sekolah Signature on Identity Page */}
        <div className="mt-8 flex flex-wrap items-end justify-between gap-6 print-avoid-break">
          <div className="w-24 h-32 border-2 border-dashed border-slate-400 print:border-solid print:border-black flex items-center justify-center text-[11px] font-semibold text-slate-500 print:text-black text-center px-2">
            Pas Foto
            <br />
            3 x 4
          </div>
          <div className="text-xs text-left min-w-[220px] print:text-black">
            <p>
              {school.kota_kabupaten ? `${school.kota_kabupaten}, ` : ''}
              {identitas.diterima_tanggal || '............................'}
            </p>
            <p className="font-semibold">{kepsekLabel},</p>
            <div className="h-16" />
            <p className="font-bold underline">
              {school.nama_kepala_sekolah || '( ........................................ )'}
            </p>
            <p className="text-[11px]">
              {school.nip_kepala_sekolah ? `NIP. ${school.nip_kepala_sekolah}` : 'NIP. -'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
