import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { fetchWithCache, invalidateSchoolDataCache } from '@/lib/schoolDataCache';
import { Pengumuman } from '@/types/database';
import { AppUser } from '@/types/user';

export function useBroadcasts(
  user: AppUser | null,
  isAdmin: boolean,
  isWaliKelas: boolean,
  syncKey?: number
) {
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [broadcastModalOpen, setBroadcastModalOpen] = useState<boolean>(false);
  const [allAnnouncements, setAllAnnouncements] = useState<Pengumuman[]>([]);
  const [unreadAnnouncements, setUnreadAnnouncements] = useState<Pengumuman[]>([]);
  const [readMap, setReadMap] = useState<Record<string, boolean>>({});

  const myUserId = String(user?.id || user?.username || user?.nama || 'user');

  const fetchBroadcasts = async (forceFresh = false) => {
    try {
      const sid = user?.sekolah_id || 'global';
      const annData = await fetchWithCache<Pengumuman[]>(
        `pengumuman:${sid}`,
        10 * 60 * 1000,
        async () => {
          let annQuery = supabase
            .from('pengumuman')
            .select('id, judul, konten, lampiran_url, mode, penulis_nama, penulis_role, sasaran, is_pinned, created_at, updated_at, sekolah_id')
            .order('is_pinned', { ascending: false })
            .order('created_at', { ascending: false })
            .limit(50);
          if (user?.sekolah_id) {
            annQuery = annQuery.eq('sekolah_id', user.sekolah_id);
          }
          const { data } = await annQuery;
          return (data || []) as Pengumuman[];
        },
        { forceFresh }
      );
      if (!annData) return;

      // Filter by sasaran based on role
      let filtered = annData as Pengumuman[];
      const normRole = (user?.role || '').toLowerCase().replace(/[\s_-]+/g, '');
      const isOrangTua = normRole === 'orangtua' || normRole === 'walimurid';
      if (!isAdmin) {
        filtered = filtered.filter(a => {
          if (!a.sasaran || a.sasaran === 'Semua') return true;
          if (isOrangTua) return a.sasaran === 'Orang Tua';
          if (a.sasaran === 'Guru') return true;
          if (isWaliKelas && a.sasaran === 'Wali Kelas') return true;
          return false;
        });
      }

      // Query read records bounded ONLY to currently active filtered announcements (prevents unbounded growth over 1 year)
      let readData: any[] | null = [];
      const activeIds = filtered.map((a: any) => a?.id).filter(Boolean);
      if (activeIds.length > 0) {
        let readQuery = supabase
          .from('pengumuman_dibaca')
          .select('pengumuman_id')
          .in('pengumuman_id', activeIds);
        if (user?.sekolah_id) {
          readQuery = readQuery.eq('sekolah_id', user.sekolah_id);
        }
        readQuery = readQuery.or(
          `user_id.eq."${myUserId}",user_id.eq."${user?.id || ''}",user_id.eq."${user?.nama || ''}",user_id.eq."${user?.username || ''}"`
        );
        const res = await readQuery;
        readData = res.data;
      }

      const newReadMap: Record<string, boolean> = {};
      (readData || []).forEach(r => {
        newReadMap[r.pengumuman_id] = true;
      });

      const unreadList = filtered.filter(a => !newReadMap[a.id]);
      setReadMap(newReadMap);
      setAllAnnouncements(filtered);
      setUnreadAnnouncements(unreadList);
      setUnreadCount(unreadList.length);
    } catch (err) {
      console.error('[AppScreen] Error fetching broadcasts:', err);
    }
  };

  useEffect(() => {
    fetchBroadcasts();

    let broadcastTimer: NodeJS.Timeout | null = null;
    const scheduleBroadcastRefresh = () => {
      if (broadcastTimer) clearTimeout(broadcastTimer);
      broadcastTimer = setTimeout(() => {
        invalidateSchoolDataCache('pengumuman');
        fetchBroadcasts(true);
      }, 1500);
    };

    const rtFilter = user?.sekolah_id ? { filter: `sekolah_id=eq.${user.sekolah_id}` } : {};
    const channelName = `realtime-broadcasts-${user?.sekolah_id || 'global'}`;
    // Subscribe ONLY to `pengumuman` (not `pengumuman_dibaca`) to prevent O(N^2) school-wide refetch storms
    // whenever any teacher marks an announcement as read; local read state is updated optimistically.
    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pengumuman', ...rtFilter }, scheduleBroadcastRefresh)
      .subscribe();

    return () => {
      if (broadcastTimer) clearTimeout(broadcastTimer);
      supabase.removeChannel(channel);
    };
  }, [user?.sekolah_id, myUserId, isAdmin, isWaliKelas, syncKey]);

  const handleMarkAsRead = async (announcementId: string) => {
    try {
      const payload = {
        sekolah_id: user?.sekolah_id || '00000000-0000-0000-0000-000000000000',
        pengumuman_id: announcementId,
        user_id: myUserId,
        read_at: new Date().toISOString()
      };
      await supabase.from('pengumuman_dibaca').upsert([payload], { onConflict: 'sekolah_id,pengumuman_id,user_id' });
      setReadMap(prev => ({ ...prev, [announcementId]: true }));
      setUnreadAnnouncements(prev => prev.filter(a => a.id !== announcementId));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (err) {
      console.error('[AppScreen] Error marking broadcast as read:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      if (unreadAnnouncements.length === 0) return;
      const inserts = unreadAnnouncements.map(a => ({
        sekolah_id: user?.sekolah_id || '00000000-0000-0000-0000-000000000000',
        pengumuman_id: a.id,
        user_id: myUserId,
        read_at: new Date().toISOString()
      }));
      await supabase.from('pengumuman_dibaca').upsert(inserts, { onConflict: 'sekolah_id,pengumuman_id,user_id' });
      const newMap = { ...readMap };
      unreadAnnouncements.forEach(a => {
        newMap[a.id] = true;
      });
      setReadMap(newMap);
      setUnreadAnnouncements([]);
      setUnreadCount(0);
    } catch (err) {
      console.error('[AppScreen] Error marking all broadcasts as read:', err);
    }
  };

  return {
    unreadCount,
    broadcastModalOpen,
    setBroadcastModalOpen,
    allAnnouncements,
    unreadAnnouncements,
    readMap,
    handleMarkAsRead,
    handleMarkAllAsRead,
    fetchBroadcasts,
  };
}
