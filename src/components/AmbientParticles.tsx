import React, { useMemo } from 'react';
import { motion } from 'framer-motion';

interface AmbientParticlesProps {
  color?: string;
  count?: number;
}

export const AmbientParticles: React.FC<AmbientParticlesProps> = ({
  color = '#22d3ee',
  count = 18,
}) => {
  const particles = useMemo(() => {
    return Array.from({ length: count }, (_, i) => {
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((i * 5113 + 17321) % 233280) / 233280;
      const r3 = ((i * 3571 + 9187) % 233280) / 233280;
      return {
        id: i,
        left: `${6 + r1 * 88}%`,
        top: `${8 + r2 * 84}%`,
        size: 2.5 + r3 * 5,
        duration: 5 + r1 * 6,
        delay: r2 * 3,
        isBubble: i % 5 === 0,
      };
    });
  }, [count]);

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
      {particles.map((p) => (
        <motion.span
          key={p.id}
          className="absolute rounded-full"
          style={{
            left: p.left,
            top: p.top,
            width: p.isBubble ? p.size * 2.4 : p.size,
            height: p.isBubble ? p.size * 2.4 : p.size,
            background: p.isBubble ? 'transparent' : color,
            border: p.isBubble ? `1px solid ${color}` : undefined,
            boxShadow: p.isBubble ? `inset 0 0 8px ${color}40` : `0 0 12px ${color}`,
            opacity: p.isBubble ? 0.25 : 0.45,
          }}
          animate={{
            y: [0, -24, 0],
            x: [0, p.id % 2 === 0 ? 10 : -10, 0],
            opacity: p.isBubble ? [0.12, 0.34, 0.12] : [0.2, 0.65, 0.2],
          }}
          transition={{
            duration: p.duration,
            repeat: Infinity,
            delay: p.delay,
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  );
};
