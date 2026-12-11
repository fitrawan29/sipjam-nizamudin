import { useState, useEffect } from 'react';
import { AppUser } from '@/types/user';
import { isMatchingWaliGuru } from '@/lib/presensiIntervensi';
import { getCachedDataGuru, getCachedWaliKelas } from '@/lib/schoolDataCache';

export function useWaliKelas(
  user: AppUser | null,
  isAdmin: boolean,
  syncKey?: number
) {
  const [isWaliKelas, setIsWaliKelas] = useState<boolean>(isAdmin);
  const [assignedKelas, setAssignedKelas] = useState<string | null>(null);

  useEffect(() => {
    if (isAdmin) {
      setIsWaliKelas(true);
      return;
    }

    const directWali = user?.wali_kelas || (user as any)?.penugasan?.kelas_binaan || (user as any)?.penugasan?.kelas || (user as any)?.penugasan?.nama_kelas || (user as any)?.penugasan?.assignedKelas || (user as any)?.penugasan?.wali_kelas || (user as any)?.kelas_binaan || (user as any)?.assignedKelas || (user as any)?.assigned_kelas || (user as any)?.waliKelas || (user as any)?.nama_kelas || (user as any)?.kelas_wali;
    if (directWali) {
      setIsWaliKelas(true);
      const parsed = typeof directWali === 'string' ? directWali : (directWali.kelas || directWali.nama_kelas || directWali.kelas_binaan || null);
      setAssignedKelas(parsed);
      return;
    }

    const checkWaliKelas = async () => {
      try {
        const data = await getCachedWaliKelas(user?.sekolah_id);
        if (data && data.length > 0) {
          const found = data.find((w: any) => isMatchingWaliGuru(user, w));
          if (found) {
            setIsWaliKelas(true);
            setAssignedKelas(found.kelas);
            return;
          }
        }

        // Also check data_guru for wali_kelas field (from shared school cache)
        if (user?.id || user?.nama) {
          const cleanNama = (user?.nama || '').split(',')[0].trim().toLowerCase();
          const guruRows = await getCachedDataGuru(user?.sekolah_id);
          const g = (guruRows || []).find((item: any) =>
            (user?.id && (String(item.user_id) === String(user.id) || String(item.id) === String(user.id))) ||
            (cleanNama && (item.nama_guru || '').split(',')[0].trim().toLowerCase() === cleanNama)
          ) as any;
          if (g?.wali_kelas) {
            setIsWaliKelas(true);
            setAssignedKelas(typeof g.wali_kelas === 'string' ? g.wali_kelas : (g.wali_kelas.kelas || null));
            return;
          }
        }
      } catch (err) {
        console.error('[AppScreen] Error verifying wali kelas:', err);
      }
    };

    checkWaliKelas();
  }, [user, isAdmin, syncKey]);

  return { isWaliKelas, assignedKelas };
}
