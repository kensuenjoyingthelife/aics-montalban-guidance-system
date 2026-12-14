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
import { TopOverlayStage } from '../components/TopOverlayStage';
import { VfxLayer } from '../components/VfxLayer';
import { getCameraShake } from '../lib/motion';

const { fontFamily } = loadFont('normal', {
  weights: ['700', '800'],
  subsets: ['latin'],
});

// Exact SFX Cue Sheet locked to the RA Talks spoken moments (30fps)
const SFX_CUES: Array<{ id: string; frame: number; volume: number }> = [
  // Cold open hook riser + boom into the main question cut (00:04.5 -> frame 135)
  { id: 'riser_short.wav', frame: 118, volume: 0.32 },
  { id: 'boom_sub.wav', frame: 136, volume: 0.48 },
  // Bible B-roll cut transition (00:08.0 -> frame 240)
  { id: 'whoosh_fast.wav', frame: 237, volume: 0.34 },
  // Return to studio cut (00:13.8 -> frame 414)
  { id: 'whoosh_soft.wav', frame: 412, volume: 0.28 },
  // Isaiah 60:22 Verse Card pop-in + chime on "At the right time"
  { id: 'pop_bubble.wav', frame: 606, volume: 0.42 },
  { id: 'ding_chime.wav', frame: 712, volume: 0.30 },
  // Business Struggles card
  { id: 'whoosh_soft.wav', frame: 1024, volume: 0.30 },
  // 4 Pillars word-synced pops: Physical, Mental, Spiritual, Emotional
  { id: 'pop_bubble.wav', frame: 1288, volume: 0.42 },
  { id: 'pop_bubble.wav', frame: 1308, volume: 0.42 },
  { id: 'pop_bubble.wav', frame: 1326, volume: 0.42 },
  { id: 'pop_bubble.wav', frame: 1352, volume: 0.44 },
  // Depression & Anxiety emotional punch-in
  { id: 'boom_sub.wav', frame: 1455, volume: 0.42 },
  // Vision + Provision uplifting reveal
  { id: 'ding_chime.wav', frame: 1824, volume: 0.34 },
  // Branded RA Talks Outro bumper (01:07.8 -> frame 2034)
  { id: 'whoosh_deep.wav', frame: 2032, volume: 0.40 },
];

export const RATalksUpgraded: React.FC = () => {
  const frame = useCurrentFrame();

  // Dynamic Camera Choreography:
  // 1. Cold open hook slow push-in (0 - 135)
  let scale = 1.0;
  if (frame < 136) {
    scale = interpolate(frame, [0, 135], [1.0, 1.06], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  } else if (frame >= 1455 && frame <= 1620) {
    // 2. Emotional punch-in on "Depression at Anxiety"
    scale = interpolate(frame, [1455, 1465, 1605, 1620], [1.0, 1.075, 1.075, 1.0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  } else if (frame >= 606 && frame <= 804) {
    // 3. Subtle breathing zoom during Isaiah 60:22
    scale = interpolate(frame, [606, 804], [1.0, 1.035], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  }

  // Subtle organic handheld drift during main interview (not on outro bumper)
  const isOutro = frame >= 2034;
  const driftX = isOutro ? 0 : Math.sin(frame * 0.03) * 3;
  const driftY = isOutro ? 0 : Math.cos(frame * 0.04) * 2.5;

  // Impact camera shake on cold-open cut & anxiety punch-in
  const shake1 = getCameraShake(frame, 136, 10, 8);
  const shake2 = getCameraShake(frame, 1455, 7, 7);

  // Mood LUT shift during intense "depression at anxiety" beat
  const isTense = frame >= 1455 && frame <= 1605;
  const videoFilter = isTense
    ? 'contrast(1.08) saturate(0.84)'
    : 'contrast(1.04) saturate(1.06)';

  return (
    <AbsoluteFill style={{ backgroundColor: '#000000', overflow: 'hidden' }}>
      {/* Main Source Video with Camera Choreography */}
      <AbsoluteFill
        style={{
          transform: `translate(${driftX + shake1.x + shake2.x}px, ${
            driftY + shake1.y + shake2.y
          }px) scale(${scale})`,
          filter: videoFilter,
        }}
      >
        <OffthreadVideo
          src={staticFile('media/source.mp4')}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      </AbsoluteFill>

      {/* Zone A: Word-Synced Top-Zone Contextual Visual Engine */}
      <TopOverlayStage fontFamily={fontFamily} />

      {/* Broadcast VFX Layer (Vignette, Film Grain, Flash Cut) */}
      <VfxLayer
        flashFrames={[136]}
        tenseRange={[1455, 1605]}
        vignetteStrength={0.44}
      />

      {/* Beat-Synced Procedural SFX Audio Layer */}
      {SFX_CUES.map((cue, idx) => (
        <Sequence key={`${cue.id}-${idx}`} from={cue.frame} durationInFrames={60}>
          <Audio src={staticFile(`audio/sfx/${cue.id}`)} volume={cue.volume} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
