import React from 'react';
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import { loadFont } from '@remotion/google-fonts/PlusJakartaSans';
import { TopOverlayStageV2 } from '../components/TopOverlayStageV2';
import { MotionBeatStrip } from '../components/MotionBeatStrip';
import { VfxLayer } from '../components/VfxLayer';
import { getCameraShake } from '../lib/motion';

const { fontFamily } = loadFont('normal', {
  weights: ['700', '800'],
  subsets: ['latin'],
});

const SFX_CUES: Array<{ id: string; frame: number; volume: number }> = [
  { id: 'riser_short.wav', frame: 118, volume: 0.34 },
  { id: 'boom_sub.wav', frame: 136, volume: 0.5 },
  { id: 'whoosh_fast.wav', frame: 237, volume: 0.36 },
  { id: 'whoosh_soft.wav', frame: 412, volume: 0.28 },
  // Isaiah 60:22 3D Photo Card + Kinetic Takeover Slam
  { id: 'pop_bubble.wav', frame: 606, volume: 0.44 },
  { id: 'boom_sub.wav', frame: 714, volume: 0.52 },
  { id: 'ding_chime.wav', frame: 724, volume: 0.36 },
  // 00:33 - 00:42 Rapid-Fire Word-Synced Motion Graphics Beats
  { id: 'whoosh_fast.wav', frame: 1003, volume: 0.34 },
  { id: 'pop_bubble.wav', frame: 1071, volume: 0.42 },
  { id: 'boom_sub.wav', frame: 1134, volume: 0.38 },
  { id: 'whoosh_soft.wav', frame: 1198, volume: 0.34 },
  // 4-Pillar 3D Flip-In pops
  { id: 'pop_bubble.wav', frame: 1288, volume: 0.42 },
  { id: 'pop_bubble.wav', frame: 1308, volume: 0.42 },
  { id: 'pop_bubble.wav', frame: 1326, volume: 0.42 },
  { id: 'pop_bubble.wav', frame: 1352, volume: 0.45 },
  // Depression & Anxiety 3D Photo Card + Emotional Punch-In
  { id: 'boom_sub.wav', frame: 1455, volume: 0.46 },
  // Vision + Provision Sunrise 3D Photo Card
  { id: 'whoosh_soft.wav', frame: 1822, volume: 0.32 },
  { id: 'ding_chime.wav', frame: 1826, volume: 0.36 },
  // Branded Outro Bumper
  { id: 'whoosh_deep.wav', frame: 2032, volume: 0.42 },
];

export const RATalksProV2: React.FC = () => {
  const frame = useCurrentFrame();

  let scale = 1.0;
  if (frame < 136) {
    scale = interpolate(frame, [0, 135], [1.0, 1.07], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  } else if (frame >= 1455 && frame <= 1620) {
    scale = interpolate(frame, [1455, 1465, 1605, 1620], [1.0, 1.08, 1.08, 1.0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  } else if (frame >= 606 && frame <= 804) {
    scale = interpolate(frame, [606, 804], [1.0, 1.04], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  }

  const isOutro = frame >= 2034;
  const driftX = isOutro ? 0 : Math.sin(frame * 0.03) * 3;
  const driftY = isOutro ? 0 : Math.cos(frame * 0.04) * 2.5;

  const shake1 = getCameraShake(frame, 136, 11, 8);
  const shake2 = getCameraShake(frame, 714, 9, 8);
  const shake3 = getCameraShake(frame, 1455, 8, 7);

  const isTense = frame >= 1455 && frame <= 1605;
  const videoFilter = isTense
    ? 'contrast(1.10) saturate(0.80)'
    : 'contrast(1.05) saturate(1.06)';

  return (
    <AbsoluteFill style={{ backgroundColor: '#000000', overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          transform: `translate(${driftX + shake1.x + shake2.x + shake3.x}px, ${
            driftY + shake1.y + shake2.y + shake3.y
          }px) scale(${scale})`,
          filter: videoFilter,
        }}
      >
        <OffthreadVideo
          src={staticFile('media/source.mp4')}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </AbsoluteFill>

      {/* Agency-Grade v2: 3D Photography Cards + Full-Screen Kinetic Takeover + 3D Flip Checklist */}
      <TopOverlayStageV2 fontFamily={fontFamily} />

      {/* Rapid-Fire Word-Synced Motion Graphics Strip (00:33 - 00:42) */}
      <MotionBeatStrip fontFamily={fontFamily} />

      {/* Broadcast VFX Layer */}
      <VfxLayer
        flashFrames={[136, 714]}
        tenseRange={[1455, 1605]}
        vignetteStrength={0.46}
      />

      {/* Beat-Synced Procedural SFX Layer */}
      {SFX_CUES.map((cue, idx) => (
        <Sequence key={`${cue.id}-${idx}`} from={cue.frame} durationInFrames={60}>
          <Audio src={staticFile(`audio/sfx/${cue.id}`)} volume={cue.volume} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
