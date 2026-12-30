import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { HubId } from '../types';

interface HubTransitionOverlayProps {
  activeHub: HubId;
  reducedMotion?: boolean;
}

/**
 * Ultra-lightweight, GPU-composited hub-specific cinematic transition layer.
 * Runs strictly ONCE per hub switch (~520ms) and is `pointer-events-none` so
 * rapid clicking and navigation remain 100% responsive with zero white/black flashes.
 *
 * - SCAN & SAFETY: Emerald-cyan holographic scan line + clean horizontal sweep
 * - HOME & LIFE: Soft warm amber-gold radial light expansion + rising gentle glow
 * - TODAY & LEARN: Coral-orange diagonal information-stream light trails
 * - PLAN & SAVE: Violet-indigo glass-panel reflection + crisp prism edge sweep
 */
export const HubTransitionOverlay: React.FC<HubTransitionOverlayProps> = ({
  activeHub,
  reducedMotion = false,
}) => {
  const prevHubRef = useRef<HubId>(activeHub);
  const [burstKey, setBurstKey] = useState<string | null>(null);

  useEffect(() => {
    if (prevHubRef.current === activeHub || reducedMotion) {
      prevHubRef.current = activeHub;
      return;
    }
    prevHubRef.current = activeHub;
    const key = `${activeHub}-${Date.now()}`;
    setBurstKey(key);
    const t = window.setTimeout(() => setBurstKey(null), 620);
    return () => window.clearTimeout(t);
  }, [activeHub, reducedMotion]);

  if (reducedMotion) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden" aria-hidden="true">
      <AnimatePresence>
        {burstKey && activeHub === 'scan' && (
          <motion.div
            key={burstKey}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.56, ease: 'easeOut' }}
            className="absolute inset-0"
          >
            {/* Emerald-cyan holographic scan line */}
            <motion.div
              initial={{ y: '-8vh', opacity: 0 }}
              animate={{ y: '108vh', opacity: [0, 0.95, 0.85, 0] }}
              transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
              className="w-full h-[3px]"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, #34d399 25%, #e6fffa 50%, #22d3ee 75%, transparent 100%)',
                boxShadow: '0 0 28px 6px rgba(52, 211, 153, 0.55)',
              }}
            />
            <div
              className="absolute inset-0 opacity-20"
              style={{
                background:
                  'radial-gradient(ellipse 70% 45% at 50% 40%, rgba(52,211,153,0.4) 0%, transparent 72%)',
              }}
            />
          </motion.div>
        )}

        {burstKey && activeHub === 'home' && (
          <motion.div
            key={burstKey}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.95, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.58, ease: 'easeOut' }}
            className="absolute inset-0 flex items-center justify-center"
          >
            {/* Warm amber-gold radial bloom expansion */}
            <motion.div
              initial={{ scale: 0.25, opacity: 0.7 }}
              animate={{ scale: 1.75, opacity: 0 }}
              transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
              className="w-[70vw] h-[70vw] max-w-[900px] max-h-[900px] rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(251,191,36,0.34) 0%, rgba(245,158,11,0.12) 40%, transparent 70%)',
              }}
            />
          </motion.div>
        )}

        {burstKey && activeHub === 'today' && (
          <motion.div
            key={burstKey}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.54, ease: 'easeOut' }}
            className="absolute inset-0"
          >
            {/* Diagonal coral-orange information stream trails */}
            {[0, 1, 2].map((idx) => (
              <motion.div
                key={idx}
                initial={{ x: '-120%', opacity: 0 }}
                animate={{ x: '130%', opacity: [0, 0.8, 0] }}
                transition={{
                  duration: 0.48,
                  delay: idx * 0.055,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="absolute left-0 right-0 h-[2px] -rotate-6"
                style={{
                  top: `${26 + idx * 22}%`,
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(251,146,60,0.9) 50%, rgba(254,215,170,0.95) 68%, transparent 100%)',
                  boxShadow: '0 0 18px 2px rgba(251,146,60,0.45)',
                }}
              />
            ))}
          </motion.div>
        )}

        {burstKey && activeHub === 'plan' && (
          <motion.div
            key={burstKey}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.56, ease: 'easeOut' }}
            className="absolute inset-0 overflow-hidden"
          >
            {/* Architectural glass-panel light reflection sweep */}
            <motion.div
              initial={{ x: '-65%', skewX: -18, opacity: 0 }}
              animate={{ x: '145%', skewX: -18, opacity: [0, 0.65, 0] }}
              transition={{ duration: 0.54, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-y-0 w-[34vw] max-w-[440px]"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(192,132,252,0.22) 38%, rgba(255,255,255,0.24) 50%, rgba(99,102,241,0.18) 64%, transparent 100%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
