'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface CommandPaletteMenuItem {
  id: string;
  label: string;
  icon?: string;
  description?: string;
  category?: string;
}

interface QuickCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  menuItems: CommandPaletteMenuItem[];
  onSelectView: (viewId: string) => void;
  onOpenSettings?: () => void;
  onRefreshCache?: () => void;
}

export default function QuickCommandPalette({
  isOpen,
  onClose,
  menuItems,
  onSelectView,
  onOpenSettings,
  onRefreshCache,
}: QuickCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIndex(0);
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, [isOpen]);

  const actions = useMemo(() => {
    const base = menuItems.map((item) => ({
      id: `nav:${item.id}`,
      label: item.label,
      subtitle: item.description || 'Buka menu',
      icon: item.icon || 'fa-compass',
      group: item.category || 'Navigasi',
      run: () => onSelectView(item.id),
    }));

    if (onOpenSettings) {
      base.push({
        id: 'act:settings',
        label: 'Pengaturan Akun & Tampilan',
        subtitle: 'Tema, mode hemat daya, dan profil',
        icon: 'fa-sliders',
        group: 'Aksi Cepat',
        run: onOpenSettings,
      });
    }

    if (onRefreshCache) {
      base.push({
        id: 'act:refresh-cache',
        label: 'Sinkronkan Cache Lokal',
        subtitle: 'Segarkan data master dari server',
        icon: 'fa-rotate',
        group: 'Aksi Cepat',
        run: onRefreshCache,
      });
    }

    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.subtitle.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q)
    );
  }, [menuItems, onOpenSettings, onRefreshCache, onSelectView, query]);

  useEffect(() => {
    if (activeIndex >= actions.length) setActiveIndex(0);
  }, [actions.length, activeIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (actions.length ? (prev + 1) % actions.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (actions.length ? (prev - 1 + actions.length) % actions.length : 0));
      } else if (e.key === 'Enter' && actions[activeIndex]) {
        e.preventDefault();
        actions[activeIndex].run();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, actions, activeIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center pt-[12vh] px-3 sm:px-4 bg-slate-900/45 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian cepat navigasi"
    >
      <div
        className="w-full max-w-lg neu-shell-surface rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200/70 dark:border-slate-700/70">
          <i className="fa-solid fa-magnifying-glass text-slate-400 text-sm"></i>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari menu, rekap, atau aksi cepat..."
            className="w-full bg-transparent text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">
            ESC
          </kbd>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {actions.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Tidak ada menu atau aksi yang cocok dengan &ldquo;{query}&rdquo;.
            </div>
          ) : (
            actions.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-teal-50 dark:bg-teal-500/15 text-teal-800 dark:text-teal-200'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs shrink-0 ${
                        isSelected
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <i className={`fa-solid ${item.icon}`}></i>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold truncate">{item.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-slate-200/70 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between text-[10px] text-slate-400">
          <span>Pencarian lokal instan (0 kuota server)</span>
          <span>↑↓ pilih · Enter buka</span>
        </div>
      </div>
    </div>
  );
}
