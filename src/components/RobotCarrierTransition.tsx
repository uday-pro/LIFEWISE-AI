import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { HUB_MAP, TOOLS } from '../data/hubs';
import type { HubId } from '../types';
import { LifewiseRobot } from './LifewiseRobot';
import { ToolIcon } from './ToolIcon';

const HUB_BOARD_ART: Record<HubId, string> = {
  scan: '/assets/hub-scan-3d.jpg',
  home: '/assets/hub-home-3d.jpg',
  today: '/assets/hub-today-3d.jpg',
  plan: '/assets/hub-plan-3d.jpg',
};

export type CarrierPhase = 'idle' | 'approach' | 'lift' | 'exit' | 'enter' | 'place';

interface RobotCarrierTransitionProps {
  phase: CarrierPhase;
  fromHub: HubId;
  toHub: HubId;
  /** +1 = pushing old panel left, bringing new from right; -1 = opposite */
  direction: 1 | -1;
  titleFor: (hubId: HubId) => string;
  taglineFor: (hubId: HubId) => string;
  descFor?: (hubId: HubId) => string;
  toolLabelFor?: (shortKey: string) => string;
}

/**
 * Full Main-Workspace Robot-Pushing 3D Hub Transition.
 *
 * CRITICAL FIX: Rendered via `createPortal(..., document.body)` anchored directly
 * to the main workspace viewport (`top-16 sm:top-[72px] inset-x-0 bottom-0`).
 * Previously, a CSS `perspective` parent trapped `position: fixed` and centered the
 * animation at half of the ENTIRE scrolled document height (near the bottom section!).
 *
 * Now the robot physically pushes the LARGE COMPLETE MAIN HUB WORKSPACE PANEL
 * sideways across the exact hero viewport — with 3D perspective, elevation, shadow,
 * specular glass reflections, and kinetic cyan push waves.
 */
export const RobotCarrierTransition: React.FC<RobotCarrierTransitionProps> = ({
  phase,
  fromHub,
  toHub,
  direction,
  titleFor,
  taglineFor,
  descFor,
  toolLabelFor,
}) => {
  const [mounted, setMounted] = useState(phase !== 'idle');

  useEffect(() => {
    setMounted(phase !== 'idle');
  }, [phase]);

  if (!mounted || phase === 'idle' || typeof document === 'undefined') return null;

  const isOutgoing = phase === 'approach' || phase === 'lift' || phase === 'exit';
  const boardHubId = isOutgoing ? fromHub : toHub;
  const boardHub = HUB_MAP[boardHubId];
  const boardArt = HUB_BOARD_ART[boardHubId];
  const isPushing = phase === 'lift' || phase === 'exit' || phase === 'enter';

  // Forward (+1): robot braces on RIGHT edge and pushes panel LEFT (-108vw)
  // Reverse (-1): robot braces on LEFT edge and pushes panel RIGHT (+108vw)
  const pushEdgeOnRight = isOutgoing ? direction === 1 : direction === -1;
  const exitX = direction === 1 ? '-114vw' : '114vw';
  const enterStartX = direction === 1 ? '114vw' : '-114vw';

  let groupX: string | number = 0;
  let groupY = 0;
  let groupTilt = 0;
  let boardRotateY = 0;
  let boardRotateX = 0;
  let boardScale = 0.96;
  let robotLean = 0;
  let transitionCfg: { duration: number; ease: [number, number, number, number] } = {
    duration: 0.24,
    ease: [0.22, 1, 0.36, 1],
  };

  if (phase === 'approach') {
    groupX = 0;
    groupY = 0;
    boardScale = 0.98;
    boardRotateX = 1.5;
    robotLean = pushEdgeOnRight ? -4 : 4;
    transitionCfg = { duration: 0.2, ease: [0.22, 1, 0.36, 1] };
  } else if (phase === 'lift') {
    groupX = 0;
    groupY = -14;
    boardScale = 0.93;
    boardRotateX = 5;
    boardRotateY = direction * -6;
    robotLean = pushEdgeOnRight ? -11 : 11;
    transitionCfg = { duration: 0.2, ease: [0.22, 1, 0.36, 1] };
  } else if (phase === 'exit') {
    groupX = exitX;
    groupY = -12;
    groupTilt = direction * -2.8;
    boardScale = 0.86;
    boardRotateX = 4;
    boardRotateY = direction * -14;
    robotLean = pushEdgeOnRight ? -15 : 15;
    transitionCfg = { duration: 0.36, ease: [0.55, 0.06, 0.68, 0.19] };
  } else if (phase === 'enter') {
    groupX = 0;
    groupY = -14;
    groupTilt = direction * 1.8;
    boardScale = 0.92;
    boardRotateX = 4;
    boardRotateY = direction * 8;
    robotLean = pushEdgeOnRight ? -10 : 10;
    transitionCfg = { duration: 0.36, ease: [0.22, 1, 0.36, 1] };
  } else if (phase === 'place') {
    groupX = 0;
    groupY = 0;
    groupTilt = 0;
    boardScale = 1;
    boardRotateX = 0;
    boardRotateY = 0;
    robotLean = 0;
    transitionCfg = { duration: 0.28, ease: [0.22, 1, 0.36, 1] };
  }

  return createPortal(
    <div
      className="pointer-events-none fixed top-16 sm:top-[72px] inset-x-0 bottom-0 z-40 flex items-center justify-center px-3 sm:px-6 overflow-hidden"
      aria-hidden="true"
      style={{ perspective: 1500 }}
    >
      {/* Subtle atmospheric focus wash over main workspace only (below header nav) */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: phase === 'place' ? 0 : 0.48 }}
        transition={{ duration: 0.22 }}
        className="absolute inset-0 backdrop-blur-[5px]"
        style={{
          background: `radial-gradient(ellipse 75% 65% at 50% 48%, ${boardHub.accentSoft} 0%, rgba(4,10,18,0.68) 82%)`,
        }}
      />

      {/* Full-Scale Main Hub Workspace Panel + Pushing Robot */}
      <motion.div
        key={isOutgoing ? `push-out-${fromHub}` : `push-in-${toHub}`}
        initial={
          !isOutgoing && phase === 'enter'
            ? { x: enterStartX, y: -14, rotate: direction * 3, opacity: 0.96 }
            : { x: 0, y: 0, rotate: 0, opacity: 1 }
        }
        animate={{
          x: groupX,
          y: groupY,
          rotate: groupTilt,
          opacity: phase === 'place' ? 0 : 1,
        }}
        transition={transitionCfg}
        className="relative w-full max-w-[1180px] flex items-center justify-center will-change-transform"
      >
        {/* Robot on LEFT pushing edge */}
        {!pushEdgeOnRight && (
          <motion.div
            animate={{ x: isPushing ? 14 : -18, rotate: robotLean }}
            transition={{ duration: 0.2 }}
            className="relative z-30 -mr-9 sm:-mr-12 flex items-center shrink-0"
          >
            <LifewiseRobot
              mood={isPushing ? 'jumping' : 'waving'}
              size={156}
              accentColor={boardHub.accentHex}
              className="!w-[94px] !h-[94px] sm:!w-[152px] sm:!h-[152px]"
            />
            {isPushing && (
              <motion.span
                initial={{ opacity: 0, scaleY: 0.4 }}
                animate={{ opacity: [0.35, 0.95, 0.35], scaleY: [0.75, 1.15, 0.75] }}
                transition={{ duration: 0.35, repeat: Infinity }}
                className="w-3 h-28 sm:h-44 rounded-full blur-[2px]"
                style={{
                  background: `linear-gradient(180deg, transparent, #67e8f9, ${boardHub.accentHex}, transparent)`,
                  boxShadow: `0 0 28px 6px ${boardHub.accentHex}`,
                }}
              />
            )}
          </motion.div>
        )}

        {/* LARGE Complete Main Hub Workspace Panel */}
        <motion.div
          animate={{
            rotateX: boardRotateX,
            rotateY: boardRotateY,
            scale: boardScale,
          }}
          transition={transitionCfg}
          className="relative z-10 w-full max-w-[1040px] min-h-[290px] sm:min-h-[410px] rounded-[2rem] overflow-hidden backdrop-blur-2xl"
          style={{
            background: `linear-gradient(145deg, ${boardHub.accentSoft} 0%, rgba(10,16,28,0.92) 55%, rgba(6,10,18,0.96) 100%)`,
            border: `1.5px solid ${boardHub.accentHex}aa`,
            boxShadow: `0 48px 110px rgba(0,0,0,0.72), 0 0 70px ${boardHub.accentSoft}, inset 0 1px 0 rgba(255,255,255,0.4)`,
            transformStyle: 'preserve-3d',
          }}
        >
          {/* Specular diagonal reflection */}
          <motion.div
            animate={{ x: ['-110%', '140%'] }}
            transition={{ duration: 0.7, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-y-0 w-1/3 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/18 to-transparent z-20"
          />

          <div className="p-5 sm:p-9 grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-7 items-center h-full">
            {/* Mini Main Left Column */}
            <div className="md:col-span-5 space-y-2.5 sm:space-y-3.5">
              <p
                className="text-[11px] font-extrabold tracking-[0.18em] uppercase"
                style={{ color: boardHub.accentHex }}
              >
                {boardHub.numberLabel} · {isOutgoing ? 'MOVING OUT' : 'ARRIVING NOW'}
              </p>
              <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-5xl font-extrabold text-white leading-tight">
                {titleFor(boardHubId)}
              </h2>
              <p
                className="text-xs sm:text-sm font-bold tracking-[0.12em] uppercase"
                style={{ color: boardHub.accentHex }}
              >
                {taglineFor(boardHubId)}
              </p>
              {descFor && (
                <p className="hidden sm:block text-sm text-white/70 leading-relaxed line-clamp-3">
                  {descFor(boardHubId)}
                </p>
              )}
            </div>

            {/* Mini Main Center 3D Diorama */}
            <div className="md:col-span-4 flex items-center justify-center">
              <div className="w-full max-w-[240px] sm:max-w-[300px] aspect-[4/3] rounded-2xl overflow-hidden border border-white/15 bg-black/35 shadow-2xl">
                <img src={boardArt} alt="" draggable={false} className="w-full h-full object-cover" />
              </div>
            </div>

            {/* Mini Main Right Tools List */}
            <div className="hidden md:flex md:col-span-3 flex-col gap-2">
              {boardHub.tools.map((tid) => {
                const tool = TOOLS[tid];
                return (
                  <div
                    key={tid}
                    className="rounded-xl bg-white/8 border border-white/12 px-3 py-2 flex items-center gap-2 text-xs font-semibold text-white/85"
                  >
                    <ToolIcon name={tool.iconName} className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{toolLabelFor ? toolLabelFor(tool.shortTitleKey) : tid}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            className="absolute inset-x-0 bottom-0 h-1 opacity-90"
            style={{ background: `linear-gradient(90deg, transparent, ${boardHub.accentHex}, transparent)` }}
          />
        </motion.div>

        {/* Robot on RIGHT pushing edge */}
        {pushEdgeOnRight && (
          <motion.div
            animate={{ x: isPushing ? -14 : 18, rotate: robotLean }}
            transition={{ duration: 0.2 }}
            className="relative z-30 -ml-9 sm:-ml-12 flex items-center shrink-0"
          >
            {isPushing && (
              <motion.span
                initial={{ opacity: 0, scaleY: 0.4 }}
                animate={{ opacity: [0.35, 0.95, 0.35], scaleY: [0.75, 1.15, 0.75] }}
                transition={{ duration: 0.35, repeat: Infinity }}
                className="w-3 h-28 sm:h-44 rounded-full blur-[2px]"
                style={{
                  background: `linear-gradient(180deg, transparent, #67e8f9, ${boardHub.accentHex}, transparent)`,
                  boxShadow: `0 0 28px 6px ${boardHub.accentHex}`,
                }}
              />
            )}
            <LifewiseRobot
              mood={isPushing ? 'jumping' : 'waving'}
              size={156}
              accentColor={boardHub.accentHex}
              className="!w-[94px] !h-[94px] sm:!w-[152px] sm:!h-[152px]"
            />
          </motion.div>
        )}
      </motion.div>
    </div>,
    document.body
  );
};
