import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { GlobalBackdrop, TopStoryChrome } from './components/Chrome';
import { Scene1Hook } from './scenes/Scene1Hook';
import { Scene2Presensi } from './scenes/Scene2Presensi';
import { Scene3Jurnal } from './scenes/Scene3Jurnal';
import { Scene4Rapor } from './scenes/Scene4Rapor';
import { Scene5Ecosystem } from './scenes/Scene5Ecosystem';
import { Scene6Outro } from './scenes/Scene6Outro';
import { SCENES } from './theme';

export const SipjamPromo: React.FC = () => {
  const frame = useCurrentFrame();
  const showBrandPill = frame >= SCENES[1].from && frame < SCENES[5].from;

  return (
    <AbsoluteFill>
      <Audio src={staticFile('bgm.wav')} volume={0.85} />
      <GlobalBackdrop />
      <TopStoryChrome showBrandPill={showBrandPill} />

      <Sequence from={SCENES[0].from} durationInFrames={SCENES[0].duration}>
        <Scene1Hook />
      </Sequence>
      <Sequence from={SCENES[1].from} durationInFrames={SCENES[1].duration}>
        <Scene2Presensi />
      </Sequence>
      <Sequence from={SCENES[2].from} durationInFrames={SCENES[2].duration}>
        <Scene3Jurnal />
      </Sequence>
      <Sequence from={SCENES[3].from} durationInFrames={SCENES[3].duration}>
        <Scene4Rapor />
      </Sequence>
      <Sequence from={SCENES[4].from} durationInFrames={SCENES[4].duration}>
        <Scene5Ecosystem />
      </Sequence>
      <Sequence from={SCENES[5].from} durationInFrames={SCENES[5].duration}>
        <Scene6Outro />
      </Sequence>
    </AbsoluteFill>
  );
};
