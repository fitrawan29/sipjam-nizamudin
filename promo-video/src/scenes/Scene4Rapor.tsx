import React from 'react';
import { SceneTransition, SectionHeader } from '../components/Chrome';
import { RealPhoneShowcase } from '../components/RealPhoneShowcase';

export const Scene4Rapor: React.FC = () => {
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
          kicker="03 • ASESMEN & E-RAPOR"
          title="Gradebook Kurikulum Merdeka"
          subtitle="Kalkulasi otomatis TP, Diagnostik, Formatif & Sumatif hingga terbit E-Rapor"
        />

        <RealPhoneShowcase
          src="screens/05-asesmen-rapor.png"
          width={550}
          height={1080}
          delay={6}
          cropBottomPx={64}
          highlights={[
            'Bobot Otomatis H 40% / F 30% / S 30%',
            'Buku Nilai Mapel',
            'Rapor Kelas Binaan',
          ]}
        />
      </div>
    </SceneTransition>
  );
};
