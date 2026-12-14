'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import Swal from 'sweetalert2';
import { AppUser } from '@/types/user';
import { getWitaDateLong, getWitaGreeting } from '@/lib/wita';
import { getGoogleDriveThumbnailUrl } from '@/lib/imageUrl';

const DEFAULT_SCHOOL_BG = '/images/school-campus-bg.jpg';

function resolveSafeBgUrl(rawUrl: string | null | undefined): string {
  if (!rawUrl || typeof rawUrl !== 'string') return DEFAULT_SCHOOL_BG;
  const trimmed = rawUrl.trim();
  if (!trimmed) return DEFAULT_SCHOOL_BG;
  if (
    !trimmed.startsWith('https://') &&
    !trimmed.startsWith('http://') &&
    !(trimmed.startsWith('/') && !trimmed.startsWith('//'))
  ) {
    return DEFAULT_SCHOOL_BG;
  }
  return getGoogleDriveThumbnailUrl(trimmed, 1600) || DEFAULT_SCHOOL_BG;
}

const SCHOOL_PILLARS = [
  {
    icon: 'fa-id-card-clip',
    badgeClass: 'bg-blue-50 text-[#2563EB] dark:bg-blue-500/15 dark:text-blue-400',
    title: 'Presensi Gerbang & QR',
    desc: 'Pencatatan kehadiran datang dan pulang guru, staf, serta siswa secara akurat.',
  },
  {
    icon: 'fa-book-open',
    badgeClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
    title: 'Jurnal Mengajar & KBM',
    desc: 'Dokumentasi materi pembelajaran, sistem blok, dan absensi kelas terintegrasi.',
  },
  {
    icon: 'fa-school',
    badgeClass: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400',
    title: 'Piket, BK & E-Rapor',
    desc: 'Koordinasi guru piket, layanan konseling, wali kelas, dan tata usaha.',
  },
] as const;

export default function LoginScreen({ onLoginSuccess }: { onLoginSuccess: (user: AppUser) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [schoolBgUrl, setSchoolBgUrl] = useState<string>(DEFAULT_SCHOOL_BG);
  const [witaLabel, setWitaLabel] = useState<string>('');

  useEffect(() => {
    setWitaLabel(`${getWitaGreeting()} · ${getWitaDateLong()}`);

    let active = true;
    let lastSekolahId = '';
    try {
      const cachedBg = localStorage.getItem('sipjam_login_bg_url');
      if (cachedBg) {
        setSchoolBgUrl(resolveSafeBgUrl(cachedBg));
      }
      lastSekolahId = localStorage.getItem('sipjam_last_sekolah_id') || '';
    } catch (_) {}

    const query = lastSekolahId ? `?sekolah_id=${encodeURIComponent(lastSekolahId)}` : '';
    fetch(`/api/login-branding${query}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.bgUrl) {
          const resolved = resolveSafeBgUrl(data.bgUrl);
          setSchoolBgUrl(resolved);
          try {
            localStorage.setItem('sipjam_login_bg_url', data.bgUrl);
          } catch (_) {}
        } else {
          setSchoolBgUrl(DEFAULT_SCHOOL_BG);
          try {
            localStorage.removeItem('sipjam_login_bg_url');
          } catch (_) {}
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Use secure verify_login RPC (SECURITY DEFINER — bypasses RLS, works for all roles including Superadmin)
      const { data: rpcData, error: rpcError } = await supabase.rpc('verify_login', {
        p_username: username.trim(),
        p_password: password
      });

      if (rpcError) {
        console.error('[LoginScreen] RPC Error:', rpcError);

        if (rpcError.message && rpcError.message.includes('Sekolah nonaktif')) {
          Swal.fire({
            icon: 'warning',
            title: 'Akses Diblokir',
            text: 'Akun sekolah Anda telah dinonaktifkan (kemungkinan karena keterlambatan administrasi). Silakan hubungi Superadmin.',
            confirmButtonColor: '#2563EB'
          });
          return;
        }

        Swal.fire({
          icon: 'error',
          title: 'Koneksi Gagal',
          text: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.',
          confirmButtonColor: '#2563EB'
        });
        return;
      }

      const userData = rpcData && rpcData.length > 0 ? rpcData[0] : null;

      if (!userData) {
        Swal.fire({
          icon: 'error',
          title: 'Login Gagal',
          text: 'ID Pengguna atau Kata Sandi salah.',
          confirmButtonColor: '#2563EB'
        });
      } else {
        if (userData.sekolah_id) {
          try {
            localStorage.setItem('sipjam_last_sekolah_id', String(userData.sekolah_id));
          } catch (_) {}
        }
        onLoginSuccess(userData);
        Swal.fire({
          icon: 'success',
          title: 'Berhasil Masuk',
          text: `Selamat datang, ${userData.nama}! (${userData.role})`,
          showConfirmButton: false,
          timer: 1500
        });
      }
    } catch (err) {
      console.error('[LoginScreen] Error:', err);
      Swal.fire('Error', 'Koneksi ke server gagal. Periksa internet Anda.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleBgError = () => {
    if (schoolBgUrl !== DEFAULT_SCHOOL_BG) {
      setSchoolBgUrl(DEFAULT_SCHOOL_BG);
    }
  };

  return (
    <div
      id="login-screen"
      className="flex-grow flex flex-col min-h-screen min-h-dvh w-full relative overflow-x-clip bg-[#F8FAFC] dark:bg-[#0F172A]"
    >
      {/* Clean Institutional Top Bar (Verval PTK Style) */}
      <header className="w-full h-16 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200/90 dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between gap-3 shrink-0 backdrop-blur-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#1D4ED8] to-[#2563EB] flex items-center justify-center text-white shadow-xs shrink-0">
            <i className="fa-solid fa-graduation-cap text-sm"></i>
          </div>
          <div className="min-w-0">
            <span className="font-extrabold text-[17px] text-[#2563EB] dark:text-blue-400 tracking-tight block leading-none">
              SIPJAM.
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block truncate mt-0.5">
              Sistem Informasi Sekolah Terpadu
            </span>
          </div>
        </div>
        {witaLabel && (
          <div className="hidden sm:inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
            <i className="fa-regular fa-calendar text-slate-400"></i>
            <span>{witaLabel}</span>
          </div>
        )}
      </header>

      {/* Main Airy 2-Column Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex items-center justify-center pb-safe">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          {/* LEFT: Clean Verval-Style Welcome Hero Card + 3 Service Cards (Desktop) */}
          <aside
            aria-label="Informasi Lingkungan Sekolah SIPJAM"
            className="hidden lg:flex lg:col-span-6 flex-col gap-4 select-none"
          >
            <div className="portal-hero-banner p-6 xl:p-7 relative overflow-hidden">
              <div className="relative z-10 space-y-3">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-semibold text-blue-50">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-300" />
                  Portal Lingkungan Sekolah
                </span>
                <h2 className="text-2xl xl:text-[28px] font-extrabold leading-tight tracking-tight text-white">
                  Satu portal harian untuk seluruh aktivitas sekolah.
                </h2>
                <p className="text-[13px] text-blue-100/95 leading-relaxed">
                  Kelola presensi gerbang pagi, pencatatan jurnal kelas, koordinasi piket, layanan BK, hingga e-rapor dalam satu ruang kerja terpadu.
                </p>

                {/* Subtle Framed Campus Atmosphere Strip */}
                <div className="pt-2">
                  <div className="relative h-28 rounded-xl overflow-hidden border border-white/20 bg-blue-900/30">
                    <img
                      src={schoolBgUrl}
                      alt=""
                      aria-hidden="true"
                      onError={handleBgError}
                      className="w-full h-full object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1E3A8A]/70 via-[#1D4ED8]/20 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-medium text-white/95">
                      <span className="inline-flex items-center gap-1.5">
                        <i className="fa-solid fa-building-columns text-amber-300 text-[10px]"></i>
                        Kepala Sekolah &middot; Guru &middot; Wali Kelas &middot; BK &middot; TU
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 3 Clean White Service Summary Cards */}
            <div className="space-y-2.5">
              {SCHOOL_PILLARS.map((item) => (
                <div
                  key={item.title}
                  className="portal-card p-3.5 flex items-center gap-3.5"
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.badgeClass}`}>
                    <i className={`fa-solid ${item.icon} text-sm`} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-slate-900 dark:text-slate-100 leading-snug">{item.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </aside>

          {/* RIGHT: Crisp White Login Card */}
          <div className="lg:col-span-6 flex flex-col items-center lg:items-end justify-center w-full gap-4">
            {/* Compact Tablet Welcome Strip (768px-1023px) */}
            <div className="hidden md:flex lg:hidden w-full max-w-md portal-hero-banner p-4 items-center gap-3.5 select-none">
              <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-white shrink-0">
                <i className="fa-solid fa-building-columns text-base"></i>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-blue-100/90">Portal Lingkungan Sekolah</p>
                <p className="text-sm font-extrabold text-white leading-snug">
                  Presensi, Jurnal Mengajar, Piket, BK &amp; E-Rapor terpadu.
                </p>
              </div>
            </div>
            <div className="clay-card w-full max-w-md p-6 sm:p-8 rounded-2xl relative z-10 mx-auto lg:mx-0">
              <div className="text-center mb-6">
                <div className="neu-card w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-4 p-2">
                  <div className="w-full h-full rounded-xl bg-gradient-to-br from-[#1D4ED8] to-[#2563EB] flex items-center justify-center shadow-inner">
                    <i className="fa-solid fa-graduation-cap text-3xl text-white"></i>
                  </div>
                </div>

                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                  SIPJAM Portal
                </h1>
                <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                  Presensi & Jurnal Multi-Sekolah
                </h2>
              </div>

              <form onSubmit={handleLogin} className="text-left space-y-4 relative z-20">
                <div>
                  <label htmlFor="login-username" className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    ID Pengguna / Username
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">
                      <i className="fa-regular fa-user"></i>
                    </span>
                    <input
                      id="login-username"
                      type="text"
                      value={username}
                      onChange={e => setUsername(e.target.value)}
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      enterKeyHint="next"
                      required
                      className="w-full pl-9 pr-4 py-3 min-h-[46px] input-premium text-sm font-medium text-slate-900 dark:text-slate-100"
                      placeholder="Masukkan ID Pengguna"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">
                      <i className="fa-solid fa-lock"></i>
                    </span>
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      autoComplete="current-password"
                      enterKeyHint="done"
                      required
                      className="w-full pl-9 pr-12 py-3 min-h-[46px] input-premium text-sm font-medium text-slate-900 dark:text-slate-100"
                      placeholder="Masukkan Kata Sandi"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(prev => !prev)}
                      className="absolute right-1 top-1/2 -translate-y-1/2 z-30 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-[#2563EB] dark:text-slate-400 dark:hover:text-blue-400 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] transition-colors cursor-pointer"
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      title={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    >
                      <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'} text-sm`}></i>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white min-h-[44px]">
                    <input
                      type="checkbox"
                      checked={showPassword}
                      onChange={e => setShowPassword(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB] dark:border-slate-600 dark:bg-slate-800 cursor-pointer accent-[#2563EB]"
                    />
                    <span>Tampilkan Kata Sandi</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full clay-btn clay-btn-primary text-white font-bold py-3.5 min-h-[48px] text-sm rounded-xl flex justify-center items-center gap-2 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <i className="fa-solid fa-circle-notch fa-spin"></i>
                      <span>Memeriksa Akses...</span>
                    </>
                  ) : (
                    <>
                      <span>Masuk ke Portal</span>
                      <i className="fa-solid fa-arrow-right text-xs"></i>
                    </>
                  )}
                </button>
              </form>

              <p className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-center text-[11px] text-slate-400 dark:text-slate-500">
                Gunakan akun resmi yang diterbitkan oleh Administrator Sekolah.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
