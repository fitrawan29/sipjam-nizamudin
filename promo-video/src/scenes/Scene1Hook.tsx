import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONT_MONO } from '../theme';
import { SceneTransition, SipjamLogoMark } from '../components/Chrome';

const PAIN_POINTS = [
  { label: '01', text: 'Rekap presensi guru & siswa masih manual?' },
  { label: '02', text: 'Jurnal mengajar tercecer di kertas?' },
  { label: '03', text: 'Cetak E-Rapor makan waktu berhari-hari?' },
];

export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Phase A: Pain points (0..78), Phase B: SIPJAM Brand Reveal (72..150)
  const painOpacity = interpolate(frame, [66, 82], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const painScale = interpolate(frame, [66, 82], [1, 0.92], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const revealSpring = spring({
    frame: Math.max(0, frame - 76),
    fps,
    config: { damping: 14, stiffness: 110 },
  });
  const revealY = interpolate(revealSpring, [0, 1], [60, 0]);
  const revealOpacity = interpolate(frame, [74, 88], [0, 1], {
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
          gap: 32,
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
            gap: 24,
            width: '100%',
            marginTop: 12,
          }}
        >
          {PAIN_POINTS.map((item, idx) => {
            const s = spring({
              frame: Math.max(0, frame - idx * 14),
              fps,
              config: { damping: 15, stiffness: 130 },
            });
            const tx = interpolate(s, [0, 1], [idx % 2 === 0 ? -90 : 90, 0]);
            return (
              <div
                key={item.label}
                style={{
                  transform: `translateX(${tx}px)`,
                  opacity: s,
                  background: 'rgba(19, 32, 53, 0.88)',
                  border: '1px solid rgba(244, 63, 94, 0.28)',
                  borderRadius: 28,
                  padding: '34px 36px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 26,
                  boxShadow: '0 24px 48px rgba(0, 0, 0, 0.35)',
                }}
              >
                <div
                  style={{
                    width: 66,
                    height: 66,
                    borderRadius: 20,
                    background: 'rgba(244, 63, 94, 0.16)',
                    border: '1px solid rgba(244, 63, 94, 0.4)',
                    color: '#FDA4AF',
                    fontFamily: FONT_MONO,
                    fontSize: 26,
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
                    fontSize: 38,
                    fontWeight: 700,
                    lineHeight: 1.24,
                    color: COLORS.textLight,
                  }}
                >
                  {item.text}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Phase B: SIPJAM Brand Reveal */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '140px 72px',
          textAlign: 'center',
          opacity: revealOpacity,
          transform: `translateY(${revealY}px) scale(${interpolate(revealSpring, [0, 1], [0.9, 1])})`,
          gap: 28,
        }}
      >
        <SipjamLogoMark size={156} />

        <div
          style={{
            fontSize: 112,
            fontWeight: 800,
            letterSpacing: 6,
            color: COLORS.textLight,
            lineHeight: 1,
            marginTop: 10,
          }}
        >
          SIPJAM
        </div>

        <div
          style={{
            fontSize: 36,
            fontWeight: 600,
            lineHeight: 1.38,
            color: '#CBD5E1',
            maxWidth: 820,
          }}
        >
          Sistem Informasi Manajemen{' '}
          <span style={{ color: COLORS.tealGlow, fontWeight: 800 }}>
            Presensi & Jurnal Mengajar
          </span>
        </div>

        <div
          style={{
            marginTop: 18,
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            padding: '14px 32px',
            borderRadius: 999,
            background: 'rgba(245, 158, 11, 0.14)',
            border: '1px solid rgba(245, 158, 11, 0.4)',
          }}
        >
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 22,
              fontWeight: 600,
              color: '#FDE68A',
              letterSpacing: 2,
            }}
          >
            POWERED BY
          </span>
          <span
            style={{
              fontSize: 28,
              fontWeight: 800,
              color: COLORS.amber,
              letterSpacing: 3,
            }}
          >
            AGRAGAMI
          </span>
        </div>
      </div>
    </SceneTransition>
  );
};
