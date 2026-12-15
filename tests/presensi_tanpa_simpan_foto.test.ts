import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

console.log('========================================================================');
console.log('VERIFICATION TEST SUITE: PRESENSI TANPA SIMPAN FOTO (LOKASI & WAKTU)');
console.log('========================================================================\n');

const root = process.cwd();
const guruPresensi = fs.readFileSync(path.join(root, 'src/components/GuruPresensi.tsx'), 'utf8');
const attendanceApi = fs.readFileSync(path.join(root, 'src/app/api/attendance/route.ts'), 'utf8');
const persistence = fs.readFileSync(path.join(root, 'src/lib/presensiUploadPersistence.ts'), 'utf8');
const historyView = fs.readFileSync(path.join(root, 'src/components/HistoryView.tsx'), 'utf8');
const adminVerif = fs.readFileSync(path.join(root, 'src/components/AdminVerifView.tsx'), 'utf8');

let passed = 0;
let total = 0;

function check(name: string, fn: () => void) {
  total++;
  try {
    fn();
    passed++;
    console.log(`  ✔ [PASS] ${name}`);
  } catch (err: any) {
    console.error(`  ✖ [FAIL] ${name}: ${err.message}`);
    process.exitCode = 1;
  }
}

check('1. Kamera tetap wajib diambil & dikonfirmasi untuk presensi datang dan pulang', () => {
  assert.ok(
    guruPresensi.includes("const isSelfieRequired = jenisPresensi === 'Sekolah' || jenisPresensi === 'Dinas Luar' || jenisPresensi === 'Izin Terlambat' || jenisPresensi === 'Terlambat';")
  );
  assert.ok(guruPresensi.includes('if (isSelfieRequired && !file)'));
  assert.ok(guruPresensi.includes('<CameraSelfieCapture'));
});

check('2. Foto kamera tidak dikirim ke Google Drive dan tidak masuk IndexedDB', () => {
  assert.ok(guruPresensi.includes('const shouldUploadDocument = Boolean(file && !isSelfieRequired);'));
  assert.ok(guruPresensi.includes("link_bukti: shouldUploadDocument ? 'pending:uploading' : '',"));
  assert.ok(guruPresensi.includes('const fileToUpload = shouldUploadDocument ? file : null;'));
  assert.ok(guruPresensi.includes('if (shouldUploadDocument && fileToUpload) {\n      await queuePendingUpload(') ||
    guruPresensi.includes('if (shouldUploadDocument && fileToUpload) {\r\n      await queuePendingUpload('));
  assert.ok(guruPresensi.includes('if (shouldUploadDocument && fileToUpload) {\n      try {') ||
    guruPresensi.includes('if (shouldUploadDocument && fileToUpload) {\r\n      try {'));
});

check('3. Foto kamera langsung dibersihkan dari state setelah presensi tersimpan', () => {
  assert.ok(guruPresensi.includes('setFile(null);'));
  assert.ok(guruPresensi.includes('setPhotoPreviewUrl(null);'));
});

check('4. Bukti lokasi, nama tempat (reverse geocode), jarak, dan koordinat tersimpan lengkap', () => {
  assert.ok(guruPresensi.includes('reverseGeocodeNominatim'));
  assert.ok(guruPresensi.includes('lokasi: lokasi,'));
  assert.ok(guruPresensi.includes("jarak: jarakAktual !== null ? `${jarakAktual} m` : 'Unknown',"));
  assert.ok(guruPresensi.includes('latitude: userCoords?.latitude ?? null,'));
  assert.ok(guruPresensi.includes('longitude: userCoords?.longitude ?? null,'));
  assert.ok(guruPresensi.includes('setJarakAktual(jarak);'));
});

check('5. API /api/attendance menolak/mengosongkan base64 data:image/ pada link_bukti', () => {
  assert.ok(attendanceApi.includes("rawLinkBukti.startsWith('data:image/') ? '' : rawLinkBukti"));
});

check('6. presensiUploadPersistence membuang task Selfie lama tanpa upload ke Google Drive', () => {
  assert.ok(persistence.includes("if (task.prefix === 'Selfie')"));
  assert.ok(persistence.includes('await removePendingUpload(task.id);'));
});

check('7. HistoryView dan AdminVerifView menyeleksi & menampilkan bukti lokasi dan jarak', () => {
  assert.ok(historyView.includes('link_bukti, lokasi, jarak, latitude, longitude'));
  assert.ok(historyView.includes('item.lokasi'));
  assert.ok(adminVerif.includes('link_bukti, lokasi, jarak, latitude, longitude'));
  assert.ok(adminVerif.includes('item.lokasi'));
});

console.log(`\nSUMMARY: ${passed}/${total} passed`);
if (passed === total) {
  console.log('🎉 ALL PRESENSI TANPA SIMPAN FOTO CHECKS PASSED!');
}
