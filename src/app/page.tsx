'use client';

import { useState, useEffect } from 'react';
import { masterSupabase, clearAllClientSessionState, clearNavigationQueryParams, isSchemaCacheOrMissingTableError } from '@/lib/supabaseClient';
import { isOptionalEntityUnavailable, markOptionalEntityUnavailable } from '@/lib/schoolDataCache';
import LoginScreen from '@/components/LoginScreen';
import AppScreen from '@/components/AppScreen';
import PreLoginSplash from '@/components/PreLoginSplash';

export default function Home() {
  return (
    <div className="mobile-container flex flex-col min-h-screen min-h-dvh relative">
      <MainApp />
    </div>
  );
}

function MainApp() {
  const [user, setUser] = useState<any>(null);
  const [isUserLoaded, setIsUserLoaded] = useState(false);
  const [showSplash, setShowSplash] = useState(true);

  // ponytail: minimal session validator against live database to prevent stale state
  const validateSessionWithDb = async (storedUserObj: any) => {
    try {
      // Purge legacy SW cache (v3) that erroneously cached /sb/* Supabase proxy responses
      if (typeof window !== 'undefined' && 'caches' in window) {
        try {
          await window.caches.delete('sipjam-cache-v3');
        } catch (_) {}
      }

      const roleNorm = String(storedUserObj?.role || '').toLowerCase().replace(/[\s_-]+/g, '');
      const needsRegionCol = (roleNorm === 'dinaspendidikan' || roleNorm === 'superadmin') &&
        !isOptionalEntityUnavailable('col:users.kota_kabupaten');
      const selectCols = needsRegionCol
        ? 'id, username, nama, role, sekolah_id, session_token, kota_kabupaten'
        : 'id, username, nama, role, sekolah_id, session_token';

      let { data: dbUser, error }: any = await masterSupabase
        .from('users')
        .select(selectCols)
        .eq('id', storedUserObj.id)
        .maybeSingle();

      if (error && needsRegionCol && isSchemaCacheOrMissingTableError(error)) {
        markOptionalEntityUnavailable('col:users.kota_kabupaten');
        const retry = await masterSupabase
          .from('users')
          .select('id, username, nama, role, sekolah_id, session_token')
          .eq('id', storedUserObj.id)
          .maybeSingle();
        dbUser = retry.data;
        error = retry.error;
      }

      const isNetworkError =
        (typeof navigator !== 'undefined' && !navigator.onLine) ||
        Boolean(
          error &&
          (
            error.message?.includes('Failed to fetch') ||
            error.message?.includes('NetworkError') ||
            (error as any).name === 'AbortError' ||
            (error as any).name === 'TimeoutError' ||
            (error as any).status >= 500 ||
            (error as any).status === 429 ||
            (error as any).status === 408 ||
            error.message?.includes('timeout') ||
            error.message?.includes('Timeout') ||
            error.message?.includes('fetch failed') ||
            error.message?.includes('Load failed') ||
            error.message?.includes('Bad Gateway') ||
            error.message?.includes('Gateway Timeout') ||
            error.message?.includes('Service Unavailable') ||
            error.message?.includes('connection was lost') ||
            error.message?.includes('offline') ||
            error.message?.includes('ERR_') ||
            error.message?.includes('ETIMEDOUT') ||
            error.message?.includes('ECONNREFUSED') ||
            error.message?.includes('ECONNRESET') ||
            error.message?.includes('ENOTFOUND') ||
            error.code === '57014' ||
            error.code?.startsWith?.('PGRST0')
          )
        );

      if (isNetworkError) {
        console.warn('[MainApp] Network offline, retaining cached session.');
        setUser(storedUserObj);
        setShowSplash(false);
        return;
      }

      // If a transient database/network error occurred, preserve cached session
      if (error && error.code !== 'PGRST116') {
        console.warn('[MainApp] Transient database error during validation. Retaining cached session:', error.message);
        setUser(storedUserObj);
        setShowSplash(false);
        return;
      }

      if ((dbUser && dbUser.session_token !== storedUserObj.session_token) || (!dbUser && error?.code === 'PGRST116')) {
        console.warn('[MainApp] Stale or expired session token detected. Purging cache.');
        clearAllClientSessionState();
        setUser(null);
        setShowSplash(false);
        return;
      }

      if (!dbUser) {
        setUser(storedUserObj);
        setShowSplash(false);
        return;
      }

      // Sync fresh user data from database into state & storage only when modified
      setUser((prevUser: any) => {
        const isChanged = !prevUser ||
          prevUser.nama !== dbUser.nama ||
          prevUser.role !== dbUser.role ||
          prevUser.sekolah_id !== dbUser.sekolah_id ||
          prevUser.username !== dbUser.username ||
          prevUser.session_token !== dbUser.session_token;

        if (isChanged) {
          const synced = { ...storedUserObj, ...dbUser };
          localStorage.setItem('sipjam_user', JSON.stringify(synced));
          return synced;
        }
        return prevUser;
      });
      setShowSplash(false);
    } catch (err) {
      console.warn('[MainApp] Error verifying session with database, falling back to cached session:', err);
      setUser(storedUserObj);
      setShowSplash(false);
    } finally {
      setIsUserLoaded(true);
    }
  };

  useEffect(() => {
    try {
      const storedUser = localStorage.getItem('sipjam_user');
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        if (!parsed || !parsed.id || !parsed.session_token || typeof parsed.session_token !== 'string' || !parsed.session_token.trim()) {
          console.warn('[MainApp] Stored user session lacks valid id or session_token. Clearing legacy session.');
          clearAllClientSessionState();
          setUser(null);
          setIsUserLoaded(true);
        } else {
          // Re-validate session with database to ensure freshness
          validateSessionWithDb(parsed);
          return;
        }
      } else {
        setIsUserLoaded(true);
      }
    } catch (e) {
      console.error('Failed to parse stored user session:', e);
      clearAllClientSessionState();
      setUser(null);
      setIsUserLoaded(true);
    }
  }, []);

  // Native window focus & visibilitychange listener to auto-refresh session after idle (5m throttle)
  useEffect(() => {
    let lastValidated = Date.now();

    const handleRevalidateOnFocus = () => {
      const now = Date.now();
      if (document.visibilityState === 'visible' && (now - lastValidated >= 300000)) {
        lastValidated = now;
        const stored = localStorage.getItem('sipjam_user');
        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            if (parsed?.id && parsed?.session_token) {
              validateSessionWithDb(parsed);
            }
          } catch (_) {}
        }
      }
    };

    window.addEventListener('focus', handleRevalidateOnFocus);
    document.addEventListener('visibilitychange', handleRevalidateOnFocus);
    return () => {
      window.removeEventListener('focus', handleRevalidateOnFocus);
      document.removeEventListener('visibilitychange', handleRevalidateOnFocus);
    };
  }, []);

  // Native multi-tab session synchronization & 401 unauthorized listener
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'sipjam_user' || !e.key) {
        const rawVal = e.newValue || (typeof window !== 'undefined' ? localStorage.getItem('sipjam_user') : null);
        if (!rawVal) {
          clearAllClientSessionState();
          setUser(null);
          setShowSplash(false);
        } else {
          try {
            const parsed = JSON.parse(rawVal);
            if (parsed?.id && parsed?.session_token) {
              setUser((prevUser: any) => {
                if (prevUser && prevUser.id !== parsed.id) {
                  clearNavigationQueryParams();
                }
                return parsed;
              });
            }
          } catch (_) {}
        }
      }
    };

    const handleUnauthorized = () => {
      clearAllClientSessionState();
      setUser(null);
      setShowSplash(false);
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('sipjam_unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('sipjam_unauthorized', handleUnauthorized);
    };
  }, []);

  const handleLoginSuccess = (userData: any) => {
    clearNavigationQueryParams();
    localStorage.setItem('sipjam_user', JSON.stringify(userData));
    setUser(userData);
  };

  const handleLogout = () => {
    clearAllClientSessionState();
    setUser(null);
    setShowSplash(false);
  };

  if (!isUserLoaded) {
    return null;
  }

  return (
    <>
      {/* Main flow: If authenticated -> AppScreen. If unauthenticated -> Splash then LoginScreen */}
      {user ? (
        <AppScreen key={user.id} user={user} onLogout={handleLogout} onUserUpdate={setUser} />
      ) : showSplash ? (
        <PreLoginSplash onFinish={() => setShowSplash(false)} />
      ) : (
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
      )}
    </>
  );
}
