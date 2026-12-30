import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { RobotMood } from '../types';

interface LifewiseRobotProps {
  mood?: RobotMood;
  size?: number;
  className?: string;
  accentColor?: string;
  showThrusters?: boolean;
  showScannerBeam?: boolean;
  /** Enables natural ~10s roaming drift, welcome bubble, and tap greeting */
  interactiveRoaming?: boolean;
}

const ROAM_OFFSETS = [
  { x: 0, y: 0, rotate: 0 },
  { x: -24, y: -12, rotate: -3.5 },
  { x: 18, y: 14, rotate: 3 },
  { x: -12, y: 20, rotate: -2 },
  { x: 22, y: -14, rotate: 4 },
];

const OCCASIONAL_GREETINGS = [
  'Hi there!',
  'Need any help?',
  'Welcome back!',
  "Let's explore LIFEWISE AI!",
];

// Session flag so "Hi! Welcome to LIFEWISE AI!" fires automatically on first arrival
let welcomeShownThisLoad = false;

/**
 * Upgraded LIFEWISE AI Robot Mascot.
 * Preserves the exact studio-rendered white/silver 3D robot identity (`robot-wave.png` / `robot-jump.png`)
 * while adding:
 * - Natural randomized single & double eye blinking directly over the cyan visor eyes
 * - Subtle eye-gaze shimmer & natural floating/head-sway/wave-tilt timing
 * - Gentle spontaneous roaming every ~10s within safe non-obstructing hero bounds
 * - Automatic welcome greeting + occasional roaming/click speech bubbles
 * - Pauses unnecessary animation when tab is hidden or reduced-motion is enabled
 *
 * NOTE: Because the project uses rendered 3D PNG cutouts (no rigged .glb skeletal mesh),
 * elbow/wrist/finger articulation uses smooth whole-body/shoulder sway rather than skeletal rigging.
 */
export const LifewiseRobot: React.FC<LifewiseRobotProps> = ({
  mood = 'waving',
  size = 180,
  className = '',
  accentColor = '#38bdf8',
  showThrusters = true,
  showScannerBeam = false,
  interactiveRoaming = false,
}) => {
  const isJumping = mood === 'jumping';
  const isCelebrating = mood === 'celebrating';
  const isThinking = mood === 'thinking';
  const isScanning = mood === 'scanning' || showScannerBeam;

  const src = isJumping || isCelebrating ? '/assets/robot-jump.png' : '/assets/robot-wave.png';

  const [isBlinking, setIsBlinking] = useState(false);
  const [roamPos, setRoamPos] = useState({ x: 0, y: 0, rotate: 0 });
  const [greeting, setGreeting] = useState<string | null>(null);
  const [isWavingClick, setIsWavingClick] = useState(false);
  const [tabVisible, setTabVisible] = useState(
    () => (typeof document === 'undefined' ? true : !document.hidden)
  );
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );

  const greetTimerRef = useRef<number | null>(null);
  const roamIndexRef = useRef(0);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);
  const draggedRef = useRef(false);

  // Track tab visibility to save CPU/GPU when hidden
  useEffect(() => {
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Track system reduced-motion setting
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const onChange = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const showGreeting = useCallback((text: string, durationMs = 3600) => {
    setGreeting(text);
    if (greetTimerRef.current !== null) window.clearTimeout(greetTimerRef.current);
    greetTimerRef.current = window.setTimeout(() => {
      setGreeting(null);
      greetTimerRef.current = null;
    }, durationMs);
  }, []);

  // 1) Automatic welcome greeting when visitor arrives on homepage
  useEffect(() => {
    if (!interactiveRoaming) return;
    if (!welcomeShownThisLoad) {
      welcomeShownThisLoad = true;
      const t = window.setTimeout(() => {
        showGreeting('Hi! Welcome to LIFEWISE AI!', 4800);
      }, 650);
      return () => window.clearTimeout(t);
    }
  }, [interactiveRoaming, showGreeting]);

  // 2) Natural randomized eye blinking (with occasional double blink!)
  useEffect(() => {
    if (!tabVisible || reducedMotion || isJumping || isCelebrating) {
      setIsBlinking(false);
      return;
    }

    let cancelled = false;
    let t1: number | null = null;
    let t2: number | null = null;
    let t3: number | null = null;

    const scheduleNextBlink = () => {
      const waitMs = 2600 + Math.random() * 3800; // natural varied 2.6s–6.4s interval
      t1 = window.setTimeout(() => {
        if (cancelled) return;
        setIsBlinking(true);
        t2 = window.setTimeout(() => {
          if (cancelled) return;
          setIsBlinking(false);
          // ~24% chance of a natural double blink
          if (Math.random() < 0.24) {
            t3 = window.setTimeout(() => {
              if (cancelled) return;
              setIsBlinking(true);
              window.setTimeout(() => {
                if (!cancelled) {
                  setIsBlinking(false);
                  scheduleNextBlink();
                }
              }, 125);
            }, 145);
          } else {
            scheduleNextBlink();
          }
        }, 135);
      }, waitMs);
    };

    scheduleNextBlink();
    return () => {
      cancelled = true;
      if (t1 !== null) window.clearTimeout(t1);
      if (t2 !== null) window.clearTimeout(t2);
      if (t3 !== null) window.clearTimeout(t3);
    };
  }, [tabVisible, reducedMotion, isJumping, isCelebrating]);

  // 3) Spontaneous gentle roaming every ~10 seconds (safe hero zone, never blocks nav/forms)
  useEffect(() => {
    if (!interactiveRoaming || !tabVisible || reducedMotion) return;
    let cancelled = false;

    const interval = window.setInterval(() => {
      if (cancelled) return;
      let nextIdx = Math.floor(Math.random() * ROAM_OFFSETS.length);
      if (nextIdx === roamIndexRef.current) {
        nextIdx = (nextIdx + 1) % ROAM_OFFSETS.length;
      }
      roamIndexRef.current = nextIdx;
      setRoamPos(ROAM_OFFSETS[nextIdx]);

      // Show occasional friendly greeting (~38% of roams, never every time!)
      if (Math.random() < 0.38) {
        const msg =
          OCCASIONAL_GREETINGS[Math.floor(Math.random() * OCCASIONAL_GREETINGS.length)];
        showGreeting(msg, 3200);
      }
    }, 10000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [interactiveRoaming, tabVisible, reducedMotion, showGreeting]);

  useEffect(() => {
    return () => {
      if (greetTimerRef.current !== null) window.clearTimeout(greetTimerRef.current);
    };
  }, []);

  // 4) Interactive click/tap response (ignored when user is swiping across the robot on mobile!)
  const handlePointerDown = (e: React.PointerEvent) => {
    if (!interactiveRoaming) return;
    pressStartRef.current = { x: e.clientX, y: e.clientY };
    draggedRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!interactiveRoaming || !pressStartRef.current) return;
    if (
      Math.abs(e.clientX - pressStartRef.current.x) > 10 ||
      Math.abs(e.clientY - pressStartRef.current.y) > 10
    ) {
      draggedRef.current = true;
    }
  };

  const handleInteract = () => {
    if (!interactiveRoaming) return;
    if (draggedRef.current) {
      draggedRef.current = false;
      pressStartRef.current = null;
      return;
    }
    pressStartRef.current = null;
    setIsWavingClick(true);
    setRoamPos({ x: 0, y: -10, rotate: -6 });
    const msg =
      OCCASIONAL_GREETINGS[Math.floor(Math.random() * OCCASIONAL_GREETINGS.length)];
    showGreeting(msg, 3400);
    window.setTimeout(() => {
      setIsWavingClick(false);
      setRoamPos({ x: 0, y: 0, rotate: 0 });
    }, 950);
  };

  const pauseAnim = !tabVisible || reducedMotion;

  return (
    <motion.div
      className={`relative inline-flex items-center justify-center select-none ${
        interactiveRoaming ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
      } ${className}`}
      style={{ width: size, height: size }}
      onPointerDown={interactiveRoaming ? handlePointerDown : undefined}
      onPointerMove={interactiveRoaming ? handlePointerMove : undefined}
      onClick={interactiveRoaming ? handleInteract : undefined}
      role={interactiveRoaming ? 'button' : undefined}
      aria-label={interactiveRoaming ? 'LIFEWISE AI robot companion — click for a greeting' : undefined}
      tabIndex={interactiveRoaming ? 0 : undefined}
      onKeyDown={
        interactiveRoaming
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleInteract();
              }
            }
          : undefined
      }
      animate={
        pauseAnim
          ? { x: 0, y: 0, rotate: 0, scale: 1 }
          : isWavingClick
          ? { x: 0, y: -14, rotate: [0, -8, 8, -4, 0], scale: 1.07 }
          : isCelebrating
          ? { y: [0, -18, 0, -10, 0], rotate: [0, -5, 5, -3, 0], scale: [1, 1.05, 1] }
          : isJumping
          ? { y: [0, -8, 0], rotate: [-4, 4, -4] }
          : {
              x: interactiveRoaming ? roamPos.x : 0,
              y: interactiveRoaming ? roamPos.y : 0,
              rotate: interactiveRoaming ? roamPos.rotate : 0,
            }
      }
      transition={
        isWavingClick
          ? { duration: 0.9, ease: 'easeInOut' }
          : { type: 'spring', stiffness: 46, damping: 14, mass: 1.2 }
      }
    >
      {/* Friendly Occasional Speech Bubble */}
      <AnimatePresence>
        {interactiveRoaming && greeting && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.92 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-none absolute -top-9 sm:-top-11 left-1/2 -translate-x-1/2 z-30 whitespace-nowrap rounded-2xl bg-[#071822]/90 border border-cyan-300/45 px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-cyan-50 shadow-[0_10px_28px_rgba(0,0,0,0.45),0_0_16px_rgba(56,189,248,0.22)] backdrop-blur-md"
          >
            {greeting}
            <span
              aria-hidden="true"
              className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#071822] border-r border-b border-cyan-300/45"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Natural continuous float / breathing wrapper */}
      <motion.div
        className="relative w-full h-full flex items-center justify-center"
        animate={
          pauseAnim
            ? undefined
            : isThinking
            ? { y: [0, -6, 0], rotate: [-2.5, 2.5, -2.5] }
            : {
                y: [0, -10, 0],
                rotate: [0, 2.2, 0, -2.2, 0],
                scale: [1, 1.014, 1],
              }
        }
        transition={{
          duration: isThinking ? 3 : 4.6,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        {/* Soft ambient volumetric rim light halo */}
        <div
          className="pointer-events-none absolute inset-[10%] rounded-full blur-3xl opacity-35"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${accentColor} 0%, rgba(56,189,248,0.22) 45%, transparent 72%)`,
          }}
          aria-hidden="true"
        />

        {/* Subtle optical scanner light cone in Scan & Safety */}
        {isScanning && (
          <motion.div
            className="pointer-events-none absolute right-[80%] top-[44%] w-[95%] h-[52%] origin-right -z-10"
            style={{
              background: `linear-gradient(270deg, ${accentColor}44 0%, ${accentColor}12 55%, transparent 100%)`,
              clipPath: 'polygon(100% 42%, 0% 0%, 0% 100%, 100% 58%)',
              filter: 'blur(4px)',
            }}
            animate={pauseAnim ? undefined : { opacity: [0.22, 0.55, 0.22] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            aria-hidden="true"
          />
        )}

        {/* Cyan thruster reflection glow */}
        {showThrusters && (
          <motion.div
            className="pointer-events-none absolute bottom-[-4%] left-1/2 -translate-x-1/2 w-[52%] h-[22%] rounded-full blur-xl"
            style={{
              background: 'radial-gradient(ellipse, rgba(56,232,255,0.48) 0%, transparent 70%)',
            }}
            animate={pauseAnim ? undefined : { opacity: [0.45, 0.85, 0.45], scaleX: [0.88, 1.12, 0.88] }}
            transition={{ duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}
            aria-hidden="true"
          />
        )}

        {/* Original Studio-Rendered 3D Robot Mascot */}
        <img
          src={src}
          alt="LIFEWISE AI 3D robot mascot"
          draggable={false}
          className="relative z-10 w-full h-full object-contain"
          style={{
            filter:
              'drop-shadow(0 20px 30px rgba(0, 0, 0, 0.48)) drop-shadow(0 0 18px rgba(56, 224, 255, 0.16))',
          }}
        />

        {/* Natural OLED Eye-Blink Eyelid Overlays (precisely aligned over cyan visor eyes of robot-wave.png) */}
        {!isJumping && !isCelebrating && (
          <div className="pointer-events-none absolute inset-0 z-20" aria-hidden="true">
            <motion.span
              className="absolute rounded-full"
              style={{
                left: '37.8%',
                top: '29.2%',
                width: '10.6%',
                height: '6.8%',
                rotate: '-8deg',
                background: 'linear-gradient(180deg, #070e16 0%, #0d1a26 100%)',
                boxShadow: 'inset 0 -1px 2px rgba(0,0,0,0.65)',
                transformOrigin: 'center center',
              }}
              animate={{ scaleY: isBlinking ? 1.15 : 0 }}
              transition={{ duration: 0.085, ease: 'easeInOut' }}
            />
            <motion.span
              className="absolute rounded-full"
              style={{
                left: '50.4%',
                top: '29.9%',
                width: '10.6%',
                height: '6.8%',
                rotate: '7deg',
                background: 'linear-gradient(180deg, #070e16 0%, #0d1a26 100%)',
                boxShadow: 'inset 0 -1px 2px rgba(0,0,0,0.65)',
                transformOrigin: 'center center',
              }}
              animate={{ scaleY: isBlinking ? 1.15 : 0 }}
              transition={{ duration: 0.085, ease: 'easeInOut' }}
            />
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
