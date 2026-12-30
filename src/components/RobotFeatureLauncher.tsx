import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LifewiseRobot } from './LifewiseRobot';

export interface RobotLaunchTarget {
  id: string;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  accentHex: string;
}

interface RobotFeatureLauncherProps {
  launch: RobotLaunchTarget | null;
}

/**
 * Playful Robot Feature-Opening Interaction Overlay.
 * When a user clicks any feature card/button, the cute 3D robot briefly flies to
 * that button, performs a gentle push/touch impulse with a glowing cyan ripple,
 * and opens the selected workspace smoothly. Always `pointer-events-none`.
 */
export const RobotFeatureLauncher: React.FC<RobotFeatureLauncherProps> = ({ launch }) => {
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
      <AnimatePresence>
        {launch && (
          <motion.div
            key={launch.id}
            initial={{ x: launch.startX - 42, y: launch.startY - 42, scale: 0.72, opacity: 0.9 }}
            animate={{
              x: [launch.startX - 42, launch.targetX - 42, launch.targetX - 36, launch.targetX - 42],
              y: [launch.startY - 42, launch.targetY - 42, launch.targetY - 34, launch.targetY - 42],
              scale: [0.72, 1.05, 0.94, 0.85],
              rotate: [0, -8, 10, 0],
              opacity: [0.95, 1, 1, 0],
            }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-0 left-0 w-[84px] h-[84px] flex items-center justify-center will-change-transform"
          >
            {/* Cyan touch ripple pulse right as the robot nudges the button */}
            <motion.span
              initial={{ scale: 0.3, opacity: 0 }}
              animate={{ scale: [0.3, 1.65, 2], opacity: [0, 0.85, 0] }}
              transition={{ duration: 0.4, delay: 0.14, ease: 'easeOut' }}
              className="absolute inset-0 rounded-full border-2"
              style={{ borderColor: launch.accentHex, boxShadow: `0 0 24px ${launch.accentHex}` }}
            />
            <LifewiseRobot mood="jumping" size={84} accentColor={launch.accentHex} showThrusters />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
