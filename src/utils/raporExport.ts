import JSZip from 'jszip';

export interface RaporExportSubject {
  namaMapel: string;
  nilaiAkhir: number;
  deskripsiCapaian: string;
}

export interface EkstrakurikulerItem {
  kegiatan: string;
  predikat: string;
  keterangan: string;
}

export interface ClassComparisonItem {
  namaMapel: string;
  nilaiSiswa: number;
  rataRataKelas: number;
}

export interface RaporExportPayload {
  schoolName?: string;
  schoolNpsn?: string;
  schoolAddress?: string;
  namaSiswa: string;
  nisn: string;
  kelas: string;
  fase?: string;
  semester: string;
  tahunAjaran: string;
  identitas?: {
    nis?: string | null;
    tempat_lahir?: string | null;
    tanggal_lahir?: string | null;
    alamat?: string | null;
    nama_ayah?: string | null;
    nama_ibu?: string | null;
    sekolah_asal?: string | null;
  };
  scores: RaporExportSubject[];
  kokurikuler: string;
  ekstrakurikuler: EkstrakurikulerItem[];
  attendance: {
    sakit: number;
    izin: number;
    alpa: number;
  };
  catatanWali: string;
  kenaikanKelas?: string;
  verificationCode?: string;
  verificationUrl?: string;
  classComparison?: ClassComparisonItem[];
  waliNama: string;
  waliNip?: string | null;
  kepalaSekolahLabel?: string;
  kepalaSekolahNama?: string;
  kepalaSekolahNip?: string;
  tanggalCetak?: string;
  kotaKabupaten?: string;
}

export type RaporBulkFormat = 'xlsx' | 'docx';

export interface RaporBulkZipMeta {
  kelas: string;
  semester: string;
  tahunAjaran: string;
}

export interface RaporBulkProgress {
  completed: number;
  total: number;
  currentStudent: string;
}

const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MIME_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MIME_ZIP = 'application/zip';

function sanitizeXmlText(value: unknown): string {
  return String(value ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeFilenameSegment(value: string): string {
  return String(value || '')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_');
}

function buildSafeFilename(payload: RaporExportPayload, ext: 'xlsx' | 'docx'): string {
  const ta = sanitizeFilenameSegment(payload.tahunAjaran.replace(/\//g, '-'));
  return `E-Rapor_${sanitizeFilenameSegment(payload.namaSiswa)}_Kelas_${sanitizeFilenameSegment(payload.kelas)}_Semester_${sanitizeFilenameSegment(payload.semester)}_TA_${ta}.${ext}`;
}

export function buildSafeBulkZipFilename(meta: RaporBulkZipMeta, format: RaporBulkFormat): string {
  const ta = sanitizeFilenameSegment(meta.tahunAjaran.replace(/\//g, '-'));
  const formatTag = format.toUpperCase();
  return `E-Rapor_Kelas_${sanitizeFilenameSegment(meta.kelas)}_Semester_${sanitizeFilenameSegment(meta.semester)}_TA_${ta}_${formatTag}.zip`;
}

function buildUniqueEntryFilename(
  payload: RaporExportPayload,
  ext: RaporBulkFormat,
  usedNames: Set<string>,
  index: number,
  total: number
): string {
  const padWidth = Math.max(2, String(total).length);
  const prefix = String(index + 1).padStart(padWidth, '0');
  const safeName = sanitizeFilenameSegment(payload.namaSiswa) || 'Siswa';
  const safeNisn = sanitizeFilenameSegment(payload.nisn);
  const base = safeNisn ? `${prefix}_${safeName}_${safeNisn}` : `${prefix}_${safeName}`;

  let candidate = `${base}.${ext}`;
  let suffix = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    candidate = `${base}_${suffix}.${ext}`;
    suffix++;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

function colIndexToLetter(index: number): string {
  let letter = '';
  let n = index;
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter;
    n = Math.floor(n / 26) - 1;
  }
  return letter;
}

interface XlsxCell {
  value: string | number;
  style?: number;
}

function buildXlsxRowXml(rowNum: number, cells: XlsxCell[]): string {
  const cellXml = cells
    .map((cell, idx) => {
      const ref = `${colIndexToLetter(idx)}${rowNum}`;
      const styleAttr = cell.style !== undefined ? ` s="${cell.style}"` : '';
      if (typeof cell.value === 'number' && Number.isFinite(cell.value)) {
        return `<c r="${ref}"${styleAttr} t="n"><v>${cell.value}</v></c>`;
      }
      return `<c r="${ref}"${styleAttr} t="inlineStr"><is><t xml:space="preserve">${sanitizeXmlText(cell.value)}</t></is></c>`;
    })
    .join('');
  return `<row r="${rowNum}">${cellXml}</row>`;
}

export async function buildRaporXlsxBuffer(payload: RaporExportPayload): Promise<Uint8Array> {
  const zip = new JSZip();

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Rapor Siswa" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  // Styles:
  // 0: default (wrapText)
  // 1: title bold 13pt
  // 2: section/label bold
  // 3: table header (bold, gray fill, thin border, center/left)
  // 4: table body text (thin border, wrapText)
  // 5: table body center/numeric (thin border, center)
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="3">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="6">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
  </cellXfs>
</styleSheet>`;

  const rows: string[] = [];
  let r = 1;

  if (payload.schoolName) {
    rows.push(buildXlsxRowXml(r++, [{ value: payload.schoolName, style: 1 }]));
  }
  rows.push(buildXlsxRowXml(r++, [{ value: 'LAPORAN HASIL BELAJAR (E-RAPOR SMA)', style: 1 }]));
  rows.push(buildXlsxRowXml(r++, [{ value: `KURIKULUM DEEP LEARNING — SEMESTER ${payload.semester.toUpperCase()} TAHUN AJARAN ${payload.tahunAjaran}`, style: 2 }]));
  r++;

  rows.push(buildXlsxRowXml(r++, [{ value: 'Nama Siswa', style: 2 }, { value: payload.namaSiswa, style: 0 }, { value: 'Kelas', style: 2 }, { value: payload.kelas, style: 0 }]));
  rows.push(buildXlsxRowXml(r++, [{ value: 'NISN', style: 2 }, { value: payload.nisn, style: 0 }, { value: 'Semester / T.A.', style: 2 }, { value: `${payload.semester} / ${payload.tahunAjaran}`, style: 0 }]));
  r++;

  rows.push(buildXlsxRowXml(r++, [{ value: 'A. NILAI CAPAIAN PEMBELAJARAN', style: 2 }]));
  rows.push(buildXlsxRowXml(r++, [
    { value: 'No', style: 3 },
    { value: 'Mata Pelajaran', style: 3 },
    { value: 'Nilai Akhir', style: 3 },
    { value: 'Capaian Kompetensi / Capaian Pembelajaran', style: 3 }
  ]));

  if (payload.scores.length === 0) {
    rows.push(buildXlsxRowXml(r++, [
      { value: '-', style: 5 },
      { value: 'Belum ada mata pelajaran yang memiliki nilai untuk siswa ini.', style: 4 },
      { value: '-', style: 5 },
      { value: '-', style: 4 }
    ]));
  } else {
    payload.scores.forEach((item, idx) => {
      rows.push(buildXlsxRowXml(r++, [
        { value: idx + 1, style: 5 },
        { value: item.namaMapel, style: 4 },
        { value: item.nilaiAkhir, style: 5 },
        { value: item.deskripsiCapaian, style: 4 }
      ]));
    });
  }

  r++;
  rows.push(buildXlsxRowXml(r++, [{ value: 'B. KOKURIKULER', style: 2 }]));
  rows.push(buildXlsxRowXml(r++, [{ value: payload.kokurikuler || '-', style: 4 }]));

  r++;
  rows.push(buildXlsxRowXml(r++, [{ value: 'C. EKSTRAKURIKULER', style: 2 }]));
  rows.push(buildXlsxRowXml(r++, [
    { value: 'No', style: 3 },
    { value: 'Kegiatan Ekstrakurikuler', style: 3 },
    { value: 'Predikat', style: 3 },
    { value: 'Keterangan', style: 3 }
  ]));
  if (payload.ekstrakurikuler.length === 0) {
    rows.push(buildXlsxRowXml(r++, [
      { value: '-', style: 5 },
      { value: '-', style: 4 },
      { value: '-', style: 5 },
      { value: '-', style: 4 }
    ]));
  } else {
    payload.ekstrakurikuler.forEach((ek, idx) => {
      rows.push(buildXlsxRowXml(r++, [
        { value: idx + 1, style: 5 },
        { value: ek.kegiatan || '-', style: 4 },
        { value: ek.predikat || '-', style: 5 },
        { value: ek.keterangan || '-', style: 4 }
      ]));
    });
  }

  r++;
  rows.push(buildXlsxRowXml(r++, [{ value: 'D. KETIDAKHADIRAN', style: 2 }]));
  rows.push(buildXlsxRowXml(r++, [{ value: '1. Sakit', style: 4 }, { value: `${payload.attendance.sakit} hari`, style: 4 }]));
  rows.push(buildXlsxRowXml(r++, [{ value: '2. Izin', style: 4 }, { value: `${payload.attendance.izin} hari`, style: 4 }]));
  rows.push(buildXlsxRowXml(r++, [{ value: '3. Tanpa Keterangan (Alpa)', style: 4 }, { value: `${payload.attendance.alpa} hari`, style: 4 }]));

  r++;
  rows.push(buildXlsxRowXml(r++, [{ value: 'E. CATATAN WALI KELAS', style: 2 }]));
  rows.push(buildXlsxRowXml(r++, [{ value: payload.catatanWali, style: 0 }]));

  if (payload.classComparison && payload.classComparison.length > 0) {
    r++;
    rows.push(buildXlsxRowXml(r++, [{ value: 'F. PERKEMBANGAN MURID VS RATA-RATA KELAS', style: 2 }]));
    rows.push(buildXlsxRowXml(r++, [
      { value: 'No', style: 3 },
      { value: 'Mata Pelajaran', style: 3 },
      { value: 'Nilai Siswa', style: 3 },
      { value: 'Rata-Rata Kelas', style: 3 }
    ]));
    payload.classComparison.forEach((cmp, idx) => {
      rows.push(buildXlsxRowXml(r++, [
        { value: idx + 1, style: 5 },
        { value: cmp.namaMapel, style: 4 },
        { value: cmp.nilaiSiswa, style: 5 },
        { value: cmp.rataRataKelas, style: 5 }
      ]));
    });
  }

  r++;
  const titimangsaXlsx = payload.tanggalCetak
    ? `${payload.kotaKabupaten ? `${payload.kotaKabupaten}, ` : ''}${payload.tanggalCetak}`
    : '';
  if (titimangsaXlsx) {
    rows.push(buildXlsxRowXml(r++, [
      { value: '', style: 0 },
      { value: '', style: 0 },
      { value: titimangsaXlsx, style: 0 },
      { value: '', style: 0 }
    ]));
  }
  rows.push(buildXlsxRowXml(r++, [
    { value: 'Mengetahui, Orang Tua / Wali Murid', style: 2 },
    { value: '', style: 0 },
    { value: `Wali Kelas ${payload.kelas}`, style: 2 },
    { value: payload.kepalaSekolahNama ? (payload.kepalaSekolahLabel || 'Kepala Sekolah') : '', style: 2 }
  ]));
  rows.push(buildXlsxRowXml(r++, [
    { value: '...........................................', style: 0 },
    { value: '', style: 0 },
    { value: `${payload.waliNama}${payload.waliNip ? ` (NIP. ${payload.waliNip})` : ''}`, style: 0 },
    { value: payload.kepalaSekolahNama ? `${payload.kepalaSekolahNama}${payload.kepalaSekolahNip ? ` (NIP. ${payload.kepalaSekolahNip})` : ''}` : '', style: 0 }
  ]));

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>
    <col min="1" max="1" width="16" customWidth="1"/>
    <col min="2" max="2" width="34" customWidth="1"/>
    <col min="3" max="3" width="16" customWidth="1"/>
    <col min="4" max="4" width="64" customWidth="1"/>
  </cols>
  <sheetData>${rows.join('')}</sheetData>
</worksheet>`;

  zip.file('[Content_Types].xml', contentTypes);
  zip.file('_rels/.rels', rootRels);
  zip.file('xl/workbook.xml', workbookXml);
  zip.file('xl/_rels/workbook.xml.rels', workbookRels);
  zip.file('xl/styles.xml', stylesXml);
  zip.file('xl/worksheets/sheet1.xml', sheetXml);

  return zip.generateAsync({ type: 'uint8array' });
}

function docxParagraph(text: string, opts?: { bold?: boolean; italic?: boolean; align?: 'left' | 'center' | 'right'; size?: number; spaceAfter?: number }): string {
  const align = opts?.align ? `<w:jc w:val="${opts.align}"/>` : '';
  const spaceAfter = opts?.spaceAfter !== undefined ? `<w:spacing w:after="${opts.spaceAfter}"/>` : '<w:spacing w:after="80"/>';
  const bold = opts?.bold ? '<w:b/>' : '';
  const italic = opts?.italic ? '<w:i/>' : '';
  const size = opts?.size ? `<w:sz w:val="${opts.size}"/><w:szCs w:val="${opts.size}"/>` : '';
  return `<w:p><w:pPr>${align}${spaceAfter}</w:pPr><w:r><w:rPr>${bold}${italic}${size}</w:rPr><w:t xml:space="preserve">${sanitizeXmlText(text)}</w:t></w:r></w:p>`;
}

function docxCell(text: string, opts?: { width?: number; bold?: boolean; italic?: boolean; align?: 'left' | 'center' | 'right'; shade?: string; noBorder?: boolean }): string {
  const tcW = opts?.width ? `<w:tcW w:w="${opts.width}" w:type="dxa"/>` : '';
  const shd = opts?.shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.shade}"/>` : '';
  const borders = opts?.noBorder
    ? '<w:tcBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/></w:tcBorders>'
    : '';
  const p = docxParagraph(text, { bold: opts?.bold, italic: opts?.italic, align: opts?.align, size: 20, spaceAfter: 40 });
  return `<w:tc><w:tcPr>${tcW}${shd}${borders}</w:tcPr>${p}</w:tc>`;
}

function docxTable(rowsXml: string[], bordered = true): string {
  const tblBorders = bordered
    ? `<w:tblBorders>
        <w:top w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
        <w:left w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
        <w:bottom w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
        <w:right w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
        <w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
      </w:tblBorders>`
    : `<w:tblBorders>
        <w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/>
        <w:insideH w:val="none"/><w:insideV w:val="none"/>
      </w:tblBorders>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblCellMar><w:top w:w="80" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar>${tblBorders}</w:tblPr>${rowsXml.join('')}</w:tbl>`;
}

export async function buildRaporDocxBuffer(payload: RaporExportPayload): Promise<Uint8Array> {
  const zip = new JSZip();

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const wordRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="21"/><w:szCs w:val="21"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
</w:styles>`;

  const bodyParts: string[] = [];

  if (payload.schoolName) {
    bodyParts.push(docxParagraph(payload.schoolName.toUpperCase(), { bold: true, align: 'center', size: 24, spaceAfter: 40 }));
  }
  bodyParts.push(docxParagraph('LAPORAN HASIL BELAJAR (RAPOR)', { bold: true, align: 'center', size: 26, spaceAfter: 40 }));
  bodyParts.push(docxParagraph(`KURIKULUM MERDEKA — SEMESTER ${payload.semester.toUpperCase()} TAHUN PELAJARAN ${payload.tahunAjaran}`, { bold: true, align: 'center', size: 20, spaceAfter: 180 }));

  const nisNisnDocx = [payload.identitas?.nis?.trim(), payload.nisn].filter(Boolean).join(' / ') || '-';
  bodyParts.push(docxTable([
    `<w:tr>${docxCell('Nama Peserta Didik', { width: 1800, bold: true, noBorder: true })}${docxCell(`: ${payload.namaSiswa}`, { width: 3200, bold: true, noBorder: true })}${docxCell('Kelas', { width: 1600, bold: true, noBorder: true })}${docxCell(`: ${payload.kelas}`, { width: 3038, bold: true, noBorder: true })}</w:tr>`,
    `<w:tr>${docxCell('NIS / NISN', { width: 1800, bold: true, noBorder: true })}${docxCell(`: ${nisNisnDocx}`, { width: 3200, noBorder: true })}${docxCell('Fase', { width: 1600, bold: true, noBorder: true })}${docxCell(`: ${payload.fase || '-'}`, { width: 3038, noBorder: true })}</w:tr>`,
    `<w:tr>${docxCell('Sekolah', { width: 1800, bold: true, noBorder: true })}${docxCell(`: ${payload.schoolName || '-'}`, { width: 3200, noBorder: true })}${docxCell('Semester', { width: 1600, bold: true, noBorder: true })}${docxCell(`: ${payload.semester}`, { width: 3038, noBorder: true })}</w:tr>`,
    `<w:tr>${docxCell('Alamat', { width: 1800, bold: true, noBorder: true })}${docxCell(`: ${payload.schoolAddress || '-'}`, { width: 3200, noBorder: true })}${docxCell('Tahun Pelajaran', { width: 1600, bold: true, noBorder: true })}${docxCell(`: ${payload.tahunAjaran}`, { width: 3038, noBorder: true })}</w:tr>`
  ], false));

  bodyParts.push(docxParagraph('', { spaceAfter: 120 }));
  bodyParts.push(docxParagraph('A. NILAI DAN CAPAIAN KOMPETENSI', { bold: true, size: 22, spaceAfter: 80 }));

  const scoreRows = [
    `<w:tr>${docxCell('No', { width: 650, bold: true, align: 'center', shade: 'E2E8F0' })}${docxCell('Mata Pelajaran', { width: 2500, bold: true, shade: 'E2E8F0' })}${docxCell('Nilai Akhir', { width: 1150, bold: true, align: 'center', shade: 'E2E8F0' })}${docxCell('Capaian Kompetensi / Capaian Pembelajaran', { width: 5338, bold: true, shade: 'E2E8F0' })}</w:tr>`
  ];
  if (payload.scores.length === 0) {
    scoreRows.push(`<w:tr>${docxCell('-', { width: 650, align: 'center' })}${docxCell('Belum ada mata pelajaran yang memiliki nilai untuk siswa ini.', { width: 2500, italic: true })}${docxCell('-', { width: 1150, align: 'center' })}${docxCell('-', { width: 5338 })}</w:tr>`);
  } else {
    payload.scores.forEach((item, idx) => {
      scoreRows.push(`<w:tr>${docxCell(String(idx + 1), { width: 650, align: 'center' })}${docxCell(item.namaMapel, { width: 2500, bold: true })}${docxCell(String(item.nilaiAkhir), { width: 1150, bold: true, align: 'center' })}${docxCell(item.deskripsiCapaian, { width: 5338 })}</w:tr>`);
    });
  }
  bodyParts.push(docxTable(scoreRows, true));

  bodyParts.push(docxParagraph('', { spaceAfter: 120 }));
  bodyParts.push(docxParagraph('B. KOKURIKULER', { bold: true, size: 22, spaceAfter: 80 }));
  bodyParts.push(docxTable([
    `<w:tr>${docxCell(payload.kokurikuler || '-', { width: 9638, italic: !payload.kokurikuler })}</w:tr>`
  ], true));

  bodyParts.push(docxParagraph('', { spaceAfter: 120 }));
  bodyParts.push(docxParagraph('C. EKSTRAKURIKULER', { bold: true, size: 22, spaceAfter: 80 }));
  const ekskulRows = [
    `<w:tr>${docxCell('No', { width: 650, bold: true, align: 'center', shade: 'E2E8F0' })}${docxCell('Kegiatan Ekstrakurikuler', { width: 3200, bold: true, shade: 'E2E8F0' })}${docxCell('Predikat', { width: 1500, bold: true, align: 'center', shade: 'E2E8F0' })}${docxCell('Keterangan', { width: 4288, bold: true, shade: 'E2E8F0' })}</w:tr>`
  ];
  if (payload.ekstrakurikuler.length === 0) {
    ekskulRows.push(`<w:tr>${docxCell('-', { width: 650, align: 'center' })}${docxCell('-', { width: 3200 })}${docxCell('-', { width: 1500, align: 'center' })}${docxCell('-', { width: 4288 })}</w:tr>`);
  } else {
    payload.ekstrakurikuler.forEach((ek, idx) => {
      ekskulRows.push(`<w:tr>${docxCell(String(idx + 1), { width: 650, align: 'center' })}${docxCell(ek.kegiatan || '-', { width: 3200, bold: true })}${docxCell(ek.predikat || '-', { width: 1500, align: 'center' })}${docxCell(ek.keterangan || '-', { width: 4288 })}</w:tr>`);
    });
  }
  bodyParts.push(docxTable(ekskulRows, true));

  bodyParts.push(docxParagraph('', { spaceAfter: 120 }));
  bodyParts.push(docxParagraph('D. KETIDAKHADIRAN', { bold: true, size: 22, spaceAfter: 80 }));
  bodyParts.push(docxTable([
    `<w:tr>${docxCell('1. Sakit', { width: 6000 })}${docxCell(`${payload.attendance.sakit} hari`, { width: 3638, bold: true, align: 'right' })}</w:tr>`,
    `<w:tr>${docxCell('2. Izin', { width: 6000 })}${docxCell(`${payload.attendance.izin} hari`, { width: 3638, bold: true, align: 'right' })}</w:tr>`,
    `<w:tr>${docxCell('3. Tanpa Keterangan (Alpa)', { width: 6000 })}${docxCell(`${payload.attendance.alpa} hari`, { width: 3638, bold: true, align: 'right' })}</w:tr>`
  ], true));

  bodyParts.push(docxParagraph('', { spaceAfter: 120 }));
  bodyParts.push(docxParagraph('E. CATATAN WALI KELAS', { bold: true, size: 22, spaceAfter: 80 }));
  bodyParts.push(docxTable([
    `<w:tr>${docxCell(payload.catatanWali, { width: 9638, italic: true })}</w:tr>`
  ], true));

  if (payload.kenaikanKelas) {
    bodyParts.push(docxParagraph('', { spaceAfter: 120 }));
    bodyParts.push(docxParagraph('KETERANGAN KENAIKAN KELAS / KELULUSAN', { bold: true, size: 22, spaceAfter: 80 }));
    bodyParts.push(docxTable([
      `<w:tr>${docxCell(payload.kenaikanKelas, { width: 9638, bold: true })}</w:tr>`
    ], true));
  }

  if (payload.classComparison && payload.classComparison.length > 0) {
    bodyParts.push(docxParagraph('', { spaceAfter: 120 }));
    bodyParts.push(docxParagraph('F. PERKEMBANGAN MURID VS RATA-RATA KELAS', { bold: true, size: 22, spaceAfter: 80 }));
    const cmpRows = [
      `<w:tr>${docxCell('No', { width: 650, bold: true, align: 'center', shade: 'E2E8F0' })}${docxCell('Mata Pelajaran', { width: 4988, bold: true, shade: 'E2E8F0' })}${docxCell('Nilai Siswa', { width: 2000, bold: true, align: 'center', shade: 'E2E8F0' })}${docxCell('Rata-Rata Kelas', { width: 2000, bold: true, align: 'center', shade: 'E2E8F0' })}</w:tr>`
    ];
    payload.classComparison.forEach((cmp, idx) => {
      cmpRows.push(`<w:tr>${docxCell(String(idx + 1), { width: 650, align: 'center' })}${docxCell(cmp.namaMapel, { width: 4988, bold: true })}${docxCell(String(cmp.nilaiSiswa), { width: 2000, bold: true, align: 'center' })}${docxCell(String(cmp.rataRataKelas), { width: 2000, align: 'center' })}</w:tr>`);
    });
    bodyParts.push(docxTable(cmpRows, true));
  }

  bodyParts.push(docxParagraph('', { spaceAfter: 200 }));
  const titimangsaDocx = payload.tanggalCetak
    ? `${payload.kotaKabupaten ? `${payload.kotaKabupaten}, ` : ''}${payload.tanggalCetak}`
    : '';
  const waliHeaderDocx = titimangsaDocx ? `${titimangsaDocx}\nWali Kelas ${payload.kelas}` : `Wali Kelas ${payload.kelas}`;
  const sigCols = payload.kepalaSekolahNama
    ? [
        `<w:tr>${docxCell('Mengetahui,\nOrang Tua / Wali Murid', { width: 3212, align: 'center', noBorder: true })}${docxCell(waliHeaderDocx, { width: 3213, align: 'center', noBorder: true })}${docxCell(payload.kepalaSekolahLabel || 'Kepala Sekolah', { width: 3213, align: 'center', noBorder: true })}</w:tr>`,
        `<w:tr>${docxCell('\n\n...........................................', { width: 3212, align: 'center', noBorder: true })}${docxCell(`\n\n${payload.waliNama}${payload.waliNip ? `\nNIP. ${payload.waliNip}` : ''}`, { width: 3213, align: 'center', bold: true, noBorder: true })}${docxCell(`\n\n${payload.kepalaSekolahNama}${payload.kepalaSekolahNip ? `\nNIP. ${payload.kepalaSekolahNip}` : ''}`, { width: 3213, align: 'center', bold: true, noBorder: true })}</w:tr>`
      ]
    : [
        `<w:tr>${docxCell('Mengetahui,\nOrang Tua / Wali Murid', { width: 4819, align: 'center', noBorder: true })}${docxCell(waliHeaderDocx, { width: 4819, align: 'center', noBorder: true })}</w:tr>`,
        `<w:tr>${docxCell('\n\n...........................................', { width: 4819, align: 'center', noBorder: true })}${docxCell(`\n\n${payload.waliNama}${payload.waliNip ? `\nNIP. ${payload.waliNip}` : ''}`, { width: 4819, align: 'center', bold: true, noBorder: true })}</w:tr>`
      ];
  bodyParts.push(docxTable(sigCols, false));

  if (payload.verificationCode) {
    bodyParts.push(docxParagraph('', { spaceAfter: 120 }));
    bodyParts.push(
      docxParagraph(
        `Kode Verifikasi Rapor Resmi: ${payload.verificationCode}${payload.verificationUrl ? ` (${payload.verificationUrl})` : ''}`,
        { size: 18, italic: true, spaceAfter: 40 }
      )
    );
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParts.join('')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  zip.file('[Content_Types].xml', contentTypes);
  zip.file('_rels/.rels', rootRels);
  zip.file('word/_rels/document.xml.rels', wordRels);
  zip.file('word/styles.xml', stylesXml);
  zip.file('word/document.xml', documentXml);

  return zip.generateAsync({ type: 'uint8array' });
}

function triggerBlobDownload(bytes: Uint8Array, filename: string, mimeType: string): void {
  const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const blob = new Blob([arrayBuffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadRaporXlsx(payload: RaporExportPayload): Promise<void> {
  const bytes = await buildRaporXlsxBuffer(payload);
  triggerBlobDownload(bytes, buildSafeFilename(payload, 'xlsx'), MIME_XLSX);
}

export async function downloadRaporDocx(payload: RaporExportPayload): Promise<void> {
  const bytes = await buildRaporDocxBuffer(payload);
  triggerBlobDownload(bytes, buildSafeFilename(payload, 'docx'), MIME_DOCX);
}

export async function buildRaporBulkZipBuffer(
  payloads: RaporExportPayload[],
  format: RaporBulkFormat,
  onProgress?: (progress: RaporBulkProgress) => void
): Promise<Uint8Array> {
  if (!payloads || payloads.length === 0) {
    throw new Error('Tidak ada data rapor siswa untuk diunduh.');
  }

  const archive = new JSZip();
  const usedNames = new Set<string>();
  const total = payloads.length;

  for (let i = 0; i < total; i++) {
    const payload = payloads[i];
    const fileBytes =
      format === 'xlsx'
        ? await buildRaporXlsxBuffer(payload)
        : await buildRaporDocxBuffer(payload);
    const entryName = buildUniqueEntryFilename(payload, format, usedNames, i, total);
    archive.file(entryName, fileBytes, { compression: 'STORE' });

    onProgress?.({
      completed: i + 1,
      total,
      currentStudent: payload.namaSiswa
    });

    if (typeof window !== 'undefined' && i < total - 1) {
      await new Promise<void>(resolve => setTimeout(resolve, 0));
    }
  }

  return archive.generateAsync({ type: 'uint8array', compression: 'STORE' });
}

export async function downloadRaporBulkZip(
  payloads: RaporExportPayload[],
  format: RaporBulkFormat,
  meta: RaporBulkZipMeta,
  onProgress?: (progress: RaporBulkProgress) => void
): Promise<void> {
  const bytes = await buildRaporBulkZipBuffer(payloads, format, onProgress);
  triggerBlobDownload(bytes, buildSafeBulkZipFilename(meta, format), MIME_ZIP);
}
