'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import Swal from 'sweetalert2';
import showToast from '@/lib/toast';
import { AppUser } from '@/types/user';
import { getWitaDateLong, getWitaDateStr, getWitaGreeting, getWitaTimeStr } from '@/lib/wita';
import { getGoogleDriveThumbnailUrl } from '@/lib/imageUrl';
import { LoginSignatureBadge, type LoginTimeMood } from './LoginSignatureScene';
import { resolveLoginSeasonalTheme, type LoginSeasonalTheme } from '@/lib/loginSeasonalTheme';
import { LoginSeasonalBannerDecor, LoginSeasonalPill } from './LoginSeasonalAtmosphere';
import VectorPeopleScene, { type VectorTimeMood } from './VectorPeopleScene';

const DEFAULT_SCHOOL_BG = '/images/school-campus-bg.jpg';
const WEATHER_CACHE_KEY = 'sipjam_weather_cache_v1';
const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;

type WeatherMood = 'morning' | 'day' | 'sunset' | 'night' | 'cloudy' | 'rain';

interface WeatherState {
  mood: WeatherMood;
  label: string;
  tempC?: number;
}

function getWitaFallbackWeather(): WeatherState {
  const hour = parseInt(getWitaTimeStr().split(':')[0] || '8', 10);
  if (hour >= 5 && hour < 11) return { mood: 'morning', label: 'Pagi Cerah' };
  if (hour >= 11 && hour < 15) return { mood: 'day', label: 'Siang Cerah' };
  if (hour >= 15 && hour < 18) return { mood: 'sunset', label: 'Sore Hangat' };
  return { mood: 'night', label: 'Malam Tenang' };
}

function mapWmoCodeToWeather(code: number, fallback: WeatherState): { mood: WeatherMood; label: string } {
  if (code === 0 || code === 1) return { mood: fallback.mood, label: fallback.mood === 'night' ? 'Malam Cerah' : 'Cerah' };
  if (code === 2 || code === 3 || code === 45 || code === 48) return { mood: 'cloudy', label: 'Berawan' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return { mood: 'rain', label: 'Hujan Ringan' };
  return { mood: fallback.mood, label: fallback.label };
}

function AnimatedWeatherIcon({ mood }: { mood: WeatherMood }) {
  if (mood === 'night') {
    return (
      <svg viewBox="0 0 28 28" className="w-5 h-5 shrink-0" aria-hidden="true">
        <path
          d="M17.8 18.2A7.2 7.2 0 0 1 9.8 7.5a7.2 7.2 0 1 0 10.7 9.6 7.3 7.3 0 0 1-2.7 1.1Z"
          className="fill-sky-500 dark:fill-amber-300 login-weather-float"
        />
        <circle cx="20.5" cy="7.5" r="1.2" className="fill-amber-400 dark:fill-amber-200 login-weather-star" />
        <circle
          cx="23"
          cy="12.5"
          r="0.9"
          className="fill-sky-400 dark:fill-sky-200 login-weather-star"
          style={{ animationDelay: '0.9s' }}
        />
      </svg>
    );
  }
  if (mood === 'rain') {
    return (
      <svg viewBox="0 0 28 28" className="w-5 h-5 shrink-0" aria-hidden="true">
        <path
          d="M8.5 16.5h11a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 10.4 8.2a3.8 3.8 0 0 0-1.9 8.3Z"
          className="fill-sky-500/90 dark:fill-sky-300/90 login-weather-cloud"
        />
        <line x1="10.5" y1="18.5" x2="9.5" y2="22" strokeWidth="1.6" strokeLinecap="round" className="stroke-blue-500 dark:stroke-sky-300 login-weather-drop" />
        <line x1="14.5" y1="18.5" x2="13.5" y2="22" strokeWidth="1.6" strokeLinecap="round" className="stroke-blue-500 dark:stroke-sky-300 login-weather-drop" style={{ animationDelay: '0.45s' }} />
        <line x1="18.5" y1="18.5" x2="17.5" y2="22" strokeWidth="1.6" strokeLinecap="round" className="stroke-blue-500 dark:stroke-sky-300 login-weather-drop" style={{ animationDelay: '0.85s' }} />
      </svg>
    );
  }
  if (mood === 'cloudy' || mood === 'sunset') {
    return (
      <svg viewBox="0 0 28 28" className="w-5 h-5 shrink-0" aria-hidden="true">
        <g className="login-weather-sun">
          <circle cx="11" cy="11" r="4" className={mood === 'sunset' ? 'fill-orange-400' : 'fill-amber-400'} />
          <path
            d="M11 4.5v1.6M11 15.9v1.6M4.5 11h1.6M15.9 11h1.6M6.4 6.4l1.1 1.1M14.5 14.5l1.1 1.1M15.6 6.4l-1.1 1.1M7.5 14.5l-1.1 1.1"
            strokeWidth="1.4"
            strokeLinecap="round"
            className={mood === 'sunset' ? 'stroke-orange-400' : 'stroke-amber-400'}
          />
        </g>
        <path
          d="M10.5 20.5h9.5a3 3 0 0 0 .4-5.97 4.3 4.3 0 0 0-8.2-1.1A3.2 3.2 0 0 0 10.5 20.5Z"
          className="fill-slate-400/90 dark:fill-slate-200/90 login-weather-cloud"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 28" className="w-5 h-5 shrink-0" aria-hidden="true">
      <g className="login-weather-sun">
        <circle cx="14" cy="14" r="4.6" className="fill-amber-400 dark:fill-amber-300" />
        <path
          d="M14 5.2v2.2M14 20.6v2.2M5.2 14h2.2M20.6 14h2.2M7.8 7.8l1.6 1.6M18.6 18.6l1.6 1.6M20.2 7.8l-1.6 1.6M9.4 18.6l-1.6 1.6"
          strokeWidth="1.6"
          strokeLinecap="round"
          className="stroke-amber-400 dark:stroke-amber-300"
        />
      </g>
    </svg>
  );
}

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
  const [weather, setWeather] = useState<WeatherState>(() => ({ mood: 'morning', label: 'Pagi Cerah' }));
  const [seasonalTheme, setSeasonalTheme] = useState<LoginSeasonalTheme | null>(null);
  const loginTimeMood: LoginTimeMood =
    weather.mood === 'night'
      ? 'night'
      : weather.mood === 'sunset'
      ? 'sunset'
      : weather.mood === 'day'
      ? 'day'
      : 'morning';

  useEffect(() => {
    setWitaLabel(`${getWitaGreeting()} · ${getWitaDateLong()}`);
    setSeasonalTheme(resolveLoginSeasonalTheme(getWitaDateStr()));
    const fallbackWeather = getWitaFallbackWeather();
    setWeather(fallbackWeather);

    let active = true;
    let lastSekolahId = '';
    try {
      const cachedBg = localStorage.getItem('sipjam_login_bg_url');
      if (cachedBg) {
        setSchoolBgUrl(resolveSafeBgUrl(cachedBg));
      }
      lastSekolahId = localStorage.getItem('sipjam_last_sekolah_id') || '';

      const rawWeather = localStorage.getItem(WEATHER_CACHE_KEY);
      if (rawWeather) {
        const parsed = JSON.parse(rawWeather);
        if (parsed && typeof parsed.ts === 'number' && Date.now() - parsed.ts < WEATHER_CACHE_TTL_MS && parsed.data) {
          setWeather(parsed.data as WeatherState);
        }
      }
    } catch (_) {}

    // Lightweight client-only weather enrichment (0 DB queries, 30-min browser cache)
    const shouldFetchWeather = (() => {
      try {
        const raw = localStorage.getItem(WEATHER_CACHE_KEY);
        if (!raw) return true;
        const parsed = JSON.parse(raw);
        return !parsed || typeof parsed.ts !== 'number' || Date.now() - parsed.ts >= WEATHER_CACHE_TTL_MS;
      } catch (_) {
        return true;
      }
    })();

    if (shouldFetchWeather) {
      fetch(
        'https://api.open-meteo.com/v1/forecast?latitude=0.78&longitude=124.47&current=temperature_2m,weather_code&timezone=Asia%2FMakassar',
        { cache: 'default' }
      )
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!active || !json?.current) return;
          const tempC = typeof json.current.temperature_2m === 'number' ? Math.round(json.current.temperature_2m) : undefined;
          const code = typeof json.current.weather_code === 'number' ? json.current.weather_code : -1;
          const mapped = mapWmoCodeToWeather(code, fallbackWeather);
          const nextWeather: WeatherState = { mood: mapped.mood, label: mapped.label, tempC };
          setWeather(nextWeather);
          try {
            localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: nextWeather }));
          } catch (_) {}
        })
        .catch(() => {});
    }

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
        showToast('Berhasil Masuk', `Selamat datang, ${userData.nama} (${userData.role})`, 'success', {
          timer: 2200,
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
      className="flex-grow flex flex-col min-h-dvh w-full relative overflow-x-clip bg-[#F8FAFC] dark:bg-[#0F172A]"
    >
      {/* Clean Institutional Top Bar (Verval PTK Style) */}
      <header className="relative z-10 w-full h-14 sm:h-16 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200/90 dark:border-slate-800 px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2.5 sm:gap-3 shrink-0 backdrop-blur-xs">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <div className="sipjam-brand-emblem w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-[#1D4ED8] to-[#2563EB] flex items-center justify-center text-white shadow-xs shrink-0">
            <i className="fa-solid fa-graduation-cap text-xs sm:text-sm"></i>
          </div>
          <div className="min-w-0">
            <span className="sipjam-brand-wordmark font-extrabold text-[15px] sm:text-[17px] text-[#2563EB] dark:text-blue-400 tracking-tight block leading-none">
              SIPJAM.
            </span>
            <span className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 block truncate mt-0.5">
              Sistem Informasi Sekolah Terpadu
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 min-w-0">
          <div
            className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-full bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 text-[10px] sm:text-[11px] font-semibold text-slate-700 dark:text-slate-200 max-w-[140px] sm:max-w-none"
            title="Cuaca & Suasana WITA"
          >
            <AnimatedWeatherIcon mood={weather.mood} />
            <span className="font-num truncate">
              {typeof weather.tempC === 'number' ? `${weather.tempC}°C · ` : ''}
              {weather.label}
            </span>
          </div>
          {witaLabel && (
            <div className="hidden md:inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
              <i className="fa-regular fa-calendar text-slate-400"></i>
              <span>{witaLabel}</span>
            </div>
          )}
        </div>
      </header>

      {/* Main Airy 2-Column Content (Anti-Clipping across Mobile, Tablet, Laptop, Desktop) */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pt-5 sm:pb-6 lg:py-4 xl:py-6 flex flex-col">
        <div className="lg:my-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 lg:gap-7 xl:gap-10 items-center">
          {/* LEFT: Clean Verval-Style Welcome Hero Card + 3 Service Cards (Laptop & Desktop) */}
          <aside
            aria-label="Informasi Lingkungan Sekolah SIPJAM"
            className="hidden lg:flex lg:col-span-7 flex-col gap-3 xl:gap-4 select-none min-w-0"
          >
            <div className={`portal-hero-banner ${seasonalTheme?.bannerClass || ''} p-5 xl:p-6 relative overflow-hidden login-fade-up`}>
              <div className="pointer-events-none select-none absolute inset-0 overflow-hidden" aria-hidden="true">
                <div className="absolute -right-12 -top-16 w-60 h-60 rounded-full bg-white/10 blur-2xl day-anim-float" />
              </div>
              {seasonalTheme && <LoginSeasonalBannerDecor theme={seasonalTheme} />}
              <div className="relative z-10 space-y-2.5 xl:space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <LoginSignatureBadge />
                    {seasonalTheme && <LoginSeasonalPill theme={seasonalTheme} />}
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-semibold text-white/95">
                    <AnimatedWeatherIcon mood={weather.mood} />
                    <span className="font-num">
                      {typeof weather.tempC === 'number' ? `${weather.tempC}°C · ` : ''}
                      {weather.label}
                    </span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3.5 xl:gap-4">
                  <div className="min-w-0 space-y-1.5 xl:space-y-2">
                    <h2 className="text-xl xl:text-[26px] font-extrabold leading-tight tracking-tight text-white">
                      Satu portal harian untuk seluruh aktivitas sekolah.
                    </h2>
                    <p className="text-xs xl:text-[13px] text-blue-100/95 leading-relaxed">
                      Kelola presensi gerbang pagi, pencatatan jurnal kelas, koordinasi piket, layanan BK, hingga e-rapor dalam satu ruang kerja terpadu.
                    </p>
                  </div>
                  <VectorPeopleScene
                    seasonalId={seasonalTheme?.id || null}
                    timeMood={(loginTimeMood === 'morning' ? 'pagi' : loginTimeMood === 'day' ? 'siang' : loginTimeMood === 'sunset' ? 'sore' : 'malam') as VectorTimeMood}
                    size="login"
                    title={seasonalTheme ? seasonalTheme.title : 'Aktivitas Harian SIPJAM'}
                  />
                </div>

                {/* Subtle Framed Campus Atmosphere Strip */}
                <div className="pt-1 xl:pt-2">
                  <div className="relative h-20 xl:h-24 rounded-xl overflow-hidden border border-white/20 bg-blue-900/30">
                    <img
                      src={schoolBgUrl}
                      alt=""
                      aria-hidden="true"
                      onError={handleBgError}
                      className="w-full h-full object-cover object-center login-campus-pan"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1E3A8A]/70 via-[#1D4ED8]/20 to-transparent" />
                    <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[11px] font-medium text-white/95">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <i className="fa-solid fa-building-columns text-amber-300 text-[10px] shrink-0"></i>
                        <span className="truncate">Kepala Sekolah &middot; Guru &middot; Wali Kelas &middot; BK &middot; TU</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 3 Clean White Service Summary Cards */}
            <div className="space-y-2 xl:space-y-2.5">
              {SCHOOL_PILLARS.map((item, idx) => (
                <div
                  key={item.title}
                  className="portal-card p-2.5 xl:p-3.5 flex items-center gap-3 xl:gap-3.5 login-fade-up card-interactive"
                  style={{ animationDelay: `${90 + idx * 70}ms` }}
                >
                  <div className={`w-9 h-9 xl:w-10 xl:h-10 rounded-xl flex items-center justify-center shrink-0 ${item.badgeClass}`}>
                    <i className={`fa-solid ${item.icon} text-xs xl:text-sm`} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs xl:text-[13px] font-bold text-slate-900 dark:text-slate-100 leading-snug">{item.title}</p>
                    <p className="text-[11px] xl:text-xs text-slate-500 dark:text-slate-400 leading-snug xl:leading-relaxed mt-0.5">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </aside>

          {/* RIGHT: Crisp White Login Card */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-end justify-center w-full gap-3 sm:gap-4 min-w-0">
            {/* Compact Mobile & Tablet Welcome Strip (<1024px) with SIPJAM Signature Scene */}
            <div className={`flex lg:hidden w-full max-w-md md:max-w-lg portal-hero-banner ${seasonalTheme?.bannerClass || ''} p-3 sm:p-4 items-center justify-between gap-2.5 sm:gap-3.5 relative overflow-hidden select-none login-fade-up`}>
              {seasonalTheme && <LoginSeasonalBannerDecor theme={seasonalTheme} />}
              <div className="relative z-10 min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <LoginSignatureBadge />
                  {seasonalTheme && <LoginSeasonalPill theme={seasonalTheme} />}
                </div>
                <p className="text-[11px] sm:text-sm font-extrabold text-white leading-snug">
                  Presensi, Jurnal Mengajar, Piket, BK &amp; E-Rapor terpadu.
                </p>
              </div>
              <div className="relative z-10 shrink-0">
                <VectorPeopleScene
                  seasonalId={seasonalTheme?.id || null}
                  timeMood={(loginTimeMood === 'morning' ? 'pagi' : loginTimeMood === 'day' ? 'siang' : loginTimeMood === 'sunset' ? 'sore' : 'malam') as VectorTimeMood}
                  size="compact"
                  title={seasonalTheme ? seasonalTheme.title : 'Aktivitas Harian SIPJAM'}
                />
              </div>
            </div>
            <div
              className="clay-card w-full max-w-md md:max-w-lg lg:max-w-[420px] p-4 sm:p-6 xl:p-7 rounded-2xl relative z-10 mx-auto lg:mx-0 login-fade-up"
              style={{ animationDelay: '100ms' }}
            >
              <div className="text-center mb-4 sm:mb-5">
                <div className="neu-card w-14 h-14 sm:w-16 sm:h-16 xl:w-20 xl:h-20 rounded-2xl flex items-center justify-center mx-auto mb-2.5 sm:mb-3.5 p-1.5 sm:p-2 login-weather-float">
                  <div className="sipjam-brand-emblem w-full h-full rounded-xl bg-gradient-to-br from-[#1D4ED8] to-[#2563EB] flex items-center justify-center shadow-inner login-emblem-glow relative">
                    <i className="fa-solid fa-graduation-cap text-xl sm:text-2xl xl:text-3xl text-white"></i>
                  </div>
                </div>

                <h1 className="text-lg sm:text-xl xl:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                  SIPJAM Portal
                </h1>
                <h2 className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5 sm:mt-1">
                  Presensi & Jurnal Multi-Sekolah
                </h2>
              </div>

              <form onSubmit={handleLogin} className="text-left space-y-3 sm:space-y-3.5 xl:space-y-4 relative z-20">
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
                  className="group w-full clay-btn clay-btn-primary text-white font-bold py-3.5 min-h-[48px] text-sm rounded-xl flex justify-center items-center gap-2 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <i className="fa-solid fa-circle-notch fa-spin"></i>
                      <span>Memeriksa Akses...</span>
                    </>
                  ) : (
                    <>
                      <span>Masuk ke Portal</span>
                      <i className="fa-solid fa-arrow-right text-xs transition-transform duration-200 group-hover:translate-x-0.5"></i>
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
