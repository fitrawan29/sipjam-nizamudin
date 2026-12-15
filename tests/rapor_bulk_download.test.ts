import fs from 'fs';
import path from 'path';
import assert from 'assert';
import JSZip from 'jszip';
import {
  buildRaporBulkZipBuffer,
  buildSafeBulkZipFilename,
  RaporExportPayload,
  RaporBulkProgress,
} from '../src/utils/raporExport';

function makePayload(overrides: Partial<RaporExportPayload> = {}): RaporExportPayload {
  return {
    schoolName: 'SMA NIZAMUDIN',
    namaSiswa: 'Aisyah Putri',
    nisn: '0012345678',
    kelas: 'X IPA 1',
    fase: 'E',
    semester: 'Ganjil',
    tahunAjaran: '2026/2027',
    scores: [
      {
        namaMapel: 'Matematika',
        nilaiAkhir: 89,
        deskripsiCapaian: 'Sangat baik dalam pemecahan masalah aljabar.'
      }
    ],
    kokurikuler: 'Aktif dalam projek penguatan profil pelajar Pancasila.',
    ekstrakurikuler: [
      { kegiatan: 'Pramuka', predikat: 'Sangat Baik', keterangan: 'Disiplin dan aktif.' }
    ],
    attendance: { sakit: 1, izin: 0, alpa: 0 },
    catatanWali: 'Pertahankan semangat belajar.',
    waliNama: 'Ibu Sari, S.Pd',
    waliNip: '198501012010012001',
    kepalaSekolahLabel: 'Kepala Sekolah',
    kepalaSekolahNama: 'Drs. Ahmad',
    kepalaSekolahNip: '197001011998021001',
    ...overrides
  };
}

async function main() {
  // 1. Safe ZIP filename formatting
  const docxZipName = buildSafeBulkZipFilename(
    { kelas: 'X / IPA 1', semester: 'Ganjil', tahunAjaran: '2026/2027' },
    'docx'
  );
  assert.strictEqual(docxZipName, 'E-Rapor_Kelas_X___IPA_1_Semester_Ganjil_TA_2026-2027_DOCX.zip');

  const xlsxZipName = buildSafeBulkZipFilename(
    { kelas: 'XI IPS 2', semester: 'Genap', tahunAjaran: '2026/2027' },
    'xlsx'
  );
  assert.strictEqual(xlsxZipName, 'E-Rapor_Kelas_XI_IPS_2_Semester_Genap_TA_2026-2027_XLSX.zip');

  // 2. Empty payload guard
  let emptyThrew = false;
  try {
    await buildRaporBulkZipBuffer([], 'docx');
  } catch {
    emptyThrew = true;
  }
  assert.ok(emptyThrew, 'buildRaporBulkZipBuffer must throw when payloads array is empty');

  // 3. Bulk .docx ZIP with multiple students including duplicate name+NISN collision handling
  const payloads: RaporExportPayload[] = [
    makePayload({ namaSiswa: 'Aisyah & Budi', nisn: '0011111111', catatanWali: 'Catatan siswa 1.' }),
    makePayload({ namaSiswa: 'Budi Santoso', nisn: '0022222222', catatanWali: 'Catatan siswa 2.' }),
    makePayload({ namaSiswa: 'Budi Santoso', nisn: '0022222222', catatanWali: 'Catatan siswa 3.' }),
  ];

  const progressLog: RaporBulkProgress[] = [];
  const docxArchiveBytes = await buildRaporBulkZipBuffer(payloads, 'docx', p => progressLog.push(p));
  assert.ok(docxArchiveBytes instanceof Uint8Array && docxArchiveBytes.length > 0, 'DOCX ZIP must be non-empty');
  assert.strictEqual(progressLog.length, 3, 'onProgress must fire once per student');
  assert.deepStrictEqual(
    progressLog.map(p => [p.completed, p.total]),
    [[1, 3], [2, 3], [3, 3]],
    'onProgress must report sequential completion'
  );

  const outerDocxZip = await JSZip.loadAsync(docxArchiveBytes);
  const docxEntries = Object.keys(outerDocxZip.files).sort();
  assert.strictEqual(docxEntries.length, 3, 'Outer DOCX ZIP must contain 3 distinct files');
  assert.ok(docxEntries.every(name => name.endsWith('.docx')), 'All entries must be .docx files');
  assert.ok(docxEntries[0].startsWith('01_'), 'Entries must be zero-padded numbered');

  const firstDocxBytes = await outerDocxZip.file(docxEntries[0])!.async('uint8array');
  const firstDocxZip = await JSZip.loadAsync(firstDocxBytes);
  const firstDocXml = await firstDocxZip.file('word/document.xml')!.async('string');
  assert.ok(firstDocXml.includes('Aisyah &amp; Budi'), 'Nested DOCX must preserve XML-escaped student name');
  assert.ok(firstDocXml.includes('Catatan siswa 1.'), 'Nested DOCX must include student note');

  // 4. Bulk .xlsx ZIP validation
  const xlsxArchiveBytes = await buildRaporBulkZipBuffer(payloads.slice(0, 2), 'xlsx');
  const outerXlsxZip = await JSZip.loadAsync(xlsxArchiveBytes);
  const xlsxEntries = Object.keys(outerXlsxZip.files).sort();
  assert.strictEqual(xlsxEntries.length, 2, 'Outer XLSX ZIP must contain 2 distinct files');
  assert.ok(xlsxEntries.every(name => name.endsWith('.xlsx')), 'All entries must be .xlsx files');

  const secondXlsxBytes = await outerXlsxZip.file(xlsxEntries[1])!.async('uint8array');
  const secondXlsxZip = await JSZip.loadAsync(secondXlsxBytes);
  const secondSheetXml = await secondXlsxZip.file('xl/worksheets/sheet1.xml')!.async('string');
  assert.ok(secondSheetXml.includes('Budi Santoso'), 'Nested XLSX must contain second student name');
  assert.ok(secondSheetXml.includes('Catatan siswa 2.'), 'Nested XLSX must contain second student note');

  // 5. Verify RaporView.tsx UI integration for bulk download, checkbox selection, and bulk print
  const raporPath = path.join(process.cwd(), 'src', 'components', 'RaporView.tsx');
  const raporSource = fs.readFileSync(raporPath, 'utf-8');
  assert.ok(raporSource.includes("handleBulkDownloadRapor('xlsx')"), 'RaporView must wire bulk .zip (.xlsx) button');
  assert.ok(raporSource.includes("handleBulkDownloadRapor('docx')"), 'RaporView must wire bulk .zip (.docx) button');
  assert.ok(raporSource.includes('handleBulkPrintRapor'), 'RaporView must wire bulk print (PDF) button');
  assert.ok(raporSource.includes('data-testid="rapor-bulk-action-bar"'), 'RaporView must render bulk action bar');
  assert.ok(raporSource.includes('data-testid="rapor-bulk-print-container"'), 'RaporView must render bulk print container');
  assert.ok(raporSource.includes('toggleSelectAllFiltered'), 'RaporView must support select-all checkbox');
  assert.ok(raporSource.includes('toggleBulkStudent'), 'RaporView must support per-student checkbox');

  console.log('PASS: rapor_bulk_download');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
