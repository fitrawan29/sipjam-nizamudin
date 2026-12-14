import { useState, useEffect } from 'react';
import { AppUser } from '@/types/user';
import { isMatchingWaliGuru, enrichUserWithGuruRecord } from '@/lib/presensiIntervensi';
import { getCachedDataGuru, getCachedWaliKelas } from '@/lib/schoolDataCache';

export function useWaliKelas(
  user: AppUser | null,
  isAdmin: boolean,
  syncKey?: number
) {
  const [isWaliKelas, setIsWaliKelas] = useState<boolean>(isAdmin);
  const [assignedKelas, setAssignedKelas] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    if (isAdmin) {
      setIsWaliKelas(true);
      return;
    }

    if (!user) {
      setIsWaliKelas(false);
      setAssignedKelas(null);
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
        const [waliRows, guruRows] = await Promise.all([
          getCachedWaliKelas(user?.sekolah_id),
          getCachedDataGuru(user?.sekolah_id),
        ]);
        if (cancelled) return;

        const enrichedUser = enrichUserWithGuruRecord(user, guruRows) || user;

        if (waliRows && waliRows.length > 0) {
          const found = waliRows.find((w: any) => isMatchingWaliGuru(enrichedUser, w));
          if (found) {
            setIsWaliKelas(true);
            setAssignedKelas(found.kelas);
            return;
          }
        }

        // Legacy fallback: check data_guru for wali_kelas field if present
        if (guruRows && guruRows.length > 0) {
          const matchedGuruId = (enrichedUser as any)?.data_guru_id;
          const g = guruRows.find((item: any) =>
            (matchedGuruId && String(item.id) === String(matchedGuruId)) ||
            (user?.id && (String(item.user_id) === String(user.id) || String(item.id) === String(user.id)))
          ) as any;
          if (g?.wali_kelas) {
            setIsWaliKelas(true);
            setAssignedKelas(typeof g.wali_kelas === 'string' ? g.wali_kelas : (g.wali_kelas.kelas || null));
            return;
          }
        }

        setIsWaliKelas(false);
        setAssignedKelas(null);
      } catch (err) {
        console.error('[AppScreen] Error verifying wali kelas:', err);
      }
    };

    checkWaliKelas();
    return () => {
      cancelled = true;
    };
  }, [user, isAdmin, syncKey]);

  return { isWaliKelas, assignedKelas };
}
