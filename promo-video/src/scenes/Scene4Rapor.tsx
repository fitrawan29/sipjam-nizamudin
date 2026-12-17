import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONT_MONO } from '../theme';
import { SceneTransition, SectionHeader } from '../components/Chrome';

const GRADES = [
  { mapel: 'Matematika', score: 92, predikat: 'Sangat Baik' },
  { mapel: 'Ilmu Pengetahuan Alam', score: 89, predikat: 'Baik' },
  { mapel: 'Bahasa Indonesia', score: 95, predikat: 'Sangat Baik' },
];

export const Scene4Rapor: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardSpring = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 16, stiffness: 110 },
  });
  const cardY = interpolate(cardSpring, [0, 1], [100, 0]);

  const qrSpring = spring({
    frame: Math.max(0, frame - 85),
    fps,
    config: { damping: 14, stiffness: 130 },
  });

  return (
    <SceneTransition durationInFrames={210}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '195px 60px 80px',
          gap: 42,
        }}
      >
        <SectionHeader
          kicker="03 • E-RAPOR MERDEKA"
          title="Nilai Otomatis & Rapor Ber-QR"
          subtitle="Rekap daftar nilai langsung jadi E-Rapor Kurikulum Merdeka siap cetak massal"
        />

        {/* Gradebook Card */}
        <div
          style={{
            width: 860,
            background: '#FFFFFF',
            borderRadius: 40,
            padding: 38,
            transform: `translateY(${cardY}px)`,
            opacity: cardSpring,
            boxShadow: '0 40px 90px rgba(0, 0, 0, 0.5)',
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
            color: COLORS.textDark,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ fontSize: 32, fontWeight: 800 }}>
              Daftar Nilai & Capaian
            </div>
            <div
              style={{
                background: '#ECFDF5',
                color: '#047857',
                padding: '10px 20px',
                borderRadius: 999,
                fontSize: 21,
                fontWeight: 800,
              }}
            >
              Kurikulum Merdeka
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {GRADES.map((g, idx) => {
              const barProgress = interpolate(
                frame,
                [24 + idx * 14, 64 + idx * 14],
                [0, g.score],
                { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
              );
              return (
                <div
                  key={g.mapel}
                  style={{
                    background: '#F8FAFC',
                    borderRadius: 22,
                    padding: '20px 24px',
                    border: '1px solid #E2E8F0',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 12,
                    }}
                  >
                    <span style={{ fontSize: 26, fontWeight: 700 }}>{g.mapel}</span>
                    <span
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 30,
                        fontWeight: 800,
                        color: COLORS.teal,
                      }}
                    >
                      {Math.round(barProgress)}
                    </span>
                  </div>
                  <div
                    style={{
                      height: 14,
                      borderRadius: 999,
                      background: '#E2E8F0',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${barProgress}%`,
                        height: '100%',
                        borderRadius: 999,
                        background: `linear-gradient(90deg, ${COLORS.teal}, ${COLORS.tealBright})`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* QR Verification & Bulk Download Strip */}
        <div
          style={{
            width: 860,
            transform: `translateY(${interpolate(qrSpring, [0, 1], [60, 0])}px)`,
            opacity: qrSpring,
            background: 'rgba(19, 32, 53, 0.92)',
            border: `2px solid ${COLORS.borderTeal}`,
            borderRadius: 32,
            padding: '28px 34px',
            display: 'flex',
            alignItems: 'center',
            gap: 30,
          }}
        >
          {/* Crisp SVG QR Code */}
          <div
            style={{
              width: 128,
              height: 128,
              borderRadius: 20,
              background: '#FFFFFF',
              padding: 14,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="100" height="100" viewBox="0 0 100 100" fill="#0F172A">
              <rect x="4" y="4" width="28" height="28" rx="4" fill="none" stroke="#0F172A" strokeWidth="6" />
              <rect x="12" y="12" width="12" height="12" rx="2" />
              <rect x="68" y="4" width="28" height="28" rx="4" fill="none" stroke="#0F172A" strokeWidth="6" />
              <rect x="76" y="12" width="12" height="12" rx="2" />
              <rect x="4" y="68" width="28" height="28" rx="4" fill="none" stroke="#0F172A" strokeWidth="6" />
              <rect x="12" y="76" width="12" height="12" rx="2" />
              <rect x="42" y="8" width="10" height="10" />
              <rect x="42" y="26" width="10" height="18" />
              <rect x="10" y="44" width="18" height="10" />
              <rect x="36" y="50" width="14" height="14" fill="#0F766E" />
              <rect x="58" y="44" width="14" height="10" />
              <rect x="78" y="44" width="14" height="18" />
              <rect x="44" y="72" width="16" height="10" />
              <rect x="66" y="68" width="12" height="24" />
              <rect x="84" y="74" width="10" height="18" />
            </svg>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 20,
                fontWeight: 700,
                color: COLORS.tealGlow,
                letterSpacing: 1.5,
              }}
            >
              VERIFIKASI KEASLIAN DIGITAL
            </div>
            <div style={{ fontSize: 32, fontWeight: 800, color: COLORS.textLight }}>
              QR Validasi + Cetak Massal 1 Klik
            </div>
            <div style={{ fontSize: 23, color: COLORS.textMuted }}>
              Unduh seluruh rapor kelas dalam ZIP & validasi keaslian langsung via scan QR.
            </div>
          </div>
        </div>
      </div>
    </SceneTransition>
  );
};
