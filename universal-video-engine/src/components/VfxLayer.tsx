import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';

export interface VfxLayerProps {
  flashFrames?: number[];
  tenseRange?: [number, number];
  vignetteStrength?: number;
}

export const VfxLayer: React.FC<VfxLayerProps> = ({
  flashFrames = [],
  tenseRange,
  vignetteStrength = 0.52,
}) => {
  const frame = useCurrentFrame();

  // Compute flash-cut opacity across all flash trigger frames
  let flashOpacity = 0;
  for (const tf of flashFrames) {
    const local = frame - tf;
    if (local >= 0 && local <= 5) {
      const f = interpolate(local, [0, 1, 5], [0.15, 0.72, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      flashOpacity = Math.max(flashOpacity, f);
    }
  }

  // Deepen vignette slightly during intense emotional beats
  const isTense = tenseRange
    ? frame >= tenseRange[0] && frame <= tenseRange[1]
    : false;
  const activeVignette = isTense ? Math.min(0.75, vignetteStrength + 0.16) : vignetteStrength;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Subtle cinematic vignette framing */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(0,0,0,${activeVignette}) 100%)`,
        }}
      />

      {/* Top subtle red ambient rim tint matching RA Talks brand */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 88% 12%, rgba(239, 68, 68, 0.14) 0%, rgba(0,0,0,0) 42%)',
        }}
      />

      {/* Deterministic film grain texture (prevents flat digital look) */}
      <svg
        width="100%"
        height="100%"
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.035,
          mixBlendMode: 'overlay',
        }}
      >
        <filter id="filmGrain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves={2}
            seed={frame % 24}
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#filmGrain)" />
      </svg>

      {/* Flash cut overlay */}
      {flashOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: '#FFFFFF',
            opacity: flashOpacity,
          }}
        />
      )}
    </AbsoluteFill>
  );
};
