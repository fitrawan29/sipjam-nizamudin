import React from 'react';
import {
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { COLORS, FONT_MONO, FONT_SANS } from '../theme';
import {
  SceneTransition,
  SectionHeader,
  SipjamLogoMark,
} from '../components/Chrome';
import { RealPhoneShowcase } from '../components/RealPhoneShowcase';
import { InteractivePhone } from './InteractivePhone';
import {
  DemoDashboardAnalitik,
  DemoJurnalVerifBk,
  DemoPresensiGpsQr,
  DemoSmartTech,
  DemoUjianRapor,
} from './FeatureDemos';

/* -------------------------------------------------------------------------- */
/* Reusable Interactive Feature Demo Scene Wrapper                            */
/* -------------------------------------------------------------------------- */
interface LiveDemoSceneProps {
  durationInFrames: number;
  swapAt: number;
  first: {
    kicker: string;
    title: string;
    subtitle: string;
    appBarTitle: string;
    appBarBadge: string;
    highlights: string[];
  };
  second: {
    kicker: string;
    title: string;
    subtitle: string;
    appBarTitle: string;
    appBarBadge: string;
    highlights: string[];
  };
  children: React.ReactNode;
}

const LiveDemoScene: React.FC<LiveDemoSceneProps> = ({
  durationInFrames,
  swapAt,
  first,
  second,
  children,
}) => {
  const frame = useCurrentFrame();
  const active = frame >= swapAt ? second : first;

  return (
    <SceneTransition durationInFrames={durationInFrames}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '180px 52px 64px',
          gap: 28,
        }}
      >
        <SectionHeader
          kicker={active.kicker}
          title={active.title}
          subtitle={active.subtitle}
        />

        <InteractivePhone
          appBarTitle={active.appBarTitle}
          appBarBadge={active.appBarBadge}
          highlights={active.highlights}
        >
          {children}
        </InteractivePhone>
      </div>
    </SceneTransition>
  );
};

/* -------------------------------------------------------------------------- */
/* SCENE 1: Hook & Grand Brand Reveal (0 - 6s, 180 frames)                    */
/* -------------------------------------------------------------------------- */
const PAIN_POINTS = [
  'Presensi guru & siswa masih ribet di kertas?',
  'Jurnal KBM, piket & BK tercecer tidak sinkron?',
  'Ujian rawan curang & olah E-Rapor makan hari?',
];

const HOOK_METRICS = [
  { value: '10+', label: 'Peran Terpadu' },
  { value: 'Real-Time', label: 'GPS & QR Sync' },
  { value: 'Multi', label: 'Sekolah & Dinas' },
];

export const FullScene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const painOpacity = interpolate(frame, [62, 76], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const painScale = interpolate(frame, [62, 76], [1, 0.92], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const revealOpacity = interpolate(frame, [70, 84], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <SceneTransition durationInFrames={180}>
      {/* Phase A: Relatable School Pain Points */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '170px 64px 140px',
          gap: 28,
          opacity: painOpacity,
          transform: `scale(${painScale})`,
        }}
      >
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 24,
            fontWeight: 700,
            letterSpacing: 3,
            color: COLORS.rose,
            padding: '10px 26px',
            borderRadius: 999,
            background: 'rgba(244, 63, 94, 0.14)',
            border: '1px solid rgba(244, 63, 94, 0.35)',
          }}
        >
          ADMINISTRASI SEKOLAH MASIH MANUAL?
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 22,
            width: '100%',
            marginTop: 8,
          }}
        >
          {PAIN_POINTS.map((text, idx) => {
            const s = spring({
              frame: Math.max(0, frame - idx * 11),
              fps,
              config: { damping: 15, stiffness: 135 },
            });
            const tx = interpolate(s, [0, 1], [idx % 2 === 0 ? -90 : 90, 0]);
            return (
              <div
                key={text}
                style={{
                  transform: `translateX(${tx}px)`,
                  opacity: s,
                  background: 'rgba(19, 32, 53, 0.9)',
                  border: '1px solid rgba(244, 63, 94, 0.3)',
                  borderRadius: 28,
                  padding: '30px 32px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 22,
                  boxShadow: '0 24px 48px rgba(0, 0, 0, 0.35)',
                }}
              >
                <div
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 18,
                    background: 'rgba(244, 63, 94, 0.16)',
                    border: '1px solid rgba(244, 63, 94, 0.42)',
                    color: '#FDA4AF',
                    fontFamily: FONT_MONO,
                    fontSize: 24,
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  ✕
                </div>
                <div
                  style={{
                    fontSize: 35,
                    fontWeight: 700,
                    lineHeight: 1.24,
                    color: COLORS.textLight,
                  }}
                >
                  {text}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Phase B: SIPJAM Hero Reveal */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '132px 52px 70px',
          textAlign: 'center',
          opacity: revealOpacity,
          gap: 20,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            padding: '9px 24px',
            borderRadius: 999,
            background: 'rgba(245, 158, 11, 0.14)',
            border: '1px solid rgba(245, 158, 11, 0.4)',
          }}
        >
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 19,
              fontWeight: 700,
              color: '#FDE68A',
              letterSpacing: 2,
            }}
          >
            POWERED BY
          </span>
          <span
            style={{
              fontSize: 23,
              fontWeight: 800,
              color: COLORS.amber,
              letterSpacing: 3,
            }}
          >
            AGRAGAMI
          </span>
        </div>

        <div
          style={{
            fontSize: 66,
            fontWeight: 800,
            letterSpacing: -1.2,
            color: COLORS.textLight,
            lineHeight: 1.06,
          }}
        >
          Saatnya Beralih ke{' '}
          <span style={{ color: COLORS.tealGlow }}>SIPJAM</span>
        </div>

        <div
          style={{
            fontSize: 27,
            fontWeight: 500,
            color: COLORS.textMuted,
            maxWidth: 840,
          }}
        >
          Satu Aplikasi Terpadu — Presensi, Jurnal, Ujian, E-Rapor & Analitik
        </div>

        {/* 3 Punchy Metrics */}
        <div style={{ display: 'flex', gap: 16, marginTop: 4 }}>
          {HOOK_METRICS.map((m, idx) => {
            const ms = spring({
              frame: Math.max(0, frame - (80 + idx * 8)),
              fps,
              config: { damping: 14, stiffness: 130 },
            });
            return (
              <div
                key={m.label}
                style={{
                  transform: `scale(${ms})`,
                  opacity: ms,
                  background: 'rgba(15, 23, 42, 0.85)',
                  border: `1px solid ${COLORS.borderTeal}`,
                  borderRadius: 20,
                  padding: '14px 26px',
                  minWidth: 220,
                }}
              >
                <div
                  style={{
                    fontSize: 30,
                    fontWeight: 800,
                    color: COLORS.tealGlow,
                  }}
                >
                  {m.value}
                </div>
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 600,
                    color: COLORS.textMuted,
                    marginTop: 2,
                  }}
                >
                  {m.label}
                </div>
              </div>
            );
          })}
        </div>

        <RealPhoneShowcase
          src="screens/01-login.png"
          width={510}
          height={980}
          delay={74}
          cropBottomPx={74}
        />
      </div>
    </SceneTransition>
  );
};

/* -------------------------------------------------------------------------- */
/* SCENE 2: Presensi GPS Selfie & QR Gerbang + WA Ortu (6 - 15s, 270 frames)  */
/* -------------------------------------------------------------------------- */
export const FullScene2Presensi: React.FC = () => (
  <LiveDemoScene
    durationInFrames={270}
    swapAt={135}
    first={{
      kicker: '01 • PRESENSI GURU & TU',
      title: 'GPS Geofencing + Selfie',
      subtitle:
        'Kunci lokasi sekolah otomatis, ambil selfie anti-titip & presensi langsung tercatat',
      appBarTitle: 'Presensi Guru',
      appBarBadge: 'GPS LOCK',
      highlights: [
        'Validasi Koordinat GPS',
        'Kamera Selfie Anti-Titip',
        'Izin, Sakit & Dinas Luar',
      ],
    }}
    second={{
      kicker: '01 • GERBANG QR & WA ORTU',
      title: 'Scan Gerbang & Notif WA',
      subtitle:
        'Scan QR siswa di gerbang — orang tua langsung terima WhatsApp & jurnal terisi otomatis',
      appBarTitle: 'Scanner Gerbang',
      appBarBadge: 'KIOSK QR',
      highlights: [
        'QR Scanner Gerbang Kiosk',
        'Notifikasi WhatsApp Orang Tua',
        'Sinkron Wali Kelas & Mapel',
      ],
    }}
  >
    <DemoPresensiGpsQr />
  </LiveDemoScene>
);

/* -------------------------------------------------------------------------- */
/* SCENE 3: Jurnal KBM, Perangkat & Verifikasi BK (15 - 24s, 270 frames)      */
/* -------------------------------------------------------------------------- */
export const FullScene3Jurnal: React.FC = () => (
  <LiveDemoScene
    durationInFrames={270}
    swapAt={135}
    first={{
      kicker: '02 • JURNAL KBM & PERANGKAT',
      title: 'Isi Jurnal 10 Detik',
      subtitle:
        'Absensi siswa sudah terisi otomatis dari gerbang — ketik materi, simpan & beres',
      appBarTitle: 'Jurnal Pembelajaran',
      appBarBadge: 'SISTEM BLOK',
      highlights: [
        'Absen Otomatis dari Gerbang',
        'Dukungan Jadwal Sistem Blok',
        'Perangkat Pembelajaran Digital',
      ],
    }}
    second={{
      kicker: '02 • SUPERVISI & BIMBINGAN BK',
      title: 'Verifikasi Kepsek 1 Klik',
      subtitle:
        'Pantau dan setujui presensi GPS, jurnal KBM, piket & tindak lanjut BK dalam 1 layar',
      appBarTitle: 'Pusat Verifikasi',
      appBarBadge: 'SUPERVISI',
      highlights: [
        'Approve Massal 1 Klik',
        'Jurnal & Tindak Lanjut BK',
        'Monitoring Guru Piket',
      ],
    }}
  >
    <DemoJurnalVerifBk />
  </LiveDemoScene>
);

/* -------------------------------------------------------------------------- */
/* SCENE 4: Ujian Anti-Cheat, Gradebook & E-Rapor (24 - 33s, 270 frames)      */
/* -------------------------------------------------------------------------- */
export const FullScene4Rapor: React.FC = () => (
  <LiveDemoScene
    durationInFrames={270}
    swapAt={135}
    first={{
      kicker: '03 • UJIAN CBT & GRADEBOOK',
      title: 'Ujian Anti-Cheat & Nilai',
      subtitle:
        'Deteksi pindah tab otomatis saat ujian + kalkulasi bobot Kurikulum Merdeka instan',
      appBarTitle: 'Asesmen & Ujian',
      appBarBadge: 'ANTI-CHEAT',
      highlights: [
        'Deteksi Pindah Tab Otomatis',
        'Bobot H 40% / F 30% / S 30%',
        'Buku Nilai Per Mapel',
      ],
    }}
    second={{
      kicker: '03 • E-RAPOR & VERIFIKASI QR',
      title: 'E-Rapor QR & Unduh ZIP',
      subtitle:
        'Terbitkan rapor ber-QR verifikasi keaslian & unduh 1 kelas sekaligus dalam 1 klik',
      appBarTitle: 'E-Rapor Merdeka',
      appBarBadge: 'QR VERIFIED',
      highlights: [
        'QR Verifikasi Keaslian Rapor',
        'Bulk Download Rapor ZIP',
        'Arsip Lintas Tahun Ajaran',
      ],
    }}
  >
    <DemoUjianRapor />
  </LiveDemoScene>
);

/* -------------------------------------------------------------------------- */
/* SCENE 5: Dashboard Live, EWS & Analitik (33 - 42s, 270 frames)             */
/* -------------------------------------------------------------------------- */
export const FullScene5Analitik: React.FC = () => (
  <LiveDemoScene
    durationInFrames={270}
    swapAt={135}
    first={{
      kicker: '04 • DASHBOARD & EWS',
      title: 'Deteksi Dini & Tindak Cepat',
      subtitle:
        'Early Warning System (EWS) otomatis mendeteksi siswa rawan & langsung terhubung ke BK',
      appBarTitle: 'Dashboard Live',
      appBarBadge: 'EWS AKTIF',
      highlights: [
        'Early Warning System (EWS)',
        'Action Center & Matriks Live',
        'Deteksi Hari Libur Otomatis',
      ],
    }}
    second={{
      kicker: '04 • ANALITIK & LAPORAN',
      title: 'Grafik, Leaderboard & PDF',
      subtitle:
        'Pantau tren kedisiplinan mingguan, peringkat kinerja guru & ekspor laporan kop resmi',
      appBarTitle: 'Analitik & Rekap',
      appBarBadge: 'EKSPOR 1 KLIK',
      highlights: [
        'Grafik & Leaderboard Live',
        'Rekap Bulanan Siap Cetak',
        'Ekspor PDF & CSV Resmi',
      ],
    }}
  >
    <DemoDashboardAnalitik />
  </LiveDemoScene>
);

/* -------------------------------------------------------------------------- */
/* SCENE 6: Smart Features Live Demo (42 - 50s, 240 frames)                   */
/* -------------------------------------------------------------------------- */
export const FullScene6Smart: React.FC = () => (
  <LiveDemoScene
    durationInFrames={240}
    swapAt={120}
    first={{
      kicker: '05 • ASISTEN AI & ⌘K',
      title: 'Tanya AI & Navigasi Kilat',
      subtitle:
        'Cari menu dengan ⌘K atau tanya langsung ke Asisten AI untuk cek data kehadiran instan',
      appBarTitle: 'Asisten AI & ⌘K',
      appBarBadge: 'SMART AI',
      highlights: [
        'Asisten AI Data Sekolah',
        'Quick Command Palette (⌘K)',
        'Jawaban Real-Time',
      ],
    }}
    second={{
      kicker: '05 • TEMA WITA, SKB & LITE PWA',
      title: 'Dinamis, Ringan & 0-Egress',
      subtitle:
        'Tema berubah otomatis ikut waktu WITA & 14 hari besar SKB, tetap ngebut di HP spek rendah',
      appBarTitle: 'Pengaturan & Tema',
      appBarBadge: '0-EGRESS',
      highlights: [
        'Tema Waktu WITA & 14 SKB',
        'Mode Ringan (Lite PWA)',
        'Multi-DB Cloud Auto-Sync',
      ],
    }}
  >
    <DemoSmartTech />
  </LiveDemoScene>
);

/* -------------------------------------------------------------------------- */
/* SCENE 7: Multi-Role & Multi-School Ecosystem (50 - 58s, 240 frames)        */
/* -------------------------------------------------------------------------- */
const ROLES = [
  { name: 'Dinas Pendidikan', tag: 'Monitoring Wilayah', accent: '#F59E0B' },
  { name: 'Superadmin', tag: 'Portal Induk Multi-Sekolah', accent: '#2DD4BF' },
  { name: 'Kepala Sekolah', tag: 'Supervisi & Kebijakan', accent: '#38BDF8' },
  { name: 'Pengawas Sekolah', tag: 'Evaluasi Binaan', accent: '#A78BFA' },
  { name: 'Admin Sekolah', tag: 'Master Data & Rekap', accent: '#10B981' },
  { name: 'Guru Mapel', tag: 'Presensi, Jurnal & Nilai', accent: '#2DD4BF' },
  { name: 'Wali Kelas', tag: 'E-Rapor & Intervensi', accent: '#38BDF8' },
  { name: 'Guru BK', tag: 'Konseling & Tindak Lanjut', accent: '#F43F5E' },
  { name: 'Guru Piket', tag: 'QR Kiosk & Gerbang', accent: '#F59E0B' },
  { name: 'Tata Usaha (TU)', tag: 'Kehadiran & Administrasi', accent: '#10B981' },
];

export const FullScene7Ecosystem: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const bannerSpring = spring({
    frame: Math.max(0, frame - 90),
    fps,
    config: { damping: 14, stiffness: 120 },
  });

  return (
    <SceneTransition durationInFrames={240}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '186px 52px 86px',
          gap: 32,
        }}
      >
        <SectionHeader
          kicker="06 • EKOSISTEM TERINTEGRASI"
          title="10 Peran, 1 Ekosistem"
          subtitle="Dari ruang kelas hingga Dinas Pendidikan — seluruh data mengalir otomatis tanpa sekat"
        />

        {/* 2-Column Role Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 18,
            width: '100%',
            maxWidth: 950,
            marginTop: 8,
          }}
        >
          {ROLES.map((role, idx) => {
            const rs = spring({
              frame: Math.max(0, frame - (12 + idx * 7)),
              fps,
              config: { damping: 14, stiffness: 135 },
            });
            return (
              <div
                key={role.name}
                style={{
                  transform: `translateY(${interpolate(rs, [0, 1], [32, 0])}px) scale(${interpolate(rs, [0, 1], [0.92, 1])})`,
                  opacity: rs,
                  background: 'rgba(19, 32, 53, 0.92)',
                  border: `1.5px solid ${role.accent}44`,
                  borderRadius: 24,
                  padding: '24px 26px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 18,
                  boxShadow: '0 16px 34px rgba(0, 0, 0, 0.3)',
                }}
              >
                <div
                  style={{
                    width: 16,
                    height: 54,
                    borderRadius: 999,
                    background: role.accent,
                    boxShadow: `0 0 18px ${role.accent}88`,
                    flexShrink: 0,
                  }}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div
                    style={{
                      fontSize: 28,
                      fontWeight: 800,
                      color: COLORS.textLight,
                      lineHeight: 1.15,
                    }}
                  >
                    {role.name}
                  </div>
                  <div
                    style={{
                      fontSize: 20,
                      fontWeight: 600,
                      color: COLORS.textMuted,
                    }}
                  >
                    {role.tag}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Highlight Banner */}
        <div
          style={{
            marginTop: 12,
            width: '100%',
            maxWidth: 950,
            transform: `translateY(${interpolate(bannerSpring, [0, 1], [36, 0])}px)`,
            opacity: bannerSpring,
            background:
              'linear-gradient(135deg, rgba(20, 184, 166, 0.2), rgba(56, 189, 248, 0.14))',
            border: `2px solid ${COLORS.borderTeal}`,
            borderRadius: 28,
            padding: '28px 36px',
            textAlign: 'center',
            fontFamily: FONT_SANS,
          }}
        >
          <div
            style={{
              fontSize: 30,
              fontWeight: 800,
              color: COLORS.textLight,
            }}
          >
            Siap untuk 1 Sekolah hingga Jaringan Multi-Sekolah
          </div>
          <div
            style={{
              fontSize: 22,
              fontWeight: 500,
              color: COLORS.tealGlow,
              marginTop: 6,
            }}
          >
            Hak akses RBAC ketat • Impor/Ekspor Master CSV • Arsip Cloud Aman
          </div>
        </div>
      </div>
    </SceneTransition>
  );
};

/* -------------------------------------------------------------------------- */
/* SCENE 8: Grand Finale & Agragami CTA (58 - 66s, 240 frames)                */
/* -------------------------------------------------------------------------- */
const FINALE_SCREENS = [
  { src: 'screens/guru/01-home.png', rot: -11, x: -240, y: 28, z: 1 },
  { src: 'screens/02-dashboard.png', rot: 0, x: 0, y: 0, z: 3 },
  { src: 'screens/05-asesmen-rapor.png', rot: 11, x: 240, y: 28, z: 2 },
];

export const FullScene8Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoSpring = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 14, stiffness: 115 },
  });
  const fanSpring = spring({
    frame: Math.max(0, frame - 20),
    fps,
    config: { damping: 15, stiffness: 110 },
  });
  const corpSpring = spring({
    frame: Math.max(0, frame - 38),
    fps,
    config: { damping: 14, stiffness: 120 },
  });
  const ctaSpring = spring({
    frame: Math.max(0, frame - 56),
    fps,
    config: { damping: 13, stiffness: 130 },
  });

  const ctaPulse = frame > 74 ? 1 + Math.sin((frame - 74) / 10) * 0.028 : 1;

  return (
    <SceneTransition durationInFrames={240}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '126px 60px 116px',
          textAlign: 'center',
          gap: 28,
        }}
      >
        <div
          style={{
            transform: `scale(${logoSpring})`,
            opacity: logoSpring,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <SipjamLogoMark size={116} />
          <div
            style={{
              fontSize: 96,
              fontWeight: 800,
              letterSpacing: 6,
              color: COLORS.textLight,
              lineHeight: 1,
            }}
          >
            SIPJAM
          </div>
          <div
            style={{
              fontSize: 33,
              fontWeight: 700,
              color: COLORS.tealGlow,
              lineHeight: 1.3,
              maxWidth: 820,
            }}
          >
            Sistem Informasi Sekolah Terpadu Masa Depan
          </div>
        </div>

        {/* Fanned Real App Previews */}
        <div
          style={{
            position: 'relative',
            width: 800,
            height: 400,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: fanSpring,
            marginTop: 6,
            marginBottom: 6,
          }}
        >
          {FINALE_SCREENS.map((m) => (
            <div
              key={m.src}
              style={{
                position: 'absolute',
                width: 242,
                height: 386,
                borderRadius: 28,
                padding: 8,
                background: '#0F172A',
                border: '2px solid rgba(148,163,184,0.35)',
                boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
                transform: `translateX(${m.x * fanSpring}px) translateY(${m.y}px) rotate(${m.rot * fanSpring}deg)`,
                zIndex: m.z,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  borderRadius: 21,
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                <Img
                  src={staticFile(m.src)}
                  style={{
                    width: 'calc(100% + 10px)',
                    height: 'calc(100% + 36px)',
                    objectFit: 'cover',
                    objectPosition: 'top left',
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Agragami Corporate Card */}
        <div
          style={{
            width: 840,
            transform: `translateY(${interpolate(corpSpring, [0, 1], [45, 0])}px)`,
            opacity: corpSpring,
            background:
              'linear-gradient(135deg, rgba(19,32,53,0.96), rgba(15,23,42,0.96))',
            border: '2px solid rgba(245, 158, 11, 0.48)',
            borderRadius: 32,
            padding: '26px 40px',
            boxShadow: '0 28px 70px rgba(245, 158, 11, 0.18)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: 4,
              color: '#FDE68A',
            }}
          >
            DIKEMBANGKAN OLEH
          </div>
          <div
            style={{
              fontSize: 58,
              fontWeight: 800,
              letterSpacing: 8,
              color: COLORS.amber,
              lineHeight: 1.1,
            }}
          >
            AGRAGAMI
          </div>
          <div
            style={{
              fontSize: 24,
              fontWeight: 500,
              color: '#CBD5E1',
            }}
          >
            Solusi Teknologi & Transformasi Digital Pendidikan
          </div>
        </div>

        {/* Pulsing CTA */}
        <div
          style={{
            marginTop: 6,
            transform: `scale(${ctaSpring * ctaPulse})`,
            opacity: ctaSpring,
            background: `linear-gradient(135deg, ${COLORS.tealBright}, ${COLORS.teal})`,
            color: '#FFFFFF',
            fontSize: 34,
            fontWeight: 800,
            padding: '26px 62px',
            borderRadius: 999,
            boxShadow: '0 24px 60px rgba(20, 184, 166, 0.48)',
            border: '2px solid rgba(255,255,255,0.3)',
          }}
        >
          Jadwalkan Demo Gratis Sekarang →
        </div>

        <div
          style={{
            position: 'absolute',
            bottom: 68,
            fontFamily: FONT_MONO,
            fontSize: 21,
            fontWeight: 600,
            color: COLORS.textMuted,
            letterSpacing: 2,
          }}
        >
          WEB & PWA • ANDROID • iOS • DESKTOP
        </div>
      </div>
    </SceneTransition>
  );
};
