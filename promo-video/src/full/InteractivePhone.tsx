import React from 'react';
import {
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { COLORS, FONT_SANS } from '../theme';

interface InteractivePhoneProps {
  width?: number;
  height?: number;
  delay?: number;
  appBarTitle: string;
  appBarBadge?: string;
  highlights?: string[];
  children: React.ReactNode;
}

export const InteractivePhone: React.FC<InteractivePhoneProps> = ({
  width = 580,
  height = 1040,
  delay = 4,
  appBarTitle,
  appBarBadge = 'LIVE',
  highlights = [],
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 16, stiffness: 115 },
  });

  const translateY = interpolate(enter, [0, 1], [70, 0]);
  const gentleFloat = Math.sin(frame / 30) * 4;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 24,
        transform: `translateY(${translateY + gentleFloat}px) scale(${interpolate(enter, [0, 1], [0.95, 1])})`,
        opacity: enter,
        fontFamily: FONT_SANS,
      }}
    >
      {/* Realistic Smartphone Bezel */}
      <div
        style={{
          width,
          height,
          borderRadius: 56,
          padding: 14,
          background:
            'linear-gradient(145deg, #334155 0%, #0F172A 48%, #1E293B 100%)',
          boxShadow:
            '0 42px 95px rgba(0, 0, 0, 0.68), 0 0 0 2px rgba(148, 163, 184, 0.28), 0 0 65px rgba(20, 184, 166, 0.22)',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            flex: 1,
            borderRadius: 44,
            overflow: 'hidden',
            background: '#F8FAFC',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* iOS/Android Status Bar */}
          <div
            style={{
              height: 40,
              background: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 26px',
              flexShrink: 0,
              zIndex: 20,
            }}
          >
            <span
              style={{
                fontSize: 15,
                fontWeight: 800,
                color: '#0F172A',
              }}
            >
              07:14
            </span>
            <div
              style={{
                width: 102,
                height: 22,
                borderRadius: 999,
                background: '#0F172A',
              }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div
                style={{
                  width: 14,
                  height: 10,
                  borderRadius: 2,
                  background: '#0F172A',
                }}
              />
              <div
                style={{
                  width: 24,
                  height: 12,
                  borderRadius: 3,
                  border: '1.5px solid #0F172A',
                  padding: 1.5,
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    background: '#10B981',
                    borderRadius: 1,
                  }}
                />
              </div>
            </div>
          </div>

          {/* SIPJAM App Bar */}
          <div
            style={{
              height: 62,
              background: '#FFFFFF',
              borderBottom: '1px solid #E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 22px',
              flexShrink: 0,
              zIndex: 15,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: `linear-gradient(135deg, ${COLORS.tealBright}, ${COLORS.teal})`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFFFFF',
                  fontWeight: 900,
                  fontSize: 16,
                }}
              >
                S
              </div>
              <div>
                <div
                  style={{
                    fontSize: 17,
                    fontWeight: 800,
                    color: '#0F172A',
                    lineHeight: 1.1,
                  }}
                >
                  {appBarTitle}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: '#64748B',
                  }}
                >
                  SIPJAM • Sistem Sekolah Terpadu
                </div>
              </div>
            </div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 800,
                color: COLORS.teal,
                background: '#CCFBF1',
                padding: '5px 11px',
                borderRadius: 999,
                letterSpacing: 0.6,
              }}
            >
              {appBarBadge}
            </div>
          </div>

          {/* Live Interactive Viewport */}
          <div
            style={{
              flex: 1,
              position: 'relative',
              overflow: 'hidden',
              background: '#F1F5F9',
            }}
          >
            {children}
          </div>

          {/* Home Indicator */}
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 150,
              height: 6,
              borderRadius: 999,
              background: 'rgba(15, 23, 42, 0.25)',
              zIndex: 30,
            }}
          />
        </div>
      </div>

      {/* Feature Callout Chips */}
      {highlights.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 12,
            maxWidth: 940,
          }}
        >
          {highlights.map((text, idx) => {
            const chipSpring = spring({
              frame: Math.max(0, frame - (16 + idx * 8)),
              fps,
              config: { damping: 14, stiffness: 140 },
            });
            return (
              <div
                key={text}
                style={{
                  transform: `translateY(${interpolate(chipSpring, [0, 1], [20, 0])}px)`,
                  opacity: chipSpring,
                  background: 'rgba(15, 23, 42, 0.88)',
                  border: `1.5px solid ${COLORS.borderTeal}`,
                  color: COLORS.textLight,
                  padding: '11px 22px',
                  borderRadius: 999,
                  fontSize: 21,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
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

/* -------------------------------------------------------------------------- */
/* Animated Touch Cursor + Tap Ripple                                         */
/* -------------------------------------------------------------------------- */
interface TouchCursorProps {
  x: number;
  y: number;
  tapFrame: number;
  appearFrame?: number;
  hideFrame?: number;
}

export const TouchCursor: React.FC<TouchCursorProps> = ({
  x,
  y,
  tapFrame,
  appearFrame = 0,
  hideFrame = 999,
}) => {
  const frame = useCurrentFrame();
  if (frame < appearFrame || frame > hideFrame) return null;

  const moveProgress = interpolate(frame, [appearFrame, tapFrame - 6], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const curX = interpolate(moveProgress, [0, 1], [x + 75, x]);
  const curY = interpolate(moveProgress, [0, 1], [y + 95, y]);

  const tapDelta = frame - tapFrame;
  const isPressing = tapDelta >= 0 && tapDelta <= 10;
  const pressScale = isPressing ? 0.84 : 1;

  const rippleScale = interpolate(tapDelta, [0, 18], [0.4, 2.3], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const rippleOpacity = interpolate(tapDelta, [0, 18], [0.85, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const fade = Math.min(
    interpolate(frame, [appearFrame, appearFrame + 6], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
    interpolate(frame, [hideFrame - 8, hideFrame], [1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  );

  return (
    <div
      style={{
        position: 'absolute',
        left: curX,
        top: curY,
        transform: `translate(-50%, -50%) scale(${pressScale})`,
        opacity: fade,
        pointerEvents: 'none',
        zIndex: 50,
      }}
    >
      {tapDelta >= 0 && tapDelta <= 20 && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 52,
            height: 52,
            borderRadius: '50%',
            border: `3px solid ${COLORS.tealBright}`,
            background: 'rgba(20, 184, 166, 0.22)',
            transform: `translate(-50%, -50%) scale(${rippleScale})`,
            opacity: rippleOpacity,
          }}
        />
      )}
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: '50%',
          background: 'rgba(15, 23, 42, 0.22)',
          border: '3px solid #FFFFFF',
          boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: 14,
            height: 14,
            borderRadius: '50%',
            background: COLORS.tealBright,
          }}
        />
      </div>
    </div>
  );
};
