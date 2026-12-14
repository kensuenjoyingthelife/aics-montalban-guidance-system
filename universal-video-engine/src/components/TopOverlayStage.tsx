import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import {
  AlertTriangle,
  BookOpen,
  Brain,
  Compass,
  Dumbbell,
  Flame,
  Heart,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { getPopInOut, SPRING_SNAPPY } from '../lib/motion';

const GLASS_CARD_STYLE: React.CSSProperties = {
  background: 'linear-gradient(145deg, rgba(14, 18, 28, 0.90) 0%, rgba(9, 12, 20, 0.94) 100%)',
  border: '1.5px solid rgba(255, 255, 255, 0.16)',
  boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
  borderRadius: 28,
  backdropFilter: 'blur(14px)',
};

export interface TopOverlayStageProps {
  fontFamily: string;
}

/**
 * Zone A: Word-Synced Top-Zone Contextual Visual Engine
 * Displays contextually relevant cards, quotes, and kinetic checklists in the upper safe zone
 * (y: 190px - 620px) without ever blocking the speaker's face or bottom captions.
 */
export const TopOverlayStage: React.FC<TopOverlayStageProps> = ({ fontFamily }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // 1. Cold Open Hook Badge (00:00.2 - 00:04.4)
  const hookBadge = getPopInOut(frame, fps, 6, 130);

  // 2. Isaiah 60:22 Verse Card (00:20.2 - 00:26.8 -> frames 606 - 804)
  const verseCard = getPopInOut(frame, fps, 606, 804);
  const markerSweep = interpolate(frame, [712, 734], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // 3. Business Struggles Reality Pill (00:34.2 - 00:39.2 -> frames 1026 - 1176)
  const struggleCard = getPopInOut(frame, fps, 1026, 1176);

  // 4. 4 Pillars Kinetic Checklist: Physical, Mental, Spiritual, Emotional (00:42.8 - 00:47.6 -> frames 1284 - 1428)
  const pillarsCard = getPopInOut(frame, fps, 1284, 1428);
  const pillars = [
    { label: 'PHYSICAL', trigger: 1288, icon: Dumbbell, color: '#38BDF8' },
    { label: 'MENTAL', trigger: 1308, icon: Brain, color: '#A78BFA' },
    { label: 'SPIRITUAL', trigger: 1326, icon: Sparkles, color: '#FACC15' },
    { label: 'EMOTIONAL', trigger: 1352, icon: Heart, color: '#FB7185' },
  ];

  // 5. Depression & Anxiety Alert Card (00:48.5 - 00:53.5 -> frames 1455 - 1605)
  const anxietyCard = getPopInOut(frame, fps, 1455, 1605);

  // 6. Vision + Provision Uplifting Card (01:00.8 - 01:06.5 -> frames 1824 - 1995)
  const visionCard = getPopInOut(frame, fps, 1824, 1995);

  const containerBase: React.CSSProperties = {
    position: 'absolute',
    top: 195,
    left: 64,
    right: 64,
    display: 'flex',
    justifyContent: 'center',
    fontFamily,
    pointerEvents: 'none',
  };

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* 1. COLD OPEN HOOK PILL */}
      {hookBadge.visible && (
        <div
          style={{
            ...containerBase,
            top: 210,
            opacity: hookBadge.opacity,
            transform: `translateY(${hookBadge.translateY}px) scale(${hookBadge.scale})`,
          }}
        >
          <div
            style={{
              ...GLASS_CARD_STYLE,
              borderRadius: 999,
              padding: '14px 28px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              border: '1.5px solid rgba(239, 68, 68, 0.45)',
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
                fontSize: 24,
                fontWeight: 800,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              REAL TALK: BUSINESS &amp; MENTAL HEALTH
            </span>
          </div>
        </div>
      )}

      {/* 2. ISAIAH 60:22 VERSE CARD */}
      {verseCard.visible && (
        <div
          style={{
            ...containerBase,
            opacity: verseCard.opacity,
            transform: `translateY(${verseCard.translateY}px) scale(${verseCard.scale})`,
          }}
        >
          <div
            style={{
              ...GLASS_CARD_STYLE,
              width: '100%',
              maxWidth: 880,
              padding: '28px 34px',
              borderLeft: '6px solid #EF4444',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: 'rgba(239, 68, 68, 0.16)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <BookOpen size={22} color="#F87171" strokeWidth={2.2} />
              </div>
              <span
                style={{
                  color: '#F87171',
                  fontSize: 24,
                  fontWeight: 800,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                }}
              >
                ISAIAH 60:22
              </span>
            </div>

            <div
              style={{
                color: '#F8FAFC',
                fontSize: 36,
                fontWeight: 800,
                lineHeight: 1.28,
                letterSpacing: '-0.01em',
              }}
            >
              &ldquo;
              <span style={{ position: 'relative', display: 'inline-block', padding: '0 6px' }}>
                <span
                  style={{
                    position: 'absolute',
                    inset: '4px 0',
                    backgroundColor: 'rgba(239, 68, 68, 0.85)',
                    borderRadius: 8,
                    transformOrigin: 'left center',
                    transform: `scaleX(${markerSweep})`,
                    zIndex: 0,
                  }}
                />
                <span style={{ position: 'relative', zIndex: 1 }}>At the right time,</span>
              </span>{' '}
              I, the Lord, will make it happen.&rdquo;
            </div>
          </div>
        </div>
      )}

      {/* 3. BUSINESS STRUGGLES CARD */}
      {struggleCard.visible && (
        <div
          style={{
            ...containerBase,
            opacity: struggleCard.opacity,
            transform: `translateY(${struggleCard.translateY}px) scale(${struggleCard.scale})`,
          }}
        >
          <div
            style={{
              ...GLASS_CARD_STYLE,
              padding: '20px 30px',
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              border: '1.5px solid rgba(245, 158, 11, 0.38)',
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                backgroundColor: 'rgba(245, 158, 11, 0.16)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Flame size={26} color="#FBBF24" strokeWidth={2.2} />
            </div>
            <div>
              <div
                style={{
                  color: '#FBBF24',
                  fontSize: 19,
                  fontWeight: 800,
                  letterSpacing: '0.1em',
                }}
              >
                ENTREPRENEUR REALITY
              </div>
              <div
                style={{
                  color: '#F8FAFC',
                  fontSize: 30,
                  fontWeight: 800,
                }}
              >
                Struggles are part of the grind.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. 4 PILLARS WORD-SYNCED KINETIC STACK */}
      {pillarsCard.visible && (
        <div
          style={{
            ...containerBase,
            opacity: pillarsCard.opacity,
            transform: `translateY(${pillarsCard.translateY}px) scale(${pillarsCard.scale})`,
          }}
        >
          <div
            style={{
              ...GLASS_CARD_STYLE,
              width: '100%',
              maxWidth: 880,
              padding: '24px 28px',
            }}
          >
            <div
              style={{
                color: '#94A3B8',
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: '0.12em',
                marginBottom: 16,
                textAlign: 'center',
              }}
            >
              DAPAT HANDA KA SA LAHAT
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 14,
              }}
            >
              {pillars.map((item) => {
                const Icon = item.icon;
                const pop = spring({
                  frame: Math.max(0, frame - item.trigger),
                  fps,
                  config: SPRING_SNAPPY,
                });
                const isShown = frame >= item.trigger;
                return (
                  <div
                    key={item.label}
                    style={{
                      opacity: isShown ? pop : 0.15,
                      transform: `scale(${isShown ? interpolate(pop, [0, 1], [0.85, 1]) : 0.94})`,
                      backgroundColor: isShown
                        ? 'rgba(255, 255, 255, 0.08)'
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
                    <span
                      style={{
                        color: '#F8FAFC',
                        fontSize: 26,
                        fontWeight: 800,
                        letterSpacing: '0.04em',
                      }}
                    >
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 5. DEPRESSION & ANXIETY ALERT CARD */}
      {anxietyCard.visible && (
        <div
          style={{
            ...containerBase,
            opacity: anxietyCard.opacity,
            transform: `translateY(${anxietyCard.translateY}px) scale(${anxietyCard.scale})`,
          }}
        >
          <div
            style={{
              ...GLASS_CARD_STYLE,
              padding: '22px 32px',
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              border: '1.5px solid rgba(239, 68, 68, 0.55)',
            }}
          >
            <div
              style={{
                width: 50,
                height: 50,
                borderRadius: 14,
                backgroundColor: 'rgba(239, 68, 68, 0.18)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AlertTriangle size={28} color="#F87171" strokeWidth={2.2} />
            </div>
            <div>
              <div
                style={{
                  color: '#F87171',
                  fontSize: 19,
                  fontWeight: 800,
                  letterSpacing: '0.1em',
                }}
              >
                SILENT BATTLE OF FOUNDERS
              </div>
              <div
                style={{
                  color: '#F8FAFC',
                  fontSize: 30,
                  fontWeight: 800,
                }}
              >
                Depression &amp; Anxiety are real.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. VISION + PROVISION UPLIFTING CARD */}
      {visionCard.visible && (
        <div
          style={{
            ...containerBase,
            opacity: visionCard.opacity,
            transform: `translateY(${visionCard.translateY}px) scale(${visionCard.scale})`,
          }}
        >
          <div
            style={{
              ...GLASS_CARD_STYLE,
              width: '100%',
              maxWidth: 860,
              padding: '24px 32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 20,
              border: '1.5px solid rgba(52, 211, 153, 0.42)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: 'rgba(56, 189, 248, 0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Compass size={26} color="#38BDF8" strokeWidth={2.2} />
              </div>
              <div>
                <div style={{ color: '#94A3B8', fontSize: 17, fontWeight: 700 }}>HIS PURPOSE</div>
                <div style={{ color: '#F8FAFC', fontSize: 28, fontWeight: 800 }}>VISION</div>
              </div>
            </div>

            <div
              style={{
                width: 44,
                height: 3,
                backgroundColor: 'rgba(255,255,255,0.25)',
                borderRadius: 99,
              }}
            />

            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: 'rgba(52, 211, 153, 0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShieldCheck size={26} color="#34D399" strokeWidth={2.2} />
              </div>
              <div>
                <div style={{ color: '#94A3B8', fontSize: 17, fontWeight: 700 }}>HIS PROMISE</div>
                <div style={{ color: '#34D399', fontSize: 28, fontWeight: 800 }}>PROVISION</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
