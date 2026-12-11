import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabaseClient';
import { sendWebPush, PushNotificationPayload } from '@/lib/vapid';
import { getWitaDateStr, getWitaDayName, getWitaTimeStr } from '@/lib/wita';
import {
  getPresensiLeaveCategory,
  isGuruDiPiket,
  isBkAccount,
  isPresensiCoveringDate,
  isTeacherRecordMatch,
  parseExplicitBooleanFlag,
  resolveSchoolLegacyGhmList,
  resolveTeacherAttendancePolicy,
  parseBlokItem,
  evaluateScheduleBlock,
  isKelasInAngkatan
} from '@/lib/workflow';
import { isInvalidMapel } from '@/lib/dataIntegrityGuard';

export interface ReminderItem {
  guru_id: string;
  guru_nama: string;
  sekolah_id: string;
  category: 'presensi' | 'jurnal' | 'piket' | 'presensi_pulang';
  title: string;
  body: string;
  url: string;
}

// Module-level cooldown map to prevent rapid external cron pings from draining free-tier egress
const REMINDER_DISPATCH_COOLDOWN_MS = 15 * 60 * 1000;
const lastReminderDispatchMap = new Map<string, number>();

function isWithinActiveReminderWindow(): { active: boolean; reason?: string } {
  const dayName = getWitaDayName();
  if (dayName === 'Minggu') {
    return { active: false, reason: 'Hari Minggu (di luar jam operasional sekolah).' };
  }
  const timeStr = getWitaTimeStr(); // HH:MM
  const [h, m] = timeStr.split(':').map(Number);
  const mins = (h || 0) * 60 + (m || 0);
  if (mins < 6 * 60 || mins > 22 * 60) {
    return { active: false, reason: `Di luar jam operasional (06:00-22:00 WITA, saat ini ${timeStr}).` };
  }
  return { active: true };
}

export async function checkMissingTasks(targetDateStr?: string, targetDayName?: string, filterSekolahId?: string) {
  const todayStr = targetDateStr || getWitaDateStr();
  const todayDay = targetDayName || getWitaDayName();

  const reminders: ReminderItem[] = [];

  // 1. Fetch schools to process
  let schoolQuery = supabase.from('sekolah').select('id, nama');
  if (filterSekolahId) {
    schoolQuery = schoolQuery.eq('id', filterSekolahId);
  }
  const { data: schools, error: schoolErr } = await schoolQuery;
  if (schoolErr) {
    console.error('[send-reminders] Error fetching schools:', schoolErr);
    return { reminders, todayStr, todayDay, error: schoolErr.message };
  }

  const schoolList = schools || [{ id: '00000000-0000-0000-0000-000000000000', nama: 'Default' }];

  for (const school of schoolList) {
    const sekolahId = school.id;

    // A. Fetch data_guru for this school
    let guruQuery = supabase
      .from('data_guru')
      .select('id, nama_guru, nip, mata_pelajaran, user_id, sekolah_id, wajib_hadir_hanya_mengajar');
    if (sekolahId && sekolahId !== '00000000-0000-0000-0000-000000000000') {
      guruQuery = guruQuery.eq('sekolah_id', sekolahId);
    }
    const { data: teachers } = await guruQuery;
    if (!teachers || teachers.length === 0) continue;

    // Query school exempt teachers list from pengaturan (pure per-person policy)
    let pengaturanQuery = supabase
      .from('pengaturan')
      .select('id, key, value, aturan_kehadiran_guru, guru_hanya_mengajar, sekolah_id');
    if (sekolahId && sekolahId !== '00000000-0000-0000-0000-000000000000') {
      pengaturanQuery = pengaturanQuery.eq('sekolah_id', sekolahId);
    }
    const { data: pengaturanRows } = await pengaturanQuery;
    const guruHanyaMengajarList = resolveSchoolLegacyGhmList(pengaturanRows || []);

    // C. Fetch weekly & today schedule
    let scheduleQuery = supabase
      .from('jadwal_pelajaran')
      .select('id, hari, kelas, mapel, mata_pelajaran, nama_guru, user_id, sekolah_id');
    if (sekolahId && sekolahId !== '00000000-0000-0000-0000-000000000000') {
      scheduleQuery = scheduleQuery.eq('sekolah_id', sekolahId);
    }
    const { data: allSchedules } = await scheduleQuery;
    const weeklyScheduleList = (allSchedules || []).filter((s: any) => !isInvalidMapel(s.mata_pelajaran || s.mapel));
    const scheduleList = weeklyScheduleList.filter(
      (s: any) => (s.hari || '').trim().toLowerCase() === todayDay.trim().toLowerCase()
    );

    const isExemptTeacher = (t: any) => {
      if (!t) return false;
      return resolveTeacherAttendancePolicy({
        teacher: t,
        weeklySchedules: weeklyScheduleList,
        guruHanyaMengajarList,
        preferLegacyListWhenGlobalKbm: true,
      }).isTeacherExempt;
    };

    // B. Check school holiday & weekend
    const hsRow = (pengaturanRows || []).find((p: any) => p.key === 'hari_sekolah');
    const hariSekolah = parseInt(hsRow?.value || '6', 10);
    const isWeekendOff = todayDay === 'Minggu' || (hariSekolah === 5 && todayDay === 'Sabtu');

    let kalenderQuery = supabase.from('kalender_pendidikan').select('id, tipe, sekolah_id').eq('tanggal', todayStr);
    if (sekolahId && sekolahId !== '00000000-0000-0000-0000-000000000000') {
      kalenderQuery = kalenderQuery.or(`sekolah_id.eq.${sekolahId},sekolah_id.is.null,sekolah_id.eq.00000000-0000-0000-0000-000000000000`);
    }
    const { data: kalenderRows } = await kalenderQuery;
    const relevantCal = (kalenderRows || []).filter((c: any) =>
      !c.sekolah_id || !sekolahId || c.sekolah_id === sekolahId || c.sekolah_id === '00000000-0000-0000-0000-000000000000'
    );
    const isExplicitMasuk = relevantCal.some((c: any) => c.tipe === 'Masuk' || c.tipe === 'Efektif');
    const isHoliday = !isExplicitMasuk && relevantCal.some((c: any) => c.tipe === 'Libur');
    const isSchoolDayOff = isHoliday || isWeekendOff;

    // C. Fetch presensi for today (Datang & Pulang) + active multi-day leaves
    const presensiCols = 'id, nama_guru, user_id, timestamp, tipe_absen, jenis_presensi, detail_izin, status_verifikasi, tanggal_mulai, tanggal_selesai, durasi_hari, sekolah_id';
    let presensiQuery = supabase
      .from('presensi_guru')
      .select(presensiCols)
      .ilike('timestamp', `${todayStr}%`);
    let multiLeaveQuery = supabase
      .from('presensi_guru')
      .select(presensiCols)
      .lte('tanggal_mulai', todayStr)
      .gte('tanggal_selesai', todayStr)
      .neq('status_verifikasi', 'Ditolak');
    if (sekolahId && sekolahId !== '00000000-0000-0000-0000-000000000000') {
      presensiQuery = presensiQuery.eq('sekolah_id', sekolahId);
      multiLeaveQuery = multiLeaveQuery.eq('sekolah_id', sekolahId);
    }
    const [{ data: presensiList }, { data: multiLeaveList }] = await Promise.all([presensiQuery, multiLeaveQuery]);
    const mergedPresensiMap = new Map<string, any>();
    [...(presensiList || []), ...(multiLeaveList || [])].forEach((p: any, idx: number) => {
      mergedPresensiMap.set(p?.id || `pr-${idx}`, p);
    });
    const allPresensiToday = Array.from(mergedPresensiMap.values());

    const isTeacherOnLeaveOrAlpa = (teacher: any, includeDinasLuar = true): boolean =>
      allPresensiToday.some((p: any) => {
        if (p.status_verifikasi === 'Ditolak') return false;
        if (!isTeacherRecordMatch(p, teacher, null, { allowSingleWordFirstToken: true })) return false;
        if (!isPresensiCoveringDate(p, todayStr)) return false;
        if (p.jenis_presensi === 'Alpa' || p.status_verifikasi === 'Alpa') return true;
        const cat = getPresensiLeaveCategory(p);
        if (!cat) return false;
        return includeDinasLuar ? true : cat !== 'Dinas Luar';
      });

    const checkedInSet = new Set(
      (presensiList || [])
        .filter(p => p.tipe_absen === 'Datang' && p.status_verifikasi !== 'Ditolak')
        .map(p => (p.nama_guru || '').toLowerCase().trim())
    );
    const checkedInForPulangSet = new Set(
      (presensiList || [])
        .filter(p =>
          p.tipe_absen === 'Datang' &&
          p.status_verifikasi !== 'Ditolak' &&
          p.status_verifikasi !== 'Alpa' &&
          p.jenis_presensi !== 'Alpa' &&
          !getPresensiLeaveCategory(p)
        )
        .map(p => (p.nama_guru || '').toLowerCase().trim())
    );
    const checkedOutSet = new Set(
      (presensiList || [])
        .filter(p => p.tipe_absen === 'Pulang' && p.status_verifikasi !== 'Ditolak')
        .map(p => (p.nama_guru || '').toLowerCase().trim())
    );

    // D. Fetch journals for today
    let jurnalQuery = supabase
      .from('jurnal_pembelajaran')
      .select('id, nama_guru, user_id, tanggal, kelas, mapel, keterangan, status_verifikasi, sekolah_id')
      .eq('tanggal', todayStr);
    if (sekolahId && sekolahId !== '00000000-0000-0000-0000-000000000000') {
      jurnalQuery = jurnalQuery.eq('sekolah_id', sekolahId);
    }
    const { data: journals } = await jurnalQuery;
    const journalList = journals || [];

    let bkJurnalList: any[] = [];
    try {
      let bkJurnalQuery = supabase.from('jurnal_bk').select('id, guru_id, nama_guru, status_verifikasi').eq('tanggal', todayStr);
      if (sekolahId && sekolahId !== '00000000-0000-0000-0000-000000000000') {
        bkJurnalQuery = bkJurnalQuery.eq('sekolah_id', sekolahId);
      }
      const { data: bkData } = await bkJurnalQuery;
      if (Array.isArray(bkData)) bkJurnalList = bkData;
    } catch (_) {}

    // E. Fetch piket assignment and reports for today
    let penugasanQuery = supabase
      .from('penugasan_piket')
      .select('id, hari, guru_nama, guru_nip, guru_id, tipe_petugas, sekolah_id')
      .eq('hari', todayDay)
      .eq('tipe_petugas', 'Guru');
    if (sekolahId && sekolahId !== '00000000-0000-0000-0000-000000000000') {
      penugasanQuery = penugasanQuery.eq('sekolah_id', sekolahId);
    }
    const { data: piketAssigned } = await penugasanQuery;
    const assignedPiketList = piketAssigned || [];

    let jadwalPiketQuery = supabase
      .from('jadwal_piket')
      .select('id, hari, daftar_guru, sekolah_id')
      .eq('hari', todayDay);
    if (sekolahId && sekolahId !== '00000000-0000-0000-0000-000000000000') {
      jadwalPiketQuery = jadwalPiketQuery.eq('sekolah_id', sekolahId);
    }
    const { data: jadwalPiketRes } = await jadwalPiketQuery;
    const jadwalPiketList = jadwalPiketRes || [];

    let piketLaporanQuery = supabase
      .from('laporan_piket')
      .select('id, tanggal, guru_pelapor, kehadiran_guru_piket, status_verifikasi, sekolah_id')
      .eq('tanggal', todayStr);
    if (sekolahId && sekolahId !== '00000000-0000-0000-0000-000000000000') {
      piketLaporanQuery = piketLaporanQuery.eq('sekolah_id', sekolahId);
    }
    const { data: piketReports } = await piketLaporanQuery;
    const reportedPiketSet = new Set(
      (piketReports || []).map(r => (r.guru_pelapor || r.kehadiran_guru_piket || '').toLowerCase().trim())
    );

    // F. Fetch active sistem_blok for this school and today
    let blokQuery = supabase
      .from('sistem_blok')
      .select('id, nama_kegiatan, mode_blok, tipe_target, target_guru, target_angkatan, target_kelas, tanggal_mulai, tanggal_selesai, is_full_day, sekolah_id')
      .lte('tanggal_mulai', todayStr)
      .gte('tanggal_selesai', todayStr)
      .order('created_at', { ascending: false });
    if (sekolahId && sekolahId !== '00000000-0000-0000-0000-000000000000') {
      blokQuery = blokQuery.eq('sekolah_id', sekolahId);
    }
    const { data: rawActiveBloks } = await blokQuery;
    const activeBloks = (rawActiveBloks || []).map(parseBlokItem);
    const activeBlok = activeBloks && activeBloks.length > 0 ? activeBloks[0] : null;

    // -------------------------------------------------------------
    // Task 1: Check Datang Presensi
    // -------------------------------------------------------------
    if (!isSchoolDayOff) {
      for (const teacher of teachers) {
      if (teacher.wajib_hadir_hanya_mengajar === 'false' || teacher.wajib_hadir_hanya_mengajar === '0') {
        teacher.wajib_hadir_hanya_mengajar = false;
      } else if (teacher.wajib_hadir_hanya_mengajar === 'true' || teacher.wajib_hadir_hanya_mengajar === '1') {
        teacher.wajib_hadir_hanya_mengajar = true;
      }
      const tName = (teacher.nama_guru || '').trim();
      const tNameLower = tName.toLowerCase();
      const hasCheckedIn = checkedInSet.has(tNameLower) || isTeacherOnLeaveOrAlpa(teacher, true);

      if (!hasCheckedIn) {
        const isAssignedPiketToday = assignedPiketList.some((p: any) => {
          if (p.guru_id && (p.guru_id === teacher.id || p.guru_id === teacher.user_id)) return true;
          if (teacher.nip && p.guru_nip && String(p.guru_nip).trim() === String(teacher.nip).trim()) return true;
          const pName = (p.guru_nama || '').toLowerCase().trim();
          if (!pName || !tNameLower) return false;
          return pName === tNameLower || (pName.length >= 3 && tNameLower.includes(pName)) || (tNameLower.length >= 3 && pName.includes(tNameLower));
        }) || jadwalPiketList.some((jp: any) =>
          isGuruDiPiket(jp.daftar_guru, tName) || isGuruDiPiket(jp.daftar_guru, tNameLower)
        );

        // If teacher is exempt on non-teaching days, check if they have schedule today
        if (isExemptTeacher(teacher)) {
          const hasTeachingToday = scheduleList.some(s => isTeacherRecordMatch(s, teacher, null, { allowSingleWordFirstToken: true }));
          const isExemptNonTeaching = !hasTeachingToday;
          const hasPiketDuty = isAssignedPiketToday && !isExemptNonTeaching && (!activeBlok || hasTeachingToday);
          if (!hasTeachingToday && !hasPiketDuty) {
            // Teacher is exempt today, skip reminder
            continue;
          }
        }

        reminders.push({
          guru_id: teacher.id,
          guru_nama: tName,
          sekolah_id: sekolahId,
          category: 'presensi',
          title: 'Pengingat Presensi Datang',
          body: `Halo ${tName}, Anda belum melakukan Presensi Datang untuk hari ${todayDay}. Harap segera melakukan presensi selfie.`,
          url: '/?view=view-guru-presensi'
        });
      }
    }
  }

    // -------------------------------------------------------------
    // Task 2: Check Journals (KBM vs Sistem Blok)
    // -------------------------------------------------------------
    if (!isSchoolDayOff) {
      for (const teacher of teachers) {
      const tName = (teacher.nama_guru || '').trim();
      const tNameLower = tName.toLowerCase();

      // Find scheduled classes for this teacher today
      const teacherSchedules = scheduleList.filter(s => {
        if (teacher.user_id && s.user_id && String(s.user_id) === String(teacher.user_id)) return true;
        const sName = (s.nama_guru || '').toLowerCase().trim();
        if (!sName || !tNameLower) return false;
        return isTeacherRecordMatch(s, teacher, null, { allowSingleWordFirstToken: true });
      });

      const teacherRef = {
        id: teacher.id,
        user_id: teacher.user_id,
        nama: tName,
        nama_guru: tName,
        nip: teacher.nip || '',
        username: teacher.nip || '',
      };

      // Evaluasi apakah ada aturan sistem blok yang berlaku untuk guru ini
      const teacherBlokRule = (activeBloks || []).find((b: any) => {
        const tgt = (b.tipe_target || 'sekolah').toLowerCase().trim();
        if (tgt === 'sekolah' || tgt === 'keseluruhan') return true;
        if (tgt === 'guru') {
          return evaluateScheduleBlock({}, teacherRef, [b]).isBlocked;
        }
        if (tgt === 'angkatan') {
          return teacherSchedules.some(s => isKelasInAngkatan(s.kelas, b.target_angkatan || b.target_id));
        }
        if (tgt === 'kelas') {
          const ruleK = (b.target_kelas || b.target_id || '').trim().toLowerCase();
          return teacherSchedules.some(s => {
            const sk = (s.kelas || '').trim().toLowerCase();
            return sk === ruleK || sk.replace(/[\s_-]+/g, '') === ruleK.replace(/[\s_-]+/g, '');
          });
        }
        return false;
      });

      const isTeacherInBlok = Boolean(teacherBlokRule);

      if (isTeacherOnLeaveOrAlpa(teacher, !isTeacherInBlok)) {
        continue;
      }

      if (isTeacherInBlok && teacherBlokRule) {
        const hasSubmittedBkToday = bkJurnalList.some((b: any) => {
          if (b.status_verifikasi === 'Ditolak') return false;
          if (teacher.user_id && b.guru_id && String(b.guru_id) === String(teacher.user_id)) return true;
          const bName = (b.nama_guru || '').toLowerCase().trim();
          return bName && tNameLower && (bName === tNameLower || (bName.length >= 3 && tNameLower.includes(bName)) || (tNameLower.length >= 3 && bName.includes(tNameLower)));
        });
        if (isBkAccount(teacher.mata_pelajaran) || hasSubmittedBkToday) {
          continue;
        }
        // Teachers exempt on non-teaching days do not need to fill block journals if they have no classes today
        if (isExemptTeacher(teacher)) {
          const hasTeachingToday = teacherSchedules.length > 0;
          if (!hasTeachingToday) {
            continue;
          }
        }

        // On a block day, regular KBM is replaced with special activity.
        // Teacher needs to submit 1 Jurnal Kegiatan.
        const hasSubmittedBlokJurnal = journalList.some(j => {
          const jName = (j.nama_guru || '').toLowerCase().trim();
          const isThisTeacher = jName === tNameLower || (jName.length >= 3 && tNameLower.includes(jName)) || (tNameLower.length >= 3 && jName.includes(tNameLower));
          if (!isThisTeacher) return false;
          if (j.status_verifikasi === 'Ditolak') return false;
          return j.keterangan === 'Jurnal Kegiatan' || j.mapel === 'Jurnal Kegiatan' || (!j.kelas || j.kelas === '-');
        });

        if (!hasSubmittedBlokJurnal) {
          reminders.push({
            guru_id: teacher.id,
            guru_nama: tName,
            sekolah_id: sekolahId,
            category: 'jurnal',
            title: 'Pengingat Jurnal Kegiatan (Sistem Blok)',
            body: `Halo ${tName}, hari ini berlaku Sistem Blok (${teacherBlokRule.nama_kegiatan}). Mohon lengkapi Jurnal Kegiatan Anda.`,
            url: '/?view=view-guru-jurnal'
          });
        }
      } else {
        // Find scheduled classes for this teacher today
        const teacherSchedules = scheduleList.filter(s => {
          if (teacher.user_id && s.user_id && String(s.user_id) === String(teacher.user_id)) return true;
          const sName = (s.nama_guru || '').toLowerCase().trim();
          if (!sName || !tNameLower) return false;
          return sName === tNameLower || (sName.length >= 3 && tNameLower.includes(sName)) || (tNameLower.length >= 3 && sName.includes(tNameLower));
        });

        if (teacherSchedules.length > 0) {
          // Teacher has classes today! Check if journals exist
          const submittedCount = journalList.filter(j => {
            const jName = (j.nama_guru || '').toLowerCase().trim();
            if (!jName || !tNameLower) return false;
            if (j.status_verifikasi === 'Ditolak') return false;
            return jName === tNameLower || (jName.length >= 3 && tNameLower.includes(jName)) || (tNameLower.length >= 3 && jName.includes(tNameLower));
          }).length;

          if (submittedCount < teacherSchedules.length) {
            reminders.push({
              guru_id: teacher.id,
              guru_nama: tName,
              sekolah_id: sekolahId,
              category: 'jurnal',
              title: 'Pengingat Jurnal Mengajar',
              body: `Halo ${tName}, Anda memiliki ${teacherSchedules.length} jam mengajar hari ini (${submittedCount} selesai). Mohon lengkapi jurnal KBM Anda.`,
              url: '/?view=view-guru-jurnal'
            });
          }
        } else if (!isExemptTeacher(teacher) && !isBkAccount(teacher.mata_pelajaran)) {
          const hasSubmittedKegiatan = journalList.some(j => {
            const jName = (j.nama_guru || '').toLowerCase().trim();
            const isThisTeacher = jName === tNameLower || (jName.length >= 3 && tNameLower.includes(jName)) || (tNameLower.length >= 3 && jName.includes(tNameLower));
            if (!isThisTeacher || j.status_verifikasi === 'Ditolak') return false;
            return j.keterangan === 'Jurnal Kegiatan' || j.mapel === 'Jurnal Kegiatan' || (!j.kelas || j.kelas === '-');
          });
          if (!hasSubmittedKegiatan) {
            reminders.push({
              guru_id: teacher.id,
              guru_nama: tName,
              sekolah_id: sekolahId,
              category: 'jurnal',
              title: 'Pengingat Jurnal Kegiatan',
              body: `Halo ${tName}, Anda tidak memiliki jadwal KBM hari ini. Mohon lengkapi Jurnal Kegiatan harian Anda.`,
              url: '/?view=view-guru-jurnal'
            });
          }
        }
      }
    }
  }

    // -------------------------------------------------------------
    // Task 3: Check Piket Reports
    // -------------------------------------------------------------
    if (!isSchoolDayOff) {
      for (const teacher of teachers) {
      const tName = (teacher.nama_guru || '').trim();
      const tNameLower = tName.toLowerCase();

      const isAssignedPiketToday = assignedPiketList.some((p: any) => {
        if (p.guru_id && (p.guru_id === teacher.id || p.guru_id === teacher.user_id)) return true;
        if (teacher.nip && p.guru_nip && String(p.guru_nip).trim() === String(teacher.nip).trim()) return true;
        const pName = (p.guru_nama || '').toLowerCase().trim();
        if (!pName || !tNameLower) return false;
        return pName === tNameLower || (pName.length >= 3 && tNameLower.includes(pName)) || (tNameLower.length >= 3 && pName.includes(tNameLower));
      }) || jadwalPiketList.some((jp: any) =>
        isGuruDiPiket(jp.daftar_guru, tName) || isGuruDiPiket(jp.daftar_guru, tNameLower)
      );

      if (!isAssignedPiketToday || isTeacherOnLeaveOrAlpa(teacher, true)) continue;

      const hasReported = Array.from(reportedPiketSet).some(rep => {
        if (!rep || !tNameLower) return false;
        return rep === tNameLower || (rep.length >= 3 && tNameLower.includes(rep)) || (tNameLower.length >= 3 && rep.includes(tNameLower));
      });

      if (!hasReported) {
        if (activeBlok) {
          const teacherObj = teacher;
          if (parseExplicitBooleanFlag(teacherObj?.wajib_hadir_hanya_mengajar) === true || isExemptTeacher(teacherObj)) {
            const hasTeachingToday = scheduleList.some(s => isTeacherRecordMatch(s, teacher, null, { allowSingleWordFirstToken: true }));
            if (!hasTeachingToday) {
              continue;
            }
          }
        }

        reminders.push({
          guru_id: teacher.id,
          guru_nama: tName,
          sekolah_id: sekolahId,
          category: 'piket',
          title: 'Pengingat Laporan Piket',
          body: `Halo ${tName}, Anda bertugas piket hari ini (${todayDay}). Mohon lengkapi dan kirimkan laporan piket harian Anda.`,
          url: '/?view=view-piket'
        });
      }
    }
  }

    // -------------------------------------------------------------
    // Task 4: Check Pulang Presensi
    // -------------------------------------------------------------
    for (const teacher of teachers) {
      if (isTeacherOnLeaveOrAlpa(teacher, true)) continue;
      const tName = (teacher.nama_guru || '').trim();
      const tNameLower = tName.toLowerCase();
      const hasCheckedIn = checkedInForPulangSet.has(tNameLower);
      const hasCheckedOut = checkedOutSet.has(tNameLower);

      if (hasCheckedIn && !hasCheckedOut) {
        reminders.push({
          guru_id: teacher.id,
          guru_nama: tName,
          sekolah_id: sekolahId,
          category: 'presensi_pulang',
          title: 'Pengingat Presensi Pulang',
          body: `Halo ${tName}, Anda belum melakukan Presensi Pulang untuk hari ${todayDay}. Harap segera melakukan presensi selfie sebelum meninggalkan sekolah.`,
          url: '/?view=view-guru-presensi'
        });
      }
    }
  }

  return { reminders, todayStr, todayDay };
}

export async function GET(req: NextRequest) {
  try {
  const authHeader = req.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== 'Bearer ' + process.env.CRON_SECRET) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

    const { searchParams } = new URL(req.url);
    const dateParam = searchParams.get('date') || undefined;
    const dayParam = searchParams.get('day') || undefined;
    const sekolahParam = searchParams.get('sekolah_id') || undefined;
    const dryRun = searchParams.get('dry_run') === 'true';

    // Free-tier efficiency guards for live push dispatches (skipped for explicit test/dryRun overrides)
    if (!dryRun && !dateParam && !dayParam) {
      const win = isWithinActiveReminderWindow();
      if (!win.active) {
        return NextResponse.json({ success: true, skipped: true, reason: win.reason });
      }
      const cooldownKey = sekolahParam || 'all';
      const lastRun = lastReminderDispatchMap.get(cooldownKey) || 0;
      if (Date.now() - lastRun < REMINDER_DISPATCH_COOLDOWN_MS) {
        return NextResponse.json({ success: true, skipped: true, reason: 'Cooldown aktif (15 menit).' });
      }
    }

    // Fetch active push subscriptions early when dispatching live pushes; skip heavy evaluation if 0 subscribers
    let subQuery = supabase.from('push_subscriptions').select('id, endpoint, p256dh, auth, user_id, user_nama, sekolah_id');
    if (sekolahParam) {
      subQuery = subQuery.eq('sekolah_id', sekolahParam);
    }
    const { data: subscriptions } = dryRun ? { data: [] } : await subQuery;
    const subList = subscriptions || [];

    if (!dryRun && subList.length === 0) {
      lastReminderDispatchMap.set(sekolahParam || 'all', Date.now());
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: 'Tidak ada perangkat terdaftar pada push_subscriptions.',
        summary: { totalMissingTasks: 0, presensiReminders: 0, jurnalReminders: 0, piketReminders: 0, pushesSent: 0, pushErrors: 0 },
        reminders: []
      });
    }

    const result = await checkMissingTasks(dateParam, dayParam, sekolahParam);
    const { reminders, todayStr, todayDay } = result;

    if (dryRun) {
      return NextResponse.json({
        success: true,
        dryRun: true,
        date: todayStr,
        day: todayDay,
        totalReminders: reminders.length,
        reminders
      });
    }

    lastReminderDispatchMap.set(sekolahParam || 'all', Date.now());

    // Dispatch Web Push Notifications
    let sentCount = 0;
    let failCount = 0;

    for (const reminder of reminders) {
      // Find matching subscriptions by user_id or user_nama
      const matchedSubs = subList.filter(s => {
        if (s.sekolah_id && s.sekolah_id !== reminder.sekolah_id) return false;
        if (s.user_id && s.user_id === reminder.guru_id) return true;
        if (s.user_nama && s.user_nama.toLowerCase().trim() === reminder.guru_nama.toLowerCase().trim()) return true;
        return false;
      });

      for (const sub of matchedSubs) {
        const pushPayload: PushNotificationPayload = {
          title: reminder.title,
          body: reminder.body,
          icon: '/favicon.ico',
          badge: '/favicon.ico',
          url: reminder.url,
          data: {
            category: reminder.category,
            guru_id: reminder.guru_id,
            timestamp: new Date().toISOString()
          }
        };

        try {
          await sendWebPush(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth
              }
            },
            pushPayload
          );
          sentCount++;
        } catch (err: any) {
          console.error(`[send-reminders] Push failed for ${reminder.guru_nama}:`, err.message);
          failCount++;
        }
      }
    }

    return NextResponse.json({
      success: true,
      date: todayStr,
      day: todayDay,
      summary: {
        totalMissingTasks: reminders.length,
        presensiReminders: reminders.filter(r => r.category === 'presensi').length,
        jurnalReminders: reminders.filter(r => r.category === 'jurnal').length,
        piketReminders: reminders.filter(r => r.category === 'piket').length,
        pushesSent: sentCount,
        pushErrors: failCount
      },
      reminders
    });
  } catch (err: any) {
    console.error('[API /api/push/send-reminders] Exception:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
  const authHeader = req.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== 'Bearer ' + process.env.CRON_SECRET) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

    const body = await req.json().catch(() => ({}));
    const { date, day, sekolah_id, dry_run } = body;

    if (!dry_run && !date && !day) {
      const win = isWithinActiveReminderWindow();
      if (!win.active) {
        return NextResponse.json({ success: true, skipped: true, reason: win.reason });
      }
      const cooldownKey = sekolah_id || 'all';
      const lastRun = lastReminderDispatchMap.get(cooldownKey) || 0;
      if (Date.now() - lastRun < REMINDER_DISPATCH_COOLDOWN_MS) {
        return NextResponse.json({ success: true, skipped: true, reason: 'Cooldown aktif (15 menit).' });
      }
    }

    let subQuery = supabase.from('push_subscriptions').select('id, endpoint, p256dh, auth, user_id, user_nama, sekolah_id');
    if (sekolah_id) {
      subQuery = subQuery.eq('sekolah_id', sekolah_id);
    }
    const { data: subscriptions } = dry_run ? { data: [] } : await subQuery;
    const subList = subscriptions || [];

    if (!dry_run && subList.length === 0) {
      lastReminderDispatchMap.set(sekolah_id || 'all', Date.now());
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: 'Tidak ada perangkat terdaftar pada push_subscriptions.',
        summary: { totalMissingTasks: 0, presensiReminders: 0, jurnalReminders: 0, piketReminders: 0, pushesSent: 0, pushErrors: 0 },
        reminders: []
      });
    }

    const result = await checkMissingTasks(date, day, sekolah_id);
    const { reminders, todayStr, todayDay } = result;

    if (dry_run) {
      return NextResponse.json({
        success: true,
        dryRun: true,
        date: todayStr,
        day: todayDay,
        totalReminders: reminders.length,
        reminders
      });
    }

    lastReminderDispatchMap.set(sekolah_id || 'all', Date.now());

    // Dispatch Web Push Notifications
    let sentCount = 0;
    let failCount = 0;

    for (const reminder of reminders) {
      const matchedSubs = subList.filter(s => {
        if (s.sekolah_id && s.sekolah_id !== reminder.sekolah_id) return false;
        if (s.user_id && s.user_id === reminder.guru_id) return true;
        if (s.user_nama && s.user_nama.toLowerCase().trim() === reminder.guru_nama.toLowerCase().trim()) return true;
        return false;
      });

      for (const sub of matchedSubs) {
        const pushPayload: PushNotificationPayload = {
          title: reminder.title,
          body: reminder.body,
          icon: '/favicon.ico',
          badge: '/favicon.ico',
          url: reminder.url,
          data: {
            category: reminder.category,
            guru_id: reminder.guru_id,
            timestamp: new Date().toISOString()
          }
        };

        try {
          await sendWebPush(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth
              }
            },
            pushPayload
          );
          sentCount++;
        } catch (err: any) {
          console.error(`[send-reminders] Push failed for ${reminder.guru_nama}:`, err.message);
          failCount++;
        }
      }
    }

    return NextResponse.json({
      success: true,
      date: todayStr,
      day: todayDay,
      summary: {
        totalMissingTasks: reminders.length,
        presensiReminders: reminders.filter(r => r.category === 'presensi').length,
        jurnalReminders: reminders.filter(r => r.category === 'jurnal').length,
        piketReminders: reminders.filter(r => r.category === 'piket').length,
        pushesSent: sentCount,
        pushErrors: failCount
      },
      reminders
    });
  } catch (err: any) {
    console.error('[API /api/push/send-reminders] Exception:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

