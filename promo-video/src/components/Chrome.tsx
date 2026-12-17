import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { COLORS, FONT_MONO, FONT_SANS, SCENES } from '../theme';

export const SipjamLogoMark: React.FC<{ size?: number }> = ({ size = 84 }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: Math.round(size * 0.28),
      background: `linear-gradient(135deg, ${COLORS.tealBright} 0%, ${COLORS.teal} 100%)`,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: '0 20px 50px rgba(20, 184, 166, 0.35)',
      border: '2px solid rgba(255,255,255,0.22)',
    }}
  >
    <svg
      width={Math.round(size * 0.56)}
      height={Math.round(size * 0.56)}
      viewBox="0 0 48 48"
      fill="none"
    >
      <path
        d="M24 6L40 13.5V24.5C40 33.4 33.2 40.9 24 43C14.8 40.9 8 33.4 8 24.5V13.5L24 6Z"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinejoin="round"
        fill="rgba(255,255,255,0.12)"
      />
      <path
        d="M17 24.5L22 29.5L32 18.5"
        stroke="#FFFFFF"
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

export const GlobalBackdrop: React.FC = () => {
  const frame = useCurrentFrame();
  const driftX = Math.sin(frame / 75) * 60;
  const driftY = Math.cos(frame / 90) * 50;

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 18%, #0E293B 0%, ${COLORS.bgDark} 65%)`,
        overflow: 'hidden',
      }}
    >
      {/* Subtle animated teal aura */}
      <div
        style={{
          position: 'absolute',
          top: -180 + driftY,
          right: -140 + driftX,
          width: 760,
          height: 760,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(20,184,166,0.26) 0%, rgba(15,118,110,0.04) 55%, transparent 72%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: -220 - driftY,
          left: -180 - driftX,
          width: 820,
          height: 820,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(56,189,248,0.16) 0%, rgba(15,118,110,0.04) 55%, transparent 72%)',
        }}
      />
      {/* Precision architectural grid */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'linear-gradient(rgba(148,163,184,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.05) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          opacity: 0.7,
        }}
      />
    </AbsoluteFill>
  );
};

export const TopStoryChrome: React.FC<{ showBrandPill?: boolean }> = ({
  showBrandPill = true,
}) => {
  const frame = useCurrentFrame();

  return (
    <div
      style={{
        position: 'absolute',
        top: 52,
        left: 56,
        right: 56,
        zIndex: 40,
        display: 'flex',
        flexDirection: 'column',
        gap: 24,
        fontFamily: FONT_SANS,
      }}
    >
      {/* 6-segment Reels/Story progress indicator */}
      <div style={{ display: 'flex', gap: 10 }}>
        {SCENES.map((s) => {
          const pct = interpolate(
            frame,
            [s.from, s.from + s.duration],
            [0, 100],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
          );
          return (
            <div
              key={s.id}
              style={{
                flex: 1,
                height: 6,
                borderRadius: 999,
                background: 'rgba(255,255,255,0.16)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: `linear-gradient(90deg, ${COLORS.tealBright}, ${COLORS.tealGlow})`,
                }}
              />
            </div>
          );
        })}
      </div>

      {showBrandPill && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              padding: '10px 20px',
              borderRadius: 999,
              background: 'rgba(15, 23, 42, 0.72)',
              border: `1px solid ${COLORS.borderTeal}`,
            }}
          >
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: '50%',
                background: COLORS.tealGlow,
                boxShadow: `0 0 12px ${COLORS.tealGlow}`,
              }}
            />
            <span
              style={{
                color: COLORS.textLight,
                fontSize: 22,
                fontWeight: 800,
                letterSpacing: 1.5,
              }}
            >
              SIPJAM
            </span>
            <span style={{ color: COLORS.textMuted, fontSize: 20 }}>×</span>
            <span
              style={{
                color: COLORS.amber,
                fontSize: 21,
                fontWeight: 800,
                letterSpacing: 1.4,
              }}
            >
              AGRAGAMI
            </span>
          </div>

          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 20,
              fontWeight: 600,
              color: COLORS.tealGlow,
              padding: '8px 18px',
              borderRadius: 999,
              background: 'rgba(20, 184, 166, 0.14)',
              border: '1px solid rgba(45, 212, 191, 0.28)',
            }}
          >
            SCHOOL OS
          </div>
        </div>
      )}
    </div>
  );
};

export const SceneTransition: React.FC<{
  durationInFrames: number;
  children: React.ReactNode;
}> = ({ durationInFrames, children }) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(
    frame,
    [durationInFrames - 12, durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const scaleIn = interpolate(frame, [0, 14], [0.97, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        opacity: Math.min(fadeIn, fadeOut),
        transform: `scale(${scaleIn})`,
        fontFamily: FONT_SANS,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export const SectionHeader: React.FC<{
  kicker: string;
  title: string;
  subtitle: string;
}> = ({ kicker, title, subtitle }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 120 } });
  const y = interpolate(enter, [0, 1], [36, 0]);

  return (
    <div
      style={{
        transform: `translateY(${y}px)`,
        opacity: enter,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 16,
      }}
    >
      <div
        style={{
          fontFamily: FONT_MONO,
          fontSize: 22,
          fontWeight: 700,
          letterSpacing: 3,
          textTransform: 'uppercase',
          color: COLORS.tealGlow,
          padding: '10px 24px',
          borderRadius: 999,
          background: 'rgba(20, 184, 166, 0.14)',
          border: `1px solid ${COLORS.borderTeal}`,
        }}
      >
        {kicker}
      </div>
      <div
        style={{
          fontSize: 64,
          fontWeight: 800,
          lineHeight: 1.08,
          color: COLORS.textLight,
          letterSpacing: -1.5,
          maxWidth: 920,
        }}
      >
        {title}
      </div>
      <div
        style={{
          fontSize: 30,
          fontWeight: 500,
          lineHeight: 1.35,
          color: COLORS.textMuted,
          maxWidth: 840,
        }}
      >
        {subtitle}
      </div>
    </div>
  );
};
