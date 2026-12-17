import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONT_MONO } from '../theme';
import { SceneTransition, SectionHeader } from '../components/Chrome';

const ROLES = [
  { tag: '01', name: 'Guru & Wali Kelas', desc: 'Presensi, Jurnal & Rapor', accent: '#14B8A6' },
  { tag: '02', name: 'Guru Piket', desc: 'QR Kiosk & Intervensi', accent: '#38BDF8' },
  { tag: '03', name: 'Bimbingan Konseling', desc: 'Jurnal & Tindak Lanjut BK', accent: '#A78BFA' },
  { tag: '04', name: 'Tata Usaha', desc: 'Administrasi & Master Data', accent: '#F59E0B' },
  { tag: '05', name: 'Kepala Sekolah', desc: 'Approval & Analitik Harian', accent: '#10B981' },
  { tag: '06', name: 'Dinas Pendidikan', desc: 'Monitoring Multi-Sekolah', accent: '#FB7185' },
];

export const Scene5Ecosystem: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const footerSpring = spring({
    frame: Math.max(0, frame - 92),
    fps,
    config: { damping: 14, stiffness: 120 },
  });

  return (
    <SceneTransition durationInFrames={180}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '195px 60px 80px',
          gap: 44,
        }}
      >
        <SectionHeader
          kicker="04 • EKOSISTEM TERPADU"
          title="Satu Aplikasi untuk Semua Peran"
          subtitle="Terhubung real-time dari ruang kelas hingga pemantauan Dinas Pendidikan"
        />

        {/* 2x3 Role Bento Grid */}
        <div
          style={{
            width: 880,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 24,
            justifyContent: 'space-between',
          }}
        >
          {ROLES.map((role, idx) => {
            const s = spring({
              frame: Math.max(0, frame - (14 + idx * 10)),
              fps,
              config: { damping: 14, stiffness: 130 },
            });
            const ty = interpolate(s, [0, 1], [50, 0]);
            return (
              <div
                key={role.tag}
                style={{
                  width: 428,
                  transform: `translateY(${ty}px) scale(${interpolate(s, [0, 1], [0.94, 1])})`,
                  opacity: s,
                  background: 'rgba(19, 32, 53, 0.9)',
                  border: `1.5px solid ${role.accent}55`,
                  borderRadius: 30,
                  padding: '30px 30px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  boxShadow: '0 22px 45px rgba(0,0,0,0.35)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 20,
                      fontWeight: 800,
                      color: role.accent,
                      background: `${role.accent}22`,
                      padding: '6px 14px',
                      borderRadius: 10,
                    }}
                  >
                    ROLE {role.tag}
                  </span>
                  <div
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: '50%',
                      background: role.accent,
                      boxShadow: `0 0 14px ${role.accent}`,
                    }}
                  />
                </div>
                <div
                  style={{
                    fontSize: 32,
                    fontWeight: 800,
                    color: COLORS.textLight,
                    marginTop: 4,
                  }}
                >
                  {role.name}
                </div>
                <div
                  style={{
                    fontSize: 23,
                    fontWeight: 500,
                    color: COLORS.textMuted,
                  }}
                >
                  {role.desc}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Readiness Pill */}
        <div
          style={{
            width: 880,
            transform: `translateY(${interpolate(footerSpring, [0, 1], [40, 0])}px)`,
            opacity: footerSpring,
            background: `linear-gradient(135deg, rgba(15,118,110,0.35), rgba(20,184,166,0.16))`,
            border: `2px solid ${COLORS.borderTeal}`,
            borderRadius: 28,
            padding: '26px 34px',
            display: 'flex',
            justifyContent: 'space-around',
            alignItems: 'center',
            color: COLORS.textLight,
            fontSize: 25,
            fontWeight: 700,
          }}
        >
          <span>⚡ PWA Ringan di HP</span>
          <span style={{ color: COLORS.tealGlow }}>•</span>
          <span>☁️ Cloud & Siap Offline</span>
          <span style={{ color: COLORS.tealGlow }}>•</span>
          <span>🤖 Asisten AI</span>
        </div>
      </div>
    </SceneTransition>
  );
};
