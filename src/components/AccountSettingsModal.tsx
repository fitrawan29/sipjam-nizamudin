'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { supabase, masterSupabase } from '@/lib/supabaseClient';
import { showToast } from '@/lib/toast';
import { AVATAR_LIST, AvatarCategory, renderUserAvatar } from '@/lib/avatars';
import { normalizeName, isForbiddenName, isDummyOrTestString } from '@/lib/dataIntegrityGuard';
import { useTheme } from '@/context/ThemeContext';
import { invalidateSchoolDataCache } from '@/lib/schoolDataCache';

const AVATAR_CATEGORY_TABS: { id: 'all' | AvatarCategory; label: string }[] = [
  { id: 'all', label: 'Semua (50)' },
  { id: 'pria', label: 'Guru Pria' },
  { id: 'wanita', label: 'Guru Wanita' },
  { id: 'hijab', label: 'Berhijab' },
  { id: 'profesi', label: 'Profesi' },
];

interface AccountSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  onUserUpdated?: (updatedUser: any) => void;
}

export default function AccountSettingsModal({
  isOpen,
  onClose,
  user,
  onUserUpdated
}: AccountSettingsModalProps) {
  const { liteMode, setLiteMode } = useTheme();
  const [selectedAvatar, setSelectedAvatar] = useState<string>(user?.avatar || 'avatar_1');
  const [avatarCategory, setAvatarCategory] = useState<'all' | AvatarCategory>('all');
  const [nama, setNama] = useState<string>(user?.nama || '');
  const [username, setUsername] = useState<string>(user?.username || '');

  // Password fields
  const [changePassword, setChangePassword] = useState<boolean>(false);
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    if (user) {
      const matched = AVATAR_LIST.some((a) => a.id === user.avatar);
      setSelectedAvatar(matched ? user.avatar : 'avatar_1');
      setAvatarCategory('all');
      setNama(user.nama || '');
      setUsername(user.username || '');
      setChangePassword(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  }, [user, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const filteredAvatars = useMemo(() => {
    if (avatarCategory === 'all') return AVATAR_LIST;
    return AVATAR_LIST.filter((a) => a.category === avatarCategory);
  }, [avatarCategory]);

  const selectedAvatarMeta = useMemo(
    () => AVATAR_LIST.find((a) => a.id === selectedAvatar) || AVATAR_LIST[0],
    [selectedAvatar]
  );

  if (!isOpen) return null;

  const normalizedRole = (user?.role || '').toLowerCase();
  const isAdmin =
    user?.role === 'admin' ||
    user?.role === 'Admin' ||
    user?.role === 'superadmin' ||
    user?.role === 'Superadmin' ||
    normalizedRole === 'admin' ||
    normalizedRole === 'superadmin';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user?.id) {
      showToast('Error', 'Data pengguna tidak valid.', 'error');
      return;
    }

    if (isAdmin && !username.trim()) {
      showToast('Validasi Gagal', 'Username tidak boleh kosong.', 'warning');
      return;
    }

    const effectiveCoreNama = (isAdmin ? nama : (user.nama || nama || '')).trim();
    if (!effectiveCoreNama) {
      showToast('Validasi Gagal', 'Nama lengkap wajib diisi.', 'warning');
      return;
    }

    const cleanNama = isAdmin ? normalizeName(effectiveCoreNama) : effectiveCoreNama;
    const cleanUsername = (isAdmin ? username : (user.username || username || '')).trim();

    if (isAdmin && cleanNama) {
      if (isForbiddenName(cleanNama)) {
        showToast(
          'Validasi Gagal',
          /\bFITRA[\s._-]+SURYAZANA[\s._-]+MAMONTO\b/.test(cleanNama)
            ? 'Gunakan format penulisan resmi Title Case: "Fitra Suryazana Mamonto".'
            : 'Nama tersebut telah dinonaktifkan dari sistem.',
          'warning'
        );
        return;
      }
      if (isDummyOrTestString(cleanNama)) {
        showToast('Validasi Gagal', 'Nama terdeteksi sebagai data percobaan/dummy.', 'warning');
        return;
      }
    }

    if (isAdmin && username) {
      if (isForbiddenName(cleanUsername)) {
        showToast('Validasi Gagal', 'Username tersebut telah dinonaktifkan dari sistem.', 'warning');
        return;
      }
      if (isDummyOrTestString(cleanUsername)) {
        showToast('Validasi Gagal', 'Username terdeteksi sebagai akun percobaan/dummy.', 'warning');
        return;
      }
    }

    // Password validation if requested
    if (changePassword) {
      if (!currentPassword) {
        showToast('Validasi Gagal', 'Password saat ini harus diisi.', 'warning');
        return;
      }

      if (user.password && currentPassword !== user.password) {
        showToast('Validasi Gagal', 'Password saat ini tidak cocok dengan password lama.', 'error');
        return;
      }

      if (newPassword.length < 6) {
        showToast('Validasi Gagal', 'Password baru minimal 6 karakter.', 'warning');
        return;
      }

      if (newPassword !== confirmPassword) {
        showToast('Validasi Gagal', 'Konfirmasi password baru tidak cocok.', 'warning');
        return;
      }
    }

    setSaving(true);
    try {
      const payload: {
        p_user_id: string;
        p_avatar: string;
        p_username: string;
        p_password: string | null;
        p_nama: string;
      } = {
        p_user_id: user.id,
        p_avatar: selectedAvatar,
        p_username: cleanUsername,
        p_password: changePassword ? newPassword : null,
        p_nama: cleanNama || user.nama
      };

      let { data, error } = await supabase.rpc('update_user_profile', payload);

      // Gracefully handle PostgREST schema cache error (e.g. PGRST202 or function not found)
      if (error && (
        error.code === 'PGRST202' ||
        error.message?.includes('schema cache') ||
        error.message?.includes('Could not find the function')
      )) {
        console.warn('[AccountSettingsModal] RPC update_user_profile schema cache issue, attempting fallback:', error.message);

        // Fallback 1: Direct call to masterSupabase (bypassing any dynamic tenant / satellite rewriting)
        const masterRes = await masterSupabase.rpc('update_user_profile', payload);
        if (!masterRes.error) {
          data = masterRes.data;
          error = null;
        } else if (
          masterRes.error.code === 'PGRST202' ||
          masterRes.error.message?.includes('schema cache') ||
          masterRes.error.message?.includes('Could not find the function')
        ) {
          // Fallback 2: Direct update on users table via masterSupabase
          const directPayload: Record<string, any> = {
            avatar: selectedAvatar,
          };
          if (isAdmin) {
            directPayload.nama = cleanNama || user.nama;
          }
          if (changePassword && newPassword) {
            directPayload.password = newPassword;
          }
          if (isAdmin && cleanUsername && cleanUsername !== user.username) {
            directPayload.username = cleanUsername;
          }

          const { error: directErr } = await masterSupabase
            .from('users')
            .update(directPayload)
            .eq('id', user.id);

          if (!directErr) {
            data = { success: true, message: 'Profil berhasil diperbarui.' };
            error = null;
          }
        }
      }

      if (error) {
        throw error;
      }

      const res = data as { success?: boolean; message?: string } | null;
      if (res && res.success === false) {
        showToast('Gagal Memperbarui', res.message || 'Terjadi kesalahan.', 'error');
        return;
      }

      // Update local storage
      const updatedUser = {
        ...user,
        avatar: selectedAvatar,
        nama: isAdmin ? (cleanNama || user.nama) : user.nama,
        username: cleanUsername,
      };

      try {
        localStorage.setItem('sipjam_user', JSON.stringify(updatedUser));
      } catch (storageErr) {
        console.warn('Failed to update localStorage:', storageErr);
      }

      if (onUserUpdated) {
        onUserUpdated(updatedUser);
      }

      showToast('Profil Berhasil Disimpan', 'Perubahan avatar dan pengaturan akun telah disimpan.', 'success');

      onClose();
    } catch (err: any) {
      console.error('Update profile error:', err);
      showToast('Error', err.message || 'Gagal menyimpan perubahan profil.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 dark:bg-black/65 p-3 sm:p-4 overflow-y-auto backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pengaturan Akun & Profil"
        onClick={(e) => e.stopPropagation()}
        className="clay-card neu-card bg-[#E6ECF2] dark:bg-[#1F242D] rounded-2xl w-full max-w-2xl overflow-hidden my-auto max-h-[92dvh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-3 sm:px-5 sm:py-4 border-b border-slate-200 dark:border-slate-700/80">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-blue-50 dark:bg-blue-500/15 ring-2 ring-blue-100 dark:ring-blue-500/30 p-0.5 shrink-0">
              {renderUserAvatar(selectedAvatar, 'w-full h-full')}
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                Pengaturan Akun &amp; Profil
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                {user?.nama || 'Pengguna'} &middot; {user?.role || 'Guru'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup pengaturan akun"
            onClick={onClose}
            className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition shrink-0 cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-xs sm:text-sm"></i>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-3.5 sm:p-5 space-y-3.5 sm:space-y-5 overflow-y-auto flex-1 custom-scroll">
          {/* Section 1: 50 Teacher Character Avatars */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                  Pilih Avatar Profil ({AVATAR_LIST.length} Karakter Guru)
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Terpilih: <span className="font-semibold text-[#2563EB] dark:text-blue-400">{selectedAvatarMeta.name}</span>
                </p>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400">
                {filteredAvatars.length} pilihan
              </span>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scroll">
              {AVATAR_CATEGORY_TABS.map((tab) => {
                const isActive = avatarCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAvatarCategory(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#2563EB] text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Avatar Grid */}
            <div className="grid grid-cols-5 sm:grid-cols-6 gap-2.5 p-3 neu-inset rounded-xl max-h-[260px] overflow-y-auto custom-scroll">
              {filteredAvatars.map((item) => {
                const isSelected = selectedAvatar === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedAvatar(item.id)}
                    title={item.name}
                    aria-label={item.name}
                    className={`relative p-1.5 rounded-xl flex flex-col items-center justify-center transition-all aspect-square cursor-pointer ${
                      isSelected
                        ? 'bg-white dark:bg-slate-800 ring-2 ring-[#2563EB] dark:ring-blue-400 shadow-xs scale-[1.03]'
                        : 'hover:bg-white/80 dark:hover:bg-slate-800/70 opacity-90 hover:opacity-100'
                    }`}
                  >
                    <div className="w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center">
                      {item.svg('w-full h-full')}
                    </div>
                    {isSelected && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#2563EB] text-white rounded-full flex items-center justify-center text-[9px] shadow">
                        <i className="fa-solid fa-check"></i>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: User Details (Admin editable; Guru read-only display only) */}
          {isAdmin ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-100 mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Nama administrator"
                  required
                  className="neu-input w-full px-3 py-2 text-xs rounded-xl text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-100 mb-1">
                  Username (Login)
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="neu-input w-full px-3 py-2 text-xs rounded-xl text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Identitas Akun</p>
                <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                  {user?.nama || 'Pengguna SIPJAM'}
                </p>
              </div>
              {user?.username && (
                <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-lg shrink-0">
                  {user.username}
                </span>
              )}
            </div>
          )}

          {/* Section 3: Change Password Toggle */}
          <div className="neu-inset rounded-xl p-3.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={changePassword}
                  onChange={(e) => setChangePassword(e.target.checked)}
                  className="rounded border-slate-400 text-[#2563EB] focus:ring-[#2563EB] accent-[#2563EB] w-4 h-4"
                />
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <i className="fa-solid fa-key text-xs text-amber-600 dark:text-amber-400"></i> Ganti Password Akun
                </span>
              </label>
              {changePassword && (
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-[11px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 flex items-center gap-1 cursor-pointer"
                >
                  <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                  {showPassword ? 'Sembunyikan' : 'Lihat'}
                </button>
              )}
            </div>

            {changePassword && (
              <div className="mt-3.5 space-y-3 pt-3 border-t border-slate-200 dark:border-slate-700/80">
                <div>
                  <label className="block text-xs font-medium text-slate-800 dark:text-slate-100 mb-1">
                    Password Saat Ini
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Masukkan password lama Anda"
                    required={changePassword}
                    autoComplete="current-password"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    className="neu-input w-full px-3 py-2 text-[16px] sm:text-xs appearance-none rounded-xl text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-800 dark:text-slate-100 mb-1">
                      Password Baru
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      required={changePassword}
                      autoComplete="new-password"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      className="neu-input w-full px-3 py-2 text-[16px] sm:text-xs appearance-none rounded-xl text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-800 dark:text-slate-100 mb-1">
                      Konfirmasi Password Baru
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi password baru"
                      required={changePassword}
                      autoComplete="new-password"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      className="neu-input w-full px-3 py-2 text-[16px] sm:text-xs appearance-none rounded-xl text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Performa & Cache Lokal */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-700/80 space-y-2.5">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <i className="fa-solid fa-gauge-high text-teal-600 dark:text-teal-400"></i>
              Performa &amp; Cache Lokal
            </p>
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Mode Hemat Daya (Ringan)</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Matikan animasi kanvas &amp; latar atmosfer untuk performa lebih mulus di HP
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={liteMode}
                onClick={() => {
                  setLiteMode(!liteMode);
                  showToast(
                    !liteMode ? 'Mode Hemat Daya Aktif' : 'Mode Hemat Daya Nonaktif',
                    !liteMode ? 'Animasi latar berat dimatikan.' : 'Animasi latar diaktifkan kembali.',
                    'success'
                  );
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  liteMode ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    liteMode ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Cache Data Master Lokal</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Data sekolah disimpan lokal agar hemat kuota; segarkan jika ada perubahan terbaru
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  invalidateSchoolDataCache();
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('sipjam:config_updated', { detail: { manualRefresh: true } }));
                  }
                  showToast('Cache Disegarkan', 'Data master lokal akan dimuat ulang dari server.', 'success');
                }}
                className="neu-btn px-3 py-1.5 rounded-xl text-[11px] font-bold text-teal-700 dark:text-teal-300 shrink-0 cursor-pointer"
              >
                <i className="fa-solid fa-rotate mr-1"></i> Sinkronkan
              </button>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-700/80">
            <button
              type="button"
              onClick={onClose}
              className="clay-btn clay-btn-secondary px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-xl transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="clay-btn clay-btn-primary px-5 py-2.5 min-h-[44px] text-xs font-bold text-white rounded-xl transition flex items-center gap-1.5 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <i className="fa-solid fa-circle-notch fa-spin text-xs"></i> Menyimpan...
                </>
              ) : (
                <>
                  <i className="fa-solid fa-save text-xs"></i> Simpan Perubahan
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
