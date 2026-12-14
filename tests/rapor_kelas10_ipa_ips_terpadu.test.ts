import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  roundUpRaporScore,
  resolveRaporPredikat,
  isKelas10,
  classifyKelas10Group,
  finalizeRaporSubjectScores,
  RawRaporSubjectItem,
} from '../src/lib/raporKelas10Aggregator';
import { generateKurikulumMerdekaDeskripsi } from '../src/components/GradebookView';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`✅ ${name}`);
}

const makeItem = (
  namaMapel: string,
  nilaiAkhir: number,
  opts?: {
    kodeMapel?: string | null;
    deskripsiCapaian?: string;
    tpScores?: { kode: string; deskripsi: string; score: number | null }[];
  }
): RawRaporSubjectItem => {
  const { predikat, predikatBadge } = resolveRaporPredikat(nilaiAkhir);
  return {
    namaMapel,
    kodeMapel: opts?.kodeMapel ?? null,
    nilaiAkhir,
    predikat,
    predikatBadge,
    deskripsiCapaian: opts?.deskripsiCapaian ?? `Capaian ${namaMapel}.`,
    tpScores: opts?.tpScores,
  };
};

// 1. Ceiling rounding with IEEE-754 floating-point safety
test('R10-01: roundUpRaporScore rounds decimals UP and protects exact integers from FP noise', () => {
  assert.equal(roundUpRaporScore(80), 80);
  assert.equal(roundUpRaporScore(80.0), 80);
  assert.equal(roundUpRaporScore(80.00000001), 80); // FP noise normalized
  assert.equal(roundUpRaporScore(85.00000000000001), 85); // FP noise normalized
  assert.equal(roundUpRaporScore(80.01), 81);
  assert.equal(roundUpRaporScore(80.1), 81);
  assert.equal(roundUpRaporScore(84.2), 85);
  assert.equal(roundUpRaporScore((80 + 81 + 83) / 3), 82); // 81.3333... -> 82
  assert.equal(roundUpRaporScore((80 + 85 + 90) / 3), 85); // exact 85
  assert.equal(roundUpRaporScore(0), 0);
  assert.equal(roundUpRaporScore(105), 100); // clamped to 100
});

// 2. Grade 10 detection
test('R10-02: isKelas10 accurately identifies Grade 10 classes and excludes Grade 11/12', () => {
  assert.equal(isKelas10('X'), true);
  assert.equal(isKelas10('X-A'), true);
  assert.equal(isKelas10('X Merdeka 1'), true);
  assert.equal(isKelas10('10'), true);
  assert.equal(isKelas10('10 IPA 1'), true);
  assert.equal(isKelas10('XI-A'), false);
  assert.equal(isKelas10('XI IPA 1'), false);
  assert.equal(isKelas10('11'), false);
  assert.equal(isKelas10('XII-2'), false);
  assert.equal(isKelas10('12 IPS 1'), false);
  assert.equal(isKelas10(''), false);
});

// 3. Subject group classification
test('R10-03: classifyKelas10Group maps Bio/Fis/Kim -> IPA and Sos/Eko/Geo/Sej -> IPS', () => {
  assert.equal(classifyKelas10Group({ namaMapel: 'Biologi', kodeMapel: 'BIO-10' }), 'IPA');
  assert.equal(classifyKelas10Group({ namaMapel: 'Fisika', kodeMapel: 'FIS-10' }), 'IPA');
  assert.equal(classifyKelas10Group({ namaMapel: 'Kimia', kodeMapel: 'KIM-10' }), 'IPA');
  assert.equal(classifyKelas10Group({ namaMapel: 'IPA Biologi' }), 'IPA');

  assert.equal(classifyKelas10Group({ namaMapel: 'Sosiologi', kodeMapel: 'SOS-10' }), 'IPS');
  assert.equal(classifyKelas10Group({ namaMapel: 'Ekonomi', kodeMapel: 'EKO-10' }), 'IPS');
  assert.equal(classifyKelas10Group({ namaMapel: 'Geografi', kodeMapel: 'GEO-10' }), 'IPS');
  assert.equal(classifyKelas10Group({ namaMapel: 'Sejarah', kodeMapel: 'SEJ-10' }), 'IPS');
  assert.equal(classifyKelas10Group({ namaMapel: 'Sejarah Indonesia' }), 'IPS');

  assert.equal(classifyKelas10Group({ namaMapel: 'Matematika Wajib', kodeMapel: 'MTK-10' }), null);
  assert.equal(classifyKelas10Group({ namaMapel: 'Bahasa Indonesia', kodeMapel: 'BINDO-10' }), null);
  assert.equal(classifyKelas10Group({ namaMapel: 'IPA Terpadu' }), null);
  assert.equal(classifyKelas10Group({ namaMapel: 'IPS Terpadu' }), null);
});

// 4. Full Grade 10 aggregation (3 IPA subjects, 4 IPS subjects + other subjects)
test('R10-04: Grade 10 merges Bio+Fis+Kim -> IPA Terpadu (/3, ceil) & Sos+Eko+Geo+Sej -> IPS Terpadu (/4, ceil)', () => {
  const input: RawRaporSubjectItem[] = [
    makeItem('Bahasa Indonesia', 84.1, { kodeMapel: 'BINDO-10' }),
    makeItem('Biologi', 80, {
      kodeMapel: 'BIO-10',
      tpScores: [{ kode: 'TP-1', deskripsi: 'memahami struktur sel', score: 80 }],
    }),
    makeItem('Fisika', 85, {
      kodeMapel: 'FIS-10',
      tpScores: [{ kode: 'TP-1', deskripsi: 'menerapkan hukum Newton', score: 85 }],
    }),
    makeItem('Kimia', 88, {
      kodeMapel: 'KIM-10',
      tpScores: [{ kode: 'TP-1', deskripsi: 'menganalisis ikatan kimia', score: 92 }],
    }),
    makeItem('Matematika Wajib', 78.3, { kodeMapel: 'MTK-10' }),
    makeItem('Sosiologi', 82, {
      kodeMapel: 'SOS-10',
      tpScores: [{ kode: 'TP-1', deskripsi: 'menganalisis interaksi sosial', score: 82 }],
    }),
    makeItem('Ekonomi', 86, {
      kodeMapel: 'EKO-10',
      tpScores: [{ kode: 'TP-1', deskripsi: 'memahami konsep kelangkaan', score: 88 }],
    }),
    makeItem('Geografi', 80, {
      kodeMapel: 'GEO-10',
      tpScores: [{ kode: 'TP-1', deskripsi: 'membaca peta tematik', score: 76 }],
    }),
    makeItem('Sejarah', 83, {
      kodeMapel: 'SEJ-10',
      tpScores: [{ kode: 'TP-1', deskripsi: 'menganalisis sumber sejarah', score: 83 }],
    }),
  ];

  const output = finalizeRaporSubjectScores(input, {
    kelas: 'X-A',
    studentName: 'Budi',
    describeCombinedTps: (name, tps) => generateKurikulumMerdekaDeskripsi(name, tps).deskripsiCapaian,
  });

  // 2 non-integrated + IPA Terpadu + IPS Terpadu = 4 rows
  assert.deepEqual(
    output.map((o) => o.namaMapel),
    ['Bahasa Indonesia', 'IPA Terpadu', 'Matematika Wajib', 'IPS Terpadu']
  );

  // Bahasa Indonesia: 84.1 -> ceil -> 85 -> Sangat Baik (A)
  assert.equal(output[0].nilaiAkhir, 85);
  assert.equal(output[0].predikat, 'Sangat Baik (A)');

  // IPA Terpadu: (80 + 85 + 88) / 3 = 84.3333... -> ceil -> 85 -> Sangat Baik (A)
  assert.equal(output[1].nilaiAkhir, 85);
  assert.equal(output[1].predikat, 'Sangat Baik (A)');
  assert.ok(output[1].deskripsiCapaian.includes('menganalisis ikatan kimia'));
  assert.ok(output[1].deskripsiCapaian.includes('memahami struktur sel'));

  // Matematika Wajib: 78.3 -> ceil -> 79 -> Baik (B)
  assert.equal(output[2].nilaiAkhir, 79);
  assert.equal(output[2].predikat, 'Baik (B)');

  // IPS Terpadu: (82 + 86 + 80 + 83) / 4 = 82.75 -> ceil -> 83 -> Baik (B)
  assert.equal(output[3].nilaiAkhir, 83);
  assert.equal(output[3].predikat, 'Baik (B)');
  assert.ok(output[3].deskripsiCapaian.includes('memahami konsep kelangkaan'));
  assert.ok(output[3].deskripsiCapaian.includes('membaca peta tematik'));
});

// 5. Adaptive divisor when partial component subjects are graded
test('R10-05: Grade 10 uses adaptive divisor when only some component subjects have grades', () => {
  const input: RawRaporSubjectItem[] = [
    makeItem('Biologi', 80, { kodeMapel: 'BIO-10' }),
    makeItem('Fisika', 89, { kodeMapel: 'FIS-10' }),
    // Kimia not graded yet
    makeItem('Sosiologi', 75, { kodeMapel: 'SOS-10' }),
    makeItem('Sejarah', 76, { kodeMapel: 'SEJ-10' }),
    // Ekonomi & Geografi not graded yet
  ];

  const output = finalizeRaporSubjectScores(input, { kelas: '10 Merdeka' });
  assert.deepEqual(
    output.map((o) => o.namaMapel),
    ['IPA Terpadu', 'IPS Terpadu']
  );

  // IPA: (80 + 89) / 2 = 84.5 -> ceil -> 85
  assert.equal(output[0].nilaiAkhir, 85);
  assert.equal(output[0].predikat, 'Sangat Baik (A)');

  // IPS: (75 + 76) / 2 = 75.5 -> ceil -> 76
  assert.equal(output[1].nilaiAkhir, 76);
  assert.equal(output[1].predikat, 'Baik (B)');
});

// 6. Grade 11 & Grade 12 remain separate AND still round UP to integer
test('R10-06: Grade 11 and Grade 12 keep subjects separate and round UP all scores to integers', () => {
  const input: RawRaporSubjectItem[] = [
    makeItem('Biologi', 84.2, { kodeMapel: 'BIO-11' }),
    makeItem('Fisika', 79.01, { kodeMapel: 'FIS-11' }),
    makeItem('Kimia', 90.0, { kodeMapel: 'KIM-11' }),
    makeItem('Sosiologi', 74.4, { kodeMapel: 'SOS-11' }),
    makeItem('Ekonomi', 88.5, { kodeMapel: 'EKO-11' }),
    makeItem('Geografi', 81.9, { kodeMapel: 'GEO-11' }),
    makeItem('Sejarah', 85.00000000000001, { kodeMapel: 'SEJ-11' }),
  ];

  for (const kelas of ['XI-A', '11 IPA 1', 'XII-2', '12 IPS 1']) {
    const output = finalizeRaporSubjectScores(input, { kelas });
    assert.equal(output.length, 7, `All 7 subjects must stay separate for ${kelas}`);
    assert.deepEqual(
      output.map((o) => [o.namaMapel, o.nilaiAkhir, o.predikat]),
      [
        ['Biologi', 85, 'Sangat Baik (A)'],
        ['Fisika', 80, 'Baik (B)'],
        ['Kimia', 90, 'Sangat Baik (A)'],
        ['Sosiologi', 75, 'Baik (B)'],
        ['Ekonomi', 89, 'Sangat Baik (A)'],
        ['Geografi', 82, 'Baik (B)'],
        ['Sejarah', 85, 'Sangat Baik (A)'],
      ]
    );
  }
});

// 7. RaporView integration check
test('R10-07: RaporView.tsx integrates finalizeRaporSubjectScores inside getStudentSubjectScores', () => {
  const raporSrc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'RaporView.tsx'),
    'utf8'
  );
  assert.ok(
    raporSrc.includes("from '@/lib/raporKelas10Aggregator'"),
    'RaporView must import raporKelas10Aggregator'
  );
  assert.ok(
    raporSrc.includes('finalizeRaporSubjectScores(rawSubjectScores'),
    'RaporView must call finalizeRaporSubjectScores in getStudentSubjectScores'
  );
});

console.log(`\n🎉 All ${passed} Kelas 10 IPA/IPS Terpadu & Ceiling Rounding tests passed.`);
