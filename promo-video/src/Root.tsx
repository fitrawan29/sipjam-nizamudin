import React from 'react';
import { Composition } from 'remotion';
import { SipjamPromo } from './SipjamPromo';
import { SipjamFullPromo } from './SipjamFullPromo';
import { FULL_VIDEO_DURATION_FRAMES } from './full/fullTheme';
import {
  VIDEO_DURATION_FRAMES,
  VIDEO_FPS,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
} from './theme';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="SipjamPromo"
        component={SipjamPromo}
        durationInFrames={VIDEO_DURATION_FRAMES}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
      />
      <Composition
        id="SipjamFullPromo"
        component={SipjamFullPromo}
        durationInFrames={FULL_VIDEO_DURATION_FRAMES}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
      />
    </>
  );
};
