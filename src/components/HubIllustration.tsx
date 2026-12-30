import React, { useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import type { HubId, RobotMood } from '../types';
import { LifewiseRobot } from './LifewiseRobot';

interface HubIllustrationProps {
  hubId: HubId;
  robotMood: RobotMood;
  watermark: string;
}

const HUB_MEDIA: Record<
  HubId,
  {
    src: string;
    alt: string;
    accent: string;
    lightTint: string;
  }
> = {
  scan: {
    src: '/assets/hub-scan-3d.jpg',
    alt: 'Scan & Safety 3D holographic shield, document scanner, and multilingual tiles',
    accent: '#34d399',
    lightTint: 'rgba(52, 211, 153, 0.22)',
  },
  home: {
    src: '/assets/hub-home-3d.jpg',
    alt: 'Home & Life 3D glass platform with soup bowl, potted plant, gold rupee coin, and crystal lotus',
    accent: '#fbbf24',
    lightTint: 'rgba(251, 191, 36, 0.22)',
  },
  today: {
    src: '/assets/hub-today-3d.jpg',
    alt: 'Today & Learn 3D globe, weather cloud and sun, newspaper, paper airplane, and lit lightbulb book',
    accent: '#fb923c',
    lightTint: 'rgba(251, 146, 60, 0.24)',
  },
  plan: {
    src: '/assets/hub-plan-3d.jpg',
    alt: 'Plan & Save 3D glass checklist tablet, amethyst cloud vault folder, and floating crystal prism',
    accent: '#c084fc',
    lightTint: 'rgba(192, 132, 252, 0.24)',
  },
};

export const HubIllustration: React.FC<HubIllustrationProps> = ({
  hubId,
  robotMood,
  watermark,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const media = HUB_MEDIA[hubId];

  // Interactive mouse-driven 3D perspective tilt with smooth spring damping
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-8, 8]), { stiffness: 120, damping: 20 });
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [7, -7]), { stiffness: 120, damping: 20 });
  const robotShiftX = useSpring(useTransform(mx, [-0.5, 0.5], [-14, 16]), { stiffness: 110, damping: 18 });
  const robotShiftY = useSpring(useTransform(my, [-0.5, 0.5], [-12, 12]), { stiffness: 110, damping: 18 });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only tilt on real mouse movement — ignore touch drags so mobile vertical scrolling stays silky smooth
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
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 0.08, y: 0 }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute top-[1%] inset-x-0 text-center font-[family-name:var(--font-display)] font-extrabold tracking-[0.09em] text-white leading-none"
        style={{ fontSize: 'clamp(4.2rem, 10.5vw, 8.6rem)' }}
        aria-hidden="true"
      >
        {watermark}
      </motion.div>

      {/* Soft volumetric back-halo lighting behind the 3D render */}
      <div
        className="pointer-events-none absolute inset-[12%] rounded-full blur-3xl animate-lw-light-drift"
        style={{
          background: `radial-gradient(circle at 50% 48%, ${media.lightTint} 0%, transparent 68%)`,
        }}
        aria-hidden="true"
      />

      {/* Interactive 3D Tilted Diorama Stage */}
      <motion.div
        key={`stage-${hubId}`}
        initial={{ opacity: 0, scale: 0.92, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        style={{ rotateX, rotateY }}
        className="relative w-full h-full flex items-center justify-center lw-preserve-3d"
      >
        {/* Studio Cinema 4D/Octane 3D Diorama with seamless radial edge feathering */}
        <motion.div
          animate={{ y: [0, -7, 0] }}
          transition={{ duration: 6.4, repeat: Infinity, ease: 'easeInOut' }}
          className="relative w-[104%] max-w-[610px] aspect-[4/3] -ml-4 sm:-ml-6"
        >
          <img
            src={media.src}
            alt={media.alt}
            draggable={false}
            className="w-full h-full object-contain lw-diorama-mask"
            style={{
              filter: 'contrast(1.06) saturate(1.08)',
            }}
          />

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
          className="pointer-events-none absolute bottom-[6%] left-1/2 -translate-x-1/2 w-[58%] h-[10%] rounded-full blur-2xl opacity-45"
          style={{ background: media.accent }}
          aria-hidden="true"
        />

        {/* Consistent Photorealistic 3D Robot Mascot floating on forward Z-depth layer */}
        <motion.div
          key={`robot-${hubId}`}
          initial={{ opacity: 0, scale: 0.78, x: 40, y: 26 }}
          animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
          transition={{ type: 'spring', stiffness: 145, damping: 16, delay: 0.08 }}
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
