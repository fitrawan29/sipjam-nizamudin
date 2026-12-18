import React from 'react';
import { SceneTransition, SectionHeader } from '../components/Chrome';
import { RealPhoneShowcase } from '../components/RealPhoneShowcase';

export const Scene5Ecosystem: React.FC = () => {
  return (
    <SceneTransition durationInFrames={180}>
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
          kicker="04 • LAPORAN & ANALITIK KINERJA"
          title="Rekap & Leaderboard Otomatis"
          subtitle="Rekapitulasi kehadiran dewan guru, jurnal disetujui & ekspor bulanan 1 klik"
        />

        <RealPhoneShowcase
          src="screens/06-laporan-analitik.png"
          width={550}
          height={1080}
          delay={6}
          cropBottomPx={64}
          highlights={[
            'Analitik & Leaderboard',
            'Tabel Rekapitulasi Bulanan',
            'Siap Unduh Laporan',
          ]}
        />
      </div>
    </SceneTransition>
  );
};
