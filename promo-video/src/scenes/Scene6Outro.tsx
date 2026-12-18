import React from 'react';
import {
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { COLORS, FONT_MONO } from '../theme';
import { SceneTransition, SipjamLogoMark } from '../components/Chrome';

const MINI_SCREENS = [
  { src: 'screens/02-dashboard.png', rot: -10, x: -230, y: 26, z: 1 },
  { src: 'screens/04-pusat-verifikasi.png', rot: 0, x: 0, y: 0, z: 3 },
  { src: 'screens/05-asesmen-rapor.png', rot: 10, x: 230, y: 26, z: 2 },
];

export const Scene6Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoSpring = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 14, stiffness: 115 },
  });
  const fanSpring = spring({
    frame: Math.max(0, frame - 18),
    fps,
    config: { damping: 15, stiffness: 110 },
  });
  const corpSpring = spring({
    frame: Math.max(0, frame - 34),
    fps,
    config: { damping: 14, stiffness: 120 },
  });
  const ctaSpring = spring({
    frame: Math.max(0, frame - 52),
    fps,
    config: { damping: 13, stiffness: 130 },
  });

  const ctaPulse = frame > 70 ? 1 + Math.sin((frame - 70) / 10) * 0.025 : 1;

  return (
    <SceneTransition durationInFrames={180}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '130px 64px 120px',
          textAlign: 'center',
          gap: 30,
        }}
      >
        {/* Main Brand Lockup */}
        <div
          style={{
            transform: `scale(${logoSpring})`,
            opacity: logoSpring,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <SipjamLogoMark size={118} />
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
              fontSize: 34,
              fontWeight: 700,
              color: COLORS.tealGlow,
              lineHeight: 1.3,
              maxWidth: 780,
            }}
          >
            Sistem Informasi Sekolah Terpadu
          </div>
        </div>

        {/* Fanned Real App Screen Previews */}
        <div
          style={{
            position: 'relative',
            width: 780,
            height: 410,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: fanSpring,
            marginTop: 8,
            marginBottom: 8,
          }}
        >
          {MINI_SCREENS.map((m) => (
            <div
              key={m.src}
              style={{
                position: 'absolute',
                width: 240,
                height: 390,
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
            width: 820,
            transform: `translateY(${interpolate(corpSpring, [0, 1], [45, 0])}px)`,
            opacity: corpSpring,
            background: 'linear-gradient(135deg, rgba(19,32,53,0.95), rgba(15,23,42,0.95))',
            border: '2px solid rgba(245, 158, 11, 0.45)',
            borderRadius: 32,
            padding: '28px 40px',
            boxShadow: '0 28px 70px rgba(245, 158, 11, 0.16)',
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

        {/* CTA Button */}
        <div
          style={{
            marginTop: 6,
            transform: `scale(${ctaSpring * ctaPulse})`,
            opacity: ctaSpring,
            background: `linear-gradient(135deg, ${COLORS.tealBright}, ${COLORS.teal})`,
            color: '#FFFFFF',
            fontSize: 34,
            fontWeight: 800,
            padding: '26px 60px',
            borderRadius: 999,
            boxShadow: '0 24px 60px rgba(20, 184, 166, 0.45)',
            border: '2px solid rgba(255,255,255,0.28)',
          }}
        >
          Hubungi Agragami untuk Demo →
        </div>

        {/* Platform Availability Footer */}
        <div
          style={{
            position: 'absolute',
            bottom: 72,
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
