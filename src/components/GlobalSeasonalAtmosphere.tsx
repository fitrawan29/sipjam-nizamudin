'use client';

import { useEffect, useState } from 'react';
import { getWitaDateStr } from '@/lib/wita';
import { resolveLoginSeasonalTheme, type LoginSeasonalTheme } from '@/lib/loginSeasonalTheme';
import { LoginSeasonalBackdrop } from './LoginSeasonalAtmosphere';

/**
 * Global Seasonal Atmosphere Overlay (All Pages, All Menus, All Roles)
 * 100% Client-Side: 0 DB Queries, 0 Network Calls, 0 Console Logs, 0 Supabase Egress.
 */
export default function GlobalSeasonalAtmosphere() {
  const [theme, setTheme] = useState<LoginSeasonalTheme | null>(null);

  useEffect(() => {
    setTheme(resolveLoginSeasonalTheme(getWitaDateStr()));
  }, []);

  if (!theme) return null;

  return <LoginSeasonalBackdrop theme={theme} variant="global" />;
}
