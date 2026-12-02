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
    title: 'Presensi Gerbang & QR',
    desc: 'Pencatatan kehadiran datang dan pulang guru, staf, serta siswa.',
  },
  {
    icon: 'fa-book-open',
    title: 'Jurnal Mengajar & KBM',
    desc: 'Dokumentasi materi pembelajaran, jadwal blok, dan absensi kelas.',
  },
  {
    icon: 'fa-school',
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
            confirmButtonColor: '#0F766E'
          });
          return;
        }

        Swal.fire({
          icon: 'error',
          title: 'Koneksi Gagal',
          text: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.',
          confirmButtonColor: '#0F766E'
        });
        return;
      }

      const userData = rpcData && rpcData.length > 0 ? rpcData[0] : null;

      if (!userData) {
        Swal.fire({
          icon: 'error',
          title: 'Login Gagal',
          text: 'ID Pengguna atau Kata Sandi salah.',
          confirmButtonColor: '#0F766E'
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
      className="flex-grow flex flex-col lg:grid lg:grid-cols-12 min-h-screen min-h-dvh w-full relative overflow-x-clip bg-[var(--background)]"
    >
      {/* DESKTOP LEFT PANEL: Authentic School Atmosphere Showcase */}
      <aside
        aria-label="Informasi Lingkungan Sekolah SIPJAM"
        className="hidden lg:flex lg:col-span-7 relative flex-col justify-between p-10 xl:p-14 text-white overflow-hidden select-none"
      >
        <img
          src={schoolBgUrl}
          alt=""
          aria-hidden="true"
          onError={handleBgError}
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0B3B38]/92 via-[#0F766E]/82 to-[#0D4A46]/92" />
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />

        {/* Top Academic Identity & WITA Calendar Bar */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-white/12 border border-white/20 backdrop-blur-sm">
            <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
            <span className="text-xs font-bold tracking-wide text-white/95">
              Portal Lingkungan Sekolah
            </span>
          </div>
          {witaLabel && (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-black/20 border border-white/15 text-xs font-semibold text-teal-50">
              <i className="fa-regular fa-calendar text-[#FBBF24] text-xs" />
              <span>{witaLabel}</span>
            </div>
          )}
        </div>

        {/* Center Editorial School Headline & Pillars */}
        <div className="relative z-10 max-w-xl my-auto py-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#FCD34D] mb-3">
            Sistem Informasi Sekolah Terpadu
          </p>
          <h2 className="text-3xl xl:text-4xl font-extrabold leading-tight tracking-tight text-white mb-4">
            Satu portal harian untuk seluruh aktivitas sekolah.
          </h2>
          <p className="text-sm xl:text-base text-teal-50/90 leading-relaxed mb-8">
            Dirancang untuk ritme kerja warga sekolah — dari presensi gerbang pagi, pencatatan jurnal kelas, hingga koordinasi piket dan layanan siswa.
          </p>

          <div className="space-y-3">
            {SCHOOL_PILLARS.map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm"
              >
                <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0 mt-0.5">
                  <i className={`fa-solid ${item.icon} text-[#FCD34D] text-sm`} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white leading-snug">{item.title}</p>
                  <p className="text-xs text-teal-50/85 leading-relaxed mt-0.5">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Institutional Scope Line */}
        <div className="relative z-10 pt-4 border-t border-white/15 flex items-center justify-between gap-4 text-xs text-teal-50/80">
          <span className="inline-flex items-center gap-2 font-medium">
            <i className="fa-solid fa-building-columns text-[#FBBF24]" />
            Kepala Sekolah · Guru · Wali Kelas · BK · Tata Usaha · Pengawas
          </span>
        </div>
      </aside>

      {/* MOBILE TOP SCHOOL BANNER (< 1024px) */}
      <div className="lg:hidden relative w-full h-40 sm:h-44 shrink-0 overflow-hidden rounded-b-[2rem]">
        <img
          src={schoolBgUrl}
          alt=""
          aria-hidden="true"
          onError={handleBgError}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B3B38]/80 via-[#0F766E]/78 to-[#0D4A46]/92" />
        <div className="relative z-10 h-full flex flex-col justify-between px-5 pt-safe pb-12">
          <div className="pt-4 flex flex-wrap items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold text-white">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
              Portal Sekolah
            </span>
            {witaLabel && (
              <span className="text-[11px] font-semibold text-teal-50/95 truncate max-w-[60%] text-right">
                {witaLabel}
              </span>
            )}
          </div>
          <p className="text-xs font-semibold text-teal-50/90 leading-snug max-w-xs">
            Sistem Informasi Presensi &amp; Jurnal Mengajar Sekolah
          </p>
        </div>
      </div>

      {/* RIGHT PANEL (Desktop) / MAIN FORM AREA (Mobile) */}
      <main className="flex-1 lg:col-span-5 flex flex-col items-center justify-start lg:justify-center px-4 sm:px-6 lg:px-10 xl:px-12 pb-6 pt-0 lg:py-10 pb-safe relative z-10">
        <div className="clay-card w-full max-w-md -mt-10 lg:mt-0 p-6 sm:p-8 lg:p-9 rounded-3xl text-center relative z-10 mx-auto">
          <div className="neu-card w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-4 sm:mb-5 p-2">
            <div className="w-full h-full rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#115E59] flex items-center justify-center shadow-inner">
              <i className="fa-solid fa-graduation-cap text-3xl text-white"></i>
            </div>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-[#F1F5F9] tracking-tight mb-1">
            SIPJAM Portal
          </h1>
          <h2 className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-6 sm:mb-7">
            Presensi & Jurnal Multi-Sekolah
          </h2>

          <form onSubmit={handleLogin} className="text-left space-y-4 relative z-20">
            <div>
              <label htmlFor="login-username" className="form-label">
                ID Pengguna / Username
              </label>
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
                className="w-full px-4 py-3.5 min-h-[48px] input-premium text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9]"
                placeholder="Masukkan ID Pengguna"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="form-label">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  className="w-full pl-4 pr-12 py-3.5 min-h-[48px] input-premium text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9]"
                  placeholder="Masukkan Kata Sandi"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(prev => !prev)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 z-30 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-[#0F766E] dark:text-slate-400 dark:hover:text-teal-300 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  title={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                >
                  <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'} text-sm`}></i>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between px-1 pt-0.5">
              <label className="flex items-center gap-2.5 cursor-pointer select-none text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white min-h-[44px]">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={e => setShowPassword(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-400 text-[#0F766E] focus:ring-[#0F766E] dark:border-slate-600 dark:bg-slate-800 cursor-pointer accent-[#0F766E]"
                />
                <span>Tampilkan Kata Sandi</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="clay-btn clay-btn-primary btn-click w-full text-white font-bold py-3.5 min-h-[48px] rounded-2xl mt-2 text-sm flex justify-center items-center gap-2 disabled:opacity-50"
            >
              {loading ? 'Memproses...' : <>Masuk Sistem <i className="fa-solid fa-arrow-right"></i></>}
            </button>
          </form>

          <p className="mt-5 pt-4 border-t border-slate-200/70 dark:border-slate-700/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Akses resmi pendidik &amp; tenaga kependidikan sekolah
          </p>
        </div>
      </main>
    </div>
  );
}
