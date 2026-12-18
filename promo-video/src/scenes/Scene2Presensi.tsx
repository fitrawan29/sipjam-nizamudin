import React from 'react';
import { SceneTransition, SectionHeader } from '../components/Chrome';
import { RealPhoneShowcase } from '../components/RealPhoneShowcase';

export const Scene2Presensi: React.FC = () => {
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
          kicker="01 • DASHBOARD OPERASIONAL"
          title="Pantau Sekolah Real-Time"
          subtitle="Ringkasan guru aktif, presensi datang & pulang, jurnal, piket & matriks harian"
        />

        <RealPhoneShowcase
          src="screens/02-dashboard.png"
          width={550}
          height={1080}
          delay={6}
          cropBottomPx={64}
          highlights={[
            'Ikhtisar Data Live',
            'Matriks Status Harian Guru',
            'Deteksi Hari Libur Otomatis',
          ]}
        />
      </div>
    </SceneTransition>
  );
};
