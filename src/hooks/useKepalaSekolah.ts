import { useState, useEffect } from 'react';
import { supabase, isSchemaCacheOrMissingTableError } from '@/lib/supabaseClient';
import {
  getCachedDataGuru,
  getCachedPengaturan,
  isOptionalEntityUnavailable,
  markOptionalEntityUnavailable,
} from '@/lib/schoolDataCache';
import { AppUser } from '@/types/user';

/**
 * Normalizes name strings by removing academic and honorary titles
 * (Dr., Drs., Dra., Ir., H., Hj., S.Pd., M.Pd., Gr., etc.)
 */
export function normalizeTeacherName(name?: string | null): string {
  if (!name) return '';
  return name
    .toLowerCase()
    .split(',')[0] // remove trailing degrees after comma
    .replace(/\b(dr|drs|dra|ir|prof|h|hj|kh|ust|ustadz|ustadzah|spd|mpd|msi|mag|mm|kom|sn|sos|se)\b\.?/gi, '')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Pure evaluation helper to determine if a user is designated as Kepala Sekolah
 */
export function checkIsKepalaSekolah(
  user: AppUser | any | null,
  schoolData?: any,
  configData?: Record<string, any>
): boolean {
  if (!user) return false;

  // 1. Direct role check
  const roleNorm = (user.role || '').toLowerCase().replace(/[\s_.-]+/g, '');
  if (
    roleNorm === 'kepalasekolah' || 
    roleNorm === 'kepsek' ||
    roleNorm === 'pltkepalasekolah' ||
    roleNorm === 'plhkepalasekolah' ||
    roleNorm.includes('kepalasekolah') || 
    roleNorm.includes('kepsek')
  ) {
    if (!roleNorm.startsWith('wakil') && !roleNorm.includes('wakilkepala')) {
      return true;
    }
  }
  if (user.is_kepala_sekolah === true || user.isKepalaSekolah === true) {
    return true;
  }

  // 2. Check designated teacher ID in school configuration or school profile
  const designatedId = configData?.kepala_sekolah_id || configData?.KEPALA_SEKOLAH_ID || schoolData?.kepala_sekolah_id;
  if (designatedId && (user.id === designatedId || user.guru_id === designatedId || user.data_guru_id === designatedId)) {
    return true;
  }

  // 3. Check NIP match against headmaster NIP
  const kepsekNip = (
    configData?.ttd_kepsek_nip || 
    configData?.NIP_KEPALA_SEKOLAH || 
    schoolData?.nip_kepala_sekolah || 
    ''
  ).trim();
  if (kepsekNip && kepsekNip !== '-' && (user.username === kepsekNip || user.nip === kepsekNip)) {
    return true;
  }

  // 4. Check name match against headmaster name
  const kepsekNama = configData?.ttd_kepsek_nama || configData?.NAMA_KEPALA_SEKOLAH || schoolData?.nama_kepala_sekolah || '';
  if (kepsekNama && (user.nama || user.name)) {
    const normKepsek = normalizeTeacherName(kepsekNama);
    const normUser = normalizeTeacherName(user.nama || user.name);
    if (normKepsek && normUser && (normKepsek === normUser || normKepsek.includes(normUser) || normUser.includes(normKepsek))) {
      return true;
    }
  }

  return false;
}

/**
 * React hook to reactively resolve whether the active user is Kepala Sekolah
 * and their appointment status (Definitif, Plt, Plh).
 */
export function useKepalaSekolah(
  user: AppUser | null,
  schoolData?: any,
  syncKey?: number
) {
  const [isKepalaSekolah, setIsKepalaSekolah] = useState<boolean>(() => {
    return checkIsKepalaSekolah(user, schoolData);
  });
  const [statusKepalaSekolah, setStatusKepalaSekolah] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('sipjam_config_sync');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed?.config?.status_kepala_sekolah) return parsed.config.status_kepala_sekolah;
        }
      } catch (_) {}
    }
    return (user as any)?.status_kepala_sekolah || (user as any)?.statusKepalaSekolah || schoolData?.status_kepala_sekolah || 'Definitif';
  });

  useEffect(() => {
    let isMounted = true;

    // Direct synchronous check to ensure instant state resolution
    if (checkIsKepalaSekolah(user, schoolData)) {
      setIsKepalaSekolah(true);
    }

    const verifyFromDatabase = async (forceFresh = false) => {
      try {
        const sekolahId = user?.sekolah_id || schoolData?.id;
        if (!sekolahId) return;

        // Fetch settings from pengaturan (via shared cache)
        const configItems = await getCachedPengaturan(sekolahId, { forceFresh });

        const configMap: Record<string, any> = {};
        if (configItems && configItems.length > 0) {
          configItems.forEach((item: any) => {
            configMap[item.key] = item.value;
          });
        }

        let resolvedStatus = configMap.status_kepala_sekolah || configMap.STATUS_KEPALA_SEKOLAH || schoolData?.status_kepala_sekolah;

        if (!resolvedStatus && !isOptionalEntityUnavailable(`col:sekolah.status_kepala_sekolah:${sekolahId}`)) {
          try {
            const { data: sData, error: sErr } = await supabase
              .from('sekolah')
              .select('status_kepala_sekolah')
              .eq('id', sekolahId)
              .maybeSingle();
            if (sErr && isSchemaCacheOrMissingTableError(sErr)) {
              markOptionalEntityUnavailable(`col:sekolah.status_kepala_sekolah:${sekolahId}`);
            } else if (sData?.status_kepala_sekolah) {
              resolvedStatus = sData.status_kepala_sekolah;
            }
          } catch (_) {}
        }

        if (isMounted && resolvedStatus) {
          setStatusKepalaSekolah(resolvedStatus);
        }

        if (checkIsKepalaSekolah(user, schoolData, configMap)) {
          if (isMounted) setIsKepalaSekolah(true);
          return;
        }

        // Also check if the teacher record in data_guru has is_kepala_sekolah or jabatan 'Kepala Sekolah'
        if (user?.id || user?.nama || user?.username) {
          const cleanNama = (user?.nama || '').split(',')[0].trim().toLowerCase();
          const guruRows = await getCachedDataGuru(sekolahId, { forceFresh });
          const g = (guruRows || []).find((item: any) =>
            (user?.id && (String(item.user_id) === String(user.id) || String(item.id) === String(user.id))) ||
            (cleanNama && (item.nama_guru || '').split(',')[0].trim().toLowerCase() === cleanNama)
          ) as any;

          if (g) {
            const designatedId = configMap?.kepala_sekolah_id || configMap?.KEPALA_SEKOLAH_ID || schoolData?.kepala_sekolah_id;
            if (
              (designatedId && (g.id === designatedId || g.user_id === designatedId)) ||
              g.is_kepala_sekolah === true ||
              g.is_kepala_sekolah === 'true' ||
              (g.jabatan && g.jabatan.toLowerCase().includes('kepala sekolah'))
            ) {
              if (isMounted) setIsKepalaSekolah(true);
              return;
            }
          }
        }

        if (isMounted) setIsKepalaSekolah(false);
      } catch (err) {
        console.warn('[useKepalaSekolah] Error verifying Kepala Sekolah:', err);
      }
    };

    verifyFromDatabase(false);

    const handleConfigUpdate = (e?: any) => {
      if (e?.detail?.config?.status_kepala_sekolah) {
        setStatusKepalaSekolah(e.detail.config.status_kepala_sekolah);
      }
      verifyFromDatabase(Boolean(e?.detail?.config || e?.detail?.fromRealtime));
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'sipjam_config_sync' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed?.config?.status_kepala_sekolah) {
            setStatusKepalaSekolah(parsed.config.status_kepala_sekolah);
          }
        } catch (_) {}
        verifyFromDatabase(true);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('sipjam:config_updated', handleConfigUpdate);
      window.addEventListener('sipjam:guru_updated', handleConfigUpdate);
      window.addEventListener('storage', handleStorage);
    }

    return () => {
      isMounted = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('sipjam:config_updated', handleConfigUpdate);
        window.removeEventListener('sipjam:guru_updated', handleConfigUpdate);
        window.removeEventListener('storage', handleStorage);
      }
    };
  }, [user?.id, user?.role, user?.nama, user?.username, user?.sekolah_id, schoolData, syncKey]);

  return { isKepalaSekolah, statusKepalaSekolah };
}
