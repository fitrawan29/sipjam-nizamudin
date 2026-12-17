import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONT_MONO } from '../theme';
import { SceneTransition, SectionHeader } from '../components/Chrome';

export const Scene2Presensi: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const phoneSpring = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 16, stiffness: 110 },
  });
  const phoneY = interpolate(phoneSpring, [0, 1], [110, 0]);

  // Scan beam loops during frames 20..95, then locks verified at frame 95
  const isVerified = frame >= 92;
  const scanY = interpolate(frame % 45, [0, 22, 44], [0, 240, 0]);

  const verifiedSpring = spring({
    frame: Math.max(0, frame - 92),
    fps,
    config: { damping: 12, stiffness: 140 },
  });

  const waSpring = spring({
    frame: Math.max(0, frame - 122),
    fps,
    config: { damping: 14, stiffness: 125 },
  });
  const waY = interpolate(waSpring, [0, 1], [70, 0]);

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
          gap: 44,
        }}
      >
        <SectionHeader
          kicker="01 • PRESENSI CERDAS"
          title="Selfie, GPS & QR Gerbang"
          subtitle="Anti-titip absen dengan verifikasi lokasi real-time & notifikasi WA otomatis"
        />

        {/* Phone Mockup Card */}
        <div
          style={{
            width: 820,
            background: '#F8FAFC',
            borderRadius: 48,
            padding: 36,
            transform: `translateY(${phoneY}px)`,
            opacity: phoneSpring,
            boxShadow: '0 40px 90px rgba(0, 0, 0, 0.55)',
            border: '6px solid #1E293B',
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
            color: COLORS.textDark,
          }}
        >
          {/* App Top Bar */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: COLORS.teal,
                  letterSpacing: 1,
                }}
              >
                PRESENSI HARIAN GURU
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, color: COLORS.textDark }}>
                Selamat Pagi, Bu Rina
              </div>
            </div>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 28,
                fontWeight: 800,
                color: '#FFFFFF',
                background: COLORS.teal,
                padding: '12px 22px',
                borderRadius: 18,
              }}
            >
              07:08
            </div>
          </div>

          {/* Camera Selfie + GPS Viewfinder */}
          <div
            style={{
              position: 'relative',
              height: 310,
              borderRadius: 30,
              background: 'linear-gradient(145deg, #0F172A 0%, #134E4A 100%)',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Stylized avatar silhouette */}
            <div
              style={{
                width: 150,
                height: 150,
                borderRadius: '50%',
                border: `4px solid ${isVerified ? COLORS.emerald : COLORS.tealGlow}`,
                background: 'rgba(255,255,255,0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="86" height="86" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="8.5" r="4" fill="#E2E8F0" />
                <path
                  d="M4.5 20C4.5 16.2 7.8 14 12 14C16.2 14 19.5 16.2 19.5 20"
                  stroke="#E2E8F0"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            {/* Laser scan line */}
            {!isVerified && (
              <div
                style={{
                  position: 'absolute',
                  top: 30 + scanY,
                  left: 60,
                  right: 60,
                  height: 4,
                  background: COLORS.tealGlow,
                  boxShadow: `0 0 20px ${COLORS.tealGlow}`,
                }}
              />
            )}

            {/* Top-left GPS Pill */}
            <div
              style={{
                position: 'absolute',
                top: 20,
                left: 22,
                background: 'rgba(15, 23, 42, 0.8)',
                color: '#CCFBF1',
                padding: '10px 18px',
                borderRadius: 999,
                fontSize: 20,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                border: '1px solid rgba(45,212,191,0.4)',
              }}
            >
              <span>●</span> GPS Radius Sekolah • 12m
            </div>

            {/* Top-right QR Kiosk Pill */}
            <div
              style={{
                position: 'absolute',
                top: 20,
                right: 22,
                background: 'rgba(245, 158, 11, 0.92)',
                color: '#0F172A',
                padding: '10px 18px',
                borderRadius: 999,
                fontSize: 19,
                fontWeight: 800,
              }}
            >
              QR Kiosk Aktif
            </div>
          </div>

          {/* Action / Verified Status Button */}
          <div
            style={{
              borderRadius: 24,
              padding: '26px 30px',
              background: isVerified
                ? `linear-gradient(135deg, ${COLORS.emerald}, #059669)`
                : `linear-gradient(135deg, ${COLORS.tealBright}, ${COLORS.teal})`,
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              transform: isVerified
                ? `scale(${interpolate(verifiedSpring, [0, 0.5, 1], [0.95, 1.03, 1])})`
                : 'scale(1)',
            }}
          >
            <div style={{ fontSize: 30, fontWeight: 800 }}>
              {isVerified ? '✓ Presensi Datang Tercatat' : 'Memverifikasi Wajah & Lokasi...'}
            </div>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 22,
                fontWeight: 700,
                background: 'rgba(255,255,255,0.2)',
                padding: '8px 16px',
                borderRadius: 12,
              }}
            >
              {isVerified ? 'TEPAT WAKTU' : 'SCAN...'}
            </div>
          </div>
        </div>

        {/* Floating WhatsApp Parent Notification Toast */}
        <div
          style={{
            width: 820,
            transform: `translateY(${waY}px)`,
            opacity: waSpring,
            background: 'rgba(16, 185, 129, 0.16)',
            border: '2px solid rgba(16, 185, 129, 0.5)',
            borderRadius: 28,
            padding: '24px 32px',
            display: 'flex',
            alignItems: 'center',
            gap: 22,
          }}
        >
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: 20,
              background: '#22C55E',
              color: '#FFFFFF',
              fontSize: 32,
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            WA
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#6EE7B7' }}>
              Notifikasi WhatsApp Orang Tua Terkirim
            </div>
            <div style={{ fontSize: 24, fontWeight: 500, color: COLORS.textLight }}>
              “Ananda Ahmad tiba di gerbang sekolah pukul 07:08 WITA.”
            </div>
          </div>
        </div>
      </div>
    </SceneTransition>
  );
};
