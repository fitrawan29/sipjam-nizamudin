import assert from 'node:assert/strict';
import { generateKurikulumMerdekaDeskripsi } from '../src/components/GradebookView';
import { finalizeRaporSubjectScores } from '../src/lib/raporKelas10Aggregator';
import { buildRaporDocxBuffer, buildRaporXlsxBuffer } from '../src/utils/raporExport';

function countSentences(text: string): number {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean).length;
}

let passed = 0;
function test(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve(fn()).then(() => {
    passed++;
    console.log(`✅ ${name}`);
  });
}

async function run() {
  await test('CP-01: Semua nilai tinggi (>= 85) menghasilkan tepat 3 kalimat terarah dan menyebut kekuatan serta konsistensi', () => {
    const res = generateKurikulumMerdekaDeskripsi('Nadia', [
      { kode: 'TP 1', deskripsi: 'menganalisis teks eksposisi.', score: 94 },
      { kode: 'TP 2', deskripsi: 'menyusun gagasan argumentatif,', score: 87 },
    ]);
    assert.equal(countSentences(res.deskripsiCapaian), 3);
    assert.ok(res.deskripsiCapaian.includes('menganalisis teks eksposisi.'));
    assert.ok(res.deskripsiCapaian.includes('menyusun gagasan argumentatif, juga telah dikuasai'));
    assert.ok(!res.deskripsiCapaian.includes('..'));
    assert.ok(!res.deskripsiCapaian.includes('.,'));
    assert.ok(!res.deskripsiCapaian.includes(',,'));
  });

  await test('CP-02: Nilai beragam (mixed) menghasilkan tepat 3 kalimat (kekuatan, fokus peningkatan, saran orang tua)', () => {
    const res = generateKurikulumMerdekaDeskripsi('Raka', [
      { kode: 'TP 1', deskripsi: 'menyelesaikan persamaan linear dua variabel.', score: 82 },
      { kode: 'TP 2', deskripsi: 'menafsirkan grafik fungsi kuadrat;', score: 66 },
    ]);
    assert.equal(countSentences(res.deskripsiCapaian), 3);
    assert.ok(res.deskripsiCapaian.includes('penguasaan yang baik dalam menyelesaikan persamaan linear dua variabel.'));
    assert.ok(res.deskripsiCapaian.includes('memerlukan bimbingan dan peningkatan lebih lanjut dalam menafsirkan grafik fungsi kuadrat'));
    assert.ok(res.deskripsiCapaian.includes('pendampingan belajar di rumah'));
    assert.ok(!res.deskripsiCapaian.includes('..'));
    assert.ok(!res.deskripsiCapaian.includes('; '));
  });

  await test('CP-03: 1 TP tunggal (skor 70-84.9) menghasilkan 3 kalimat dengan predikat naratif akurat (tidak keliru sangat baik)', () => {
    const resBaik = generateKurikulumMerdekaDeskripsi('Sari', [
      { kode: 'TP 1', deskripsi: 'memahami struktur jaringan tumbuhan.', score: 80 },
    ]);
    assert.equal(countSentences(resBaik.deskripsiCapaian), 3);
    assert.ok(resBaik.deskripsiCapaian.includes('Menunjukkan penguasaan yang baik dalam capaian pembelajaran memahami struktur jaringan tumbuhan.'));
    assert.ok(!resBaik.deskripsiCapaian.includes('sangat baik'));

    const resCukup = generateKurikulumMerdekaDeskripsi('Bima', [
      { kode: 'TP 1', deskripsi: 'menjelaskan sistem peredaran darah', score: 72 },
    ]);
    assert.equal(countSentences(resCukup.deskripsiCapaian), 3);
    assert.ok(resCukup.deskripsiCapaian.includes('Menunjukkan penguasaan yang cukup baik dalam capaian pembelajaran menjelaskan sistem peredaran darah.'));
  });

  await test('CP-04: Nilai seragam (tie) menghasilkan tepat 3 kalimat tanpa kontradiksi bimbingan', () => {
    const res = generateKurikulumMerdekaDeskripsi('Dina', [
      { kode: 'TP 1', deskripsi: 'membaca peta topografi', score: 78 },
      { kode: 'TP 2', deskripsi: 'mengidentifikasi bentuk muka bumi', score: 78 },
    ]);
    assert.equal(countSentences(res.deskripsiCapaian), 3);
    assert.ok(res.deskripsiCapaian.includes('penguasaan yang baik dan merata'));
    assert.ok(!res.deskripsiCapaian.includes('memerlukan bimbingan'));
  });

  await test('CP-05: Semua nilai rendah (< 70) menghasilkan tepat 3 kalimat pendampingan tanpa kontradiksi penguasaan', () => {
    const res = generateKurikulumMerdekaDeskripsi('Tono', [
      { kode: 'TP 1', deskripsi: 'menghitung laju reaksi kimia.', score: 62 },
      { kode: 'TP 2', deskripsi: 'menyetarakan reaksi redoks.', score: 54 },
    ]);
    assert.equal(countSentences(res.deskripsiCapaian), 3);
    assert.ok(res.deskripsiCapaian.includes('Perlu bimbingan dan pendampingan lebih lanjut'));
    assert.ok(res.deskripsiCapaian.includes('menyetarakan reaksi redoks.'));
    assert.ok(res.deskripsiCapaian.includes('komunikasi aktif antara orang tua dan guru'));
    assert.ok(!res.deskripsiCapaian.includes('Menunjukkan penguasaan'));
  });

  await test('CP-06: Integrasi Kelas 10 IPA Terpadu + ekspor XLSX & DOCX mempertahankan 3 kalimat secara utuh', async () => {
    const finalized = finalizeRaporSubjectScores(
      [
        {
          namaMapel: 'Biologi',
          kodeMapel: 'BIO-10',
          nilaiAkhir: 88,
          predikat: 'Sangat Baik (A)',
          predikatBadge: '',
          deskripsiCapaian: '',
          tpScores: [{ kode: 'TP-1', deskripsi: 'menganalisis keanekaragaman hayati.', score: 90 }],
        },
        {
          namaMapel: 'Fisika',
          kodeMapel: 'FIS-10',
          nilaiAkhir: 74,
          predikat: 'Cukup (C)',
          predikatBadge: '',
          deskripsiCapaian: '',
          tpScores: [{ kode: 'TP-1', deskripsi: 'menerapkan konsep pengukuran besaran.', score: 72 }],
        },
      ],
      {
        kelas: 'X-A',
        studentName: 'Ayu',
        describeCombinedTps: (name, tps) => generateKurikulumMerdekaDeskripsi(name, tps).deskripsiCapaian,
      }
    );

    assert.equal(finalized.length, 1);
    assert.equal(finalized[0].namaMapel, 'IPA Terpadu');
    assert.equal(countSentences(finalized[0].deskripsiCapaian), 3);

    const payload = {
      schoolName: 'SMA Negeri 1 Contoh',
      namaSiswa: 'Ayu',
      nisn: '0012345678',
      kelas: 'X-A',
      fase: 'E',
      semester: 'Ganjil',
      tahunAjaran: '2025/2026',
      scores: finalized.map((f) => ({
        namaMapel: f.namaMapel,
        nilaiAkhir: f.nilaiAkhir,
        deskripsiCapaian: f.deskripsiCapaian,
      })),
      kokurikuler: '-',
      ekstrakurikuler: [],
      attendance: { sakit: 0, izin: 0, alpa: 0 },
      catatanWali: 'Pertahankan semangat belajar.',
      waliNama: 'Ibu Sari',
    };

    const xlsx = await buildRaporXlsxBuffer(payload);
    const docx = await buildRaporDocxBuffer(payload);
    assert.ok(xlsx.byteLength > 500);
    assert.ok(docx.byteLength > 500);
  });

  console.log(`\n🎉 Semua ${passed} test capaian pembelajaran 3 kalimat terarah LULUS!`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
