/**
 * Canonical subject code (kode_mapel) & composite (kode_mapel, kelas) scope resolver.
 * Keeps legacy text fields (e.g. "X Merdeka_MTK", "MTK", "Matematika") 100% compatible
 * while guaranteeing strict isolation across grades (10, 11, 12) and parallel classes (X-A, X-B).
 */

export interface MasterMapelMeta {
  id?: string | null;
  kode_mapel?: string | null;
  kode_induk?: string | null;
  tingkat?: string | null;
  nama_resmi?: string | null;
  nama_mapel?: string | null;
  nama_mata_pelajaran?: string | null;
  kategori?: string | null;
  kelompok?: string | null;
}

export interface DerivedMapelMeta {
  kodeInduk: string | null;
  tingkat: '10' | '11' | '12' | null;
  kodeMapel: string | null;
  namaResmi: string;
}

const CANONICAL_MAPEL_ALIASES: Record<string, { kodeInduk: string; namaResmi: string }> = {
  // Matematika Tingkat Lanjut (must be distinct from Matematika Wajib)
  mtl: { kodeInduk: 'MTL', namaResmi: 'Matematika Tingkat Lanjut' },
  'matematika tingkat lanjut': { kodeInduk: 'MTL', namaResmi: 'Matematika Tingkat Lanjut' },
  'matematika lanjut': { kodeInduk: 'MTL', namaResmi: 'Matematika Tingkat Lanjut' },
  'mtk lanjut': { kodeInduk: 'MTL', namaResmi: 'Matematika Tingkat Lanjut' },
  'mtk tl': { kodeInduk: 'MTL', namaResmi: 'Matematika Tingkat Lanjut' },

  // Matematika Wajib
  mtk: { kodeInduk: 'MTK', namaResmi: 'Matematika Wajib' },
  mat: { kodeInduk: 'MTK', namaResmi: 'Matematika Wajib' },
  matematika: { kodeInduk: 'MTK', namaResmi: 'Matematika Wajib' },
  'matematika wajib': { kodeInduk: 'MTK', namaResmi: 'Matematika Wajib' },
  'matematika umum': { kodeInduk: 'MTK', namaResmi: 'Matematika Wajib' },
  math: { kodeInduk: 'MTK', namaResmi: 'Matematika Wajib' },

  // Bahasa Indonesia
  'b. indo': { kodeInduk: 'BINDO', namaResmi: 'Bahasa Indonesia' },
  'b.indo': { kodeInduk: 'BINDO', namaResmi: 'Bahasa Indonesia' },
  'b indo': { kodeInduk: 'BINDO', namaResmi: 'Bahasa Indonesia' },
  'bahasa indonesia': { kodeInduk: 'BINDO', namaResmi: 'Bahasa Indonesia' },
  'bhs indonesia': { kodeInduk: 'BINDO', namaResmi: 'Bahasa Indonesia' },
  'bhs. indonesia': { kodeInduk: 'BINDO', namaResmi: 'Bahasa Indonesia' },

  // Bahasa Inggris
  'b. ing': { kodeInduk: 'BING', namaResmi: 'Bahasa Inggris' },
  'b.ing': { kodeInduk: 'BING', namaResmi: 'Bahasa Inggris' },
  'b ing': { kodeInduk: 'BING', namaResmi: 'Bahasa Inggris' },
  'bahasa inggris': { kodeInduk: 'BING', namaResmi: 'Bahasa Inggris' },
  'bhs inggris': { kodeInduk: 'BING', namaResmi: 'Bahasa Inggris' },
  'bhs. inggris': { kodeInduk: 'BING', namaResmi: 'Bahasa Inggris' },
  english: { kodeInduk: 'BING', namaResmi: 'Bahasa Inggris' },

  // Sains & IPS
  biologi: { kodeInduk: 'BIO', namaResmi: 'Biologi' },
  bio: { kodeInduk: 'BIO', namaResmi: 'Biologi' },
  ekonomi: { kodeInduk: 'EKO', namaResmi: 'Ekonomi' },
  eko: { kodeInduk: 'EKO', namaResmi: 'Ekonomi' },
  'ips ekonomi': { kodeInduk: 'EKO', namaResmi: 'Ekonomi' },
  fisika: { kodeInduk: 'FIS', namaResmi: 'Fisika' },
  fis: { kodeInduk: 'FIS', namaResmi: 'Fisika' },
  geografi: { kodeInduk: 'GEO', namaResmi: 'Geografi' },
  geo: { kodeInduk: 'GEO', namaResmi: 'Geografi' },
  informatika: { kodeInduk: 'INF', namaResmi: 'Informatika' },
  inf: { kodeInduk: 'INF', namaResmi: 'Informatika' },
  kimia: { kodeInduk: 'KIM', namaResmi: 'Kimia' },
  kim: { kodeInduk: 'KIM', namaResmi: 'Kimia' },
  sejarah: { kodeInduk: 'SEJ', namaResmi: 'Sejarah' },
  sej: { kodeInduk: 'SEJ', namaResmi: 'Sejarah' },
  'sejarah indonesia': { kodeInduk: 'SEJ', namaResmi: 'Sejarah' },
  sosiologi: { kodeInduk: 'SOS', namaResmi: 'Sosiologi' },
  sos: { kodeInduk: 'SOS', namaResmi: 'Sosiologi' },

  // Agama, Pancasila, PJOK, Seni, Mulok
  'pai bp': { kodeInduk: 'PAIBP', namaResmi: 'Pendidikan Agama Islam dan Budi Pekerti' },
  'pai & bp': { kodeInduk: 'PAIBP', namaResmi: 'Pendidikan Agama Islam dan Budi Pekerti' },
  'pai dan bp': { kodeInduk: 'PAIBP', namaResmi: 'Pendidikan Agama Islam dan Budi Pekerti' },
  pai: { kodeInduk: 'PAIBP', namaResmi: 'Pendidikan Agama Islam dan Budi Pekerti' },
  'pendidikan agama islam': { kodeInduk: 'PAIBP', namaResmi: 'Pendidikan Agama Islam dan Budi Pekerti' },
  'pendidikan agama islam dan budi pekerti': { kodeInduk: 'PAIBP', namaResmi: 'Pendidikan Agama Islam dan Budi Pekerti' },
  pjok: { kodeInduk: 'PJOK', namaResmi: 'Pendidikan Jasmani, Olahraga, dan Kesehatan' },
  penjas: { kodeInduk: 'PJOK', namaResmi: 'Pendidikan Jasmani, Olahraga, dan Kesehatan' },
  penjasorkes: { kodeInduk: 'PJOK', namaResmi: 'Pendidikan Jasmani, Olahraga, dan Kesehatan' },
  'pendidikan jasmani': { kodeInduk: 'PJOK', namaResmi: 'Pendidikan Jasmani, Olahraga, dan Kesehatan' },
  'pendidikan jasmani, olahraga, dan kesehatan': { kodeInduk: 'PJOK', namaResmi: 'Pendidikan Jasmani, Olahraga, dan Kesehatan' },
  pp: { kodeInduk: 'PP', namaResmi: 'Pendidikan Pancasila' },
  pancasila: { kodeInduk: 'PP', namaResmi: 'Pendidikan Pancasila' },
  'pendidikan pancasila': { kodeInduk: 'PP', namaResmi: 'Pendidikan Pancasila' },
  pkn: { kodeInduk: 'PP', namaResmi: 'Pendidikan Pancasila' },
  ppkn: { kodeInduk: 'PP', namaResmi: 'Pendidikan Pancasila' },
  'pendidikan kewarganegaraan': { kodeInduk: 'PP', namaResmi: 'Pendidikan Pancasila' },
  sb: { kodeInduk: 'SB', namaResmi: 'Seni Budaya' },
  sbk: { kodeInduk: 'SB', namaResmi: 'Seni Budaya' },
  'seni budaya': { kodeInduk: 'SB', namaResmi: 'Seni Budaya' },
  'seni teater': { kodeInduk: 'SB', namaResmi: 'Seni Budaya' },
  'seni rupa': { kodeInduk: 'SB', namaResmi: 'Seni Budaya' },
  'seni musik': { kodeInduk: 'SB', namaResmi: 'Seni Budaya' },
  'seni tari': { kodeInduk: 'SB', namaResmi: 'Seni Budaya' },
  'muatan lokal': { kodeInduk: 'MULOK', namaResmi: 'Muatan Lokal' },
  mulok: { kodeInduk: 'MULOK', namaResmi: 'Muatan Lokal' },
};

const ROMAN_GRADE_MAP: Record<string, string> = {
  xii: '12',
  xi: '11',
  x: '10',
  ix: '9',
  viii: '8',
  vii: '7',
};

/**
 * Extracts grade level ('10' | '11' | '12' | null) from class or subject text.
 */
export function parseTingkatFromText(text?: string | null): '10' | '11' | '12' | null {
  const n = (text || '').trim();
  if (!n) return null;
  if (/(^|[^a-z0-9])(xii|12)($|[^a-z0-9])/i.test(n) || /^(xii|12)[a-z0-9_-]/i.test(n)) return '12';
  if (/(^|[^a-z0-9])(xi|11)($|[^a-z0-9])/i.test(n) || /^(xi|11)[a-z0-9_-]/i.test(n)) return '11';
  if (/(^|[^a-z0-9])(x|10)($|[^a-z0-9])/i.test(n) || /^(x|10)[a-z0-9_-]/i.test(n)) return '10';
  if (/\bfase\s*e\b/i.test(n)) return '10';
  return null;
}

/**
 * Normalizes a class string so parallel classes remain strictly distinct
 * ("X-A" === "10 A" === "x_a", while "X-A" !== "X-B" and "X-A" !== "XI-A").
 */
export function normalizeKelasKey(kelas?: string | null): string {
  const trimmed = (kelas || '').trim().toLowerCase();
  if (!trimmed || trimmed === '-') return '';
  return trimmed
    .replace(/^kelas\s+/i, '')
    .replace(/[\s\-_.]+/g, '')
    .replace(/^(xii|xi|x|ix|viii|vii)/i, (m) => ROMAN_GRADE_MAP[m.toLowerCase()] || m);
}

/**
 * Strips legacy class prefix ("X Merdeka_MTK" -> "MTK") and trailing grade suffix.
 */
export function extractCoreMapelName(rawMapel?: string | null): string {
  const trimmed = (rawMapel || '').trim();
  if (!trimmed) return '';
  let core = trimmed.includes('_') ? (trimmed.split('_').pop() || '').trim() : trimmed;
  core = core
    .replace(/\s*[-–(]?\s*(?:kelas\s+)?(?:XII|XI|X|10|11|12)(?:\s+merdeka)?(?:\s+[A-Z0-9]+)?\)?\s*$/i, '')
    .trim();
  return core || trimmed;
}

/**
 * Derives canonical (kodeInduk, tingkat, kodeMapel, namaResmi) purely from text.
 */
export function deriveMapelMeta(rawMapel?: string | null, kelas?: string | null): DerivedMapelMeta {
  const raw = (rawMapel || '').trim();
  if (!raw || raw === '-' || raw.toLowerCase() === 'jurnal kegiatan') {
    return { kodeInduk: null, tingkat: null, kodeMapel: null, namaResmi: raw };
  }

  // If raw already looks like a structured code (e.g. "MTK-10", "BINDO-11")
  const codeMatch = raw.match(/^([A-Z]{2,10})-(10|11|12)$/i);
  const tingkat = (codeMatch?.[2] as '10' | '11' | '12' | undefined)
    || parseTingkatFromText(kelas)
    || parseTingkatFromText(raw);

  if (codeMatch) {
    const induk = codeMatch[1].toUpperCase();
    const matchedEntry = Object.values(CANONICAL_MAPEL_ALIASES).find((e) => e.kodeInduk === induk);
    return {
      kodeInduk: induk,
      tingkat,
      kodeMapel: `${induk}-${codeMatch[2]}`,
      namaResmi: matchedEntry?.namaResmi || induk,
    };
  }

  const core = extractCoreMapelName(raw);
  const lower = core.toLowerCase().replace(/\s+/g, ' ').trim();
  const alias = CANONICAL_MAPEL_ALIASES[lower];

  if (alias) {
    return {
      kodeInduk: alias.kodeInduk,
      tingkat,
      kodeMapel: tingkat ? `${alias.kodeInduk}-${tingkat}` : alias.kodeInduk,
      namaResmi: alias.namaResmi,
    };
  }

  const slug = core.replace(/[^a-zA-Z0-9]+/g, '').toUpperCase().slice(0, 8) || 'MAPEL';
  return {
    kodeInduk: slug,
    tingkat,
    kodeMapel: tingkat ? `${slug}-${tingkat}` : slug,
    namaResmi: core,
  };
}

/**
 * Resolves the canonical kode_mapel using master data_mapel first, then deterministic derivation.
 */
export function resolveKodeMapel(
  rawMapel?: string | null,
  kelas?: string | null,
  masterList?: MasterMapelMeta[]
): string | null {
  const raw = (rawMapel || '').trim();
  if (!raw || raw === '-' || raw.toLowerCase() === 'jurnal kegiatan') return null;

  const targetTingkat = parseTingkatFromText(kelas) || parseTingkatFromText(raw);
  const rawLower = raw.toLowerCase();

  if (masterList && masterList.length > 0) {
    // 1. Direct kode_mapel match
    const byCode = masterList.find(
      (m) => m.kode_mapel && m.kode_mapel.trim().toLowerCase() === rawLower
    );
    if (byCode?.kode_mapel) return byCode.kode_mapel.trim();

    // 2. Exact legacy name / official name match (prefer matching tingkat if provided)
    const nameMatches = masterList.filter((m) => {
      const candidates = [m.nama_mata_pelajaran, m.nama_mapel, m.nama_resmi]
        .filter(Boolean)
        .map((s) => s!.trim().toLowerCase());
      return candidates.includes(rawLower);
    });
    if (nameMatches.length > 0) {
      const tingkatMatch = targetTingkat
        ? nameMatches.find((m) => {
            const mTingkat = m.tingkat || parseTingkatFromText(m.kategori || m.kelompok || m.nama_mapel);
            return mTingkat === targetTingkat;
          })
        : null;
      const chosen = tingkatMatch || nameMatches[0];
      if (chosen?.kode_mapel) return chosen.kode_mapel.trim();
    }
  }

  const derived = deriveMapelMeta(raw, kelas);

  // 3. Match derived kode_mapel against masterList
  if (derived.kodeMapel && masterList && masterList.length > 0) {
    const byDerived = masterList.find(
      (m) => m.kode_mapel && m.kode_mapel.trim().toUpperCase() === derived.kodeMapel!.toUpperCase()
    );
    if (byDerived?.kode_mapel) return byDerived.kode_mapel.trim();
  }

  return derived.kodeMapel;
}

/**
 * Returns ONLY the official subject name (e.g. "Matematika Wajib") — used in E-Rapor
 * and clean display headers without any code or class prefix/suffix.
 */
export function resolveNamaResmiMapel(
  rawMapel?: string | null,
  kodeMapel?: string | null,
  masterList?: MasterMapelMeta[],
  kelas?: string | null
): string {
  const code = (kodeMapel || '').trim() || resolveKodeMapel(rawMapel, kelas, masterList);

  if (code && masterList && masterList.length > 0) {
    const byCode = masterList.find(
      (m) => m.kode_mapel && m.kode_mapel.trim().toUpperCase() === code.toUpperCase()
    );
    if (byCode?.nama_resmi && byCode.nama_resmi.trim()) {
      return byCode.nama_resmi.trim();
    }
  }

  if (rawMapel && masterList && masterList.length > 0) {
    const rawLower = rawMapel.trim().toLowerCase();
    const byName = masterList.find((m) =>
      [m.nama_mata_pelajaran, m.nama_mapel, m.nama_resmi]
        .filter(Boolean)
        .some((s) => s!.trim().toLowerCase() === rawLower)
    );
    if (byName?.nama_resmi && byName.nama_resmi.trim()) {
      return byName.nama_resmi.trim();
    }
  }

  return deriveMapelMeta(rawMapel || code, kelas).namaResmi || (rawMapel || '').trim();
}

/**
 * Formats operational UI label: "<Official Name> [<kode_mapel>]" (e.g. "Matematika Wajib [MTK-10]").
 */
export function formatMapelOperationalLabel(
  rawMapel?: string | null,
  kodeMapel?: string | null,
  masterList?: MasterMapelMeta[],
  kelas?: string | null
): string {
  const code = (kodeMapel || '').trim() || resolveKodeMapel(rawMapel, kelas, masterList);
  const resmi = resolveNamaResmiMapel(rawMapel, code, masterList, kelas);
  if (!resmi) return code || '';
  return code ? `${resmi} [${code}]` : resmi;
}

export interface MapelScopeRecord {
  kode_mapel?: string | null;
  mapel?: string | null;
  nama_mapel?: string | null;
  mata_pelajaran?: string | null;
  kelas?: string | null;
}

/**
 * Strictly checks whether two records belong to the exact same (kode_mapel, kelas) scope.
 * Guarantees parallel classes (X-A vs X-B) and different grades (X vs XI vs XII) never collide.
 */
export function isSameMapelScope(
  a: MapelScopeRecord,
  b: MapelScopeRecord,
  masterList?: MasterMapelMeta[]
): boolean {
  const kA = normalizeKelasKey(a.kelas);
  const kB = normalizeKelasKey(b.kelas);
  if (!kA || !kB || kA !== kB) return false;

  const rawA = a.mapel || a.nama_mapel || a.mata_pelajaran || '';
  const rawB = b.mapel || b.nama_mapel || b.mata_pelajaran || '';
  const codeA = (a.kode_mapel || '').trim() || resolveKodeMapel(rawA, a.kelas, masterList);
  const codeB = (b.kode_mapel || '').trim() || resolveKodeMapel(rawB, b.kelas, masterList);

  if (codeA && codeB) {
    return codeA.toUpperCase() === codeB.toUpperCase();
  }

  const coreA = extractCoreMapelName(rawA).toLowerCase();
  const coreB = extractCoreMapelName(rawB).toLowerCase();
  return Boolean(coreA && coreB && coreA === coreB);
}
