import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fetchJadwalIntervensiWali } from '../src/lib/presensiIntervensi';

const root = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

async function run() {
  // 1. Verify fetchJadwalIntervensiWali separates batasPagiPiket (Admin config) from batasPagi (Wali Kelas floor 12:00)
  //    and respects school-wide Sistem Blok override_jam_pulang_mulai
  const mockSupabase = {
    from(table: string) {
      if (table === 'pengaturan') {
        const rows = [
          { key: 'jam_batas_intervensi_siswa', value: '08:00' },
          { key: 'jam_pulang_mulai', value: '14:00' },
          { key: 'jam_pulang_jumat', value: '11:30' },
          { key: 'jam_pulang_akhir', value: '22:00' },
        ];
        const chain: any = {
          select: () => chain,
          in: () => chain,
          eq: () => chain,
          then: (resolve: any) => resolve({ data: rows }),
        };
        return chain;
      }
      if (table === 'sistem_blok') {
        const blokRows = [
          {
            id: 'blok-1',
            tipe_target: 'sekolah',
            override_jam_pulang_mulai: '10:30',
            deskripsi: '',
          },
        ];
        const chain: any = {
          select: () => chain,
          lte: () => chain,
          gte: () => chain,
          eq: () => chain,
          then: (resolve: any) => resolve({ data: blokRows }),
        };
        return chain;
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  };

  const jadwal = await fetchJadwalIntervensiWali(mockSupabase, 'school-1');
  assert.equal(jadwal.batasPagiPiket, '08:00', 'Piket morning cutoff must follow Admin jam_batas_intervensi_siswa (08:00)');
  assert.equal(jadwal.batasPagi, '12:00', 'Wali Kelas morning cutoff must keep 12:00 minimum floor');
  assert.equal(jadwal.jamPulangMulai, '10:30', 'Sistem Blok override_jam_pulang_mulai must apply to Piket/Wali pulang window');
  assert.equal(jadwal.jamPulangPiketAkhir, '11:30', 'Pulang window must end 60 minutes after effective pulang start');

  // 2. Verify GuruPresensi does NOT block late check-in at jam_datang_akhir and uses getCachedPengaturan
  const guruPresensiSrc = readSrc('src/components/GuruPresensi.tsx');
  assert.ok(
    !guruPresensiSrc.includes('Presensi datang sudah ditutup jam'),
    'GuruPresensi must NOT block teachers with "Presensi datang sudah ditutup" past jam_datang_akhir'
  );
  assert.ok(
    guruPresensiSrc.includes('currTotalSeconds > batasTotalSeconds'),
    'GuruPresensi must compute lateness from exact seconds past jam_datang_batas'
  );
  assert.ok(
    guruPresensiSrc.includes('getCachedPengaturan(user?.sekolah_id)'),
    'GuruPresensi must use getCachedPengaturan instead of raw pengaturan select(*)'
  );
  assert.ok(
    !guruPresensiSrc.includes("from('pengaturan').select('*')"),
    'GuruPresensi must not run uncached pengaturan.select("*")'
  );

  // 3. Verify PiketView does NOT overwrite batasIntervensi with Wali Kelas batasPagi (12:00)
  const piketSrc = readSrc('src/components/PiketView.tsx');
  assert.ok(
    piketSrc.includes('j?.batasPagiPiket') && !piketSrc.includes('setBatasIntervensi(cfg.batasPagi)'),
    'PiketView must use batasPagiPiket and never overwrite with Wali Kelas batasPagi'
  );
  assert.ok(
    piketSrc.includes("window.addEventListener('sipjam:config_updated'"),
    'PiketView must listen to sipjam:config_updated for live sync'
  );

  // 4. Verify RekapSiswaView & AdminRekapView live sync and cache usage
  const rekapSiswaSrc = readSrc('src/components/RekapSiswaView.tsx');
  assert.ok(
    rekapSiswaSrc.includes("window.addEventListener('sipjam:config_updated'"),
    'RekapSiswaView must listen to sipjam:config_updated'
  );

  const adminRekapSrc = readSrc('src/components/AdminRekapView.tsx');
  assert.ok(
    adminRekapSrc.includes('getCachedPengaturan(user?.sekolah_id)') &&
      adminRekapSrc.includes('getCachedSistemBlokToday'),
    'AdminRekapView must use getCachedPengaturan and getCachedSistemBlokToday'
  );
  assert.ok(
    !adminRekapSrc.includes("from('pengaturan')"),
    'AdminRekapView must not bypass schoolDataCache with direct pengaturan queries'
  );

  // 5. Verify SistemBlokView broadcasts config changes
  const sistemBlokSrc = readSrc('src/components/SistemBlokView.tsx');
  assert.ok(
    sistemBlokSrc.includes("invalidateSchoolDataCache('sistem_blok')") &&
      sistemBlokSrc.includes("new CustomEvent('sipjam:config_updated'"),
    'SistemBlokView must invalidate sistem_blok cache and dispatch sipjam:config_updated'
  );

  // 6. Verify Supabase Free Tier optimizations (no O(N^2) pengumuman_dibaca storm, no duplicate pengaturan Realtime)
  const broadcastsSrc = readSrc('src/hooks/useBroadcasts.ts');
  assert.ok(
    !broadcastsSrc.includes("table: 'pengumuman_dibaca'"),
    'useBroadcasts must NOT subscribe to postgres_changes on pengumuman_dibaca'
  );
  assert.ok(
    broadcastsSrc.includes(".in('pengumuman_id', activeIds)"),
    'useBroadcasts must bound pengumuman_dibaca query to active announcement IDs'
  );

  const homeGuruSrc = readSrc('src/components/HomeViewGuru.tsx');
  assert.ok(
    !homeGuruSrc.includes("table: 'pengaturan'"),
    'HomeViewGuru must NOT register duplicate postgres_changes listener on pengaturan'
  );

  const homeTuSrc = readSrc('src/components/HomeViewTU.tsx');
  assert.ok(
    !homeTuSrc.includes("table: 'pengaturan'"),
    'HomeViewTU must NOT register duplicate postgres_changes listener on pengaturan'
  );

  console.log('ALL_CHECKS_PASSED');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
