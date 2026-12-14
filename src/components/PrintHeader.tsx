'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { getCachedPengaturan, getCachedSekolahProfile, invalidateSchoolDataCache } from '@/lib/schoolDataCache';
import { transformGoogleDriveUrl, getGoogleDriveThumbnailUrl } from '@/lib/imageUrl';
import { formatKepalaSekolahTitle, formatKepalaSekolahLabel, normalizeStatusPrefix, normalizeStatusKepalaSekolah } from '@/utils/textUtils';

export { formatKepalaSekolahTitle, formatKepalaSekolahLabel, normalizeStatusPrefix, normalizeStatusKepalaSekolah };

export interface PrintHeaderProps {
  sekolahId?: string;
  user?: any;
}

export function PrintHeader({ sekolahId, user }: PrintHeaderProps = {}) {
  const [config, setConfig] = useState<any>({});
  const [schoolInfo, setSchoolInfo] = useState<any>(null);

  useEffect(() => {
    const resolveSekolahId = (): string | null => {
      if (sekolahId) return sekolahId;
      if (user?.sekolah_id) return user.sekolah_id;
      if (typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem('sipjam_user');
          if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed?.sekolah_id) return parsed.sekolah_id;
          }
        } catch {
          // ignore parsing error
        }
      }
      return null;
    };

    const fetchConfig = async (forceFresh = false) => {
      try {
        const activeSekolahId = resolveSekolahId();
        const data = await getCachedPengaturan(activeSekolahId, { forceFresh });
        if (data && data.length > 0) {
          const newConfig: any = {};
          data.forEach((item: any) => {
            newConfig[item.key] = item.value;
          });
          setConfig(newConfig);
        }

        if (activeSekolahId) {
          const sData = await getCachedSekolahProfile(activeSekolahId, { forceFresh });
          if (sData) {
            setSchoolInfo(sData);
          }
        }
      } catch (err) {
        console.error('PrintHeader config error:', err);
      }
    };
    fetchConfig();
  }, [sekolahId, user?.sekolah_id]);

  const rawLogoYayasan = config.logo_yayasan || config.logo_kiri || config.LOGO_KIRI_URL || schoolInfo?.logo_kiri_url || schoolInfo?.logo_url || '';
  const rawLogoDinas = config.logo_dinas || config.logo_kanan || config.LOGO_KANAN_URL || schoolInfo?.logo_kanan_url || '';

  const logoYayasan = rawLogoYayasan ? (getGoogleDriveThumbnailUrl(rawLogoYayasan, 800) || transformGoogleDriveUrl(rawLogoYayasan)) : '';
  const logoDinas = rawLogoDinas ? (getGoogleDriveThumbnailUrl(rawLogoDinas, 800) || transformGoogleDriveUrl(rawLogoDinas)) : '';
  const yayasan = config.kop_yayasan || config.NAMA_YAYASAN || '';
  const sekolah = config.kop_sekolah || config.NAMA_SEKOLAH || schoolInfo?.nama || 'SMA NIZAMUDIN';
  const alamat = config.kop_alamat || config.ALAMAT_SEKOLAH || schoolInfo?.alamat || '';
  const npsn = config.kop_npsn || config.NPSN || schoolInfo?.npsn || '';

  const hasAnyLogo = Boolean(logoYayasan || logoDinas);

  // Dynamic font size scaling based on address length to ensure single-line fit without logo overlap
  const getAddressFontSize = (text: string) => {
    const len = text ? text.length : 0;
    if (len > 110) return '0.45rem';
    if (len > 95) return '0.52rem';
    if (len > 80) return '0.58rem';
    if (len > 65) return '0.65rem';
    if (len > 50) return '0.72rem';
    if (len > 35) return '0.8rem';
    return '0.875rem';
  };

  return (
    <>
      <div className="print-header print-only mb-6 border-b-4 border-black pb-4 text-black font-medium leading-none">
        <div className="flex items-center justify-center gap-4 sm:gap-6 max-w-4xl mx-auto">
          {/* Left Logo Container (Yayasan) - Symmetric 3-column slot w-20 */}
          {hasAnyLogo && (
            <div className="shrink-0 w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center">
              {logoYayasan ? (
                <img
                  src={logoYayasan}
                  alt="Logo Yayasan"
                  loading="eager"
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-full object-contain"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    if (rawLogoYayasan && target.src !== transformGoogleDriveUrl(rawLogoYayasan)) {
                      target.src = transformGoogleDriveUrl(rawLogoYayasan);
                    }
                  }}
                />
              ) : (
                <div className="w-full h-full invisible" aria-hidden="true" />
              )}
            </div>
          )}

          {/* Center Text Container - flex-1 perfectly centered between the 2 slots */}
          <div className="print-header-center flex-1 min-w-0 text-center px-2 overflow-hidden leading-none">
            {yayasan && (
              <h2 className="text-base sm:text-lg font-bold uppercase text-black leading-none tracking-wide mb-1">
                {yayasan}
              </h2>
            )}
            <h1 className="text-xl sm:text-2xl font-black uppercase tracking-wider text-black leading-none mb-1.5">
              {sekolah}
            </h1>
            {alamat && (
              <p
                className="print-address text-black whitespace-nowrap leading-none tracking-tight overflow-hidden"
                style={{
                  whiteSpace: 'nowrap',
                  lineHeight: 1,
                  fontSize: getAddressFontSize(alamat),
                  ['--address-font-size' as any]: getAddressFontSize(alamat)
                }}
                title={alamat}
              >
                {alamat}
              </p>
            )}
            {npsn && (
              <p className="text-xs sm:text-sm font-bold mt-1.5 text-black leading-none">
                NPSN: {npsn}
              </p>
            )}
          </div>

          {/* Right Logo Container (Dinas) - Symmetric 3-column slot w-20 */}
          {hasAnyLogo && (
            <div className="shrink-0 w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center">
              {logoDinas ? (
                <img
                  src={logoDinas}
                  alt="Logo Dinas"
                  loading="eager"
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-full object-contain"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    if (rawLogoDinas && target.src !== transformGoogleDriveUrl(rawLogoDinas)) {
                      target.src = transformGoogleDriveUrl(rawLogoDinas);
                    }
                  }}
                />
              ) : (
                <div className="w-full h-full invisible" aria-hidden="true" />
              )}
            </div>
          )}
        </div>
      </div>
      {/* Watermark cetak — CSS defined in globals.css, muncul di setiap halaman print */}
      {typeof document !== 'undefined' ? createPortal(
        <div className="sipjam-print-watermark" aria-hidden="true">
          <span>DOKUMEN ASLI</span>
          <span>{sekolah}</span>
        </div>,
        document.body
      ) : null}
    </>
  );
}

export const INDONESIAN_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export function formatIndonesianPrintDate(dateInput?: string | null): string {
  if (!dateInput || typeof dateInput !== 'string') return '';
  const trimmed = dateInput.trim();
  if (!trimmed) return '';
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const monthIdx = parseInt(isoMatch[2], 10) - 1;
    const day = parseInt(isoMatch[3], 10);
    if (monthIdx >= 0 && monthIdx < 12 && day >= 1 && day <= 31) {
      return `${day} ${INDONESIAN_MONTHS[monthIdx]} ${year}`;
    }
  }
  return trimmed;
}

export interface PrintSignatureProps {
  leftTitle?: string;
  leftSubtitle?: string;
  leftName?: string;
  leftNip?: string;
  hideLeftNip?: boolean;
  rightTitle?: string;
  rightName?: string;
  rightNip?: string;
  showKepalaSekolah?: boolean;
  singleColumn?: boolean;
  showPengawas?: boolean;
  pengawasNama?: string;
  pengawasNip?: string;
  pengawasJabatan?: string;
  sekolahId?: string;
  user?: any;
  statusKepalaSekolah?: string;
  customDate?: string;
  gpsCoordinates?: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    timestamp?: string;
  } | null;
}

export function PrintSignature({
  leftTitle,
  leftSubtitle,
  leftName,
  leftNip,
  hideLeftNip,
  rightTitle,
  rightName,
  rightNip,
  showKepalaSekolah = false,
  singleColumn = false,
  showPengawas,
  pengawasNama,
  pengawasNip,
  pengawasJabatan,
  sekolahId,
  user,
  statusKepalaSekolah,
  customDate,
  gpsCoordinates
}: PrintSignatureProps = {}) {
  const [config, setConfig] = useState<any>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('sipjam_config_sync');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed?.config) return parsed.config;
        }
      } catch (_) {}
    }
    return {};
  });
  const [schoolInfo, setSchoolInfo] = useState<any>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('sipjam_user');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed?.sekolah_nama) return { nama: parsed.sekolah_nama, status_kepala_sekolah: parsed.status_kepala_sekolah };
        }
      } catch (_) {}
    }
    return null;
  });
  const [dateStr, setDateStr] = useState('');

  useEffect(() => {
    const resolveSekolahId = (): string | null => {
      if (sekolahId) return sekolahId;
      if (user?.sekolah_id) return user.sekolah_id;
      if (typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem('sipjam_user');
          if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed?.sekolah_id) return parsed.sekolah_id;
          }
          const syncStored = localStorage.getItem('sipjam_config_sync');
          if (syncStored) {
            const parsedSync = JSON.parse(syncStored);
            if (parsedSync?.sekolah_id) return parsedSync.sekolah_id;
          }
        } catch {
          // ignore parsing error
        }
      }
      return null;
    };

    const fetchConfig = async (forceFresh = false) => {
      try {
        const activeSekolahId = resolveSekolahId();
        const data = await getCachedPengaturan(activeSekolahId, { forceFresh });
        if (data && data.length > 0) {
          const newConfig: any = {};
          data.forEach((item: any) => {
            newConfig[item.key] = item.value;
          });
          setConfig(newConfig);
        }

        if (activeSekolahId) {
          const sData = await getCachedSekolahProfile(activeSekolahId, { forceFresh });
          if (sData) {
            setSchoolInfo(sData);
          }
        }
      } catch (err) {
        console.error('PrintSignature config error:', err);
      }
    };
    fetchConfig();
    
    const today = new Date();
    // Format Indonesian Date using WITA timezone (Asia/Makassar)
    const formattedDate = today.toLocaleDateString('id-ID', {
      timeZone: 'Asia/Makassar',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    setDateStr(formattedDate);

    if (typeof window !== 'undefined') {
      const handleConfigUpdate = (e?: any) => {
        if (e?.detail?.config) {
          setConfig((prev: any) => ({ ...prev, ...e.detail.config }));
        }
        if (e?.detail?.config || e?.detail?.fromRealtime) {
          invalidateSchoolDataCache('pengaturan');
          invalidateSchoolDataCache('sekolah');
          fetchConfig(true);
        } else {
          fetchConfig(false);
        }
      };
      const handleStorage = (e: StorageEvent) => {
        if (e.key === 'sipjam_config_sync' && e.newValue) {
          try {
            const parsed = JSON.parse(e.newValue);
            if (parsed?.config) {
              setConfig((prev: any) => ({ ...prev, ...parsed.config }));
            }
          } catch (_) {}
          invalidateSchoolDataCache('pengaturan');
          invalidateSchoolDataCache('sekolah');
          fetchConfig(true);
        }
      };
      window.addEventListener('sipjam:config_updated', handleConfigUpdate);
      window.addEventListener('storage', handleStorage);
      return () => {
        window.removeEventListener('sipjam:config_updated', handleConfigUpdate);
        window.removeEventListener('storage', handleStorage);
      };
    }
  }, [sekolahId, user?.sekolah_id]);

  // Dynamically resolve region (Kabupaten / Kota) from config or extract from kop_alamat or schoolInfo
  const getRegion = () => {
    if (config.kota_kabupaten && typeof config.kota_kabupaten === 'string' && config.kota_kabupaten.trim()) {
      return config.kota_kabupaten.trim();
    }
    if (config.KOTA_KABUPATEN && typeof config.KOTA_KABUPATEN === 'string' && config.KOTA_KABUPATEN.trim()) {
      return config.KOTA_KABUPATEN.trim();
    }
    if (config.kota_ttd && typeof config.kota_ttd === 'string' && config.kota_ttd.trim()) {
      return config.kota_ttd.trim();
    }
    if (config.KOTA_TTD && typeof config.KOTA_TTD === 'string' && config.KOTA_TTD.trim()) {
      return config.KOTA_TTD.trim();
    }
    if (schoolInfo?.kota_kabupaten && typeof schoolInfo.kota_kabupaten === 'string' && schoolInfo.kota_kabupaten.trim()) {
      return schoolInfo.kota_kabupaten.trim();
    }
    const alamat = config.kop_alamat || config.ALAMAT_SEKOLAH || schoolInfo?.alamat || '';
    if (alamat && typeof alamat === 'string') {
      const match = alamat.match(/(Kab\.\s*[^,]+|Kota\s*[^,]+|Kabupaten\s*[^,]+)/i);
      if (match) return match[1].trim();
    }
    return '';
  };

  const region = getRegion();
  const schoolName = config.kop_sekolah || config.NAMA_SEKOLAH || schoolInfo?.nama || '';
  const statusKepsek = normalizeStatusKepalaSekolah(statusKepalaSekolah || config.status_kepala_sekolah || config.STATUS_KEPALA_SEKOLAH || schoolInfo?.status_kepala_sekolah);
  const defaultKepalaTitle = formatKepalaSekolahTitle(schoolName);
  const kepsekLabel = formatKepalaSekolahLabel(statusKepsek);
  const kepsekNama = rightName || config.ttd_kepsek_nama || config.NAMA_KEPALA_SEKOLAH || schoolInfo?.nama_kepala_sekolah || (statusKepsek !== 'Definitif' ? kepsekLabel : 'Kepala Sekolah');
  const kepsekNip = rightNip || config.ttd_kepsek_nip || config.NIP_KEPALA_SEKOLAH || schoolInfo?.nip_kepala_sekolah || '';
  const resolveDisplayRightTitle = () => {
    if (!rightTitle) return kepsekLabel;
    const cleanRight = rightTitle.trim();
    const lowerRight = cleanRight.toLowerCase();
    if (lowerRight === 'kepala sekolah' || lowerRight === 'kepalasekolah') {
      return kepsekLabel;
    }
    if (/^(plt|plh)\.?\s*kepala\s*sekolah$/i.test(cleanRight)) {
      return kepsekLabel;
    }
    if (/^kepala\s+[a-z0-9]/i.test(cleanRight) && !/^kepala\s+(tu|tata usaha|perpustakaan|lab|laboratorium|bengkel)/i.test(cleanRight)) {
      return formatKepalaSekolahTitle(cleanRight, statusKepsek);
    }
    return rightTitle;
  };
  const displayRightTitle = resolveDisplayRightTitle();

  const resolveDisplayLeftSubtitle = () => {
    if (!leftSubtitle) return 'Guru Mata Pelajaran';
    const cleanLeft = leftSubtitle.trim();
    const lowerLeft = cleanLeft.toLowerCase();
    if (lowerLeft === 'kepala sekolah' || lowerLeft === 'kepalasekolah') {
      return kepsekLabel;
    }
    if (/^(plt|plh)\.?\s*kepala\s*sekolah$/i.test(cleanLeft)) {
      return kepsekLabel;
    }
    if (lowerLeft.includes('kepala sekolah')) {
      const prefix = normalizeStatusPrefix(statusKepsek);
      return cleanLeft.replace(/(?:plt\.|plh\.)?\s*kepala\s*sekolah/gi, `${prefix}Kepala Sekolah`);
    }
    return leftSubtitle;
  };

  const isPengawasActive = Boolean(
    showPengawas !== undefined
      ? showPengawas
      : (config.ttd_pengawas_aktif === true ||
         config.ttd_pengawas_aktif === 'true' ||
         config.opsi_ttd_pengawas === true ||
         config.opsi_ttd_pengawas === 'true' ||
         config.pengawas_bina_aktif === true ||
         config.pengawas_bina_aktif === 'true')
  );
  const finalPengawasNama = pengawasNama || config.ttd_pengawas_nama || config.nama_pengawas_bina || config.NAMA_PENGAWAS_BINA || '';
  const finalPengawasNip = pengawasNip || config.ttd_pengawas_nip || config.nip_pengawas_bina || config.NIP_PENGAWAS_BINA || '';
  const finalPengawasJabatan = pengawasJabatan || config.ttd_pengawas_jabatan || config.jabatan_pengawas_bina || 'Pengawas Pembina';

  const isAdmin = typeof user?.role === 'string' && user.role.trim().toLowerCase() === 'admin';
  const isSingleColumnLayout = Boolean(singleColumn || isAdmin);

  const containerClass = (isSingleColumnLayout && !isPengawasActive)
    ? "print-only print-signature mt-10 flex justify-end ml-auto page-break-inside-avoid text-black"
    : "print-only print-signature w-full flex justify-between items-start mt-8 pt-4 page-break-inside-avoid text-black";

  const containerStyle = (isSingleColumnLayout && !isPengawasActive)
    ? { display: 'flex', justifyContent: 'flex-end', marginLeft: 'auto' }
    : { display: 'flex', justifyContent: 'space-between', width: '100%' };

  let namaPencetak = user?.nama;
  if (!namaPencetak && typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('sipjam_user');
      if (stored) {
        namaPencetak = JSON.parse(stored).nama;
      }
    } catch {}
  }
  const timestamp = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' });

  return (
    <div className="w-full">
      <div className={containerClass} style={containerStyle}>
        {/* Left Signer: Guru Mata Pelajaran / Wali Kelas (or Pengawas when singleColumn + Pengawas active) */}
        {!isSingleColumnLayout ? (
          <div className="text-center min-w-[180px] sm:min-w-[200px] text-black signature-left" data-testid="signature-left">
            <span className="block whitespace-nowrap text-xs sm:text-sm font-medium leading-normal">
              {leftTitle || 'Mengetahui,'}
            </span>
            <span className="block whitespace-nowrap text-xs sm:text-sm leading-normal">
              {resolveDisplayLeftSubtitle()}
            </span>
            <div className="h-20 sm:h-24" />
            <div className="inline-block text-left">
              <span className="block whitespace-nowrap font-bold underline text-xs sm:text-sm leading-normal">
                {leftName || '( ........................................ )'}
              </span>
              {!hideLeftNip && (
                <span className="block whitespace-nowrap text-[11px] sm:text-xs leading-normal">
                  {leftNip && leftNip !== '-' ? `NIP. ${leftNip}` : 'NIP. -'}
                </span>
              )}
            </div>
          </div>
        ) : isPengawasActive ? (
          /* When singleColumn is requested but Pengawas is active, place Pengawas Bina on the left/center */
          <div className="text-center min-w-[180px] sm:min-w-[200px] text-black signature-pengawas" data-testid="signature-pengawas">
            <span className="block whitespace-nowrap text-xs sm:text-sm font-medium leading-normal">
              Mengetahui,
            </span>
            <span className="block whitespace-nowrap text-xs sm:text-sm leading-normal">
              {finalPengawasJabatan}
            </span>
            <div className="h-20 sm:h-24" />
            <div className="inline-block text-left">
              <span className="block whitespace-nowrap font-bold underline text-xs sm:text-sm leading-normal">
                {finalPengawasNama || '( ........................................ )'}
              </span>
              <span className="block whitespace-nowrap text-[11px] sm:text-xs leading-normal">
                {finalPengawasNip && finalPengawasNip !== '-' ? `NIP. ${finalPengawasNip}` : 'NIP. -'}
              </span>
            </div>
          </div>
        ) : null}

        {/* Middle Signer: Pengawas Bina (when 3-column layout is active) */}
        {!isSingleColumnLayout && isPengawasActive && (
          <div className="text-center min-w-[180px] sm:min-w-[200px] text-black signature-pengawas" data-testid="signature-pengawas">
            <span className="block whitespace-nowrap text-xs sm:text-sm font-medium leading-normal">
              Mengetahui,
            </span>
            <span className="block whitespace-nowrap text-xs sm:text-sm leading-normal">
              {finalPengawasJabatan}
            </span>
            <div className="h-20 sm:h-24" />
            <div className="inline-block text-left">
              <span className="block whitespace-nowrap font-bold underline text-xs sm:text-sm leading-normal">
                {finalPengawasNama || '( ........................................ )'}
              </span>
              <span className="block whitespace-nowrap text-[11px] sm:text-xs leading-normal">
                {finalPengawasNip && finalPengawasNip !== '-' ? `NIP. ${finalPengawasNip}` : 'NIP. -'}
              </span>
            </div>
          </div>
        )}

        {/* Right Signer: Kepala Sekolah with [Kabupaten/Kota], [Date] */}
        <div className={`text-center min-w-[180px] sm:min-w-[200px] text-black ${isSingleColumnLayout && !isPengawasActive ? 'w-64 ml-auto' : ''}`} data-testid="signature-right">
          <span className="block whitespace-nowrap text-xs sm:text-sm font-medium leading-normal">
            {region ? `${region}, ` : ''}{formatIndonesianPrintDate(customDate) || dateStr}
          </span>
          <span className="block whitespace-nowrap text-xs sm:text-sm leading-normal">
            {displayRightTitle}
          </span>
          <div className="h-20 sm:h-24" />
          <div className="inline-block text-left">
            <span className="block whitespace-nowrap font-bold underline text-xs sm:text-sm leading-normal">
              {kepsekNama}
            </span>
            <span className="block whitespace-nowrap text-[11px] sm:text-xs leading-normal">
              {kepsekNip && kepsekNip !== '-' ? `NIP. ${kepsekNip}` : 'NIP. -'}
            </span>
          </div>
        </div>
      </div>

      {showKepalaSekolah && (
        <div className="print-only print-signature text-center mt-6 min-w-[200px] text-black mx-auto w-full flex flex-col items-center page-break-inside-avoid">
          <span className="block whitespace-nowrap text-xs sm:text-sm font-medium leading-normal">
            Mengetahui,
          </span>
          <span className="block whitespace-nowrap text-xs sm:text-sm leading-normal">
            {kepsekLabel}
          </span>
          <div className="h-16 sm:h-20" />
          <div className="inline-block text-left">
            <span className="block whitespace-nowrap font-bold underline text-xs sm:text-sm leading-normal">
              {config.ttd_kepsek_nama || config.NAMA_KEPALA_SEKOLAH || schoolInfo?.nama_kepala_sekolah || (statusKepsek !== 'Definitif' ? kepsekLabel : 'Kepala Sekolah')}
            </span>
            <span className="block whitespace-nowrap text-[11px] sm:text-xs leading-normal">
              {config.ttd_kepsek_nip || config.NIP_KEPALA_SEKOLAH || schoolInfo?.nip_kepala_sekolah ? `NIP. ${config.ttd_kepsek_nip || config.NIP_KEPALA_SEKOLAH || schoolInfo?.nip_kepala_sekolah}` : 'NIP. -'}
            </span>
          </div>
        </div>
      )}
      
      {/* Security Footer (2 baris di bawah NIP) with GPS Coordinates */}
      {(() => {
        const activeGps = gpsCoordinates ?? (typeof window !== 'undefined' ? (window as any).__SIPJAM_PRINT_GPS__ : null);
        return (
          <div className="print-only text-[9px] text-gray-500 mt-6 text-left max-w-4xl mx-auto">
            Dicetak dari Sistem SIPJAM oleh {namaPencetak || 'Pengguna'} pada {timestamp} WITA.
            {activeGps && (
              <span> | Koordinat GPS: {activeGps.latitude.toFixed(6)}, {activeGps.longitude.toFixed(6)}{activeGps.accuracy ? ` (±${activeGps.accuracy}m)` : ''}{activeGps.timestamp ? ` [${activeGps.timestamp}]` : ''}</span>
            )}
            <br/>
            Dokumen ini sah dan tidak untuk diedit.
          </div>
        );
      })()}
    </div>
  );
}

export function formatPeriodHeader(bulan?: string, startDate?: string, endDate?: string): string {
  const formatDateIndo = (dateStr: string): string => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
    }
    return dateStr;
  };

  if (startDate && endDate) {
    if (startDate === endDate) {
      return `Periode: ${formatDateIndo(startDate)}`;
    }
    return `Periode: ${formatDateIndo(startDate)} - ${formatDateIndo(endDate)}`;
  }
  if (startDate && !endDate) {
    return `Periode: Sejak ${formatDateIndo(startDate)}`;
  }
  if (!startDate && endDate) {
    return `Periode: Sampai ${formatDateIndo(endDate)}`;
  }
  if (bulan && bulan.includes('-')) {
    const [year, month] = bulan.split('-');
    const monthNames = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const mIdx = parseInt(month, 10) - 1;
    const monthName = monthNames[mIdx] || month;
    return `Periode: ${monthName} ${year}`;
  }
  return 'Periode: Semua Data';
}



