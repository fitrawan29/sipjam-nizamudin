import { supabase } from './supabaseClient';
import { notifyDailyStateMutated } from './workflow';
import { invalidateSchoolDataCache } from './schoolDataCache';

export type OperationalTable =
  | 'presensi_guru'
  | 'jurnal_pembelajaran'
  | 'jurnal_bk'
  | 'laporan_piket'
  | 'presensi_siswa'
  | 'absensi'
  | 'pengaturan'
  | 'data_guru'
  | 'pengumuman';

export type RealtimeEventType = 'INSERT' | 'UPDATE' | 'DELETE';

export interface RealtimeChangeEvent {
  table: OperationalTable;
  eventType: RealtimeEventType;
  new: Record<string, any> | null;
  old: Record<string, any> | null;
  sekolahId: string;
  receivedAt: number;
}

export type RealtimeHubStatus = 'IDLE' | 'CONNECTING' | 'SUBSCRIBED' | 'DISCONNECTED';

type TableListener = (event: RealtimeChangeEvent) => void;
type StatusListener = (status: RealtimeHubStatus, reconnected: boolean) => void;

const OPERATIONAL_TABLES: OperationalTable[] = [
  'presensi_guru',
  'jurnal_pembelajaran',
  'jurnal_bk',
  'laporan_piket',
  'presensi_siswa',
  'absensi',
  'pengaturan',
  'data_guru',
  'pengumuman',
];

const DAILY_STATE_TABLES = new Set<OperationalTable>([
  'presensi_guru',
  'jurnal_pembelajaran',
  'jurnal_bk',
  'laporan_piket',
]);

const tableListeners = new Map<OperationalTable, Set<TableListener>>();
const statusListeners = new Set<StatusListener>();

let activeChannel: any = null;
let activeSekolahId: string | null = null;
let activeUserRef: { id?: string; nama?: string; role?: string } | null = null;
let hubStatus: RealtimeHubStatus = 'IDLE';
let refCount = 0;
let hiddenPauseTimer: ReturnType<typeof setTimeout> | null = null;
let isPausedForHidden = false;
let visibilityBound = false;
const HIDDEN_PAUSE_MS = 60_000;

function setHubStatus(next: RealtimeHubStatus, reconnected = false) {
  hubStatus = next;
  statusListeners.forEach((fn) => {
    try {
      fn(next, reconnected);
    } catch (_) {}
  });
}

export function getRealtimeHubStatus(): RealtimeHubStatus {
  return hubStatus;
}

export function normalizePersonName(name?: string | null): string {
  return String(name || '').split(',')[0].trim().toLowerCase();
}

export function matchesUserRecord(
  payload: { new?: Record<string, any> | null; old?: Record<string, any> | null },
  user?: { id?: string; nama?: string } | null
): boolean {
  if (!user) return false;
  const rec = payload?.new || payload?.old;
  if (!rec) return true;
  if (user.id && (rec.user_id === user.id || rec.guru_id === user.id)) return true;
  const recName = normalizePersonName(rec.nama_guru || rec.guru_pelapor);
  if (!recName) return true; // DELETE payload without REPLICA IDENTITY FULL
  const myName = normalizePersonName(user.nama);
  return Boolean(myName && (recName === myName || recName.includes(myName) || myName.includes(recName)));
}

export function applyRowPatch<T extends Record<string, any>>(
  rows: T[],
  event: Pick<RealtimeChangeEvent, 'eventType' | 'new' | 'old'>,
  idField = 'id'
): { rows: T[]; matched: boolean } {
  if (event.eventType === 'DELETE') {
    const targetId = event.old?.[idField];
    if (targetId === undefined || targetId === null) {
      return { rows, matched: false };
    }
    const next = rows.filter((row) => row?.[idField] !== targetId);
    return { rows: next, matched: next.length !== rows.length };
  }

  const incoming = event.new as T | null;
  if (!incoming) {
    return { rows, matched: false };
  }

  const incomingId = incoming[idField];
  if (incomingId !== undefined && incomingId !== null) {
    const idx = rows.findIndex((row) => row?.[idField] === incomingId);
    if (idx >= 0) {
      const next = rows.slice();
      next[idx] = { ...next[idx], ...incoming };
      return { rows: next, matched: true };
    }
  }

  return { rows: [incoming, ...rows], matched: true };
}

function dispatchTableEvent(table: OperationalTable, rawPayload: any, sekolahId: string) {
  const eventType = String(rawPayload?.eventType || 'UPDATE').toUpperCase() as RealtimeEventType;
  const event: RealtimeChangeEvent = {
    table,
    eventType,
    new: rawPayload?.new && Object.keys(rawPayload.new).length > 0 ? rawPayload.new : null,
    old: rawPayload?.old && Object.keys(rawPayload.old).length > 0 ? rawPayload.old : null,
    sekolahId,
    receivedAt: Date.now(),
  };

  if (DAILY_STATE_TABLES.has(table) && matchesUserRecord(event, activeUserRef)) {
    notifyDailyStateMutated({ table, eventType, fromRealtime: true });
  }

  if (table === 'pengaturan') {
    invalidateSchoolDataCache('pengaturan');
    invalidateSchoolDataCache('sekolah');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sipjam:config_updated', { detail: { sekolah_id: sekolahId, fromRealtime: true } }));
    }
  } else if (table === 'data_guru') {
    invalidateSchoolDataCache('data_guru');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sipjam:guru_updated', { detail: { sekolah_id: sekolahId, fromRealtime: true } }));
    }
  }

  const listeners = tableListeners.get(table);
  if (listeners && listeners.size > 0) {
    listeners.forEach((fn) => {
      try {
        fn(event);
      } catch (_) {}
    });
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sipjam:realtime_patch', { detail: event }));
  }
}

function teardownActiveChannel() {
  if (!activeChannel) return;
  const ch = activeChannel;
  activeChannel = null;
  activeSekolahId = null;
  try {
    (supabase as any).realtime?._remove?.(ch);
    ch.unsubscribe();
  } catch (_) {
    try {
      supabase.removeChannel(ch);
    } catch (__) {}
  }
  setHubStatus('IDLE', false);
}

function openHubChannel(normalizedSchoolId: string) {
  teardownActiveChannel();
  activeSekolahId = normalizedSchoolId;
  setHubStatus('CONNECTING', false);

  const channelName = `sipjam-ops-${normalizedSchoolId}`;
  const existing = supabase.getChannels().find(
    (ch: any) => ch.topic === `realtime:${channelName}` || ch.topic === channelName
  );
  if (existing) {
    try {
      (supabase as any).realtime?._remove?.(existing);
      existing.unsubscribe();
    } catch (_) {
      supabase.removeChannel(existing);
    }
  }

  const rtFilter = { filter: `sekolah_id=eq.${normalizedSchoolId}` };
  let wasDisconnected = false;
  let builder = supabase.channel(channelName);

  for (const table of OPERATIONAL_TABLES) {
    builder = builder.on(
      'postgres_changes',
      { event: '*', schema: 'public', table, ...rtFilter },
      (payload: any) => dispatchTableEvent(table, payload, normalizedSchoolId)
    );
  }

  builder = builder.on('broadcast', { event: 'config_updated' }, () => {
    invalidateSchoolDataCache('pengaturan');
    invalidateSchoolDataCache('sekolah');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sipjam:config_updated', { detail: { sekolah_id: normalizedSchoolId, fromRealtime: true } }));
    }
  });

  activeChannel = builder.subscribe((status: string) => {
    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
      wasDisconnected = true;
      setHubStatus('DISCONNECTED', false);
    } else if (status === 'SUBSCRIBED') {
      const reconnected = wasDisconnected;
      wasDisconnected = false;
      setHubStatus('SUBSCRIBED', reconnected);
    }
  });
}

function handleHubVisibilityChange() {
  if (typeof document === 'undefined') return;
  if (document.visibilityState === 'hidden') {
    if (hiddenPauseTimer) clearTimeout(hiddenPauseTimer);
    hiddenPauseTimer = setTimeout(() => {
      if (document.visibilityState === 'hidden' && activeChannel && refCount > 0) {
        isPausedForHidden = true;
        const savedSchoolId = activeSekolahId;
        teardownActiveChannel();
        activeSekolahId = savedSchoolId;
      }
    }, HIDDEN_PAUSE_MS);
  } else if (document.visibilityState === 'visible') {
    if (hiddenPauseTimer) {
      clearTimeout(hiddenPauseTimer);
      hiddenPauseTimer = null;
    }
    if (isPausedForHidden && refCount > 0 && activeSekolahId) {
      isPausedForHidden = false;
      openHubChannel(activeSekolahId);
    }
  }
}

export function startSchoolRealtimeHub(
  sekolahId: string,
  user?: { id?: string; nama?: string; role?: string } | null
): () => void {
  const normalizedSchoolId = sekolahId || 'a0000000-0000-0000-0000-000000000001';
  activeUserRef = user || null;
  refCount += 1;

  if (typeof document !== 'undefined' && !visibilityBound) {
    document.addEventListener('visibilitychange', handleHubVisibilityChange);
    visibilityBound = true;
  }

  if (activeChannel && activeSekolahId === normalizedSchoolId) {
    return () => {
      refCount = Math.max(0, refCount - 1);
      if (refCount === 0) teardownActiveChannel();
    };
  }

  isPausedForHidden = false;
  openHubChannel(normalizedSchoolId);

  return () => {
    refCount = Math.max(0, refCount - 1);
    if (refCount === 0) {
      if (hiddenPauseTimer) {
        clearTimeout(hiddenPauseTimer);
        hiddenPauseTimer = null;
      }
      isPausedForHidden = false;
      teardownActiveChannel();
    }
  };
}

export function subscribeRealtimeTable(
  tables: OperationalTable | OperationalTable[],
  listener: TableListener
): () => void {
  const list = Array.isArray(tables) ? tables : [tables];
  for (const table of list) {
    let set = tableListeners.get(table);
    if (!set) {
      set = new Set<TableListener>();
      tableListeners.set(table, set);
    }
    set.add(listener);
  }
  return () => {
    for (const table of list) {
      tableListeners.get(table)?.delete(listener);
    }
  };
}

export function subscribeRealtimeStatus(listener: StatusListener): () => void {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}
