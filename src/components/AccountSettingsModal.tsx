'use client';

import React, { useState, useEffect } from 'react';
import { supabase, masterSupabase } from '@/lib/supabaseClient';
import { showToast } from '@/lib/toast';
import { AVATAR_LIST, renderUserAvatar } from '@/lib/avatars';
import { compressImageToDataUrl } from '@/lib/imageCompress';
import { uploadToDrive, dataUrlToFile } from '@/lib/driveUpload';
import { getGoogleDriveThumbnailUrl } from '@/lib/imageUrl';
import { normalizeName, isForbiddenName, isDummyOrTestString } from '@/lib/dataIntegrityGuard';
import { useTheme, UiPreset } from '@/context/ThemeContext';

const UI_PRESET_OPTIONS: { id: UiPreset; label: string; desc: string; bgSwatch: string; accentSwatch: string }[] = [
  { id: 'bento-clean', label: 'Portal Biru', desc: 'Bersih, modern & institusional', bgSwatch: '#F8FAFC', accentSwatch: '#2563EB' },
  { id: 'warm-paper', label: 'Warm Paper', desc: 'Hangat & nyaman di mata', bgSwatch: '#F7F5F0', accentSwatch: '#B45309' },
  { id: 'glass-teal', label: 'Glass Teal', desc: 'Transparan lembut', bgSwatch: '#EDF2F7', accentSwatch: '#14B8A6' },
  { id: 'neu-classic', label: 'Neu Klasik', desc: 'Bayangan timbul klasik', bgSwatch: '#E6ECF2', accentSwatch: '#0F766E' },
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
  const { theme, toggleTheme, uiPreset, setUiPreset } = useTheme();
  const [selectedAvatar, setSelectedAvatar] = useState<string>(user?.avatar || 'avatar_1');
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
      setSelectedAvatar(user.avatar || 'avatar_1');
      const initialNama = user.nama || '';
      setNama(initialNama);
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

  if (!isOpen) return null;

  const normalizedRole = (user?.role || '').toLowerCase();
  const isAdmin =
    user?.role === 'admin' ||
    user?.role === 'Admin' ||
    user?.role === 'superadmin' ||
    user?.role === 'Superadmin' ||
    normalizedRole === 'admin' ||
    normalizedRole === 'superadmin';

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Format Salah', 'File yang diunggah harus berupa file gambar.', 'warning');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast('File Terlalu Besar', 'Maksimal ukuran foto adalah 5MB.', 'warning');
      return;
    }

    const compressedUrl = await compressImageToDataUrl(file, {
      maxDim: 240,
      quality: 0.78,
      maxChars: 80_000,
    });
    if (!compressedUrl) {
      showToast('Gagal Memproses Foto', 'Ukuran gambar hasil kompresi masih terlalu besar. Pilih gambar lain atau gunakan avatar bawaan.', 'warning');
      return;
    }

    try {
      showToast('Mengunggah Foto', 'Mengunggah foto profil ke Google Drive...', 'info');
      const avatarFile = dataUrlToFile(compressedUrl, `avatar_${user?.id || 'user'}.jpg`);
      const driveUrl = await uploadToDrive(
        avatarFile,
        nama || user?.nama || 'Pengguna',
        'Avatar_Profil',
        'Avatar',
        undefined,
        undefined,
        user?.sekolah_id
      );
      if (driveUrl && !driveUrl.startsWith('gagal')) {
        setSelectedAvatar(driveUrl);
        showToast('Foto Siap Disimpan', 'Foto profil berhasil diunggah ke Google Drive. Klik Simpan Perubahan.', 'success');
      } else {
        showToast('Upload Gagal', 'Gagal mengunggah foto ke Google Drive. Silakan coba lagi atau gunakan avatar bawaan.', 'warning');
      }
    } catch (uploadErr: any) {
      console.warn('[AccountSettingsModal] Avatar Drive upload failed:', uploadErr);
      showToast('Upload Gagal', 'Gagal mengunggah foto ke Google Drive. Database tidak menyimpan foto lokal agar tetap hemat kuota.', 'warning');
    }
  };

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

    const effectiveCoreNama = (nama || '').trim();
    if (!effectiveCoreNama) {
      showToast('Validasi Gagal', 'Nama lengkap wajib diisi.', 'warning');
      return;
    }

    const cleanNama = normalizeName(effectiveCoreNama);
    const cleanUsername = (isAdmin ? username : (user.username || username || '')).trim();

    if (!cleanNama) {
      showToast('Validasi Gagal', 'Nama lengkap tidak boleh kosong.', 'warning');
      return;
    }

    if (cleanNama) {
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

      // Check current password matches existing password in user object if available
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
            nama: cleanNama || user.nama,
          };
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
        nama: cleanNama || user.nama,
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

      showToast('Profil Berhasil Disimpan', 'Perubahan avatar, identitas, dan pengaturan akun telah disimpan.', 'success');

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 dark:bg-black/65 p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pengaturan Akun & Profil"
        onClick={(e) => e.stopPropagation()}
        className="clay-card neu-card bg-[#E6ECF2] dark:bg-[#1F242D] rounded-3xl w-full max-w-xl overflow-hidden my-auto max-h-[92dvh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-300/60 dark:border-slate-700/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full neu-inset p-0.5">
              {renderUserAvatar(selectedAvatar, 'w-full h-full')}
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">Pengaturan Akun & Profil</h3>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {isAdmin ? `${user?.role || 'Pengguna'} • ${user?.username || ''}` : (user?.role || 'Guru')}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup pengaturan akun"
            onClick={onClose}
            className="neu-btn w-11 h-11 rounded-full flex items-center justify-center text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition shrink-0"
          >
            <i className="fa-solid fa-times text-sm"></i>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* Section 1: Avatar Picker (12 Stylish Default Avatars + Custom Upload) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F1F5F9]">
                Pilih Avatar Profil (12 Karakter Keren)
              </label>
              <label className="cursor-pointer neu-btn px-2.5 py-1 rounded-xl text-[11px] font-bold text-[#0F766E] dark:text-teal-400 flex items-center gap-1.5 transition">
                <i className="fa-solid fa-cloud-arrow-up text-xs"></i>
                <span>Unggah Foto</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {/* Custom Avatar preview card if image data URL or URL */}
            {selectedAvatar && (selectedAvatar.startsWith('data:image') || selectedAvatar.startsWith('http://') || selectedAvatar.startsWith('https://') || selectedAvatar.startsWith('/')) && (
              <div className="mb-2.5 p-2.5 neu-inset rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full overflow-hidden ring-2 ring-[#0F766E] shrink-0">
                    <img src={getGoogleDriveThumbnailUrl(selectedAvatar, 320) || selectedAvatar} alt="Avatar Kustom" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#0F766E] dark:text-teal-300 flex items-center gap-1">
                      <i className="fa-solid fa-check-circle text-[#0F766E] dark:text-teal-400 text-xs"></i> Foto Kustom Terpilih
                    </span>
                    <p className="text-[10px] text-[#475569] dark:text-[#94A3B8]">Foto profil kustom Anda siap disimpan.</p>
                  </div>
                </div>
                <label className="cursor-pointer neu-btn text-[10px] font-semibold text-[#0F766E] dark:text-teal-400 px-2.5 py-1 rounded-lg">
                  Ganti
                  <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>
            )}

            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5 p-3 neu-inset rounded-2xl">
              {AVATAR_LIST.map((item) => {
                const isSelected = selectedAvatar === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedAvatar(item.id)}
                    title={item.name}
                    className={`relative p-1.5 rounded-xl flex flex-col items-center justify-center transition-all aspect-square ${
                      isSelected
                        ? 'neu-card-sm ring-2 ring-[#0F766E] dark:ring-teal-400 scale-[1.03]'
                        : 'hover:bg-white/35 dark:hover:bg-white/5 opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div className="w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center">
                      {item.svg('w-full h-full')}
                    </div>
                    {isSelected && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#0F766E] text-white rounded-full flex items-center justify-center text-[9px] shadow">
                        <i className="fa-solid fa-check"></i>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: User Details */}
          <div className="space-y-3">
            <div className={isAdmin ? "grid grid-cols-1 sm:grid-cols-2 gap-3" : "space-y-3"}>
              <div>
                <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  value={nama}
                  onChange={(e) => {
                    setNama(e.target.value);
                  }}
                  placeholder="Contoh: Fitri Aprilia Dotulong"
                  required
                  className="neu-input w-full px-3 py-2 text-xs rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                />
              </div>
              {isAdmin && (
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1">
                    Username (Login)
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    className="neu-input w-full px-3 py-2 text-xs rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                  />
                </div>
              )}
            </div>

          </div>

          {/* Section 3: Change Password Toggle */}
          <div className="neu-inset rounded-2xl p-3.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={changePassword}
                  onChange={(e) => setChangePassword(e.target.checked)}
                  className="rounded border-slate-400 text-[#0F766E] focus:ring-[#0F766E] w-4 h-4"
                />
                <span className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-1.5">
                  <i className="fa-solid fa-key text-xs text-amber-600 dark:text-amber-400"></i> Ganti Password Akun
                </span>
              </label>
              {changePassword && (
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-[11px] text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] flex items-center gap-1"
                >
                  <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                  {showPassword ? 'Sembunyikan' : 'Lihat'}
                </button>
              )}
            </div>

            {changePassword && (
              <div className="mt-3.5 space-y-3 pt-3 border-t border-slate-300/60 dark:border-slate-700/60">
                <div>
                  <label className="block text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] mb-1">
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
                    className="neu-input w-full px-3 py-2 text-[16px] sm:text-xs appearance-none rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] mb-1">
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
                      className="neu-input w-full px-3 py-2 text-[16px] sm:text-xs appearance-none rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] mb-1">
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
                      className="neu-input w-full px-3 py-2 text-[16px] sm:text-xs appearance-none rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Section 7: Tampilan & Suasana UI */}
          <div className="neu-card-sm rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="neu-inset w-9 h-9 rounded-xl text-[#0F766E] dark:text-teal-400 flex items-center justify-center shrink-0 mt-0.5">
                  <i className="fa-solid fa-palette text-sm"></i>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">Tampilan &amp; Suasana UI</h4>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-0.5">
                    Pilih gaya visual &amp; mode pencahayaan yang paling nyaman.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="neu-btn px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 shrink-0"
              >
                <i className={`fa-solid ${theme === 'dark' ? 'fa-sun text-amber-400' : 'fa-moon text-slate-600'}`}></i>
                <span>{theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {UI_PRESET_OPTIONS.map((opt) => {
                const active = uiPreset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setUiPreset(opt.id)}
                    className={`p-2.5 rounded-xl text-left transition border cursor-pointer ${
                      active
                        ? 'border-[#0F766E] dark:border-teal-400 bg-[#0F766E]/8 dark:bg-teal-500/12'
                        : 'border-slate-300/60 dark:border-slate-700/60 hover:border-[#0F766E]/40'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-600 shrink-0" style={{ backgroundColor: opt.bgSwatch }} />
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: opt.accentSwatch }} />
                      {active && <i className="fa-solid fa-check text-[10px] text-[#0F766E] dark:text-teal-400 ml-auto"></i>}
                    </div>
                    <p className="text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">{opt.label}</p>
                    <p className="text-[9px] text-[#475569] dark:text-[#94A3B8] mt-0.5 leading-tight">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-300/60 dark:border-slate-700/60">
            <button
              type="button"
              onClick={onClose}
              className="clay-btn clay-btn-secondary px-4 py-2 text-xs font-semibold rounded-2xl transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="clay-btn clay-btn-primary px-5 py-2 text-xs font-bold text-white rounded-2xl transition flex items-center gap-1.5 disabled:opacity-50"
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
