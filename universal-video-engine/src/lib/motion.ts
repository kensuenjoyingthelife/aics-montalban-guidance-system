import { interpolate, random, spring } from 'remotion';

export const SPRING_SNAPPY = { damping: 16, stiffness: 240, mass: 0.75 };
export const SPRING_BOUNCY = { damping: 10, stiffness: 190, mass: 0.85 };
export const SPRING_HEAVY = { damping: 14, stiffness: 280, mass: 1.4 };
export const SPRING_SMOOTH = { damping: 26, stiffness: 110, mass: 1.0 };

export function getCameraShake(
  frame: number,
  triggerFrame: number,
  intensity = 12,
  duration = 9
): { x: number; y: number } {
  const local = frame - triggerFrame;
  if (local < 0 || local > duration) return { x: 0, y: 0 };
  const decay = interpolate(local, [0, duration], [intensity, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return {
    x: (random(`shake-x-${frame}`) * 2 - 1) * decay,
    y: (random(`shake-y-${frame}`) * 2 - 1) * decay,
  };
}

export function getPopInOut(
  frame: number,
  fps: number,
  startFrame: number,
  endFrame: number
): { opacity: number; scale: number; translateY: number; visible: boolean } {
  if (frame < startFrame || frame > endFrame + 8) {
    return { opacity: 0, scale: 0.92, translateY: -24, visible: false };
  }

  const enter = spring({
    frame: frame - startFrame,
    fps,
    config: SPRING_SNAPPY,
  });

  const exitProgress = interpolate(frame, [endFrame - 6, endFrame + 2], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const opacity = Math.min(enter, exitProgress);
  const scale = interpolate(enter, [0, 1], [0.92, 1]) * interpolate(exitProgress, [0, 1], [0.95, 1]);
  const translateY = interpolate(enter, [0, 1], [-28, 0]) + interpolate(exitProgress, [0, 1], [-14, 0]);

  return { opacity, scale, translateY, visible: true };
}
