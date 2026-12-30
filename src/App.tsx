import React from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AppProvider, useApp } from './contexts/AppContext';
import { HUB_MAP } from './data/hubs';
import { Scene3DBackground } from './components/Scene3DBackground';
import { CinematicIntro } from './components/CinematicIntro';
import { TopNav } from './components/TopNav';
import { HubShowcase } from './components/HubShowcase';
import { ToolWorkspaceModal } from './components/ToolWorkspaceModal';
import { GlobalAssistant } from './components/GlobalAssistant';
import { GlobalVoiceCommand } from './components/GlobalVoiceCommand';
import { AuthModal } from './components/AuthModal';

const LifewiseShell: React.FC = () => {
  const { showIntro, activeHub, accessibility } = useApp();
  const hub = HUB_MAP[activeHub];

  return (
    <MotionConfig reducedMotion={accessibility.reducedMotion ? 'always' : 'user'}>
      <div className="relative min-h-[100svh] text-white overflow-x-clip">
        {/* Smoothly morphing studio hub atmospheric gradient */}
        <motion.div
          key={hub.id}
          initial={{ opacity: 0.35 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-0 pointer-events-none"
          style={{ background: hub.bgGradient }}
          aria-hidden="true"
        />

        {/* Real-time WebGL Three.js volumetric dust & orbital depth rings */}
        {!showIntro && (
          <Scene3DBackground
            accentHex={hub.accentHex}
            reducedMotion={accessibility.reducedMotion}
            intensity={0.95}
          />
        )}

        {/* Cinematic soft volumetric key light (paused while intro video plays to avoid GPU contention) */}
        <div
          className={`pointer-events-none fixed top-[-14%] left-[18%] w-[64vw] h-[54vh] rounded-full blur-[110px] opacity-25 z-0 ${
            showIntro ? '' : 'animate-lw-light-drift'
          }`}
          style={{
            background: `radial-gradient(ellipse, ${hub.accentHex}66 0%, transparent 70%)`,
          }}
          aria-hidden="true"
        />

        {/* Subtle cinema vignette framing */}
        <div className="pointer-events-none fixed inset-0 lw-vignette z-0" aria-hidden="true" />

        {/* Main Application (mounted once intro finishes so zero animations/timers compete with video decoding) */}
        {!showIntro && (
          <div className="relative z-10 flex flex-col min-h-[100svh]">
            <TopNav />
            <main className="flex-1">
              <HubShowcase />
            </main>
          </div>
        )}

        {/* Floating Global AI Assistant & Voice Orb */}
        {!showIntro && (
          <>
            <GlobalAssistant />
            <GlobalVoiceCommand />
          </>
        )}

        {/* Modals */}
        <ToolWorkspaceModal />
        <AuthModal />

        {/* Cinematic Opening Sequence */}
        <AnimatePresence>{showIntro && <CinematicIntro />}</AnimatePresence>
      </div>
    </MotionConfig>
  );
};

export default function App() {
  return (
    <AppProvider>
      <LifewiseShell />
    </AppProvider>
  );
}
