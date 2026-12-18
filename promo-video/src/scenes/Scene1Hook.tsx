import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONT_MONO } from '../theme';
import { SceneTransition } from '../components/Chrome';
import { RealPhoneShowcase } from '../components/RealPhoneShowcase';

const PAIN_POINTS = [
  'Rekap presensi guru & siswa masih manual?',
  'Jurnal KBM & piket tercecer di kertas?',
  'Penilaian & E-Rapor makan waktu berhari-hari?',
];

export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Phase A: Pain points (0..64), Phase B: Real SIPJAM Portal Reveal (60..150)
  const painOpacity = interpolate(frame, [54, 68], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const painScale = interpolate(frame, [54, 68], [1, 0.92], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const revealOpacity = interpolate(frame, [62, 76], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <SceneTransition durationInFrames={150}>
      {/* Phase A: Pain points */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '180px 72px 140px',
          gap: 30,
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
            padding: '10px 24px',
            borderRadius: 999,
            background: 'rgba(244, 63, 94, 0.14)',
            border: '1px solid rgba(244, 63, 94, 0.35)',
          }}
        >
          MASIH REPOT DI SEKOLAH?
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
                  background: 'rgba(19, 32, 53, 0.88)',
                  border: '1px solid rgba(244, 63, 94, 0.28)',
                  borderRadius: 28,
                  padding: '32px 34px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 24,
                  boxShadow: '0 24px 48px rgba(0, 0, 0, 0.35)',
                }}
              >
                <div
                  style={{
                    width: 62,
                    height: 62,
                    borderRadius: 18,
                    background: 'rgba(244, 63, 94, 0.16)',
                    border: '1px solid rgba(244, 63, 94, 0.4)',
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
                    fontSize: 36,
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

      {/* Phase B: Real SIPJAM Portal UI Reveal */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '150px 56px 90px',
          textAlign: 'center',
          opacity: revealOpacity,
          gap: 26,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            padding: '10px 26px',
            borderRadius: 999,
            background: 'rgba(245, 158, 11, 0.14)',
            border: '1px solid rgba(245, 158, 11, 0.4)',
          }}
        >
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 20,
              fontWeight: 600,
              color: '#FDE68A',
              letterSpacing: 2,
            }}
          >
            POWERED BY
          </span>
          <span
            style={{
              fontSize: 24,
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
            letterSpacing: -1,
            color: COLORS.textLight,
            lineHeight: 1.08,
          }}
        >
          Kenalkan <span style={{ color: COLORS.tealGlow }}>SIPJAM</span>
        </div>

        <div
          style={{
            fontSize: 28,
            fontWeight: 500,
            color: COLORS.textMuted,
            maxWidth: 820,
          }}
        >
          Sistem Informasi Sekolah Terpadu — Presensi & Jurnal Multi-Sekolah
        </div>

        <RealPhoneShowcase
          src="screens/01-login.png"
          width={530}
          height={1060}
          delay={64}
          cropBottomPx={74}
        />
      </div>
    </SceneTransition>
  );
};
