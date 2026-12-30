import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import type { HubId, RobotMood } from '../types';
import { LifewiseRobot } from './LifewiseRobot';

interface HubIllustrationProps {
  hubId: HubId;
  robotMood: RobotMood;
  watermark: string;
}

const HUB_IDS: HubId[] = ['scan', 'home', 'today', 'plan'];

const HUB_MEDIA: Record<
  HubId,
  {
    src: string;
    alt: string;
    accent: string;
    lightTint: string;
    fallbackGradient: string;
  }
> = {
  scan: {
    src: '/assets/hub-scan-3d.jpg',
    alt: 'Scan & Safety 3D holographic shield, document scanner, and multilingual tiles',
    accent: '#34d399',
    lightTint: 'rgba(52, 211, 153, 0.22)',
    fallbackGradient: 'radial-gradient(circle at 50% 45%, rgba(52,211,153,0.38), rgba(6,28,27,0.92) 72%)',
  },
  home: {
    src: '/assets/hub-home-3d.jpg',
    alt: 'Home & Life 3D glass platform with soup bowl, potted plant, gold rupee coin, and crystal lotus',
    accent: '#fbbf24',
    lightTint: 'rgba(251, 191, 36, 0.22)',
    fallbackGradient: 'radial-gradient(circle at 50% 45%, rgba(251,191,36,0.36), rgba(50,29,4,0.92) 72%)',
  },
  today: {
    src: '/assets/hub-today-3d.jpg',
    alt: 'Today & Learn 3D globe, weather cloud and sun, newspaper, paper airplane, and lit lightbulb book',
    accent: '#fb923c',
    lightTint: 'rgba(251, 146, 60, 0.24)',
    fallbackGradient: 'radial-gradient(circle at 50% 45%, rgba(251,146,60,0.36), rgba(65,22,4,0.92) 72%)',
  },
  plan: {
    src: '/assets/hub-plan-3d.jpg',
    alt: 'Plan & Save 3D glass checklist tablet, amethyst cloud vault folder, and floating crystal prism',
    accent: '#c084fc',
    lightTint: 'rgba(192, 132, 252, 0.24)',
    fallbackGradient: 'radial-gradient(circle at 50% 45%, rgba(192,132,252,0.38), rgba(26,15,51,0.92) 72%)',
  },
};

const ROBOT_ASSETS = ['/assets/robot-wave.png', '/assets/robot-jump.png'];
let preloadedOnce = false;

export const HubIllustration: React.FC<HubIllustrationProps> = ({
  hubId,
  robotMood,
  watermark,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const media = HUB_MEDIA[hubId];
  const [failedImages, setFailedImages] = useState<Partial<Record<HubId, boolean>>>({});

  // Preload & decode all 4 hub 3D dioramas + both robot PNGs once so transitions never blank or flash
  useEffect(() => {
    if (preloadedOnce || typeof Image === 'undefined') return;
    preloadedOnce = true;
    const urls = [...HUB_IDS.map((id) => HUB_MEDIA[id].src), ...ROBOT_ASSETS];
    urls.forEach((url) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    });
  }, []);

  // Interactive mouse-driven 3D perspective tilt (strictly desktop mouse only — zero mobile scroll jitter)
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-8, 8]), { stiffness: 120, damping: 20 });
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [7, -7]), { stiffness: 120, damping: 20 });
  const robotShiftX = useSpring(useTransform(mx, [-0.5, 0.5], [-14, 16]), { stiffness: 110, damping: 18 });
  const robotShiftY = useSpring(useTransform(my, [-0.5, 0.5], [-12, 12]), { stiffness: 110, damping: 18 });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handlePointerLeave = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative w-full max-w-[600px] aspect-[1.12/1] mx-auto flex items-center justify-center select-none"
      style={{ perspective: 1100 }}
    >
      {/* Massive architectural background watermark behind the 3D scene */}
      <motion.div
        key={`wm-${hubId}`}
        initial={{ opacity: 0.03, y: 10 }}
        animate={{ opacity: 0.08, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute top-[1%] inset-x-0 text-center font-[family-name:var(--font-display)] font-extrabold tracking-[0.09em] text-white leading-none"
        style={{ fontSize: 'clamp(4.2rem, 10.5vw, 8.6rem)' }}
        aria-hidden="true"
      >
        {watermark}
      </motion.div>

      {/* Soft volumetric back-halo lighting behind the 3D render */}
      <div
        className="pointer-events-none absolute inset-[12%] rounded-full blur-2xl sm:blur-3xl animate-lw-light-drift"
        style={{
          background: `radial-gradient(circle at 50% 48%, ${media.lightTint} 0%, transparent 68%)`,
        }}
        aria-hidden="true"
      />

      {/* Interactive 3D Tilted Diorama Stage (kept mounted — never flashes or drops to empty!) */}
      <motion.div
        style={{ rotateX, rotateY }}
        className="relative w-full h-full flex items-center justify-center lw-preserve-3d"
      >
        {/* All 4 hub images remain persistently mounted & stacked via opacity so mobile transitions NEVER disappear */}
        <motion.div
          animate={{ y: [0, -7, 0] }}
          transition={{ duration: 6.4, repeat: Infinity, ease: 'easeInOut' }}
          className="relative w-[104%] max-w-[610px] aspect-[4/3] -ml-4 sm:-ml-6"
        >
          {HUB_IDS.map((id) => {
            const item = HUB_MEDIA[id];
            const isActive = id === hubId;
            const hasFailed = Boolean(failedImages[id]);

            return (
              <div
                key={id}
                aria-hidden={!isActive}
                className="absolute inset-0 transition-opacity duration-300 ease-out will-change-[opacity]"
                style={{
                  opacity: isActive ? 1 : 0,
                  pointerEvents: 'none',
                  transform: 'translateZ(0)',
                }}
              >
                {hasFailed ? (
                  <div
                    className="w-full h-full rounded-[2rem] lw-diorama-mask"
                    style={{ background: item.fallbackGradient }}
                    role={isActive ? 'img' : undefined}
                    aria-label={isActive ? item.alt : undefined}
                  />
                ) : (
                  <img
                    src={item.src}
                    alt={isActive ? item.alt : ''}
                    draggable={false}
                    loading="eager"
                    decoding="async"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [id]: true }))
                    }
                    className="w-full h-full object-contain lw-diorama-mask"
                    style={{
                      filter: 'contrast(1.06) saturate(1.08)',
                    }}
                  />
                )}
              </div>
            );
          })}

          {/* Subtle dynamic optical scan line sweep exclusively on Hub 01 */}
          {hubId === 'scan' && (
            <div
              className="pointer-events-none absolute left-[28%] right-[36%] top-[24%] bottom-[38%] overflow-hidden"
              aria-hidden="true"
            >
              <div
                className="w-full h-[2px] animate-lw-scan"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, #6ee7b7 35%, #ffffff 50%, #2dd4bf 65%, transparent 100%)',
                  boxShadow: '0 0 18px 2px rgba(45, 212, 191, 0.65)',
                }}
              />
            </div>
          )}
        </motion.div>

        {/* Subtle elliptical floor contact light reflection */}
        <div
          className="pointer-events-none absolute bottom-[6%] left-1/2 -translate-x-1/2 w-[58%] h-[10%] rounded-full blur-xl sm:blur-2xl opacity-45"
          style={{ background: media.accent }}
          aria-hidden="true"
        />

        {/* Consistent Photorealistic 3D Robot Mascot kept persistently mounted (never unmounts/flashes!) */}
        <motion.div
          style={{ x: robotShiftX, y: robotShiftY }}
          className="absolute right-[-2%] sm:right-[-1%] top-[6%] sm:top-[8%] z-20"
        >
          <LifewiseRobot
            mood={hubId === 'scan' ? 'scanning' : robotMood}
            size={186}
            accentColor={media.accent}
            showScannerBeam={hubId === 'scan'}
            interactiveRoaming
            className="!w-[132px] !h-[132px] sm:!w-[172px] sm:!h-[172px] lg:!w-[192px] lg:!h-[192px]"
          />
        </motion.div>
      </motion.div>
    </div>
  );
};
