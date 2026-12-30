import React, { Suspense, lazy } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Loader2, X } from 'lucide-react';
import { HUB_MAP, TOOLS } from '../data/hubs';
import { useApp } from '../contexts/AppContext';
import { ToolIcon } from './ToolIcon';

// Lazy load tool bundles per hub for optimal startup performance
const SmartCameraTool = lazy(() => import('../tools/ScanSafetyTools').then((m) => ({ default: m.SmartCameraTool })));
const TranslatorTool = lazy(() => import('../tools/ScanSafetyTools').then((m) => ({ default: m.TranslatorTool })));
const DocumentAITool = lazy(() => import('../tools/ScanSafetyTools').then((m) => ({ default: m.DocumentAITool })));
const ScamCheckTool = lazy(() => import('../tools/ScanSafetyTools').then((m) => ({ default: m.ScamCheckTool })));

const CookingTool = lazy(() => import('../tools/HomeLifeTools').then((m) => ({ default: m.CookingTool })));
const GardeningTool = lazy(() => import('../tools/HomeLifeTools').then((m) => ({ default: m.GardeningTool })));
const MoneyTool = lazy(() => import('../tools/HomeLifeTools').then((m) => ({ default: m.MoneyTool })));
const WellnessTool = lazy(() => import('../tools/HomeLifeTools').then((m) => ({ default: m.WellnessTool })));

const DailyInfoTool = lazy(() => import('../tools/TodayLearnTools').then((m) => ({ default: m.DailyInfoTool })));
const LiveNewsTool = lazy(() => import('../tools/TodayLearnTools').then((m) => ({ default: m.LiveNewsTool })));
const TravelTool = lazy(() => import('../tools/TodayLearnTools').then((m) => ({ default: m.TravelTool })));
const LearningTool = lazy(() => import('../tools/TodayLearnTools').then((m) => ({ default: m.LearningTool })));

const PlannerTool = lazy(() => import('../tools/PlanSaveTools').then((m) => ({ default: m.PlannerTool })));
const LibraryTool = lazy(() => import('../tools/PlanSaveTools').then((m) => ({ default: m.LibraryTool })));
const PriceFinderTool = lazy(() => import('../tools/PriceFinderTool').then((m) => ({ default: m.PriceFinderTool })));

export const ToolWorkspaceModal: React.FC = () => {
  const { activeTool, closeTool, openTool, t } = useApp();

  if (!activeTool) return null;
  const tool = TOOLS[activeTool];
  const hub = HUB_MAP[tool.hubId];

  const renderBody = () => {
    switch (activeTool) {
      case 'smart-camera':
        return <SmartCameraTool />;
      case 'translator':
        return <TranslatorTool />;
      case 'document-ai':
        return <DocumentAITool />;
      case 'scam-check':
        return <ScamCheckTool />;
      case 'cooking':
        return <CookingTool />;
      case 'gardening':
        return <GardeningTool />;
      case 'money':
        return <MoneyTool />;
      case 'wellness':
        return <WellnessTool />;
      case 'daily-info':
        return <DailyInfoTool />;
      case 'live-news':
        return <LiveNewsTool />;
      case 'travel':
        return <TravelTool />;
      case 'learning':
        return <LearningTool />;
      case 'planner':
        return <PlannerTool />;
      case 'library':
        return <LibraryTool />;
      case 'price-finder':
        return <PriceFinderTool />;
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeTool}
          className="fixed inset-0 bg-black/70 backdrop-blur-md"
        />

        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.97 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-modal="true"
          aria-label={t(tool.titleKey)}
          className="relative z-10 lw-glass-dark w-full max-w-5xl max-h-[92svh] rounded-3xl flex flex-col overflow-hidden border border-white/15"
        >
          {/* Header */}
          <div
            className="px-5 sm:px-7 py-4 border-b border-white/12 flex flex-wrap items-center justify-between gap-3"
            style={{ background: `linear-gradient(90deg, ${hub.accentSoft}, transparent)` }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={closeTool}
                aria-label={t('nav.backToHub')}
                className="p-2 rounded-xl bg-white/8 hover:bg-white/18 text-white/85 cursor-pointer transition"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center border border-white/20 shrink-0"
                style={{ backgroundColor: hub.accentSoft, color: hub.accentHex }}
              >
                <ToolIcon name={tool.iconName} className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: hub.accentHex }}>
                  {hub.numberLabel} · {t(hub.titleKey)}
                </p>
                <h2 className="text-lg sm:text-xl font-bold text-white truncate">{t(tool.titleKey)}</h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden sm:inline rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white/75">
                {tool.badge}
              </span>
              <button
                type="button"
                onClick={closeTool}
                aria-label={t('common.close')}
                className="p-2 rounded-xl text-white/65 hover:text-white hover:bg-white/12 cursor-pointer transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Hub sibling tool switcher tabs */}
          <div className="px-5 sm:px-7 py-2.5 border-b border-white/8 flex gap-2 overflow-x-auto">
            {hub.tools.map((siblingId) => {
              const sib = TOOLS[siblingId];
              const active = siblingId === activeTool;
              return (
                <button
                  key={siblingId}
                  type="button"
                  onClick={() => openTool(siblingId)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-white/18 text-white border border-white/30'
                      : 'bg-white/5 text-white/65 hover:text-white hover:bg-white/10 border border-transparent'
                  }`}
                >
                  <ToolIcon name={sib.iconName} className="w-3.5 h-3.5" />
                  <span>{t(sib.shortTitleKey)}</span>
                </button>
              );
            })}
          </div>

          {/* Tool Content */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-7">
            <Suspense
              fallback={
                <div className="py-20 flex flex-col items-center justify-center gap-3 text-white/65 text-sm">
                  <Loader2 className="w-6 h-6 animate-spin" style={{ color: hub.accentHex }} />
                  <span>Loading workspace...</span>
                </div>
              }
            >
              {renderBody()}
            </Suspense>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
