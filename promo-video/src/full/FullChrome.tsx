import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { COLORS, FONT_MONO, FONT_SANS } from '../theme';
import { FULL_SCENES } from './fullTheme';

export const FullTopChrome: React.FC<{ showBrandPill?: boolean }> = ({
  showBrandPill = true,
}) => {
  const frame = useCurrentFrame();

  return (
    <div
      style={{
        position: 'absolute',
        top: 48,
        left: 52,
        right: 52,
        zIndex: 40,
        display: 'flex',
        flexDirection: 'column',
        gap: 20,
        fontFamily: FONT_SANS,
      }}
    >
      {/* 8-segment Reels/Story progress bar */}
      <div style={{ display: 'flex', gap: 8 }}>
        {FULL_SCENES.map((s) => {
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
              gap: 12,
              padding: '9px 20px',
              borderRadius: 999,
              background: 'rgba(15, 23, 42, 0.78)',
              border: `1px solid ${COLORS.borderTeal}`,
            }}
          >
            <div
              style={{
                width: 11,
                height: 11,
                borderRadius: '50%',
                background: COLORS.tealGlow,
                boxShadow: `0 0 12px ${COLORS.tealGlow}`,
              }}
            />
            <span
              style={{
                color: COLORS.textLight,
                fontSize: 21,
                fontWeight: 800,
                letterSpacing: 1.5,
              }}
            >
              SIPJAM
            </span>
            <span style={{ color: COLORS.textMuted, fontSize: 19 }}>×</span>
            <span
              style={{
                color: COLORS.amber,
                fontSize: 20,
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
              fontSize: 19,
              fontWeight: 700,
              color: COLORS.tealGlow,
              padding: '8px 18px',
              borderRadius: 999,
              background: 'rgba(20, 184, 166, 0.14)',
              border: '1px solid rgba(45, 212, 191, 0.28)',
            }}
          >
            ALL-IN-ONE SCHOOL OS
          </div>
        </div>
      )}
    </div>
  );
};
