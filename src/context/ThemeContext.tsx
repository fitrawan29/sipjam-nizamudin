'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { getWitaTimeStr } from '@/lib/wita';

export type Theme = 'light' | 'dark';
export type ThemePreference = 'auto' | 'light' | 'dark';
export type UiPreset = 'bento-clean' | 'warm-paper' | 'glass-teal' | 'neu-classic';

export interface ThemeContextType {
  theme: Theme;
  themePreference: ThemePreference;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  setThemePreference: (pref: ThemePreference) => void;
  uiPreset: UiPreset;
  setUiPreset: (preset: UiPreset) => void;
  liteMode: boolean;
  setLiteMode: (enabled: boolean) => void;
}

const VALID_PRESETS: UiPreset[] = ['bento-clean', 'warm-paper', 'glass-teal', 'neu-classic'];

/**
 * Menentukan tema otomatis berdasarkan jam WITA (0 DB Calls, pure client-side):
 * - Pagi, Siang, Sore (04:00 - 17:59 WITA) -> 'light'
 * - Malam (18:00 - 03:59 WITA)             -> 'dark'
 */
export function resolveAutoThemeByWitaHour(hour?: number): Theme {
  const resolvedHour =
    typeof hour === 'number' && !Number.isNaN(hour)
      ? hour
      : parseInt(getWitaTimeStr().split(':')[0] || '8', 10);
  if (resolvedHour >= 4 && resolvedHour < 18) return 'light';
  return 'dark';
}

function applyDocumentTheme(resolved: Theme) {
  if (typeof document === 'undefined') return;
  if (resolved === 'dark') {
    document.documentElement.classList.add('dark');
    document.documentElement.classList.remove('light');
  } else {
    document.documentElement.classList.remove('dark');
    document.documentElement.classList.add('light');
  }
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  themePreference: 'auto',
  toggleTheme: () => {},
  setTheme: () => {},
  setThemePreference: () => {},
  uiPreset: 'bento-clean',
  setUiPreset: () => {},
  liteMode: false,
  setLiteMode: () => {},
});

export function ThemeProvider({
  children,
  defaultTheme = 'light',
  defaultPreset = 'bento-clean',
}: {
  children: React.ReactNode;
  defaultTheme?: Theme;
  defaultPreset?: UiPreset;
}) {
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('auto');
  const [theme, setThemeState] = useState<Theme>(defaultTheme);
  const [uiPreset, setUiPresetState] = useState<UiPreset>(defaultPreset);
  const [liteMode, setLiteModeState] = useState<boolean>(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem('sipjam_theme');
    const initialPref: ThemePreference =
      savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'auto'
        ? savedTheme
        : 'auto';

    setThemePreferenceState(initialPref);
    const resolved: Theme =
      initialPref === 'auto' ? resolveAutoThemeByWitaHour() : initialPref;
    setThemeState(resolved);
    applyDocumentTheme(resolved);

    const savedPreset = localStorage.getItem('sipjam_ui_preset') as UiPreset | null;
    const activePreset = savedPreset && VALID_PRESETS.includes(savedPreset) ? savedPreset : defaultPreset;
    setUiPresetState(activePreset);
    document.documentElement.dataset.uiPreset = activePreset;

    const savedLite = localStorage.getItem('sipjam_lite_mode') === 'true';
    setLiteModeState(savedLite);
    document.documentElement.dataset.liteMode = savedLite ? 'true' : 'false';
  }, [defaultPreset]);

  useEffect(() => {
    if (themePreference !== 'auto') return;

    const syncAutoTheme = () => {
      const next = resolveAutoThemeByWitaHour();
      setThemeState(next);
      applyDocumentTheme(next);
    };

    syncAutoTheme();
    const timer = setInterval(syncAutoTheme, 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncAutoTheme();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [themePreference]);

  const setUiPreset = (nextPreset: UiPreset) => {
    setUiPresetState(nextPreset);
    document.documentElement.dataset.uiPreset = nextPreset;
    localStorage.setItem('sipjam_ui_preset', nextPreset);
  };

  const setLiteMode = (enabled: boolean) => {
    setLiteModeState(enabled);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.liteMode = enabled ? 'true' : 'false';
    }
    try {
      localStorage.setItem('sipjam_lite_mode', enabled ? 'true' : 'false');
    } catch (_) {}
  };

  const setThemePreference = (nextPref: ThemePreference) => {
    setThemePreferenceState(nextPref);
    const resolved: Theme =
      nextPref === 'auto' ? resolveAutoThemeByWitaHour() : nextPref;
    setThemeState(resolved);
    applyDocumentTheme(resolved);
    localStorage.setItem('sipjam_theme', nextPref);
  };

  const toggleTheme = () => {
    const nextPref: ThemePreference =
      themePreference === 'auto'
        ? 'light'
        : themePreference === 'light'
        ? 'dark'
        : 'auto';
    setThemePreference(nextPref);
  };

  const setTheme = (newTheme: Theme) => {
    setThemePreference(newTheme);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        themePreference,
        toggleTheme,
        setTheme,
        setThemePreference,
        uiPreset,
        setUiPreset,
        liteMode,
        setLiteMode,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextType {
  return useContext(ThemeContext);
}
