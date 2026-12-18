import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import { GlobalBackdrop } from './components/Chrome';
import { FullTopChrome } from './full/FullChrome';
import { FULL_SCENES } from './full/fullTheme';
import {
  FullScene1Hook,
  FullScene2Presensi,
  FullScene3Jurnal,
  FullScene4Rapor,
  FullScene5Analitik,
  FullScene6Smart,
  FullScene7Ecosystem,
  FullScene8Outro,
} from './full/FullScenes';

export const SipjamFullPromo: React.FC = () => {
  const frame = useCurrentFrame();
  const showBrandPill =
    frame >= FULL_SCENES[1].from && frame < FULL_SCENES[7].from;

  return (
    <AbsoluteFill>
      <Audio src={staticFile('bgm-full.wav')} volume={0.85} />
      <GlobalBackdrop />
      <FullTopChrome showBrandPill={showBrandPill} />

      <Sequence from={FULL_SCENES[0].from} durationInFrames={FULL_SCENES[0].duration}>
        <FullScene1Hook />
      </Sequence>
      <Sequence from={FULL_SCENES[1].from} durationInFrames={FULL_SCENES[1].duration}>
        <FullScene2Presensi />
      </Sequence>
      <Sequence from={FULL_SCENES[2].from} durationInFrames={FULL_SCENES[2].duration}>
        <FullScene3Jurnal />
      </Sequence>
      <Sequence from={FULL_SCENES[3].from} durationInFrames={FULL_SCENES[3].duration}>
        <FullScene4Rapor />
      </Sequence>
      <Sequence from={FULL_SCENES[4].from} durationInFrames={FULL_SCENES[4].duration}>
        <FullScene5Analitik />
      </Sequence>
      <Sequence from={FULL_SCENES[5].from} durationInFrames={FULL_SCENES[5].duration}>
        <FullScene6Smart />
      </Sequence>
      <Sequence from={FULL_SCENES[6].from} durationInFrames={FULL_SCENES[6].duration}>
        <FullScene7Ecosystem />
      </Sequence>
      <Sequence from={FULL_SCENES[7].from} durationInFrames={FULL_SCENES[7].duration}>
        <FullScene8Outro />
      </Sequence>
    </AbsoluteFill>
  );
};
