import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  AlertTriangle,
  BookOpen,
  Brain,
  Compass,
  Dumbbell,
  Heart,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { SPRING_HEAVY, SPRING_SNAPPY } from '../lib/motion';

interface MediaCardProps {
  frame: number;
  fps: number;
  startFrame: number;
  endFrame: number;
  imageFile: string;
  tag: string;
  tagColor: string;
  headline: string;
  icon: React.ReactNode;
  fontFamily: string;
}

const MediaOverlayCard3D: React.FC<MediaCardProps> = ({
  frame,
  fps,
  startFrame,
  endFrame,
  imageFile,
  tag,
  tagColor,
  headline,
  icon,
  fontFamily,
}) => {
  if (frame < startFrame || frame > endFrame + 8) return null;

  const local = frame - startFrame;
  const duration = endFrame - startFrame;

  const enter = spring({ frame: local, fps, config: SPRING_SNAPPY });
  const exit = interpolate(frame, [endFrame - 6, endFrame + 3], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const opacity = Math.min(enter, exit);
  const rotateX = interpolate(enter, [0, 1], [24, 0]) + interpolate(exit, [0, 1], [-14, 0]);
  const translateY = interpolate(enter, [0, 1], [-36, 0]) + interpolate(exit, [0, 1], [-18, 0]);
  const scale = interpolate(enter, [0, 1], [0.9, 1]) * interpolate(exit, [0, 1], [0.94, 1]);

  // Continuous Ken Burns zoom on the photo inside the frame
  const imgScale = interpolate(local, [0, duration], [1.0, 1.13], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Diagonal light-sweep gloss gliding across the glass bezel
  const sweepX = interpolate(local, [4, 34], [-120, 220], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        top: 190,
        left: 72,
        right: 72,
        display: 'flex',
        justifyContent: 'center',
        perspective: 1100,
        fontFamily,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 860,
          height: 360,
          borderRadius: 30,
          overflow: 'hidden',
          position: 'relative',
          opacity,
          transform: `translateY(${translateY}px) scale(${scale}) rotateX(${rotateX}deg)`,
          border: '1.5px solid rgba(255, 255, 255, 0.24)',
          boxShadow:
            '0 30px 75px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255,255,255,0.06), inset 0 1px 0 rgba(255,255,255,0.3)',
          backgroundColor: '#0B0F19',
        }}
      >
        {/* Real Editorial Photography with Ken Burns Push-In */}
        <Img
          src={staticFile(`media/${imageFile}`)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `scale(${imgScale})`,
            filter: 'contrast(1.08) saturate(1.05) brightness(0.88)',
          }}
        />

        {/* Editorial dark gradient scrim for crisp text legibility */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(180deg, rgba(8,12,20,0.18) 0%, rgba(8,12,20,0.32) 48%, rgba(8,12,20,0.92) 100%)',
          }}
        />

        {/* Specular Light-Sweep Reflection */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(115deg, rgba(255,255,255,0) 35%, rgba(255,255,255,0.22) 50%, rgba(255,255,255,0) 65%)',
            transform: `translateX(${sweepX}%)`,
            pointerEvents: 'none',
          }}
        />

        {/* Top-Left Live Tag Badge */}
        <div
          style={{
            position: 'absolute',
            top: 22,
            left: 24,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 16px',
            borderRadius: 999,
            backgroundColor: 'rgba(9, 13, 22, 0.78)',
            border: `1px solid ${tagColor}66`,
            backdropFilter: 'blur(10px)',
          }}
        >
          {icon}
          <span
            style={{
              color: tagColor,
              fontSize: 19,
              fontWeight: 800,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
            }}
          >
            {tag}
          </span>
        </div>

        {/* Bottom Headline Strip inside Frame */}
        <div
          style={{
            position: 'absolute',
            bottom: 24,
            left: 28,
            right: 28,
          }}
        >
          <div
            style={{
              color: '#F8FAFC',
              fontSize: 34,
              fontWeight: 800,
              lineHeight: 1.2,
              textShadow: '0 4px 16px rgba(0,0,0,0.75)',
            }}
          >
            {headline}
          </div>
        </div>
      </div>
    </div>
  );
};

export interface TopOverlayStageV2Props {
  fontFamily: string;
}

export const TopOverlayStageV2: React.FC<TopOverlayStageV2Props> = ({ fontFamily }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // 1. Cold Open Hook Pill (00:00.2 - 00:04.3)
  const hookEnter = spring({ frame: Math.max(0, frame - 6), fps, config: SPRING_SNAPPY });
  const hookExit = interpolate(frame, [122, 132], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const showHook = frame >= 6 && frame <= 134;

  // 2. Full-Screen Kinetic Typography Takeover for Isaiah 60:22 Climax (00:23.8 - 00:26.7 -> frames 714 - 801)
  const takeoverActive = frame >= 714 && frame <= 804;
  const tLocal = Math.max(0, frame - 714);
  const tExit = interpolate(frame, [794, 804], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const line1Spring = spring({ frame: tLocal, fps, config: SPRING_HEAVY });
  const line2Spring = spring({ frame: Math.max(0, tLocal - 10), fps, config: SPRING_SNAPPY });
  const line3Spring = spring({ frame: Math.max(0, tLocal - 20), fps, config: SPRING_SNAPPY });
  const highlightSweep = interpolate(tLocal, [4, 20], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // 3. 4-Pillar 3D Flip-In Checklist (00:42.8 - 00:47.6 -> frames 1284 - 1428)
  const showPillars = frame >= 1284 && frame <= 1432;
  const pillarsEnter = spring({ frame: Math.max(0, frame - 1284), fps, config: SPRING_SNAPPY });
  const pillarsExit = interpolate(frame, [1422, 1432], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const pillars = [
    { label: 'PHYSICAL', trigger: 1288, icon: Dumbbell, color: '#38BDF8' },
    { label: 'MENTAL', trigger: 1308, icon: Brain, color: '#A78BFA' },
    { label: 'SPIRITUAL', trigger: 1326, icon: Sparkles, color: '#FACC15' },
    { label: 'EMOTIONAL', trigger: 1352, icon: Heart, color: '#FB7185' },
  ];

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', fontFamily }}>
      {/* 1. COLD OPEN HOOK PILL */}
      {showHook && (
        <div
          style={{
            position: 'absolute',
            top: 205,
            left: 64,
            right: 64,
            display: 'flex',
            justifyContent: 'center',
            opacity: Math.min(hookEnter, hookExit),
            transform: `translateY(${interpolate(hookEnter, [0, 1], [-24, 0])}px) scale(${interpolate(
              hookEnter,
              [0, 1],
              [0.9, 1]
            )})`,
          }}
        >
          <div
            style={{
              background: 'rgba(11, 15, 25, 0.88)',
              border: '1.5px solid rgba(239, 68, 68, 0.5)',
              boxShadow: '0 20px 50px rgba(0,0,0,0.65)',
              borderRadius: 999,
              padding: '14px 28px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              backdropFilter: 'blur(12px)',
            }}
          >
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: 999,
                backgroundColor: '#EF4444',
                boxShadow: '0 0 14px #EF4444',
              }}
            />
            <span
              style={{
                color: '#F8FAFC',
                fontSize: 23,
                fontWeight: 800,
                letterSpacing: '0.09em',
              }}
            >
              REAL TALK: BUSINESS &amp; MENTAL HEALTH
            </span>
          </div>
        </div>
      )}

      {/* 2A. ISAIAH 60:22 — 3D PHOTOGRAPHY OVERLAY (00:20.2 - 00:23.7 -> frames 606 - 712) */}
      <MediaOverlayCard3D
        frame={frame}
        fps={fps}
        startFrame={606}
        endFrame={712}
        imageFile="isaiah_bible.jpg"
        tag="ISAIAH 60:22"
        tagColor="#F87171"
        headline="Trusting God's timing in the middle of the grind."
        icon={<BookOpen size={20} color="#F87171" strokeWidth={2.2} />}
        fontFamily={fontFamily}
      />

      {/* 2B. FULL-SCREEN KINETIC TYPOGRAPHY TAKEOVER (00:23.8 - 00:26.7 -> frames 714 - 801) */}
      {takeoverActive && (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            padding: '0 72px',
            opacity: tExit,
            background:
              'radial-gradient(circle at 50% 45%, rgba(239,68,68,0.22) 0%, rgba(7,10,18,0.82) 65%)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <div style={{ textAlign: 'center', maxWidth: 900 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 20px',
                borderRadius: 999,
                backgroundColor: 'rgba(239, 68, 68, 0.16)',
                border: '1px solid rgba(239, 68, 68, 0.45)',
                marginBottom: 28,
                opacity: line1Spring,
              }}
            >
              <BookOpen size={20} color="#F87171" />
              <span
                style={{
                  color: '#FCA5A5',
                  fontSize: 22,
                  fontWeight: 800,
                  letterSpacing: '0.14em',
                }}
              >
                ISAIAH 60:22
              </span>
            </div>

            <div
              style={{
                transform: `scale(${interpolate(line1Spring, [0, 1], [1.22, 1])})`,
                opacity: line1Spring,
                marginBottom: 16,
              }}
            >
              <span
                style={{
                  position: 'relative',
                  display: 'inline-block',
                  padding: '6px 22px',
                  fontSize: 66,
                  fontWeight: 800,
                  color: '#FFFFFF',
                  letterSpacing: '-0.02em',
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backgroundColor: '#EF4444',
                    borderRadius: 16,
                    transformOrigin: 'left center',
                    transform: `scaleX(${highlightSweep})`,
                    boxShadow: '0 12px 40px rgba(239, 68, 68, 0.5)',
                    zIndex: 0,
                  }}
                />
                <span style={{ position: 'relative', zIndex: 1 }}>AT THE RIGHT TIME</span>
              </span>
            </div>

            <div
              style={{
                fontSize: 54,
                fontWeight: 800,
                color: '#E2E8F0',
                opacity: line2Spring,
                transform: `translateY(${interpolate(line2Spring, [0, 1], [24, 0])}px)`,
                marginBottom: 10,
              }}
            >
              I, THE LORD,
            </div>

            <div
              style={{
                fontSize: 62,
                fontWeight: 800,
                color: '#FFFFFF',
                opacity: line3Spring,
                transform: `translateY(${interpolate(line3Spring, [0, 1], [24, 0])}px)`,
                textShadow: '0 8px 30px rgba(0,0,0,0.8)',
              }}
            >
              WILL MAKE IT HAPPEN.
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* 3. 4-PILLAR 3D FLIP-IN KINETIC CHECKLIST (00:42.8 - 00:47.6) */}
      {showPillars && (
        <div
          style={{
            position: 'absolute',
            top: 195,
            left: 64,
            right: 64,
            display: 'flex',
            justifyContent: 'center',
            perspective: 1000,
            opacity: Math.min(pillarsEnter, pillarsExit),
            transform: `translateY(${interpolate(pillarsEnter, [0, 1], [-24, 0])}px)`,
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 880,
              padding: '24px 28px',
              borderRadius: 28,
              background: 'linear-gradient(145deg, rgba(14,18,28,0.92), rgba(8,11,18,0.96))',
              border: '1.5px solid rgba(255,255,255,0.18)',
              boxShadow: '0 26px 65px rgba(0,0,0,0.7)',
              backdropFilter: 'blur(14px)',
            }}
          >
            <div
              style={{
                color: '#94A3B8',
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: '0.14em',
                marginBottom: 16,
                textAlign: 'center',
              }}
            >
              DAPAT HANDA KA SA LAHAT
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              {pillars.map((item) => {
                const Icon = item.icon;
                const pop = spring({
                  frame: Math.max(0, frame - item.trigger),
                  fps,
                  config: SPRING_SNAPPY,
                });
                const isShown = frame >= item.trigger;
                const rotX = isShown ? interpolate(pop, [0, 1], [-38, 0]) : -20;
                return (
                  <div
                    key={item.label}
                    style={{
                      opacity: isShown ? pop : 0.14,
                      transform: `perspective(800px) rotateX(${rotX}deg) scale(${
                        isShown ? interpolate(pop, [0, 1], [0.88, 1]) : 0.94
                      })`,
                      backgroundColor: isShown
                        ? 'rgba(255, 255, 255, 0.09)'
                        : 'rgba(255, 255, 255, 0.02)',
                      border: `1.5px solid ${isShown ? item.color : 'rgba(255,255,255,0.08)'}`,
                      borderRadius: 18,
                      padding: '16px 20px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                    }}
                  >
                    <Icon size={28} color={item.color} strokeWidth={2.2} />
                    <span style={{ color: '#F8FAFC', fontSize: 26, fontWeight: 800 }}>
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 4. DEPRESSION & ANXIETY — 3D PHOTOGRAPHY OVERLAY (00:48.5 - 00:53.5 -> frames 1455 - 1605) */}
      <MediaOverlayCard3D
        frame={frame}
        fps={fps}
        startFrame={1455}
        endFrame={1605}
        imageFile="founder_stress.jpg"
        tag="SILENT BATTLE OF FOUNDERS"
        tagColor="#F87171"
        headline="Depression & Anxiety are real."
        icon={<AlertTriangle size={20} color="#F87171" strokeWidth={2.2} />}
        fontFamily={fontFamily}
      />

      {/* 5. VISION + PROVISION — 3D PHOTOGRAPHY OVERLAY (01:00.8 - 01:06.5 -> frames 1824 - 1995) */}
      <MediaOverlayCard3D
        frame={frame}
        fps={fps}
        startFrame={1824}
        endFrame={1995}
        imageFile="vision_sunrise.jpg"
        tag="VISION + PROVISION"
        tagColor="#34D399"
        headline="Kung Siya ang nagbigay ng vision, Siya rin ang magpo-provide."
        icon={<ShieldCheck size={20} color="#34D399" strokeWidth={2.2} />}
        fontFamily={fontFamily}
      />
    </AbsoluteFill>
  );
};
