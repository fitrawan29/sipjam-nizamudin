import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneTransition, SectionHeader } from '../components/Chrome';
import { RealPhoneShowcase } from '../components/RealPhoneShowcase';

export const Scene3Jurnal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // First half (0..105): Presensi Datang & Pulang Siswa
  // Second half (105..210): Pusat Verifikasi & Supervisi (Presensi, Jurnal, Piket, Perangkat + GPS)
  const showVerif = frame >= 102;
  const swapProgress = spring({
    frame: Math.max(0, frame - 102),
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  const firstOpacity = interpolate(frame, [96, 108], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const secondOpacity = interpolate(frame, [100, 114], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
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
          padding: '185px 56px 70px',
          gap: 34,
        }}
      >
        <SectionHeader
          kicker={
            showVerif
              ? '02 • PUSAT VERIFIKASI & SUPERVISI'
              : '02 • PRESENSI GERBANG & WALI KELAS'
          }
          title={
            showVerif
              ? 'Verifikasi GPS & Jurnal 1 Klik'
              : 'Presensi Siswa Sinkron Global'
          }
          subtitle={
            showVerif
              ? 'Validasi presensi berkoordinat GPS, jurnal KBM, piket & perangkat pembelajaran'
              : 'Pemindai gerbang & input wali kelas langsung sinkron ke jurnal semua guru mapel'
          }
        />

        <div
          style={{
            position: 'relative',
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          {/* Screen A: Presensi Siswa */}
          <div
            style={{
              opacity: firstOpacity,
              transform: `translateX(${interpolate(swapProgress, [0, 1], [0, -80])}px)`,
            }}
          >
            <RealPhoneShowcase
              src="screens/03-presensi-siswa.png"
              width={550}
              height={1080}
              delay={6}
              cropBottomPx={64}
              highlights={[
                'Pemindai Gerbang Siswa',
                'Sinkron ke Jurnal Mapel',
              ]}
            />
          </div>

          {/* Screen B: Pusat Verifikasi */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              opacity: secondOpacity,
              transform: `translateX(${interpolate(swapProgress, [0, 1], [80, 0])}px)`,
            }}
          >
            <RealPhoneShowcase
              src="screens/04-pusat-verifikasi.png"
              width={550}
              height={1080}
              delay={102}
              cropBottomPx={64}
              highlights={[
                'Koordinat GPS Real-Time',
                'Presensi • Jurnal • Piket • Perangkat',
              ]}
            />
          </div>
        </div>
      </div>
    </SceneTransition>
  );
};
