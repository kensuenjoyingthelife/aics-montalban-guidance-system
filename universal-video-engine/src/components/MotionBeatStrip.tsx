import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import {
  Activity,
  BatteryCharging,
  Clock,
  Compass,
  Network,
  ShieldAlert,
  TrendingDown,
} from 'lucide-react';
import { SPRING_HEAVY, SPRING_SNAPPY } from '../lib/motion';

const CARD_SHELL: React.CSSProperties = {
  width: '100%',
  maxWidth: 860,
  height: 310,
  borderRadius: 28,
  overflow: 'hidden',
  position: 'relative',
  background: 'linear-gradient(155deg, rgba(13, 18, 30, 0.94) 0%, rgba(7, 10, 18, 0.97) 100%)',
  border: '1.5px solid rgba(255, 255, 255, 0.18)',
  boxShadow: '0 28px 70px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.16)',
  padding: '24px 30px',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
};

function getBeatTransform(frame: number, fps: number, start: number, end: number) {
  const local = frame - start;
  const enter = spring({ frame: Math.max(0, local), fps, config: SPRING_SNAPPY });
  const exit = interpolate(frame, [end - 5, end + 2], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return {
    local,
    opacity: Math.min(enter, exit),
    transform: `perspective(1000px) translateY(${interpolate(enter, [0, 1], [-28, 0])}px) rotateX(${interpolate(
      enter,
      [0, 1],
      [20, 0]
    )}deg) scale(${interpolate(enter, [0, 1], [0.91, 1]) * interpolate(exit, [0, 1], [0.95, 1])})`,
  };
}

/**
 * Zero-Deadspot Visual Metaphor Engine
 * Eliminates every static talking-head deadspot with live 30fps animated visual metaphors
 * synced directly to spoken keywords (Strategy, Vision, Timeline, Business Dip, Stress,
 * Uphill Boulder Struggle, Founder Readiness, and Strength Recharge).
 */
export const MotionBeatStrip: React.FC<{ fontFamily: string }> = ({ fontFamily }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const wrapper: React.CSSProperties = {
    position: 'absolute',
    top: 190,
    left: 72,
    right: 72,
    display: 'flex',
    justifyContent: 'center',
    fontFamily,
    pointerEvents: 'none',
  };

  // 00:14.0 - 00:17.2 (frames 420 - 516): "do STRATEGIES" -> Animated Strategy Node Blueprint
  if (frame >= 420 && frame <= 518) {
    const b = getBeatTransform(frame, fps, 420, 516);
    const draw = interpolate(b.local, [2, 36], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <div style={{ ...wrapper, opacity: b.opacity, transform: b.transform }}>
          <div style={{ ...CARD_SHELL, borderColor: 'rgba(56, 189, 248, 0.42)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  backgroundColor: 'rgba(56, 189, 248, 0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Network size={24} color="#38BDF8" />
              </div>
              <div>
                <div style={{ color: '#38BDF8', fontSize: 18, fontWeight: 800, letterSpacing: '0.1em' }}>
                  EXECUTION BLUEPRINT
                </div>
                <div style={{ color: '#F8FAFC', fontSize: 28, fontWeight: 800 }}>
                  Faith Before Strategies
                </div>
              </div>
            </div>

            <svg width="100%" height="145" viewBox="0 0 760 145">
              <path
                d="M 80 110 L 260 40 L 460 95 L 670 30"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="5"
                strokeDasharray="720"
                strokeDashoffset={720 * (1 - draw)}
                style={{ filter: 'drop-shadow(0 0 10px rgba(56,189,248,0.7))' }}
              />
              {[
                { x: 80, y: 110, t: 'FAITH', d: 0.0 },
                { x: 260, y: 40, t: 'PLAN', d: 0.3 },
                { x: 460, y: 95, t: 'ACTION', d: 0.6 },
                { x: 670, y: 30, t: 'RESULT', d: 0.85 },
              ].map((n) => {
                const active = draw >= n.d;
                return (
                  <g key={n.t}>
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={active ? 14 : 8}
                      fill={active ? '#38BDF8' : '#1E293B'}
                      stroke="#F8FAFC"
                      strokeWidth="3"
                    />
                    <text
                      x={n.x}
                      y={n.y + 34}
                      fill={active ? '#F8FAFC' : '#64748B'}
                      fontSize="17"
                      fontWeight="800"
                      textAnchor="middle"
                    >
                      {n.t}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // 00:27.0 - 00:30.2 (frames 810 - 906): "PRESENT AND FUTURE natin" -> Animated Timeline Scrub
  if (frame >= 810 && frame <= 908) {
    const b = getBeatTransform(frame, fps, 810, 906);
    const scrub = interpolate(b.local, [4, 48], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const orbX = interpolate(scrub, [0, 1], [110, 650]);

    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <div style={{ ...wrapper, opacity: b.opacity, transform: b.transform }}>
          <div style={{ ...CARD_SHELL, height: 250, borderColor: 'rgba(167, 139, 250, 0.45)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  backgroundColor: 'rgba(167, 139, 250, 0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Clock size={24} color="#A78BFA" />
              </div>
              <div>
                <div style={{ color: '#A78BFA', fontSize: 18, fontWeight: 800, letterSpacing: '0.1em' }}>
                  DIVINE TIMELINE
                </div>
                <div style={{ color: '#F8FAFC', fontSize: 28, fontWeight: 800 }}>
                  He Already Sees Your Future
                </div>
              </div>
            </div>

            <svg width="100%" height="110" viewBox="0 0 760 110">
              <line x1="110" y1="45" x2="650" y2="45" stroke="rgba(255,255,255,0.16)" strokeWidth="6" strokeLinecap="round" />
              <line
                x1="110"
                y1="45"
                x2={orbX}
                y2="45"
                stroke="#A78BFA"
                strokeWidth="6"
                strokeLinecap="round"
                style={{ filter: 'drop-shadow(0 0 12px rgba(167,139,250,0.8))' }}
              />
              <circle cx={orbX} cy="45" r="14" fill="#FFFFFF" stroke="#A78BFA" strokeWidth="5" />
              <text x="110" y="92" fill="#94A3B8" fontSize="20" fontWeight="800" textAnchor="middle">PAST</text>
              <text x="380" y="92" fill="#F8FAFC" fontSize="20" fontWeight="800" textAnchor="middle">PRESENT</text>
              <text x="650" y="92" fill="#C4B5FD" fontSize="20" fontWeight="800" textAnchor="middle">FUTURE</text>
            </svg>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // 00:30.3 - 00:33.3 (frames 909 - 999): "nagbigay ng VISION sakin" -> Animated Guiding Compass
  if (frame >= 909 && frame <= 1001) {
    const b = getBeatTransform(frame, fps, 909, 999);
    const needleRot = interpolate(b.local, [0, 35], [-135, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <div style={{ ...wrapper, opacity: b.opacity, transform: b.transform }}>
          <div
            style={{
              ...CARD_SHELL,
              height: 230,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderColor: 'rgba(56, 189, 248, 0.42)',
            }}
          >
            <div>
              <div style={{ color: '#38BDF8', fontSize: 18, fontWeight: 800, letterSpacing: '0.12em', marginBottom: 6 }}>
                DIRECTION LOCKED
              </div>
              <div style={{ color: '#F8FAFC', fontSize: 34, fontWeight: 800 }}>
                Purpose-Driven Vision
              </div>
            </div>
            <div style={{ transform: `rotate(${needleRot}deg)` }}>
              <Compass size={96} color="#38BDF8" strokeWidth={1.8} />
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // 00:33.5 - 00:35.6 (frames 1005 - 1068): "nahihirapan ako sa BUSINESS" -> Live Animated Chart Dip
  if (frame >= 1005 && frame <= 1070) {
    const b = getBeatTransform(frame, fps, 1005, 1068);
    const draw = interpolate(b.local, [2, 34], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const pct = Math.round(interpolate(b.local, [2, 34], [0, -42], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));

    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <div style={{ ...wrapper, opacity: b.opacity, transform: b.transform }}>
          <div style={{ ...CARD_SHELL, borderColor: 'rgba(239, 68, 68, 0.42)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    backgroundColor: 'rgba(239, 68, 68, 0.16)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <TrendingDown size={24} color="#F87171" />
                </div>
                <div>
                  <div style={{ color: '#F87171', fontSize: 18, fontWeight: 800, letterSpacing: '0.1em' }}>
                    BUSINESS REALITY
                  </div>
                  <div style={{ color: '#F8FAFC', fontSize: 28, fontWeight: 800 }}>
                    When Sales &amp; Momentum Drop
                  </div>
                </div>
              </div>
              <div style={{ color: '#FB7185', fontSize: 40, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                {pct}%
              </div>
            </div>

            <svg width="100%" height="150" viewBox="0 0 760 150" style={{ overflow: 'visible' }}>
              {[30, 75, 120].map((y) => (
                <line key={y} x1="0" y1={y} x2="760" y2={y} stroke="rgba(255,255,255,0.08)" strokeDasharray="6 6" />
              ))}
              <path
                d="M 10 30 L 140 42 L 240 24 L 360 72 L 470 58 L 600 112 L 740 132"
                fill="none"
                stroke="#EF4444"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="760"
                strokeDashoffset={760 * (1 - draw)}
                style={{ filter: 'drop-shadow(0 0 12px rgba(239,68,68,0.65))' }}
              />
            </svg>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // 00:35.7 - 00:37.7 (frames 1071 - 1131): "maraming beses akong NAHIHIRAPAN" -> Live Stress Meter + ECG
  if (frame >= 1071 && frame <= 1133) {
    const b = getBeatTransform(frame, fps, 1071, 1131);
    const stress = Math.round(interpolate(b.local, [2, 32], [22, 96], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
    const ecgShift = (b.local * 14) % 240;

    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <div style={{ ...wrapper, opacity: b.opacity, transform: b.transform }}>
          <div style={{ ...CARD_SHELL, borderColor: 'rgba(251, 113, 133, 0.45)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    backgroundColor: 'rgba(251, 113, 133, 0.16)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Activity size={24} color="#FB7185" />
                </div>
                <div>
                  <div style={{ color: '#FB7185', fontSize: 18, fontWeight: 800, letterSpacing: '0.1em' }}>
                    PRESSURE OVERLOAD
                  </div>
                  <div style={{ color: '#F8FAFC', fontSize: 28, fontWeight: 800 }}>
                    Maraming Beses Nahihirapan
                  </div>
                </div>
              </div>
              <div style={{ color: '#FB7185', fontSize: 38, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                {stress}%
              </div>
            </div>

            <div style={{ width: '100%', height: 22, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${stress}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: 'linear-gradient(90deg, #F59E0B 0%, #EF4444 100%)',
                  boxShadow: '0 0 20px rgba(239,68,68,0.65)',
                }}
              />
            </div>

            <svg width="100%" height="90" viewBox="0 0 760 90" style={{ overflow: 'hidden' }}>
              <path
                d={`M ${-ecgShift} 50 L ${60 - ecgShift} 50 L ${85 - ecgShift} 16 L ${105 - ecgShift} 80 L ${125 - ecgShift} 36 L ${150 - ecgShift} 50 L ${300 - ecgShift} 50 L ${325 - ecgShift} 16 L ${345 - ecgShift} 80 L ${365 - ecgShift} 36 L ${390 - ecgShift} 50 L ${540 - ecgShift} 50 L ${565 - ecgShift} 16 L ${585 - ecgShift} 80 L ${605 - ecgShift} 36 L ${630 - ecgShift} 50 L ${820 - ecgShift} 50 L ${845 - ecgShift} 16 L ${865 - ecgShift} 80 L ${885 - ecgShift} 50 L ${1020 - ecgShift} 50`}
                fill="none"
                stroke="#FB7185"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ filter: 'drop-shadow(0 0 10px rgba(251,113,133,0.7))' }}
              />
            </svg>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // 00:37.8 - 00:39.9 (frames 1134 - 1197): "STRUGGLES nandun palagi" -> Animated Character Pushing Heavy Boulder Uphill!
  if (frame >= 1134 && frame <= 1199) {
    const b = getBeatTransform(frame, fps, 1134, 1197);
    const climb = interpolate(b.local, [0, 58], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const titleSlam = spring({ frame: Math.max(0, b.local - 2), fps, config: SPRING_HEAVY });
    const px = interpolate(climb, [0, 1], [150, 520]);
    const py = interpolate(climb, [0, 1], [126, 48]);
    const legSwing = Math.sin(b.local * 0.55) * 14;
    const boulderRot = b.local * 5;

    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <div style={{ ...wrapper, opacity: b.opacity, transform: b.transform }}>
          <div style={{ ...CARD_SHELL, borderColor: 'rgba(245, 158, 11, 0.5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ color: '#FBBF24', fontSize: 19, fontWeight: 800, letterSpacing: '0.12em' }}>
                PUSHING THROUGH THE CLIMB
              </div>
              <div
                style={{
                  color: '#FFFFFF',
                  fontSize: 32,
                  fontWeight: 800,
                  transform: `scale(${interpolate(titleSlam, [0, 1], [1.28, 1])})`,
                  backgroundColor: 'rgba(245, 158, 11, 0.22)',
                  border: '1px solid rgba(245, 158, 11, 0.55)',
                  padding: '4px 18px',
                  borderRadius: 12,
                }}
              >
                STRUGGLES
              </div>
            </div>

            {/* Animated Sisyphus Character Pushing Heavy Boulder Uphill */}
            <svg width="100%" height="185" viewBox="0 0 760 185">
              {/* Steep Hill Slope */}
              <polygon points="0,185 760,24 760,185" fill="rgba(245, 158, 11, 0.14)" />
              <line x1="0" y1="185" x2="760" y2="24" stroke="#FBBF24" strokeWidth="5" />

              {/* Animated Character + Boulder Group */}
              <g transform={`translate(${px}, ${py}) rotate(-12)`}>
                {/* Heavy Rolling Boulder */}
                <g transform={`translate(56, -34) rotate(${boulderRot})`}>
                  <circle cx="0" cy="0" r="34" fill="#1E293B" stroke="#FBBF24" strokeWidth="4" />
                  <path d="M -18 -10 L 4 -18 L 16 2 L -6 14 Z" fill="rgba(245,158,11,0.28)" />
                </g>

                {/* Pushing Stick/Editorial Character */}
                <circle cx="-12" cy="-54" r="11" fill="#F8FAFC" />
                {/* Leaning Torso */}
                <line x1="-12" y1="-42" x2="-24" y2="-16" stroke="#F8FAFC" strokeWidth="6" strokeLinecap="round" />
                {/* Pushing Arms */}
                <line x1="-14" y1="-36" x2="22" y2="-36" stroke="#F8FAFC" strokeWidth="5" strokeLinecap="round" />
                {/* Striding Legs */}
                <line x1="-24" y1="-16" x2={-36 + legSwing} y2="6" stroke="#F8FAFC" strokeWidth="5.5" strokeLinecap="round" />
                <line x1="-24" y1="-16" x2={-12 - legSwing} y2="6" stroke="#F8FAFC" strokeWidth="5.5" strokeLinecap="round" />
              </g>
            </svg>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // 00:40.0 - 00:42.5 (frames 1200 - 1275): "'pag nag-business ka, dapat HANDA KA" -> Animated HUD Readiness Lock-On
  if (frame >= 1200 && frame <= 1278) {
    const b = getBeatTransform(frame, fps, 1200, 1275);
    const spin = b.local * 4.5;
    const lockScale = spring({ frame: Math.max(0, b.local - 6), fps, config: SPRING_SNAPPY });

    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <div style={{ ...wrapper, opacity: b.opacity, transform: b.transform }}>
          <div
            style={{
              ...CARD_SHELL,
              height: 240,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 28,
              borderColor: 'rgba(56, 189, 248, 0.45)',
            }}
          >
            <div style={{ flex: 1 }}>
              <div style={{ color: '#38BDF8', fontSize: 19, fontWeight: 800, letterSpacing: '0.12em', marginBottom: 8 }}>
                FOUNDER READINESS CHECK
              </div>
              <div style={{ color: '#F8FAFC', fontSize: 38, fontWeight: 800, lineHeight: 1.15 }}>
                &ldquo;Dapat Handa Ka.&rdquo;
              </div>
              <div style={{ color: '#94A3B8', fontSize: 22, fontWeight: 700, marginTop: 10 }}>
                4 Core Pillars Loading...
              </div>
            </div>

            <div style={{ position: 'relative', width: 150, height: 150, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="150" height="150" viewBox="0 0 150 150" style={{ position: 'absolute', transform: `rotate(${spin}deg)` }}>
                <circle cx="75" cy="75" r="64" fill="none" stroke="#38BDF8" strokeWidth="4" strokeDasharray="34 18" opacity="0.85" />
              </svg>
              <svg width="150" height="150" viewBox="0 0 150 150" style={{ position: 'absolute', transform: `rotate(${-spin * 1.4}deg)` }}>
                <circle cx="75" cy="75" r="48" fill="none" stroke="#F8FAFC" strokeWidth="2.5" strokeDasharray="16 14" opacity="0.45" />
              </svg>
              <div style={{ transform: `scale(${lockScale})` }}>
                <ShieldAlert size={48} color="#38BDF8" strokeWidth={2.2} />
              </div>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // 00:54.5 - 01:00.2 (frames 1635 - 1806): "binibigyan niya lagi ako ng STRENGTH" -> Recharging Strength Battery Animation
  if (frame >= 1635 && frame <= 1808) {
    const b = getBeatTransform(frame, fps, 1635, 1806);
    const charge = Math.round(interpolate(b.local, [4, 70], [14, 100], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));

    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <div style={{ ...wrapper, opacity: b.opacity, transform: b.transform }}>
          <div style={{ ...CARD_SHELL, height: 240, borderColor: 'rgba(52, 211, 153, 0.45)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: 'rgba(52, 211, 153, 0.16)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <BatteryCharging size={26} color="#34D399" />
                </div>
                <div>
                  <div style={{ color: '#34D399', fontSize: 18, fontWeight: 800, letterSpacing: '0.1em' }}>
                    GRACE &amp; RENEWAL
                  </div>
                  <div style={{ color: '#F8FAFC', fontSize: 30, fontWeight: 800 }}>
                    Strength When You Feel Weak
                  </div>
                </div>
              </div>
              <div style={{ color: '#34D399', fontSize: 40, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                {charge}%
              </div>
            </div>

            <div
              style={{
                width: '100%',
                height: 36,
                borderRadius: 14,
                backgroundColor: 'rgba(255,255,255,0.08)',
                padding: 5,
                border: '1.5px solid rgba(52, 211, 153, 0.35)',
              }}
            >
              <div
                style={{
                  width: `${charge}%`,
                  height: '100%',
                  borderRadius: 10,
                  background: 'linear-gradient(90deg, #10B981 0%, #34D399 100%)',
                  boxShadow: '0 0 24px rgba(52, 211, 153, 0.65)',
                }}
              />
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  return null;
};
