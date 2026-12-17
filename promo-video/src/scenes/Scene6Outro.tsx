import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONT_MONO } from '../theme';
import { SceneTransition, SipjamLogoMark } from '../components/Chrome';

export const Scene6Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoSpring = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 14, stiffness: 110 },
  });
  const corpSpring = spring({
    frame: Math.max(0, frame - 30),
    fps,
    config: { damping: 14, stiffness: 120 },
  });
  const ctaSpring = spring({
    frame: Math.max(0, frame - 54),
    fps,
    config: { damping: 13, stiffness: 130 },
  });

  // Gentle breathing pulse on CTA button after it settles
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
          padding: '150px 72px 120px',
          textAlign: 'center',
          gap: 34,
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
            gap: 24,
          }}
        >
          <SipjamLogoMark size={164} />
          <div
            style={{
              fontSize: 108,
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
              fontSize: 38,
              fontWeight: 700,
              color: COLORS.tealGlow,
              lineHeight: 1.3,
              maxWidth: 780,
            }}
          >
            Digitalisasi Sekolah Lebih Mudah, Cepat & Terukur
          </div>
        </div>

        {/* Agragami Corporate Card */}
        <div
          style={{
            width: 820,
            marginTop: 14,
            transform: `translateY(${interpolate(corpSpring, [0, 1], [50, 0])}px)`,
            opacity: corpSpring,
            background: 'linear-gradient(135deg, rgba(19,32,53,0.95), rgba(15,23,42,0.95))',
            border: '2px solid rgba(245, 158, 11, 0.45)',
            borderRadius: 34,
            padding: '34px 42px',
            boxShadow: '0 28px 70px rgba(245, 158, 11, 0.16)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 21,
              fontWeight: 700,
              letterSpacing: 4,
              color: '#FDE68A',
            }}
          >
            DIKEMBANGKAN OLEH
          </div>
          <div
            style={{
              fontSize: 64,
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
              fontSize: 25,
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
            marginTop: 16,
            transform: `scale(${ctaSpring * ctaPulse})`,
            opacity: ctaSpring,
            background: `linear-gradient(135deg, ${COLORS.tealBright}, ${COLORS.teal})`,
            color: '#FFFFFF',
            fontSize: 36,
            fontWeight: 800,
            padding: '30px 64px',
            borderRadius: 999,
            boxShadow: '0 24px 60px rgba(20, 184, 166, 0.45)',
            border: '2px solid rgba(255,255,255,0.28)',
            letterSpacing: 0.5,
          }}
        >
          Hubungi Agragami untuk Demo →
        </div>

        {/* Platform Availability Footer */}
        <div
          style={{
            position: 'absolute',
            bottom: 84,
            fontFamily: FONT_MONO,
            fontSize: 22,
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
