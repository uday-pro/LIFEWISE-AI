import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Accessibility,
  ChevronDown,
  Globe,
  Menu,
  RotateCcw,
  User,
  X,
} from 'lucide-react';
import { HUBS } from '../data/hubs';
import { useApp } from '../contexts/AppContext';
import { LANGUAGE_META } from '../i18n/translations';
import type { LanguageCode } from '../types';
import { BrandLogo } from './BrandLogo';

export const TopNav: React.FC = () => {
  const {
    activeHub,
    setActiveHub,
    language,
    setLanguage,
    t,
    accessibility,
    updateAccessibility,
    replayIntro,
    user,
    setAuthModalOpen,
    isSupabaseConfigured,
  } = useApp();

  const [langOpen, setLangOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const languages: LanguageCode[] = ['en', 'te', 'hi'];

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-black/10 border-b border-white/[0.06]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
        {/* Left: Brand Logo */}
        <button
          type="button"
          onClick={() => setActiveHub('scan')}
          className="cursor-pointer rounded-lg focus-visible:outline-cyan-300"
          aria-label="LIFEWISE AI Home"
        >
          <BrandLogo compact />
        </button>

        {/* Center: Four Hub Tabs (Desktop) */}
        <nav aria-label="Main Hubs" className="hidden lg:flex items-center gap-7">
          {HUBS.map((hub) => {
            const isActive = hub.id === activeHub;
            return (
              <button
                key={hub.id}
                type="button"
                onClick={() => setActiveHub(hub.id)}
                className={`relative py-2 text-sm font-medium transition cursor-pointer ${
                  isActive ? 'text-white' : 'text-white/65 hover:text-white/90'
                }`}
              >
                {t(hub.navKey)}
                {isActive && (
                  <motion.span
                    layoutId="activeHubUnderline"
                    transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                    className="absolute inset-x-0 -bottom-0.5 h-[2.5px] rounded-full bg-white"
                    style={{ boxShadow: `0 0 12px ${hub.accentHex}` }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Language, Accessibility, Profile */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Language Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setLangOpen((v) => !v);
                setA11yOpen(false);
              }}
              aria-expanded={langOpen}
              aria-label="Select Language"
              className="lw-glass inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 text-xs font-semibold text-white/90 hover:bg-white/15 transition cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 sm:hidden" />
              <span className="hidden sm:inline tracking-wide">
                EN · TE · HI
              </span>
              <span className="sm:hidden">{LANGUAGE_META[language].short}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-80" />
            </button>

            <AnimatePresence>
              {langOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  data-no-swipe
                  className="lw-glass-dark absolute right-0 mt-2 w-44 rounded-2xl p-1.5 z-50"
                >
                  {languages.map((code) => {
                    const meta = LANGUAGE_META[code];
                    const selected = language === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => {
                          setLanguage(code);
                          setLangOpen(false);
                        }}
                        className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-sm transition cursor-pointer ${
                          selected
                            ? 'bg-white/16 text-white font-semibold'
                            : 'text-white/75 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span>{meta.native}</span>
                        <span className="text-[11px] opacity-70">{meta.short}</span>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Accessibility Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setA11yOpen((v) => !v);
                setLangOpen(false);
              }}
              aria-expanded={a11yOpen}
              aria-label={t('nav.accessibilityTitle')}
              className="lw-glass inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 text-xs font-semibold text-white/90 hover:bg-white/15 transition cursor-pointer"
            >
              <Accessibility className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('nav.accessibility')}</span>
            </button>

            <AnimatePresence>
              {a11yOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  data-no-swipe
                  className="lw-glass-dark absolute right-0 mt-2 w-64 rounded-2xl p-3 z-50 space-y-2"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-white/60 px-1 pb-1">
                    {t('nav.accessibilityTitle')}
                  </p>
                  {[
                    { key: 'highContrast' as const, label: t('nav.highContrast') },
                    { key: 'largeText' as const, label: t('nav.largeText') },
                    { key: 'reducedMotion' as const, label: t('nav.reducedMotion') },
                  ].map((item) => {
                    const active = accessibility[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => updateAccessibility({ [item.key]: !active })}
                        className="w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-sm text-white/90 hover:bg-white/10 transition cursor-pointer"
                      >
                        <span>{item.label}</span>
                        <span
                          className={`w-9 h-5 rounded-full p-0.5 transition flex items-center ${
                            active ? 'bg-cyan-400 justify-end' : 'bg-white/20 justify-start'
                          }`}
                        >
                          <span className="w-4 h-4 rounded-full bg-white shadow" />
                        </span>
                      </button>
                    );
                  })}
                  <div className="border-t border-white/10 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setA11yOpen(false);
                        replayIntro();
                      }}
                      className="w-full inline-flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-cyan-200 hover:bg-cyan-400/15 transition cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{t('nav.replayIntro')}</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Profile / Auth Button */}
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            aria-label={t('nav.profile')}
            className="lw-glass inline-flex items-center gap-1.5 rounded-full p-1.5 sm:px-3 sm:py-1.5 text-xs font-semibold text-white/90 hover:bg-white/15 transition cursor-pointer"
          >
            <User className="w-3.5 h-3.5" />
            <span className="hidden md:inline max-w-[90px] truncate">
              {user ? user.email?.split('@')[0] : t('nav.signIn')}
            </span>
            {isSupabaseConfigured && user && (
              <span className="w-2 h-2 rounded-full bg-emerald-400" title="Synced with Supabase" />
            )}
          </button>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle Hub Menu"
            className="lg:hidden lw-glass inline-flex items-center justify-center rounded-full p-1.5 text-white cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Hub Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            data-no-swipe
            className="lg:hidden lw-glass-dark mx-4 mb-2 rounded-2xl overflow-hidden"
          >
            <div className="p-2 grid grid-cols-2 gap-1.5">
              {HUBS.map((hub) => {
                const active = hub.id === activeHub;
                return (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => {
                      setActiveHub(hub.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`rounded-xl px-3 py-2.5 text-sm font-semibold text-left transition cursor-pointer flex items-center gap-2 ${
                      active ? 'bg-white/18 text-white' : 'text-white/75 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: hub.accentHex }}
                    />
                    <span className="truncate">{t(hub.navKey)}</span>
                  </button>
                );
              })}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
};
