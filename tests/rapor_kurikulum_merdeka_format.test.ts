import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {
  generateStudentQrSvg,
  generateStudentQrDataUrl,
  computeRaporVerificationCode,
  verifyRaporVerificationCode,
  buildRaporQrPayload,
} from '../src/lib/qrSiswa';
import { resolveKurikulumMerdekaFase } from '../src/components/RaporKurikulumMerdeka';
import { buildRaporDocxBuffer, buildRaporXlsxBuffer } from '../src/utils/raporExport';

async function run() {
  let passed = 0;
  const test = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed++;
    console.log(`✅ ${name}`);
  };

  await test('KM-01: QR generator supports Version 5-L (>78 bytes up to 106 bytes)', () => {
    const longUrl = 'https://sipjam.sch.id/verif-rapor?n=0012345678&k=XI-A&sm=1&ta=20252026&c=ABCDEF-123456';
    assert.ok(longUrl.length > 78 && longUrl.length <= 106);
    const svg = generateStudentQrSvg(longUrl, { size: 120 });
    assert.ok(svg.startsWith('<svg') && svg.includes('</svg>'));
    const dataUrl = generateStudentQrDataUrl(longUrl);
    assert.ok(dataUrl.startsWith('data:image/svg+xml;base64,'));
  });

  await test('KM-02: Verification code is deterministic and validates tampering', () => {
    const params = {
      nisn: '0088776655',
      kelas: 'XI IPA 1',
      semester: 'Ganjil',
      tahunAjaran: '2025/2026',
      sekolahId: 'school-123',
      avgScore: 87.5,
    };
    const code1 = computeRaporVerificationCode(params);
    const code2 = computeRaporVerificationCode(params);
    assert.strictEqual(code1, code2);
    assert.ok(verifyRaporVerificationCode(params, code1));
    assert.ok(!verifyRaporVerificationCode({ ...params, avgScore: 90 }, code1));
  });

  await test('KM-03: buildRaporQrPayload falls back gracefully for ultra-long origins', () => {
    const longOrigin = 'https://very-long-preview-deployment-subdomain-name.example.vercel.app';
    const res = buildRaporQrPayload(longOrigin, {
      nisn: '0088776655',
      kelas: 'XII-MIPA-1',
      semester: 'Genap',
      tahunAjaran: '2025/2026',
      sekolahId: 'abcdef12-3456-7890',
      avgScore: 88.2,
    });
    assert.ok(new TextEncoder().encode(res.qrText).length <= 106);
    const dataUrl = generateStudentQrDataUrl(res.qrText);
    assert.ok(dataUrl.startsWith('data:image/svg+xml;base64,'));
  });

  await test('KM-04: resolveKurikulumMerdekaFase maps X/10 -> E and XI/XII/11/12 -> F', () => {
    assert.strictEqual(resolveKurikulumMerdekaFase('X'), 'E');
    assert.strictEqual(resolveKurikulumMerdekaFase('X-1'), 'E');
    assert.strictEqual(resolveKurikulumMerdekaFase('10 IPA'), 'E');
    assert.strictEqual(resolveKurikulumMerdekaFase('XI A'), 'F');
    assert.strictEqual(resolveKurikulumMerdekaFase('XII-2'), 'F');
    assert.strictEqual(resolveKurikulumMerdekaFase('12 IPS 1'), 'F');
  });

  await test('KM-05: RaporView & RaporKurikulumMerdeka contain Sampul, Identitas, Capaian, Kokurikuler, Ekskul, QR without P5 label', () => {
    const raporSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/RaporView.tsx'), 'utf8');
    const kmSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/RaporKurikulumMerdeka.tsx'), 'utf8');
    assert.ok(raporSrc.includes('RaporSampulPage'));
    assert.ok(raporSrc.includes('RaporIdentitasPage'));
    assert.ok(raporSrc.includes('A. Nilai dan Capaian Kompetensi'));
    assert.ok(raporSrc.includes('B. Kokurikuler'));
    assert.ok(raporSrc.includes('C. Ekstrakurikuler'));
    assert.ok(raporSrc.includes('rapor-qr-verification'));
    assert.ok(!kmSrc.toLowerCase().includes('projek penguatan'));
    assert.ok(!raporSrc.toLowerCase().includes('projek penguatan'));
  });

  await test('KM-06: DOCX and XLSX buffers build cleanly with Kurikulum Merdeka fields', async () => {
    const payload = {
      schoolName: 'SMA Negeri 1 Contoh',
      schoolAddress: 'Jl. Pendidikan No. 1',
      namaSiswa: 'Budi Santoso',
      nisn: '0088776655',
      kelas: 'XI-A',
      fase: 'F',
      semester: 'Genap',
      tahunAjaran: '2025/2026',
      identitas: { nis: '2024001' },
      scores: [{ namaMapel: 'Matematika', nilaiAkhir: 88, deskripsiCapaian: 'Baik dalam aljabar.' }],
      kokurikuler: 'Aktif dalam kegiatan kokurikuler sekolah.',
      ekstrakurikuler: [{ kegiatan: 'Pramuka', predikat: 'Sangat Baik', keterangan: 'Aktif mengikuti latihan.' }],
      attendance: { sakit: 1, izin: 0, alpa: 0 },
      catatanWali: 'Pertahankan prestasi.',
      kenaikanKelas: 'Naik ke kelas XII',
      verificationCode: 'ABCDEF-123456',
      waliNama: 'Ibu Wali',
    };
    const docx = await buildRaporDocxBuffer(payload);
    const xlsx = await buildRaporXlsxBuffer(payload);
    assert.ok(docx.byteLength > 500);
    assert.ok(xlsx.byteLength > 500);
  });

  console.log(`\n🎉 All ${passed} Kurikulum Merdeka Rapor verification tests passed.`);
}

run().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
