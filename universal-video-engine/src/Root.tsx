import React from 'react';
import { Composition } from 'remotion';
import { RATalksUpgraded } from './compositions/RATalksUpgraded';
import { RATalksProV2 } from './compositions/RATalksProV2';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="RATalksUpgraded"
        component={RATalksUpgraded}
        durationInFrames={2160}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="RATalksProV2"
        component={RATalksProV2}
        durationInFrames={2160}
        fps={30}
        width={1080}
        height={1920}
      />
    </>
  );
};
