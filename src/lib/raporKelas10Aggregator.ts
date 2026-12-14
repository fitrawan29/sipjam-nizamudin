import {
  MasterMapelMeta,
  deriveMapelMeta,
  parseTingkatFromText,
  resolveKodeMapel,
} from './mapelResolver';

export interface RaporTpScoreInput {
  kode: string;
  deskripsi: string;
  score: number | null;
}

export interface RawRaporSubjectItem {
  namaMapel: string;
  kodeMapel?: string | null;
  nilaiAkhir: number;
  predikat: string;
  predikatBadge: string;
  deskripsiCapaian: string;
  tpScores?: RaporTpScoreInput[];
}

export interface FinalizedRaporSubjectItem {
  namaMapel: string;
  nilaiAkhir: number;
  predikat: string;
  predikatBadge: string;
  deskripsiCapaian: string;
}

export interface FinalizeRaporOptions {
  kelas?: string | null;
  studentName?: string;
  masterMapelList?: MasterMapelMeta[];
  describeCombinedTps?: (studentName: string, tpScores: RaporTpScoreInput[]) => string;
}

const IPA_KODE_INDUK = new Set(['BIO', 'FIS', 'KIM']);
const IPS_KODE_INDUK = new Set(['SOS', 'EKO', 'GEO', 'SEJ']);
const IPA_NAME_RE = /\b(biologi|fisika|kimia)\b/i;
const IPS_NAME_RE = /\b(sosiologi|ekonomi|geografi|sejarah)\b/i;

/**
 * Rounds a rapor score UP to the nearest integer while normalizing tiny
 * IEEE-754 floating-point artifacts (e.g. 85.00000000000001 -> 85, 84.1 -> 85).
 */
export function roundUpRaporScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.max(0, Math.min(100, value));
  const normalized = Number(clamped.toFixed(6));
  return Math.ceil(normalized);
}

/**
 * Computes Kurikulum Merdeka rapor predikat & Tailwind badge from final score.
 */
export function resolveRaporPredikat(score: number): { predikat: string; predikatBadge: string } {
  if (score >= 85) {
    return {
      predikat: 'Sangat Baik (A)',
      predikatBadge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    };
  }
  if (score >= 75) {
    return {
      predikat: 'Baik (B)',
      predikatBadge: 'bg-teal-500/15 text-[#0F766E] dark:text-teal-300',
    };
  }
  if (score >= 65) {
    return {
      predikat: 'Cukup (C)',
      predikatBadge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    };
  }
  return {
    predikat: 'Perlu Bimbingan (D)',
    predikatBadge: 'bg-red-500/15 text-red-700 dark:text-red-300',
  };
}

/**
 * Returns true if the given class label belongs to Grade 10 (Fase E).
 */
export function isKelas10(kelas?: string | null): boolean {
  return parseTingkatFromText(kelas) === '10';
}

function extractKodeInduk(rawCode?: string | null): string | null {
  const clean = (rawCode || '').trim().toUpperCase();
  if (!clean) return null;
  const match = clean.match(/^([A-Z]{2,10})-(?:10|11|12)$/);
  return match ? match[1] : clean;
}

/**
 * Classifies a subject into Kelas 10 integrated groups ('IPA' | 'IPS') or null.
 */
export function classifyKelas10Group(
  item: { namaMapel: string; kodeMapel?: string | null },
  masterMapelList?: MasterMapelMeta[],
  kelas?: string | null
): 'IPA' | 'IPS' | null {
  const nameClean = (item.namaMapel || '').trim();
  const nameLower = nameClean.toLowerCase();
  if (nameLower === 'ipa terpadu' || nameLower === 'ips terpadu') {
    return null;
  }

  const resolvedCode =
    (item.kodeMapel || '').trim() ||
    resolveKodeMapel(nameClean, kelas, masterMapelList) ||
    deriveMapelMeta(nameClean, kelas).kodeMapel;
  const kodeInduk = extractKodeInduk(resolvedCode) || deriveMapelMeta(nameClean, kelas).kodeInduk;

  if (kodeInduk && IPA_KODE_INDUK.has(kodeInduk)) return 'IPA';
  if (kodeInduk && IPS_KODE_INDUK.has(kodeInduk)) return 'IPS';

  if (IPA_NAME_RE.test(nameClean)) return 'IPA';
  if (IPS_NAME_RE.test(nameClean)) return 'IPS';

  return null;
}

function buildIntegratedEntry(
  groupName: 'IPA Terpadu' | 'IPS Terpadu',
  components: RawRaporSubjectItem[],
  options: FinalizeRaporOptions
): FinalizedRaporSubjectItem {
  const total = components.reduce((acc, item) => acc + item.nilaiAkhir, 0);
  const average = total / components.length;
  const nilaiAkhir = roundUpRaporScore(average);
  const { predikat, predikatBadge } = resolveRaporPredikat(nilaiAkhir);

  const combinedTps = components.flatMap((item) => item.tpScores || []);
  let deskripsiCapaian = '';
  if (combinedTps.length > 0 && options.describeCombinedTps) {
    deskripsiCapaian = options.describeCombinedTps(options.studentName || '', combinedTps);
  }
  if (!deskripsiCapaian || deskripsiCapaian === 'Belum ada data penilaian capaian pembelajaran.') {
    const firstValid = components.find(
      (c) => c.deskripsiCapaian && c.deskripsiCapaian.trim() && c.deskripsiCapaian !== 'Belum ada data penilaian capaian pembelajaran.'
    );
    deskripsiCapaian = firstValid?.deskripsiCapaian || 'Belum ada data penilaian capaian pembelajaran.';
  }

  return {
    namaMapel: groupName,
    nilaiAkhir,
    predikat,
    predikatBadge,
    deskripsiCapaian,
  };
}

/**
 * Finalizes rapor subject scores for display/export:
 * - For Grade 10 (Fase E): merges Biologi/Fisika/Kimia -> IPA Terpadu and
 *   Sosiologi/Ekonomi/Geografi/Sejarah -> IPS Terpadu using adaptive divisor
 *   (count of graded component subjects), then rounds UP to integer.
 * - For all grades (10, 11, 12): rounds UP every displayed subject score to an
 *   integer and synchronizes predikat & badge accordingly.
 */
export function finalizeRaporSubjectScores(
  items: RawRaporSubjectItem[],
  options: FinalizeRaporOptions = {}
): FinalizedRaporSubjectItem[] {
  if (!items || items.length === 0) return [];

  if (!isKelas10(options.kelas)) {
    return items.map((item) => {
      const nilaiAkhir = roundUpRaporScore(item.nilaiAkhir);
      const { predikat, predikatBadge } = resolveRaporPredikat(nilaiAkhir);
      return {
        namaMapel: item.namaMapel,
        nilaiAkhir,
        predikat,
        predikatBadge,
        deskripsiCapaian: item.deskripsiCapaian,
      };
    });
  }

  const ipaComponents: RawRaporSubjectItem[] = [];
  const ipsComponents: RawRaporSubjectItem[] = [];
  let firstIpaIdx = -1;
  let firstIpsIdx = -1;

  const classified = items.map((item, idx) => {
    const group = classifyKelas10Group(item, options.masterMapelList, options.kelas);
    if (group === 'IPA') {
      if (firstIpaIdx === -1) firstIpaIdx = idx;
      ipaComponents.push(item);
    } else if (group === 'IPS') {
      if (firstIpsIdx === -1) firstIpsIdx = idx;
      ipsComponents.push(item);
    }
    return { item, group, idx };
  });

  const result: FinalizedRaporSubjectItem[] = [];
  let ipaInserted = false;
  let ipsInserted = false;

  classified.forEach(({ item, group, idx }) => {
    if (group === 'IPA') {
      if (!ipaInserted && idx === firstIpaIdx && ipaComponents.length > 0) {
        result.push(buildIntegratedEntry('IPA Terpadu', ipaComponents, options));
        ipaInserted = true;
      }
      return;
    }
    if (group === 'IPS') {
      if (!ipsInserted && idx === firstIpsIdx && ipsComponents.length > 0) {
        result.push(buildIntegratedEntry('IPS Terpadu', ipsComponents, options));
        ipsInserted = true;
      }
      return;
    }

    const nameLower = item.namaMapel.trim().toLowerCase();
    if (nameLower === 'ipa terpadu' && ipaComponents.length > 0) return;
    if (nameLower === 'ips terpadu' && ipsComponents.length > 0) return;

    const nilaiAkhir = roundUpRaporScore(item.nilaiAkhir);
    const { predikat, predikatBadge } = resolveRaporPredikat(nilaiAkhir);
    result.push({
      namaMapel: item.namaMapel,
      nilaiAkhir,
      predikat,
      predikatBadge,
      deskripsiCapaian: item.deskripsiCapaian,
    });
  });

  return result;
}
