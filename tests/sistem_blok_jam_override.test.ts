import {
  encodeBlokMetadata,
  parseBlokItem,
  evaluateScheduleBlock,
  resolveActiveBlockForContext,
  resolveEffectiveJamPresensi,
  type JamPresensiConfig,
} from '../src/lib/workflow';
import type { SistemBlok } from '../src/types/database';

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string, detail?: string) {
  if (condition) {
    console.log(`PASS: ${label}`);
    passed++;
  } else {
    console.error(`FAIL: ${label}${detail ? ` -> ${detail}` : ''}`);
    failed++;
  }
}

const baseJam: JamPresensiConfig = {
  datangMulai: '06:45',
  datangBatas: '07:15',
  datangAkhir: '08:00',
  pulangMulai: '11:00',
  pulangJumat: '11:00',
  pulangAkhir: '22:00',
  effectivePulangMulai: '11:00',
};

const sampleTeacher = {
  id: 'guru-1',
  user_id: 'user-1',
  nama: 'Budi Santoso',
  nama_guru: 'Budi Santoso',
  nip: '19800101',
};

const sampleSchedule = {
  kelas: 'XI IPA 1',
  nama_guru: 'Budi Santoso',
  jam_mulai: '08:00',
  jam_selesai: '09:30',
};

function makeBlok(overrides: Partial<SistemBlok>): SistemBlok {
  return {
    id: 'blok-1',
    nama_kegiatan: 'Kegiatan Khusus',
    tanggal_mulai: '2026-12-01',
    tanggal_selesai: '2026-12-01',
    deskripsi: null,
    sekolah_id: 'sek-1',
    tipe_target: 'sekolah',
    target_angkatan: null,
    target_kelas: null,
    target_guru_id: null,
    target_guru_nama: null,
    target_guru_nip: null,
    is_full_day: true,
    jam_mulai: null,
    jam_selesai: null,
    mode_blok: 'blok_kbm',
    override_jam_datang_mulai: null,
    override_jam_datang_batas: null,
    override_jam_datang_akhir: null,
    override_jam_pulang_mulai: null,
    override_jam_pulang_akhir: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

// 1. Metadata encode/parse roundtrip
const encoded = encodeBlokMetadata({
  tipe_target: 'sekolah',
  mode_blok: 'penyesuaian_jam',
  override_jam_datang_batas: '07:45',
  override_jam_pulang_mulai: '09:30',
  deskripsi: 'Pulang cepat karena rapat guru',
});
const parsed = parseBlokItem({
  id: 'blok-meta',
  nama_kegiatan: 'Rapat Guru',
  tanggal_mulai: '2026-12-01',
  tanggal_selesai: '2026-12-01',
  deskripsi: encoded,
});
assert(parsed.mode_blok === 'penyesuaian_jam', 'parseBlokItem extracts mode_blok');
assert(parsed.override_jam_datang_batas === '07:45', 'parseBlokItem extracts override_jam_datang_batas');
assert(parsed.override_jam_pulang_mulai === '09:30', 'parseBlokItem extracts override_jam_pulang_mulai');
assert(parsed.deskripsi === 'Pulang cepat karena rapat guru', 'parseBlokItem strips [BLOK_META:...] cleanly');

// 2. evaluateScheduleBlock & resolveActiveBlockForContext respect mode_blok
const adjustOnlyRule = makeBlok({
  id: 'adj-1',
  mode_blok: 'penyesuaian_jam',
  override_jam_pulang_mulai: '09:30',
});
const evalAdjust = evaluateScheduleBlock(sampleSchedule, sampleTeacher, [adjustOnlyRule]);
assert(evalAdjust.isBlocked === false, 'penyesuaian_jam does NOT block KBM schedule');
assert(
  resolveActiveBlockForContext([adjustOnlyRule], sampleTeacher.id, {
    namaGuru: sampleTeacher.nama,
    schedules: [sampleSchedule],
  }) === null,
  'resolveActiveBlockForContext ignores penyesuaian_jam-only rule'
);

const bothRule = makeBlok({
  id: 'both-1',
  mode_blok: 'keduanya',
  override_jam_pulang_mulai: '10:00',
});
const evalBoth = evaluateScheduleBlock(sampleSchedule, sampleTeacher, [bothRule]);
assert(evalBoth.isBlocked === true, 'keduanya blocks KBM schedule');

// 3. resolveEffectiveJamPresensi partial override & fallback
const { jamPresensi: partialJam, appliedRule: partialRule } = resolveEffectiveJamPresensi(
  baseJam,
  [adjustOnlyRule],
  sampleTeacher,
  [sampleSchedule],
  true
);
assert(partialRule?.id === 'adj-1', 'resolveEffectiveJamPresensi selects matching rule');
assert(partialJam.pulangMulai === '09:30', 'override_jam_pulang_mulai overrides pulangMulai');
assert(partialJam.effectivePulangMulai === '09:30', 'override_jam_pulang_mulai updates effectivePulangMulai even on Jumat');
assert(partialJam.datangMulai === '06:45', 'unset datangMulai keeps school default');
assert(partialJam.pulangAkhir === '22:00', 'unset pulangAkhir keeps school default');

// 4. Priority: guru > kelas > angkatan > sekolah
const schoolRule = makeBlok({
  id: 'sch-1',
  tipe_target: 'sekolah',
  mode_blok: 'penyesuaian_jam',
  override_jam_pulang_mulai: '10:00',
});
const classRule = makeBlok({
  id: 'cls-1',
  tipe_target: 'kelas',
  target_kelas: 'XI IPA 1',
  mode_blok: 'penyesuaian_jam',
  override_jam_pulang_mulai: '09:00',
});
const guruRule = makeBlok({
  id: 'gru-1',
  tipe_target: 'guru',
  target_guru_id: 'guru-1',
  target_guru_nama: 'Budi Santoso',
  mode_blok: 'keduanya',
  override_jam_pulang_mulai: '08:30',
});

const prioClass = resolveEffectiveJamPresensi(baseJam, [schoolRule, classRule], sampleTeacher, [sampleSchedule]);
assert(prioClass.jamPresensi.pulangMulai === '09:00', 'kelas priority overrides sekolah');

const prioGuru = resolveEffectiveJamPresensi(baseJam, [schoolRule, classRule, guruRule], sampleTeacher, [sampleSchedule]);
assert(prioGuru.jamPresensi.pulangMulai === '08:30', 'guru priority overrides kelas & sekolah');

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
