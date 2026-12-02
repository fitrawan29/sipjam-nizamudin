import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { evaluateReminderConditions } from '../src/components/TeacherReminderManager';
import type { GuruDailyState } from '../src/lib/workflow';

function makeBaseDailyState(overrides: Partial<GuruDailyState> = {}): GuruDailyState {
  return {
    isLibur: false,
    keteranganLibur: null,
    isBlok: false,
    hasBlockedSchedule: false,
    blokInfo: null,
    activeBloks: [],
    jamOverrideInfo: null,
    aturanKehadiran: 'Semua_Hari_Kerja',
    isNonTeachingDay: false,
    isTeacherExempt: false,
    isBk: false,
    isPiket: false,
    isDinasLuar: false,
    isIzinSakit: false,
    activeLeaveRecord: null,
    isAlpa: false,
    isPulangCepat: false,
    lastAutoCheckout: null,
    presensiDatang: null,
    presensiDatangDitolak: null,
    presensiPulang: null,
    presensiPulangDitolak: null,
    jadwalKBM: [{ id: '1', kelas: 'X-1', jam_mulai: '07:15', jam_selesai: '08:00' }],
    jurnalKBM: [],
    jurnalKegiatan: null,
    jurnalBK: [],
    jurnalDitolak: [],
    laporanPiket: null,
    laporanPiketDitolak: null,
    canPresensiPulang: false,
    lockedReason: null,
    jamPresensi: {
      datangMulai: '06:45',
      datangBatas: '07:15',
      datangAkhir: '08:00',
      pulangMulai: '11:00',
      pulangJumat: '11:00',
      pulangAkhir: '22:00',
      effectivePulangMulai: '11:00',
    },
    ...overrides,
  };
}

async function runTests() {
  console.log('====================================================');
  console.log('TEST: PENGATURAN JAM PRESENSI SYNC & VALIDATION');
  console.log('====================================================');

  // 1. evaluateReminderConditions prioritizes dailyState.jamPresensi (Sistem Blok override)
  // At 08:30 WITA (00:30 UTC), regular datangAkhir 08:00 has passed, but Sistem Blok extends it to 09:00
  const date0830Wita = new Date('2026-12-02T00:30:00Z');
  const stateWithOverride = makeBaseDailyState({
    jamPresensi: {
      datangMulai: '07:30',
      datangBatas: '08:15',
      datangAkhir: '09:00',
      pulangMulai: '10:00',
      pulangJumat: '10:00',
      pulangAkhir: '15:00',
      effectivePulangMulai: '10:00',
    },
  });
  const regularConfig = {
    jam_datang_mulai: '06:45',
    jam_datang_batas: '07:15',
    jam_datang_akhir: '08:00',
    jam_pulang_mulai: '11:00',
    jam_pulang_jumat: '11:00',
    jam_pulang_akhir: '22:00',
  };

  const remindersDatang = evaluateReminderConditions(stateWithOverride, regularConfig, date0830Wita);
  const datangItem = remindersDatang.find((r) => r.id === 'presensi_datang');
  assert.ok(datangItem, 'Should trigger presensi_datang reminder using overridden datangAkhir (09:00)');
  assert.ok(
    datangItem.message.includes('08:15 WITA'),
    `Reminder message should mention overridden datangBatas 08:15, got: ${datangItem.message}`
  );
  assert.strictEqual(datangItem.urgency, 'warning', 'At 08:30 > 08:15, urgency should be warning');
  console.log('PASS: evaluateReminderConditions uses dailyState.jamPresensi override for datang');

  // 2. Pulang reminder uses overridden effectivePulangMulai (10:00) instead of regular config (11:00)
  const date1015Wita = new Date('2026-12-02T02:15:00Z');
  const stateCheckedIn = makeBaseDailyState({
    presensiDatang: { id: 'p1', status_verifikasi: 'Disetujui' },
    jamPresensi: {
      datangMulai: '07:30',
      datangBatas: '08:15',
      datangAkhir: '09:00',
      pulangMulai: '10:00',
      pulangJumat: '10:00',
      pulangAkhir: '15:00',
      effectivePulangMulai: '10:00',
    },
  });
  const remindersPulang = evaluateReminderConditions(stateCheckedIn, regularConfig, date1015Wita);
  const pulangItem = remindersPulang.find((r) => r.id === 'presensi_pulang');
  assert.ok(pulangItem, 'Should trigger presensi_pulang reminder at 10:15 when override is 10:00');
  assert.ok(
    pulangItem.message.includes('10:00 WITA'),
    `Pulang reminder should mention overridden 10:00 WITA, got: ${pulangItem.message}`
  );
  console.log('PASS: evaluateReminderConditions uses dailyState.jamPresensi override for pulang');

  // 3. Static checks for AdminConfigView validation, HomeViewTU override, GuruPresensi sync & h23
  const adminCfgSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/AdminConfigView.tsx'), 'utf8');
  assert.ok(
    adminCfgSrc.includes('datangMulaiMin > datangBatasMin || datangBatasMin > datangAkhirMin'),
    'AdminConfigView must validate datang time order'
  );
  assert.ok(
    adminCfgSrc.includes('pulangMulaiMin > pulangAkhirMin || pulangJumatMin > pulangAkhirMin'),
    'AdminConfigView must validate pulang time order'
  );
  console.log('PASS: AdminConfigView validates jam presensi chronological order');

  const homeTuSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/HomeViewTU.tsx'), 'utf8');
  assert.ok(
    homeTuSrc.includes('getActiveSistemBloks') && homeTuSrc.includes('resolveEffectiveJamPresensi'),
    'HomeViewTU must apply Sistem Blok jam overrides via resolveEffectiveJamPresensi'
  );
  console.log('PASS: HomeViewTU applies Sistem Blok jam overrides');

  const guruPresensiSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/GuruPresensi.tsx'), 'utf8');
  assert.ok(
    guruPresensiSrc.includes("window.addEventListener('sipjam:config_updated', syncJamPresensi)"),
    'GuruPresensi must listen to sipjam:config_updated'
  );
  assert.ok(
    guruPresensiSrc.includes("hourCycle: 'h23'") && guruPresensiSrc.includes('% 24'),
    'GuruPresensi must use hourCycle h23 and % 24 guard'
  );
  console.log('PASS: GuruPresensi listens to config_updated and guards midnight hour 24');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
