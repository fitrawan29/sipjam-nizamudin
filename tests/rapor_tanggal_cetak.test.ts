import assert from 'assert';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrintSignature, formatIndonesianPrintDate } from '../src/components/PrintHeader';
import { buildRaporDocxBuffer, buildRaporXlsxBuffer } from '../src/utils/raporExport';

async function run() {
  let passed = 0;
  const test = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed++;
    console.log(`✅ ${name}`);
  };

  await test('TC-01: formatIndonesianPrintDate converts ISO YYYY-MM-DD deterministically without timezone drift', () => {
    assert.strictEqual(formatIndonesianPrintDate('2026-12-20'), '20 Desember 2026');
    assert.strictEqual(formatIndonesianPrintDate('2026-01-05'), '5 Januari 2026');
    assert.strictEqual(formatIndonesianPrintDate('2025-06-30'), '30 Juni 2025');
    assert.strictEqual(formatIndonesianPrintDate('20 Desember 2026'), '20 Desember 2026');
    assert.strictEqual(formatIndonesianPrintDate(''), '');
    assert.strictEqual(formatIndonesianPrintDate(null), '');
  });

  await test('TC-02: PrintSignature renders customDate when provided', () => {
    const html = renderToStaticMarkup(
      React.createElement(PrintSignature, {
        leftTitle: 'Mengetahui,',
        leftSubtitle: 'Orang Tua / Wali Murid',
        rightTitle: 'Wali Kelas XI-A',
        rightName: 'Ibu Sari',
        customDate: '2026-12-20',
      })
    );
    assert.ok(html.includes('20 Desember 2026'), `Expected custom date in signature markup, got: ${html}`);
    assert.ok(html.includes('Wali Kelas XI-A'));
  });

  await test('TC-03: DOCX and XLSX exports include custom tanggalCetak and kotaKabupaten', async () => {
    const payload = {
      schoolName: 'SMA Negeri 1 Contoh',
      namaSiswa: 'Budi Santoso',
      nisn: '0088776655',
      kelas: 'XI-A',
      fase: 'F',
      semester: 'Ganjil',
      tahunAjaran: '2026/2027',
      scores: [{ namaMapel: 'Matematika', nilaiAkhir: 88, deskripsiCapaian: 'Baik.' }],
      kokurikuler: 'Aktif.',
      ekstrakurikuler: [],
      attendance: { sakit: 0, izin: 0, alpa: 0 },
      catatanWali: 'Pertahankan prestasi.',
      waliNama: 'Ibu Sari',
      kepalaSekolahNama: 'Drs. Ahmad',
      tanggalCetak: '20 Desember 2026',
      kotaKabupaten: 'Kab. Boltim',
    };

    const xlsxBytes = await buildRaporXlsxBuffer(payload);
    const xlsxZip = await JSZip.loadAsync(xlsxBytes);
    const sheetXml = await xlsxZip.file('xl/worksheets/sheet1.xml')!.async('string');
    assert.ok(sheetXml.includes('Kab. Boltim, 20 Desember 2026'), 'XLSX should include formatted titimangsa');

    const docxBytes = await buildRaporDocxBuffer(payload);
    const docxZip = await JSZip.loadAsync(docxBytes);
    const docXml = await docxZip.file('word/document.xml')!.async('string');
    assert.ok(docXml.includes('Kab. Boltim, 20 Desember 2026'), 'DOCX should include formatted titimangsa');
  });

  await test('TC-04: RaporView wires RBAC (Wali Kelas, Kepala Sekolah, Admin), persistence, and PrintSignature customDate', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src/components/RaporView.tsx'), 'utf8');
    assert.ok(src.includes('canEditTanggalCetak'), 'Missing canEditTanggalCetak RBAC guard');
    assert.ok(src.includes('!isTataUsaha && (isAdmin || isSuperadmin || isKepalaSekolah || isWaliKelasUser)'), 'RBAC guard must allow Admin, Kepala Sekolah, Wali Kelas and block Tata Usaha');
    assert.ok(src.includes('sipjam_rapor_tanggal_cetak_${selectedSemester}_${selectedTahunAjaran}'), 'Missing persistence key');
    assert.ok(src.includes('id="rapor-tanggal-cetak-input"'), 'Missing date input element');
    assert.ok(src.includes('customDate={tanggalCetakRapor}'), 'Missing customDate prop on PrintSignature');
  });

  console.log(`\n🎉 All ${passed} Tanggal Cetak Rapor verification tests passed.`);
}

run().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
