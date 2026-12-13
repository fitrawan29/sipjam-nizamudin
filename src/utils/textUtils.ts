/**
 * Text formatting utility functions for SIPJAM application.
 */

// Standard Indonesian educational institution acronyms to preserve in uppercase
export const EDUCATIONAL_ACRONYMS = new Set([
  'SMA',
  'SMK',
  'SMP',
  'SD',
  'MA',
  'MTS',
  'MI',
  'SLB',
  'SMAN',
  'SMKN',
  'SMPN',
  'SDN',
  'MAN',
  'MTN',
  'MIN',
  'TK',
  'PAUD'
]);

/**
 * Capitalizes each word in a string while preserving specific educational acronyms.
 * 
 * Example:
 * - "sma nizamudin" -> "SMA Nizamudin"
 * - "SMK NEGERI 1 JAKARTA" -> "SMK Negeri 1 Jakarta"
 * - "sman 5 surabaya" -> "SMAN 5 Surabaya"
 */
export function capitalizeEachWord(input: string): string {
  if (!input || typeof input !== 'string') return '';
  
  const trimmed = input.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';

  const words = trimmed.split(' ');
  const formattedWords = words.map(word => {
    // Preserve parentheses or punctuation around words if any
    const cleanWord = word.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    
    if (EDUCATIONAL_ACRONYMS.has(cleanWord)) {
      // Return acronym matching the punctuation pattern if applicable
      return word.replace(/[a-zA-Z0-9]+/g, cleanWord);
    }

    // Roman numerals check (I, II, III, IV, V, VI, VII, VIII, IX, X, XI, XII)
    if (/^(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)$/i.test(cleanWord)) {
      return word.replace(/[a-zA-Z0-9]+/g, cleanWord);
    }

    // Standard title case: First letter uppercase, rest lowercase
    return word.replace(/[a-zA-Z0-9]+/g, match => {
      return match.charAt(0).toUpperCase() + match.slice(1).toLowerCase();
    });
  });

  return formattedWords.join(' ');
}

export type StatusKepalaSekolah = 'Definitif' | 'Plt' | 'Plh';

/**
 * Normalizes appointment status to canonical StatusKepalaSekolah ('Definitif' | 'Plt' | 'Plh').
 * Handles case variations, extra whitespace, abbreviations, and spelled-out descriptions.
 */
export function normalizeStatusKepalaSekolah(status?: string | null): StatusKepalaSekolah {
  if (!status || typeof status !== 'string') return 'Definitif';
  const clean = status.trim().toUpperCase();
  if (clean === 'PLT' || clean.startsWith('PLT') || clean.includes('PELAKSANA TUGAS')) return 'Plt';
  if (clean === 'PLH' || clean.startsWith('PLH') || clean.includes('PELAKSANA HARIAN')) return 'Plh';
  return 'Definitif';
}

/**
 * Normalizes appointment status prefix.
 * Returns 'Plt. ' for Plt, 'Plh. ' for Plh, and '' for Definitif or empty/null.
 */
export function normalizeStatusPrefix(status?: string | null): string {
  const norm = normalizeStatusKepalaSekolah(status);
  if (norm === 'Plt') return 'Plt. ';
  if (norm === 'Plh') return 'Plh. ';
  return '';
}

/**
 * Formats a Kepala Sekolah label based on appointment status (Definitif, Plt, Plh).
 * 
 * Rules:
 * - If status is Plt (case-insensitive) -> "Plt. Kepala Sekolah"
 * - If status is Plh (case-insensitive) -> "Plh. Kepala Sekolah"
 * - Otherwise (Definitif, null, undefined, empty) -> "Kepala Sekolah"
 * 
 * Examples:
 * - "Plt" -> "Plt. Kepala Sekolah"
 * - "Plh" -> "Plh. Kepala Sekolah"
 * - "Definitif" -> "Kepala Sekolah"
 * - "" / null -> "Kepala Sekolah"
 */
export function formatKepalaSekolahLabel(status?: string | null): string {
  const prefix = normalizeStatusPrefix(status);
  return prefix ? `${prefix}Kepala Sekolah` : 'Kepala Sekolah';
}

/**
 * Formats a school name into a standardized "Kepala [Nama Sekolah]" designation,
 * with optional appointment status (Definitif, Plt, Plh).
 * 
 * Rules:
 * 1. Trims whitespace and normalizes spaces.
 * 2. If empty or missing, returns "[Prefix]Kepala Sekolah".
 * 3. Strips existing leading "Plt.", "Plh.", "Kepala ", or "Kepala Sekolah " if present to avoid duplication.
 * 4. Converts school name to Capitalize Each Word while preserving Indonesian educational acronyms (SMA, SMK, SMP, SD, MA, MTS, MI, SLB, SMAN, SMKN, SMPN, SDN, MAN).
 * 5. Prepends "[Prefix]Kepala ".
 * 
 * Examples:
 * - "SMA NIZAMUDIN " -> "Kepala SMA Nizamudin"
 * - "smk negeri 2 mataram" -> "Kepala SMK Negeri 2 Mataram"
 * - "Kepala SMA NIZAMUDIN" -> "Kepala SMA Nizamudin"
 * - "" -> "Kepala Sekolah"
 * - ("", "Plt") -> "Plt. Kepala Sekolah"
 * - ("SMA NIZAMUDIN", "Plt") -> "Plt. Kepala SMA Nizamudin"
 * - ("Kepala Sekolah", "Plh") -> "Plh. Kepala Sekolah"
 */
export function formatKepalaSekolahTitle(schoolName?: string | null, status?: string | null): string {
  const prefix = normalizeStatusPrefix(status);

  if (!schoolName || typeof schoolName !== 'string') {
    return prefix ? `${prefix}Kepala Sekolah` : 'Kepala Sekolah';
  }

  let clean = schoolName.trim().replace(/\s+/g, ' ');
  if (!clean) {
    return prefix ? `${prefix}Kepala Sekolah` : 'Kepala Sekolah';
  }

  // Strip existing Plt. / Plh. prefixes to avoid duplication
  clean = clean.replace(/^(plt|plh)\.?\s*/i, '').trim();

  // Remove leading "Kepala Sekolah" or "Kepala" if already present
  if (/^kepala\s+sekolah(\s+|$)/i.test(clean)) {
    clean = clean.replace(/^kepala\s+sekolah\s*/i, '').trim();
  } else if (/^kepala(\s+|$)/i.test(clean)) {
    clean = clean.replace(/^kepala\s*/i, '').trim();
  }

  // If after stripping it's empty, fallback to "[Prefix]Kepala Sekolah"
  if (!clean) {
    return prefix ? `${prefix}Kepala Sekolah` : 'Kepala Sekolah';
  }

  const formattedSchool = capitalizeEachWord(clean);
  return `${prefix}Kepala ${formattedSchool}`;
}

const RAPOR_SUBJECT_EXPANSIONS: Record<string, string> = {
  mtk: 'Matematika Wajib',
  matematika: 'Matematika Wajib',
  'matematika wajib': 'Matematika Wajib',
  informatika: 'Informatika',
  fisika: 'Fisika',
  kimia: 'Kimia',
  biologi: 'Biologi',
  geografi: 'Geografi',
  sosiologi: 'Sosiologi',
  ekonomi: 'Ekonomi',
  sejarah: 'Sejarah',
  pp: 'Pendidikan Pancasila',
  pkn: 'Pendidikan Pancasila',
  pjok: 'Pendidikan Jasmani, Olahraga, dan Kesehatan',
  sb: 'Seni Budaya',
  'b. ing': 'Bahasa Inggris',
  'b.ing': 'Bahasa Inggris',
  'b ing': 'Bahasa Inggris',
  'b. indo': 'Bahasa Indonesia',
  'b.indo': 'Bahasa Indonesia',
  'b indo': 'Bahasa Indonesia',
  'pai bp': 'Pendidikan Agama Islam dan Budi Pekerti',
  'pai & bp': 'Pendidikan Agama Islam dan Budi Pekerti',
  'pai dan bp': 'Pendidikan Agama Islam dan Budi Pekerti',
  mtl: 'Matematika Tingkat Lanjut',
  'matematika tingkat lanjut': 'Matematika Tingkat Lanjut'
};

/**
 * Formats a subject name for E-Rapor display: returns ONLY the official subject name
 * by stripping any embedded code/class prefix/suffix (e.g. "X_Merdeka_MTK", "MTK-10",
 * "Matematika - X A") and expanding standard subject acronyms.
 */
export function formatRaporSubjectName(
  rawMapel?: string | null,
  masterList?: Array<{ kode_mapel?: string | null; nama_resmi?: string | null; nama_mapel?: string | null; nama_mata_pelajaran?: string | null }>,
  kodeMapel?: string | null
): string {
  const code = (kodeMapel || '').trim();
  if (code && masterList && masterList.length > 0) {
    const byCode = masterList.find((m) => (m.kode_mapel || '').trim().toUpperCase() === code.toUpperCase());
    if (byCode?.nama_resmi && byCode.nama_resmi.trim()) {
      return byCode.nama_resmi.trim();
    }
  }

  const trimmed = (rawMapel || '').trim();
  if (!trimmed) return '';

  if (masterList && masterList.length > 0) {
    const lower = trimmed.toLowerCase();
    const byName = masterList.find((m) =>
      [m.kode_mapel, m.nama_mata_pelajaran, m.nama_mapel, m.nama_resmi]
        .filter(Boolean)
        .some((s) => s!.trim().toLowerCase() === lower)
    );
    if (byName?.nama_resmi && byName.nama_resmi.trim()) {
      return byName.nama_resmi.trim();
    }
  }

  // Strip structured kode_mapel suffix if passed directly (e.g. "MTK-10" -> "MTK")
  const codeMatch = trimmed.match(/^([A-Z]{2,10})-(10|11|12)$/i);
  if (codeMatch) {
    const induk = codeMatch[1].toLowerCase();
    if (RAPOR_SUBJECT_EXPANSIONS[induk]) return RAPOR_SUBJECT_EXPANSIONS[induk];
  }

  // 1. Strip class prefix separated by underscore (e.g. "X_Merdeka_MTK" -> "MTK")
  let core = trimmed.includes('_') ? (trimmed.split('_').pop() || '').trim() : trimmed;

  // 2. Strip trailing class suffixes (e.g. "Matematika - X A", "Matematika Kelas 10")
  core = core
    .replace(/\s*-\s*(?:kelas\s+)?(?:XII|XI|X|IX|VIII|VII|1[0-2]|[1-9])(?:\s+merdeka)?(?:\s+[A-Z0-9]+)?\s*$/i, '')
    .replace(/\s+kelas\s+(?:XII|XI|X|IX|VIII|VII|1[0-2]|[1-9])(?:\s+merdeka)?(?:\s+[A-Z0-9]+)?\s*$/i, '')
    .replace(/\s*\((?:kelas\s+)?(?:XII|XI|X|IX|VIII|VII|1[0-2]|[1-9])(?:\s+merdeka)?(?:\s+[A-Z0-9]+)?\)\s*$/i, '')
    .trim();

  if (!core) return trimmed;
  return RAPOR_SUBJECT_EXPANSIONS[core.toLowerCase()] || core;
}


