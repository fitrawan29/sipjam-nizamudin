import { supabase, isSchemaCacheOrMissingTableError } from './supabaseClient';
import { isCalendarRowCoveringDate, UNIVERSAL_SCHOOL_ID } from './kalenderHoliday';

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<any>>();
const inFlightRequests = new Map<string, Promise<any>>();
const unavailableEntities = new Map<string, number>();

const STORAGE_PREFIX = 'sipjam_sdc_v1_';
const UNAVAILABLE_TTL_MS = 24 * 60 * 60 * 1000;

function isRealBrowserStorageAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.sessionStorage !== 'undefined' &&
    (typeof process === 'undefined' || !(process as any).versions?.node)
  );
}

function getPersistentStorage(): Storage | null {
  if (!isRealBrowserStorageAvailable()) return null;
  try {
    if (typeof window.localStorage !== 'undefined') return window.localStorage;
  } catch (_) {}
  return window.sessionStorage;
}

export function isOptionalEntityUnavailable(entityKey: string): boolean {
  const now = Date.now();
  const memExp = unavailableEntities.get(entityKey);
  if (memExp && memExp > now) return true;
  if (memExp) unavailableEntities.delete(entityKey);

  const storage = getPersistentStorage();
  if (storage) {
    try {
      const raw = storage.getItem(`${STORAGE_PREFIX}unavail_${entityKey}`);
      if (raw) {
        const exp = Number(raw);
        if (Number.isFinite(exp) && exp > now) {
          unavailableEntities.set(entityKey, exp);
          return true;
        }
        storage.removeItem(`${STORAGE_PREFIX}unavail_${entityKey}`);
      }
    } catch (_) {}
  }
  return false;
}

export function markOptionalEntityUnavailable(entityKey: string): void {
  const exp = Date.now() + UNAVAILABLE_TTL_MS;
  unavailableEntities.set(entityKey, exp);
  const storage = getPersistentStorage();
  if (storage) {
    try {
      storage.setItem(`${STORAGE_PREFIX}unavail_${entityKey}`, String(exp));
    } catch (_) {}
  }
}

export async function fetchWithCache<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>,
  options?: { forceFresh?: boolean; persistSession?: boolean; persistLocal?: boolean }
): Promise<T> {
  const now = Date.now();
  const forceFresh = Boolean(options?.forceFresh);
  const persistLocal = Boolean(options?.persistLocal);
  const persistSession = options?.persistSession !== false;

  if (!forceFresh) {
    const mem = memoryCache.get(key);
    if (mem && mem.expiresAt > now) {
      return mem.data as T;
    }

    if (persistLocal && isRealBrowserStorageAvailable()) {
      const localStore = getPersistentStorage();
      if (localStore) {
        try {
          const raw = localStore.getItem(`${STORAGE_PREFIX}${key}`);
          if (raw) {
            const parsed = JSON.parse(raw) as CacheEntry<T>;
            if (parsed && parsed.expiresAt > now) {
              memoryCache.set(key, parsed);
              return parsed.data;
            }
            localStore.removeItem(`${STORAGE_PREFIX}${key}`);
          }
        } catch (_) {}
      }
    }

    if (persistSession && isRealBrowserStorageAvailable()) {
      try {
        const raw = window.sessionStorage.getItem(`${STORAGE_PREFIX}${key}`);
        if (raw) {
          const parsed = JSON.parse(raw) as CacheEntry<T>;
          if (parsed && parsed.expiresAt > now) {
            memoryCache.set(key, parsed);
            return parsed.data;
          }
          window.sessionStorage.removeItem(`${STORAGE_PREFIX}${key}`);
        }
      } catch (_) {}
    }
  }

  const existingInFlight = inFlightRequests.get(key);
  if (existingInFlight) {
    return existingInFlight as Promise<T>;
  }

  const promise = (async () => {
    try {
      const data = await fetcher();
      const entry: CacheEntry<T> = { data, expiresAt: Date.now() + ttlMs };
      memoryCache.set(key, entry);
      if ((persistLocal || persistSession) && isRealBrowserStorageAvailable()) {
        try {
          const serialized = JSON.stringify(entry);
          // Avoid blowing browser storage quota on oversized payloads
          if (serialized.length < 250_000) {
            if (persistLocal) {
              getPersistentStorage()?.setItem(`${STORAGE_PREFIX}${key}`, serialized);
            } else if (persistSession) {
              window.sessionStorage.setItem(`${STORAGE_PREFIX}${key}`, serialized);
            }
          }
        } catch (_) {}
      }
      return data;
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, promise);
  return promise;
}

export function invalidateSchoolDataCache(keySubstring?: string): void {
  for (const k of Array.from(memoryCache.keys())) {
    if (!keySubstring || k.includes(keySubstring)) {
      memoryCache.delete(k);
    }
  }
  if (isRealBrowserStorageAvailable()) {
    const stores: Storage[] = [window.sessionStorage];
    const localStore = getPersistentStorage();
    if (localStore && localStore !== window.sessionStorage) {
      stores.push(localStore);
    }
    for (const store of stores) {
      try {
        for (let i = store.length - 1; i >= 0; i--) {
          const storageKey = store.key(i);
          if (!storageKey || !storageKey.startsWith(STORAGE_PREFIX)) continue;
          const innerKey = storageKey.slice(STORAGE_PREFIX.length);
          if (innerKey.startsWith('unavail_')) continue;
          if (!keySubstring || innerKey.includes(keySubstring)) {
            store.removeItem(storageKey);
          }
        }
      } catch (_) {}
    }
  }
}

// Invalidate ONLY on explicit data mutations (NOT on websocket initial connect or window focus)
if (typeof window !== 'undefined') {
  window.addEventListener('sipjam:guru_updated', () => {
    invalidateSchoolDataCache('data_guru');
    invalidateSchoolDataCache('wali_kelas');
  });
  window.addEventListener('sipjam:kelas-updated', () => {
    invalidateSchoolDataCache('wali_kelas');
    invalidateSchoolDataCache('jadwal_pelajaran');
  });
  window.addEventListener('sipjam:kalender_updated', () => {
    invalidateSchoolDataCache('kalender');
  });
}

const TTL_5M = 15 * 60 * 1000;
const TTL_10M = 30 * 60 * 1000;
const TTL_3M = 10 * 60 * 1000;
const TTL_LOCAL_MASTER = 4 * 60 * 60 * 1000; // 4 hours in localStorage; invalidated immediately on Realtime/mutation events

export async function getCachedPengaturan(
  sekolahId?: string | null,
  options?: { forceFresh?: boolean }
): Promise<any[]> {
  const sid = sekolahId || 'global';
  return fetchWithCache(
    `pengaturan:${sid}`,
    TTL_LOCAL_MASTER,
    async () => {
      let query = supabase
        .from('pengaturan')
        .select('id, key, value, aturan_kehadiran_guru, guru_hanya_mengajar, jam_pulang_jumat, email_tujuan_upload, sekolah_id');
      if (sekolahId) {
        query = query.eq('sekolah_id', sekolahId);
      }
      const { data, error } = await query;
      if (error && isSchemaCacheOrMissingTableError(error)) {
        let fb = supabase.from('pengaturan').select('id, key, value, sekolah_id');
        if (sekolahId) fb = fb.eq('sekolah_id', sekolahId);
        const fbRes = await fb;
        return fbRes.data || [];
      }
      return data || [];
    },
    { ...options, persistLocal: true }
  );
}

export async function getCachedSekolahProfile(
  sekolahId: string,
  options?: { forceFresh?: boolean }
): Promise<any | null> {
  if (!sekolahId) return null;
  return fetchWithCache(
    `sekolah:${sekolahId}`,
    TTL_LOCAL_MASTER,
    async () => {
      const { data } = await supabase
        .from('sekolah')
        .select('id, nama, alamat, npsn, kota_kabupaten, provinsi, logo_url, logo_kiri_url, logo_kanan_url, mode_jurnal, mode_presensi_siswa, nama_kepala_sekolah, nip_kepala_sekolah, status')
        .eq('id', sekolahId)
        .maybeSingle();
      return data || null;
    },
    { ...options, persistLocal: true }
  );
}

export async function getCachedDataGuru(
  sekolahId?: string | null,
  options?: { forceFresh?: boolean }
): Promise<any[]> {
  const sid = sekolahId || 'global';
  try {
    return await fetchWithCache(
      `data_guru:${sid}`,
      TTL_LOCAL_MASTER,
      async () => {
        let query = supabase
          .from('data_guru')
          .select('id, nip, nama_guru, mata_pelajaran, no_hp, status, email, sekolah_id, wajib_hadir_hanya_mengajar, user_id')
          .order('nama_guru', { ascending: true });
        if (sekolahId) {
          query = query.eq('sekolah_id', sekolahId);
        }
        const { data, error } = await query;
        if (error) {
          if (isSchemaCacheOrMissingTableError(error)) {
            let fb = supabase
              .from('data_guru')
              .select('*')
              .order('nama_guru', { ascending: true });
            if (sekolahId) fb = fb.eq('sekolah_id', sekolahId);
            const fbRes = await fb;
            if (fbRes.error) throw fbRes.error;
            return fbRes.data || [];
          }
          throw error;
        }
        return data || [];
      },
      { ...options, persistLocal: true }
    );
  } catch (err) {
    console.warn('[schoolDataCache] Failed fetching data_guru (not cached):', err);
    return [];
  }
}

export async function getCachedJadwalPelajaran(
  sekolahId?: string | null,
  options?: { forceFresh?: boolean }
): Promise<any[]> {
  const sid = sekolahId || 'global';
  try {
    return await fetchWithCache(
      `jadwal_pelajaran:${sid}`,
      TTL_LOCAL_MASTER,
      async () => {
        let query = supabase
          .from('jadwal_pelajaran')
          .select('id, hari, jam_mulai, jam_selesai, kelas, mata_pelajaran, mapel, nama_guru, user_id, sekolah_id')
          .order('kelas', { ascending: true });
        if (sekolahId) {
          query = query.eq('sekolah_id', sekolahId);
        }
        const { data, error } = await query;
        if (error) {
          if (isSchemaCacheOrMissingTableError(error)) {
            let fb = supabase
              .from('jadwal_pelajaran')
              .select('*')
              .order('kelas', { ascending: true });
            if (sekolahId) fb = fb.eq('sekolah_id', sekolahId);
            const fbRes = await fb;
            if (fbRes.error) throw fbRes.error;
            return fbRes.data || [];
          }
          throw error;
        }
        return data || [];
      },
      { ...options, persistLocal: true }
    );
  } catch (err) {
    console.warn('[schoolDataCache] Failed fetching jadwal_pelajaran (not cached):', err);
    return [];
  }
}

export async function getCachedKalenderToday(
  todayStr: string,
  sekolahId?: string | null,
  options?: { forceFresh?: boolean }
): Promise<any[]> {
  const sid = sekolahId || 'global';
  return fetchWithCache(
    `kalender:${sid}:${todayStr}`,
    TTL_LOCAL_MASTER,
    async () => {
      let query = supabase
        .from('kalender_pendidikan')
        .select('id, tanggal, tanggal_mulai, tanggal_selesai, tipe, keterangan, sekolah_id');
      if (sekolahId) {
        query = query.or(
          `sekolah_id.eq.${sekolahId},sekolah_id.is.null,sekolah_id.eq.${UNIVERSAL_SCHOOL_ID}`
        );
      }
      const { data, error } = await query;
      if (error && isSchemaCacheOrMissingTableError(error)) {
        let fbQuery = supabase
          .from('kalender_pendidikan')
          .select('id, tanggal, tipe, keterangan, sekolah_id');
        if (sekolahId) {
          fbQuery = fbQuery.or(
            `sekolah_id.eq.${sekolahId},sekolah_id.is.null,sekolah_id.eq.${UNIVERSAL_SCHOOL_ID}`
          );
        }
        const { data: fbData } = await fbQuery;
        return (fbData || []).filter((row: any) => isCalendarRowCoveringDate(row, todayStr));
      }
      return (data || []).filter((row: any) => isCalendarRowCoveringDate(row, todayStr));
    },
    { ...options, persistLocal: true }
  );
}

export async function getCachedSistemBlokToday(
  todayStr: string,
  sekolahId?: string | null,
  options?: { forceFresh?: boolean }
): Promise<any[]> {
  const sid = sekolahId || 'global';
  return fetchWithCache(
    `sistem_blok:${sid}:${todayStr}`,
    TTL_3M,
    async () => {
      let query = supabase
        .from('sistem_blok')
        .select('*')
        .lte('tanggal_mulai', todayStr)
        .gte('tanggal_selesai', todayStr)
        .order('created_at', { ascending: false });
      if (sekolahId) {
        query = query.eq('sekolah_id', sekolahId);
      }
      const { data } = await query;
      return data || [];
    },
    options
  );
}

export async function getCachedPenugasanPiket(
  hari: string,
  sekolahId?: string | null,
  options?: { forceFresh?: boolean }
): Promise<any[]> {
  const sid = sekolahId || 'global';
  return fetchWithCache(
    `penugasan_piket:${sid}:${hari}`,
    TTL_5M,
    async () => {
      let query = supabase
        .from('penugasan_piket')
        .select('id, hari, guru_nama, guru_nip, guru_id, tipe_petugas, sekolah_id')
        .eq('hari', hari)
        .eq('tipe_petugas', 'Guru');
      if (sekolahId) {
        query = query.eq('sekolah_id', sekolahId);
      }
      const { data, error } = await query;
      if (error && isSchemaCacheOrMissingTableError(error)) {
        let fb = supabase
          .from('penugasan_piket')
          .select('*')
          .eq('hari', hari)
          .eq('tipe_petugas', 'Guru');
        if (sekolahId) fb = fb.eq('sekolah_id', sekolahId);
        const fbRes = await fb;
        return fbRes.data || [];
      }
      return data || [];
    },
    options
  );
}

export async function getCachedJadwalPiket(
  hari: string,
  sekolahId?: string | null,
  options?: { forceFresh?: boolean }
): Promise<any[]> {
  const sid = sekolahId || 'global';
  return fetchWithCache(
    `jadwal_piket:${sid}:${hari}`,
    TTL_5M,
    async () => {
      let query = supabase
        .from('jadwal_piket')
        .select('id, hari, daftar_guru, sekolah_id')
        .eq('hari', hari);
      if (sekolahId) {
        query = query.eq('sekolah_id', sekolahId);
      }
      const { data } = await query;
      return data || [];
    },
    options
  );
}

export async function getCachedWaliKelas(
  sekolahId?: string | null,
  options?: { forceFresh?: boolean }
): Promise<any[]> {
  const sid = sekolahId || 'global';
  try {
    return await fetchWithCache(
      `wali_kelas:${sid}`,
      TTL_LOCAL_MASTER,
      async () => {
        let query = supabase
          .from('wali_kelas')
          .select('id, kelas, nama_guru, guru_id, nip, tahun_ajaran, sekolah_id');
        if (sekolahId) {
          query = query.eq('sekolah_id', sekolahId);
        }
        const { data, error } = await query;
        if (error) {
          if (isSchemaCacheOrMissingTableError(error)) {
            let fb = supabase.from('wali_kelas').select('*');
            if (sekolahId) fb = fb.eq('sekolah_id', sekolahId);
            const fbRes = await fb;
            if (fbRes.error) throw fbRes.error;
            return fbRes.data || [];
          }
          throw error;
        }
        return data || [];
      },
      { ...options, persistLocal: true }
    );
  } catch (err) {
    console.warn('[schoolDataCache] Failed fetching wali_kelas (not cached):', err);
    return [];
  }
}
