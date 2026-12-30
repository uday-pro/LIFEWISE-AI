import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  ScanLine,
  Sparkles,
} from 'lucide-react';
import { HUBS, HUB_MAP, TOOLS } from '../data/hubs';
import { useApp } from '../contexts/AppContext';
import type { HubId, ToolId } from '../types';
import { HubIllustration } from './HubIllustration';
import { HubTransitionOverlay } from './HubTransitionOverlay';
import { RobotCarrierTransition, type CarrierPhase } from './RobotCarrierTransition';
import { RobotFeatureLauncher, type RobotLaunchTarget } from './RobotFeatureLauncher';
import { ToolIcon } from './ToolIcon';
import {
  createIdleSwipeState,
  resolveSwipeGesture,
  shouldIgnoreSwipeTarget,
  startSwipeGesture,
  updateSwipeGesture,
  type SwipeState,
} from '../services/mobileSwipe';

export const HubShowcase: React.FC = () => {
  const {
    activeHub,
    setActiveHub,
    openTool,
    activeTool,
    assistantOpen,
    authModalOpen,
    robotMood,
    t,
    accessibility,
    isSupabaseConfigured,
    user,
    setAuthModalOpen,
  } = useApp();

  const [displayedHub, setDisplayedHub] = useState<HubId>(activeHub);
  const [carrierPhase, setCarrierPhase] = useState<CarrierPhase>('idle');
  const [carrierFrom, setCarrierFrom] = useState<HubId>(activeHub);
  const [carrierTo, setCarrierTo] = useState<HubId>(activeHub);
  const [carrierDir, setCarrierDir] = useState<1 | -1>(1);

  const hub = HUB_MAP[displayedHub];
  const [selectedMode, setSelectedMode] = useState<ToolId>(hub.tools[0]);
  const [robotLaunch, setRobotLaunch] = useState<RobotLaunchTarget | null>(null);
  const [elevatedTool, setElevatedTool] = useState<ToolId | null>(null);
  const carrierTimersRef = useRef<number[]>([]);
  const launchTimerRef = useRef<number | null>(null);
  const transitioningRef = useRef(false);
  const pendingHubRef = useRef<HubId | null>(null);

  // Passive scroll-vs-tap guard + mobile-only smart horizontal swipe navigation
  const containerRef = useRef<HTMLDivElement>(null);
  const swipeStateRef = useRef<SwipeState>(createIdleSwipeState());
  const suppressClickUntilRef = useRef<number>(0);
  const activeHubRef = useRef<HubId>(activeHub);
  const blockedOverlayRef = useRef<boolean>(false);

  activeHubRef.current = activeHub;
  blockedOverlayRef.current = Boolean(activeTool || assistantOpen || authModalOpen);

  // Single shared hub navigation function — called by BOTH buttons AND mobile swipes!
  const navigateStep = useCallback(
    (delta: number) => {
      const idx = HUBS.findIndex((h) => h.id === activeHubRef.current);
      const nextIdx = (idx + delta + HUBS.length) % HUBS.length;
      setActiveHub(HUBS[nextIdx].id);
    },
    [setActiveHub]
  );

  // Single unified document-level passive swipe listener so top, middle, and bottom screen swipes
  // all behave identically and ALWAYS trigger the exact same `navigateStep(delta)` button transition!
  useEffect(() => {
    const reset = () => {
      swipeStateRef.current = createIdleSwipeState();
    };

    const onTouchStart = (e: TouchEvent) => {
      if (blockedOverlayRef.current || transitioningRef.current) {
        reset();
        return;
      }
      if (shouldIgnoreSwipeTarget(e.target)) {
        reset();
        return;
      }
      const touch = e.touches[0];
      if (!touch) {
        reset();
        return;
      }
      swipeStateRef.current = startSwipeGesture(
        touch.clientX,
        touch.clientY,
        Date.now(),
        window.innerWidth,
        e.touches.length
      );
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!swipeStateRef.current.active) return;
      const touch = e.touches[0];
      if (!touch) {
        reset();
        return;
      }
      swipeStateRef.current = updateSwipeGesture(
        swipeStateRef.current,
        touch.clientX,
        touch.clientY,
        e.touches.length
      );
    };

    const onTouchEnd = (e: TouchEvent) => {
      const current = swipeStateRef.current;
      reset();
      if (!current.active || blockedOverlayRef.current || transitioningRef.current) return;
      const touch = e.changedTouches[0];
      if (!touch) return;

      const delta = resolveSwipeGesture(current, touch.clientX, touch.clientY, Date.now());
      if (delta !== 0) {
        suppressClickUntilRef.current = Date.now() + 340;
        navigateStep(delta);
      }
    };

    const onTouchCancel = () => {
      reset();
    };

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: true });
    document.addEventListener('touchend', onTouchEnd, { passive: true });
    document.addEventListener('touchcancel', onTouchCancel, { passive: true });

    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('touchcancel', onTouchCancel);
    };
  }, [navigateStep]);

  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const movedDuringTouchRef = useRef(false);

  const handlePointerDownCapture = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') {
      pointerDownPosRef.current = null;
      movedDuringTouchRef.current = false;
      return;
    }
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    movedDuringTouchRef.current = false;
  };

  const handlePointerMoveCapture = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' || !pointerDownPosRef.current) return;
    const dx = Math.abs(e.clientX - pointerDownPosRef.current.x);
    const dy = Math.abs(e.clientY - pointerDownPosRef.current.y);
    if (dx > 10 || dy > 10) {
      movedDuringTouchRef.current = true;
    }
  };

  const guardTap = (action: () => void) => {
    if (movedDuringTouchRef.current || Date.now() < suppressClickUntilRef.current) {
      movedDuringTouchRef.current = false;
      pointerDownPosRef.current = null;
      return;
    }
    pointerDownPosRef.current = null;
    action();
  };

  const clearCarrierTimers = () => {
    carrierTimersRef.current.forEach((id) => window.clearTimeout(id));
    carrierTimersRef.current = [];
  };

  useEffect(() => {
    setSelectedMode(HUB_MAP[displayedHub].tools[0]);
  }, [displayedHub]);

  // Trigger Robot-Carried 3D Board Transition for EVERY hub-to-hub pair (forward, reverse, direct jump!)
  useEffect(() => {
    if (activeHub === displayedHub && !transitioningRef.current) return;

    if (accessibility.reducedMotion) {
      setDisplayedHub(activeHub);
      setCarrierPhase('idle');
      return;
    }

    if (transitioningRef.current) {
      // Prevent overlapping transitions — queue latest target cleanly
      pendingHubRef.current = activeHub;
      return;
    }

    const startTransition = (fromId: HubId, toId: HubId) => {
      if (fromId === toId) return;
      transitioningRef.current = true;
      clearCarrierTimers();

      const fromIdx = HUBS.findIndex((h) => h.id === fromId);
      const toIdx = HUBS.findIndex((h) => h.id === toId);
      let dir: 1 | -1 = toIdx >= fromIdx ? 1 : -1;
      // Wrap feel: Plan → Scan feels forward; Scan → Plan feels reverse
      if (fromId === 'plan' && toId === 'scan') dir = 1;
      if (fromId === 'scan' && toId === 'plan') dir = -1;

      setCarrierFrom(fromId);
      setCarrierTo(toId);
      setCarrierDir(dir);
      setCarrierPhase('approach');

      carrierTimersRef.current.push(
        window.setTimeout(() => setCarrierPhase('lift'), 190),
        window.setTimeout(() => setCarrierPhase('exit'), 390),
        window.setTimeout(() => {
          // Swap real hub content cleanly while off-screen
          setDisplayedHub(toId);
          setCarrierPhase('enter');
        }, 720),
        window.setTimeout(() => setCarrierPhase('place'), 1080),
        window.setTimeout(() => {
          // Clear safety watchdog immediately on normal completion so it can never fire mid-next-transition
          clearCarrierTimers();
          setCarrierPhase('idle');
          transitioningRef.current = false;
          // If user swiped/clicked another hub mid-transition, smoothly honor ONLY the latest target!
          if (pendingHubRef.current && pendingHubRef.current !== toId) {
            const next = pendingHubRef.current;
            pendingHubRef.current = null;
            startTransition(toId, next);
          } else {
            pendingHubRef.current = null;
          }
        }, 1360),
        // Safety watchdog: guarantees transition lock can NEVER stay stuck even if mobile tab backgrounds
        window.setTimeout(() => {
          if (transitioningRef.current) {
            clearCarrierTimers();
            setDisplayedHub(pendingHubRef.current || toId);
            setCarrierPhase('idle');
            transitioningRef.current = false;
            pendingHubRef.current = null;
          }
        }, 2200)
      );
    };

    startTransition(displayedHub, activeHub);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeHub, accessibility.reducedMotion]);

  useEffect(() => () => {
    clearCarrierTimers();
    if (launchTimerRef.current !== null) window.clearTimeout(launchTimerRef.current);
  }, []);

  // Playful robot push/touch animation when opening any feature button
  const launchFeatureWithRobot = (toolId: ToolId, el?: HTMLElement | null) => {
    if (accessibility.reducedMotion || !el) {
      openTool(toolId);
      return;
    }
    const rect = el.getBoundingClientRect();
    const targetX = rect.left + rect.width / 2;
    const targetY = rect.top + rect.height / 2;
    const startX = window.innerWidth * 0.52;
    const startY = Math.max(120, Math.min(window.innerHeight * 0.36, 320));

    setElevatedTool(toolId);
    setRobotLaunch({
      id: `${toolId}-${Date.now()}`,
      startX,
      startY,
      targetX,
      targetY,
      accentHex: hub.accentHex,
    });

    if (launchTimerRef.current !== null) window.clearTimeout(launchTimerRef.current);
    launchTimerRef.current = window.setTimeout(() => {
      openTool(toolId);
      setElevatedTool(null);
      window.setTimeout(() => setRobotLaunch(null), 160);
    }, 280);
  };

  // Extra quick rows in Plan & Save right panel
  const planExtraRows = [
    {
      key: 'saved-scans',
      label: 'Saved Scans',
      icon: 'ScanLine',
      action: () => openTool('library'),
      dot: null as string | null,
    },
    {
      key: 'supabase-sync',
      label: 'Supabase Sync',
      icon: 'Cloud',
      action: () => setAuthModalOpen(true),
      dot: isSupabaseConfigured && user ? '#34d399' : '#fbbf24',
    },
  ];

  return (
    <div
      ref={containerRef}
      className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-8 pt-2 pb-24"
      style={{ touchAction: 'pan-y pinch-zoom' }}
      onPointerDownCapture={handlePointerDownCapture}
      onPointerMoveCapture={handlePointerMoveCapture}
    >
      {/* Robot Feature-Opening Interaction Overlay */}
      <RobotFeatureLauncher launch={robotLaunch} />
      {/* Hub-specific one-shot cinematic light transition overlay */}
      <HubTransitionOverlay activeHub={displayedHub} reducedMotion={accessibility.reducedMotion} />

      {/* Full Main-Workspace Robot-Pushing 3D Hub Transition (portaled to body!) */}
      <RobotCarrierTransition
        phase={carrierPhase}
        fromHub={carrierFrom}
        toHub={carrierTo}
        direction={carrierDir}
        titleFor={(id) => t(HUB_MAP[id].titleKey)}
        taglineFor={(id) => t(HUB_MAP[id].taglineKey)}
        descFor={(id) => t(HUB_MAP[id].descKey)}
        toolLabelFor={(k) => t(k)}
      />

      {/* CINEMATIC HERO SECTION — stays mounted & visible (no blank AnimatePresence exit gap!) */}
      <motion.section
        animate={{
          opacity:
            carrierPhase === 'lift' || carrierPhase === 'exit'
              ? 0.55
              : 1,
        }}
        transition={{ duration: accessibility.reducedMotion ? 0.12 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center min-h-[calc(100svh-180px)]"
      >
          {/* LEFT COLUMN: Title, Tagline, Description, Pills, Stat */}
          <div className="lg:col-span-4 space-y-5 order-2 lg:order-1">
            <div className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-bold tracking-[0.16em] uppercase text-white/75">
              <span>{t(hub.eyebrowKey)}</span>
            </div>

            <h1 className="font-[family-name:var(--font-display)] text-4xl sm:text-5xl xl:text-[3.55rem] font-extrabold tracking-[-0.025em] lw-title-metallic leading-[1.04]">
              {t(hub.titleKey)}
            </h1>

            <p
              className="text-xs sm:text-sm font-extrabold tracking-[0.14em] uppercase"
              style={{ color: hub.accentHex }}
            >
              {t(hub.taglineKey)}
            </p>

            <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-md">
              {t(hub.descKey)}
            </p>

            {/* Category pills */}
            <div className="flex flex-wrap gap-2 pt-1">
              {hub.pillKeys.map((pk) => (
                <span
                  key={pk}
                  className="rounded-full border border-white/22 bg-white/8 px-3 py-1 text-[10px] sm:text-[11px] font-semibold tracking-[0.08em] text-white/85 uppercase"
                >
                  {t(pk)}
                </span>
              ))}
            </div>

            {/* Divider & stat callout */}
            <div className="pt-4 border-t border-white/15 flex items-center gap-4 max-w-sm">
              <span className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                {hub.statValue}
              </span>
              <span className="text-[11px] font-semibold tracking-[0.12em] uppercase text-white/70 leading-tight max-w-[140px]">
                {t(hub.statLabelKey)}
              </span>
            </div>
          </div>

          {/* CENTER COLUMN: Isometric Artwork + Consistent Waving Robot */}
          <div className="lg:col-span-5 order-1 lg:order-2 flex items-center justify-center">
            <HubIllustration
              hubId={hub.id}
              robotMood={robotMood}
              watermark={hub.watermark}
            />
          </div>

          {/* RIGHT COLUMN: Architectural Multi-Layer Glass Mode Selector Panel */}
          <div className="lg:col-span-3 order-3 flex justify-center lg:justify-end">
            <div className="lw-glass-panel w-full max-w-[324px] rounded-3xl p-5 sm:p-6 space-y-4">
              <p className="text-[11px] font-bold tracking-[0.16em] uppercase text-white/70">
                {t(hub.panelTitleKey)}
              </p>

              <div className="space-y-2.5">
                {hub.tools.map((toolId) => {
                  const tool = TOOLS[toolId];
                  const active = selectedMode === toolId;
                  return (
                    <button
                      key={toolId}
                      type="button"
                      onClick={(e) => {
                        setSelectedMode(toolId);
                        if (hub.id === 'plan') launchFeatureWithRobot(toolId, e.currentTarget);
                      }}
                      onDoubleClick={(e) => launchFeatureWithRobot(toolId, e.currentTarget)}
                      className={`w-full flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition cursor-pointer border ${
                        active
                          ? 'bg-white/14 text-white shadow-lg'
                          : 'bg-white/5 border-white/10 text-white/80 hover:bg-white/10 hover:text-white'
                      }`}
                      style={
                        active
                          ? {
                              borderColor: `${hub.accentHex}aa`,
                              boxShadow: `0 0 20px ${hub.accentSoft}`,
                            }
                          : undefined
                      }
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <ToolIcon name={tool.iconName} className="w-4 h-4 shrink-0" />
                        <span className="truncate">{t(tool.shortTitleKey)}</span>
                      </span>
                      {active && (
                        <Check className="w-4 h-4 shrink-0" style={{ color: hub.accentHex }} />
                      )}
                    </button>
                  );
                })}

                {hub.id === 'plan' &&
                  planExtraRows.map((row) => (
                    <button
                      key={row.key}
                      type="button"
                      onClick={row.action}
                      className="w-full flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition cursor-pointer border bg-white/5 border-white/10 text-white/80 hover:bg-white/10 hover:text-white"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {row.icon === 'ScanLine' ? (
                          <ScanLine className="w-4 h-4 shrink-0" />
                        ) : (
                          <Cloud className="w-4 h-4 shrink-0" />
                        )}
                        <span className="truncate">{row.label}</span>
                      </span>
                      {row.dot && (
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: row.dot, boxShadow: `0 0 10px ${row.dot}` }}
                        />
                      )}
                    </button>
                  ))}
              </div>

              {hub.id !== 'plan' && (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02, y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={(e) => launchFeatureWithRobot(selectedMode, e.currentTarget)}
                  className={`lw-btn-sheen w-full rounded-xl py-3.5 px-4 text-sm font-bold shadow-lg bg-gradient-to-r ${hub.buttonGradient} ${hub.buttonTextClass} cursor-pointer inline-flex items-center justify-center gap-2 border border-white/25`}
                  style={{ boxShadow: `0 14px 34px ${hub.accentSoft}, inset 0 1px 0 rgba(255,255,255,0.45)` }}
                >
                  <span>{t(hub.ctaKey)}</span>
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              )}
            </div>
          </div>
        </motion.section>

      {/* BOTTOM HUB DOT CAROUSEL CONTROLS */}
      <div className="mt-4 mb-16 flex flex-col sm:flex-row items-center justify-center gap-4 relative">
        <div className="inline-flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => guardTap(() => navigateStep(-1))}
            aria-label="Previous Hub"
            className="w-9 h-9 rounded-full border border-white/25 bg-white/8 hover:bg-white/18 flex items-center justify-center text-white transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3">
            {HUBS.map((h) => {
              const isCurrent = h.id === activeHub;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => guardTap(() => setActiveHub(h.id as HubId))}
                  aria-label={t(h.navKey)}
                  title={t(h.navKey)}
                  className="relative flex items-center justify-center cursor-pointer group"
                >
                  {isCurrent && (
                    <motion.span
                      layoutId="hubDotRing"
                      transition={{ type: 'spring', stiffness: 300, damping: 26 }}
                      className="absolute -inset-1.5 rounded-full border-2 border-white/90"
                    />
                  )}
                  <span
                    className={`block rounded-full transition bg-gradient-to-br ${h.orbGradient} ${
                      isCurrent ? 'w-9 h-9 sm:w-10 sm:h-10' : 'w-7 h-7 sm:w-8 sm:h-8 opacity-75 group-hover:opacity-100'
                    }`}
                    style={{ boxShadow: isCurrent ? `0 0 22px ${h.accentGlow}` : 'none' }}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => guardTap(() => navigateStep(1))}
            aria-label="Next Hub"
            className="w-9 h-9 rounded-full border border-white/25 bg-white/8 hover:bg-white/18 flex items-center justify-center text-white transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <p className="sm:absolute sm:right-20 text-[11px] font-semibold tracking-[0.14em] text-white/60 uppercase hidden md:flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" style={{ color: hub.accentHex }} />
          <span>{t('nav.swipeExplore')}</span>
        </p>
      </div>

      {/* BELOW-THE-FOLD: PREMIUM FEATURE CARDS FOR ACTIVE HUB */}
      <motion.section
        key={`cards-${hub.id}`}
        initial={{ opacity: 0.92, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: accessibility.reducedMotion ? 0.12 : 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p
              className="text-xs font-bold tracking-[0.16em] uppercase"
              style={{ color: hub.accentHex }}
            >
              {hub.numberLabel} · {t(hub.titleKey)}
            </p>
            <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold text-white mt-1">
              {t('nav.allTools')}
            </h2>
          </div>
          <p className="text-sm text-white/65 max-w-md">
            Click any card below to launch its interactive workspace right away.
          </p>
        </div>

        <div
          className={`grid grid-cols-1 md:grid-cols-2 ${
            hub.tools.length === 4 ? 'xl:grid-cols-4' : hub.tools.length === 3 ? 'xl:grid-cols-3' : 'xl:grid-cols-2'
          } gap-5`}
        >
          {hub.tools.map((toolId, idx) => {
            const tool = TOOLS[toolId];
            return (
              <motion.button
                key={toolId}
                type="button"
                initial={{ opacity: 0.94, y: 10 }}
                animate={
                  elevatedTool === toolId
                    ? { opacity: 1, scale: 1.035, y: -6, rotateX: 4 }
                    : { opacity: 1, scale: 1, y: 0, rotateX: 0 }
                }
                transition={{ delay: elevatedTool === toolId ? 0 : idx * 0.03, duration: elevatedTool === toolId ? 0.18 : 0.25 }}
                onClick={(e) => {
                  const targetEl = e.currentTarget;
                  guardTap(() => launchFeatureWithRobot(toolId, targetEl));
                }}
                className={`lw-glass-card group text-left rounded-3xl p-6 flex flex-col justify-between gap-5 cursor-pointer border ${hub.borderGlow}`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center border border-white/20 transition-transform group-hover:scale-110"
                      style={{
                        background: `linear-gradient(145deg, ${hub.accentSoft}, rgba(255,255,255,0.06))`,
                        color: hub.accentHex,
                      }}
                    >
                      <ToolIcon name={tool.iconName} className="w-6 h-6" />
                    </div>
                    <span className="rounded-full bg-white/10 border border-white/12 px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase text-white/75">
                      {tool.badge}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-white group-hover:text-white transition">
                      {t(tool.titleKey)}
                    </h3>
                    <p className="mt-1.5 text-sm text-white/70 leading-relaxed">
                      {t(tool.descKey)}
                    </p>
                  </div>
                </div>

                <div
                  className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
                  style={{ color: hub.accentHex }}
                >
                  <span>{t('nav.openTool')}</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </motion.button>
            );
          })}
        </div>
      </motion.section>

      {/* QUICK ALL-4-HUBS OVERVIEW STRIP */}
      <section className="mt-16 pt-12 border-t border-white/12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {HUBS.map((h) => {
            const isActive = h.id === activeHub;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() =>
                  guardTap(() => {
                    setActiveHub(h.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  })
                }
                className={`lw-glass-card rounded-2xl p-4 text-left cursor-pointer border ${
                  isActive ? 'border-white/40 bg-white/10' : 'border-white/10'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-3 h-3 rounded-full bg-gradient-to-br ${h.orbGradient}`}
                  />
                  <span className="text-xs font-bold tracking-wider uppercase text-white/60">
                    {h.numberLabel}
                  </span>
                  <span className="text-sm font-bold text-white">{t(h.titleKey)}</span>
                </div>
                <p className="mt-1.5 text-xs text-white/60 line-clamp-2">{t(h.taglineKey)}</p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
