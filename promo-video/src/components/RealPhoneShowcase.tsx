import React from 'react';
import {
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { COLORS, FONT_SANS } from '../theme';

interface RealPhoneShowcaseProps {
  src: string;
  width?: number;
  height?: number;
  delay?: number;
  /** Crops bottom 64px to cleanly hide local dev indicator while keeping real UI crisp */
  cropBottomPx?: number;
  highlights?: string[];
}

export const RealPhoneShowcase: React.FC<RealPhoneShowcaseProps> = ({
  src,
  width = 560,
  height = 1120,
  delay = 6,
  cropBottomPx = 62,
  highlights = [],
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 16, stiffness: 110 },
  });

  const translateY = interpolate(enter, [0, 1], [90, 0]);
  const gentleFloat = Math.sin(frame / 28) * 6;
  const subtleZoom = interpolate(frame, [0, 210], [1, 1.03], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 26,
        transform: `translateY(${translateY + gentleFloat}px) scale(${interpolate(enter, [0, 1], [0.94, 1])})`,
        opacity: enter,
      }}
    >
      {/* Realistic Smartphone Frame */}
      <div
        style={{
          width,
          height,
          borderRadius: 54,
          padding: 14,
          background: 'linear-gradient(145deg, #334155 0%, #0F172A 45%, #1E293B 100%)',
          boxShadow:
            '0 42px 95px rgba(0, 0, 0, 0.65), 0 0 0 2px rgba(148, 163, 184, 0.28), 0 0 60px rgba(20, 184, 166, 0.2)',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Inner Screen Viewport (status bar above + real UI below, zero overlap) */}
        <div
          style={{
            flex: 1,
            borderRadius: 42,
            overflow: 'hidden',
            background: '#FFFFFF',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Clean Mobile Status Bar above app navbar */}
          <div
            style={{
              height: 36,
              background: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 26px',
              flexShrink: 0,
              zIndex: 10,
              borderBottom: '1px solid rgba(15, 23, 42, 0.05)',
            }}
          >
            <span
              style={{
                fontFamily: FONT_SANS,
                fontSize: 15,
                fontWeight: 800,
                color: '#0F172A',
              }}
            >
              09:41
            </span>
            <div
              style={{
                width: 96,
                height: 20,
                borderRadius: 999,
                background: '#0F172A',
              }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 14, height: 10, borderRadius: 2, background: '#0F172A' }} />
              <div
                style={{
                  width: 24,
                  height: 12,
                  borderRadius: 3,
                  border: '1.5px solid #0F172A',
                  padding: 1.5,
                }}
              >
                <div style={{ width: '100%', height: '100%', background: '#10B981', borderRadius: 1 }} />
              </div>
            </div>
          </div>

          <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
            <Img
              src={staticFile(src)}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: 'calc(100% + 16px)',
                height: `calc(100% + ${cropBottomPx}px)`,
                objectFit: 'cover',
                objectPosition: 'top left',
                transform: `scale(${subtleZoom})`,
                transformOrigin: 'top center',
              }}
            />
          </div>

          {/* Subtle bottom home indicator bar */}
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 150,
              height: 6,
              borderRadius: 999,
              background: 'rgba(15, 23, 42, 0.28)',
              zIndex: 8,
            }}
          />
        </div>
      </div>

      {/* Real Feature Callout Chips */}
      {highlights.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 14,
            maxWidth: 920,
            fontFamily: FONT_SANS,
          }}
        >
          {highlights.map((text, idx) => {
            const chipSpring = spring({
              frame: Math.max(0, frame - (24 + idx * 10)),
              fps,
              config: { damping: 14, stiffness: 135 },
            });
            return (
              <div
                key={text}
                style={{
                  transform: `translateY(${interpolate(chipSpring, [0, 1], [24, 0])}px)`,
                  opacity: chipSpring,
                  background: 'rgba(15, 23, 42, 0.86)',
                  border: `1.5px solid ${COLORS.borderTeal}`,
                  color: COLORS.textLight,
                  padding: '12px 22px',
                  borderRadius: 999,
                  fontSize: 22,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  boxShadow: '0 10px 24px rgba(0, 0, 0, 0.3)',
                }}
              >
                <span style={{ color: COLORS.tealGlow }}>✓</span>
                <span>{text}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
