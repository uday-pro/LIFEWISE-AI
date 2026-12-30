import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { HUB_MAP, TOOLS } from '../data/hubs';
import { translate } from '../i18n/translations';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { generateId, storage, syncLibraryToCloud, syncTaskToCloud } from '../services/storageService';
import type {
  AccessibilitySettings,
  ExpenseRecord,
  HubId,
  LanguageCode,
  LibraryItem,
  PlannerTask,
  PlantRecord,
  RobotMood,
  RouteContextPayload,
  SavingsGoal,
  ToolId,
  WellnessState,
} from '../types';

interface AppContextValue {
  // Navigation & Intro
  showIntro: boolean;
  setShowIntro: (show: boolean) => void;
  replayIntro: () => void;
  activeHub: HubId;
  setActiveHub: (hub: HubId) => void;
  activeTool: ToolId | null;
  openTool: (toolId: ToolId, initialText?: string, options?: { autoSubmit?: boolean; targetLang?: string }) => void;
  closeTool: () => void;
  routeContext: RouteContextPayload | null;
  clearRouteContext: () => void;

  // Robot state
  robotMood: RobotMood;
  setRobotMood: (mood: RobotMood) => void;
  triggerRobotCelebrate: () => void;

  // Global Assistant
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
  assistantVoiceAutoStart: boolean;
  openAssistantWithVoice: () => void;
  clearVoiceAutoStart: () => void;

  // Language & Accessibility
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: (key: string) => string;
  accessibility: AccessibilitySettings;
  updateAccessibility: (patch: Partial<AccessibilitySettings>) => void;

  // Auth / Supabase
  user: User | null;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  isSupabaseConfigured: boolean;
  signOut: () => Promise<void>;

  // Persistent Data
  tasks: PlannerTask[];
  addTask: (task: Omit<PlannerTask, 'id' | 'createdAt'>) => void;
  updateTask: (id: string, patch: Partial<PlannerTask>) => void;
  deleteTask: (id: string) => void;

  expenses: ExpenseRecord[];
  addExpense: (item: Omit<ExpenseRecord, 'id'>) => void;
  deleteExpense: (id: string) => void;

  goals: SavingsGoal[];
  addGoal: (item: Omit<SavingsGoal, 'id'>) => void;
  contributeGoal: (id: string, amount: number) => void;
  deleteGoal: (id: string) => void;

  plants: PlantRecord[];
  addPlant: (item: Omit<PlantRecord, 'id'>) => void;
  markPlantWatered: (id: string) => void;
  deletePlant: (id: string) => void;

  library: LibraryItem[];
  addLibraryItem: (item: Omit<LibraryItem, 'id' | 'createdAt'>) => LibraryItem;
  deleteLibraryItem: (id: string) => void;

  wellness: WellnessState;
  updateWellness: (updater: (prev: WellnessState) => WellnessState) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const PREFS_KEY = 'lifewise_ui_prefs_v1';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const savedPrefs = useMemo(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }, []);

  const [showIntro, setShowIntro] = useState<boolean>(true);
  const [activeHub, setActiveHubState] = useState<HubId>('scan');
  const [activeTool, setActiveTool] = useState<ToolId | null>(null);
  const [routeContext, setRouteContext] = useState<RouteContextPayload | null>(null);
  const [robotMood, setRobotMood] = useState<RobotMood>('waving');

  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantVoiceAutoStart, setAssistantVoiceAutoStart] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const [language, setLanguageState] = useState<LanguageCode>(
    savedPrefs.language === 'te' || savedPrefs.language === 'hi' ? savedPrefs.language : 'en'
  );
  const [accessibility, setAccessibility] = useState<AccessibilitySettings>({
    highContrast: Boolean(savedPrefs.highContrast),
    largeText: Boolean(savedPrefs.largeText),
    reducedMotion:
      typeof savedPrefs.reducedMotion === 'boolean'
        ? savedPrefs.reducedMotion
        : typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  });

  const [tasks, setTasks] = useState<PlannerTask[]>(() => storage.getTasks());
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(() => storage.getExpenses());
  const [goals, setGoals] = useState<SavingsGoal[]>(() => storage.getGoals());
  const [plants, setPlants] = useState<PlantRecord[]>(() => storage.getPlants());
  const [library, setLibrary] = useState<LibraryItem[]>(() => storage.getLibrary());
  const [wellness, setWellness] = useState<WellnessState>(() => storage.getWellness());

  // Persist UI preferences & apply accessibility classes
  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          language,
          ...accessibility,
        })
      );
    } catch {
      // ignore
    }
    const root = document.documentElement;
    root.lang = language;
    root.classList.toggle('lw-high-contrast', accessibility.highContrast);
    root.classList.toggle('lw-large-text', accessibility.largeText);
    root.classList.toggle('lw-reduced-motion', accessibility.reducedMotion);
  }, [language, accessibility]);

  // Supabase Auth listener + safe profile creation sync on sign-in
  useEffect(() => {
    if (!supabase) return;
    const syncProfile = (u: User | null) => {
      if (!u || !supabase) return;
      supabase
        .from('profiles')
        .upsert(
          {
            id: u.id,
            email: u.email ?? null,
            full_name: String(u.user_metadata?.full_name || u.email?.split('@')[0] || 'User'),
          },
          { onConflict: 'id', ignoreDuplicates: true }
        )
        .then(() => {}, () => {});
      supabase
        .from('user_preferences')
        .select('language')
        .eq('user_id', u.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.language === 'en' || data?.language === 'te' || data?.language === 'hi') {
            setLanguageState(data.language);
          }
        }, () => {});
    };
    supabase.auth.getSession().then(({ data }) => {
      const nextUser = data.session?.user ?? null;
      setUser(nextUser);
      if (nextUser) syncProfile(nextUser);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser && (event === 'SIGNED_IN' || event === 'USER_UPDATED')) {
        syncProfile(nextUser);
      }
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  // Sync theme-color meta tag with active hub
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const colors: Record<HubId, string> = {
        scan: '#061c1b',
        home: '#321d04',
        today: '#411604',
        plan: '#1a0f33',
      };
      meta.setAttribute('content', showIntro ? '#071c1f' : colors[activeHub]);
    }
  }, [activeHub, showIntro]);

  const setActiveHub = useCallback((hub: HubId) => {
    setActiveHubState(hub);
    setRobotMood(hub === 'scan' ? 'scanning' : hub === 'home' ? 'waving' : hub === 'today' ? 'pointing' : 'idle');
  }, []);

  const triggerRobotCelebrate = useCallback(() => {
    setRobotMood('celebrating');
    window.setTimeout(() => {
      setRobotMood('idle');
    }, 2200);
  }, []);

  const openTool = useCallback(
    (toolId: ToolId, initialText?: string, options?: { autoSubmit?: boolean; targetLang?: string }) => {
      const tool = TOOLS[toolId];
      if (tool) {
        setActiveHubState(tool.hubId);
      }
      setActiveTool(toolId);
      if (initialText || options?.autoSubmit || options?.targetLang) {
        setRouteContext({
          toolId,
          initialText,
          autoSubmit: options?.autoSubmit,
          targetLang: options?.targetLang,
          timestamp: Date.now(),
        });
      }
      setRobotMood(toolId === 'smart-camera' || toolId === 'scam-check' ? 'scanning' : 'pointing');
    },
    []
  );

  const closeTool = useCallback(() => {
    setActiveTool(null);
    setRobotMood('waving');
  }, []);

  const clearRouteContext = useCallback(() => setRouteContext(null), []);

  const replayIntro = useCallback(() => {
    setActiveTool(null);
    setAssistantOpen(false);
    setShowIntro(true);
    setRobotMood('jumping');
  }, []);

  const openAssistantWithVoice = useCallback(() => {
    setAssistantOpen(true);
    setAssistantVoiceAutoStart(true);
  }, []);

  const clearVoiceAutoStart = useCallback(() => setAssistantVoiceAutoStart(false), []);

  const setLanguage = useCallback(
    (lang: LanguageCode) => {
      setLanguageState(lang);
      if (supabase && user) {
        supabase
          .from('user_preferences')
          .upsert({ user_id: user.id, language: lang }, { onConflict: 'user_id' })
          .then(() => {}, () => {});
      }
    },
    [user]
  );

  const updateAccessibility = useCallback((patch: Partial<AccessibilitySettings>) => {
    setAccessibility((prev) => ({ ...prev, ...patch }));
  }, []);

  const t = useCallback((key: string) => translate(language, key), [language]);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
  }, []);

  // Data CRUD (localStorage + best-effort Supabase sync when signed in)
  const addTask = useCallback(
    (task: Omit<PlannerTask, 'id' | 'createdAt'>) => {
      const next: PlannerTask = {
        ...task,
        id: generateId('task'),
        createdAt: new Date().toISOString(),
      };
      setTasks((prev) => {
        const updated = [next, ...prev];
        storage.saveTasks(updated);
        return updated;
      });
      if (user) {
        syncTaskToCloud(user.id, next).catch(() => {});
      }
      triggerRobotCelebrate();
    },
    [user, triggerRobotCelebrate]
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<PlannerTask>) => {
      setTasks((prev) => {
        const updated = prev.map((item) => (item.id === id ? { ...item, ...patch } : item));
        storage.saveTasks(updated);
        const target = updated.find((x) => x.id === id);
        if (user && target) syncTaskToCloud(user.id, target).catch(() => {});
        return updated;
      });
      if (patch.completed) triggerRobotCelebrate();
    },
    [user, triggerRobotCelebrate]
  );

  const deleteTask = useCallback(
    (id: string) => {
      setTasks((prev) => {
        const updated = prev.filter((item) => item.id !== id);
        storage.saveTasks(updated);
        return updated;
      });
      if (user && supabase) {
        supabase.from('planner_tasks').delete().eq('id', id).eq('user_id', user.id).then(() => {});
      }
    },
    [user]
  );

  const addExpense = useCallback(
    (item: Omit<ExpenseRecord, 'id'>) => {
      const next: ExpenseRecord = { ...item, id: generateId('exp') };
      setExpenses((prev) => {
        const updated = [next, ...prev];
        storage.saveExpenses(updated);
        return updated;
      });
      if (user && supabase) {
        supabase
          .from('expense_records')
          .insert({
            user_id: user.id,
            title: next.title,
            amount: next.amount,
            record_type: next.type,
            category: next.category,
            record_date: next.date,
            notes: next.notes || null,
          })
          .then(() => {});
      }
    },
    [user]
  );

  const deleteExpense = useCallback((id: string) => {
    setExpenses((prev) => {
      const updated = prev.filter((x) => x.id !== id);
      storage.saveExpenses(updated);
      return updated;
    });
  }, []);

  const addGoal = useCallback(
    (item: Omit<SavingsGoal, 'id'>) => {
      const next: SavingsGoal = { ...item, id: generateId('goal') };
      setGoals((prev) => {
        const updated = [next, ...prev];
        storage.saveGoals(updated);
        return updated;
      });
      if (user && supabase) {
        supabase
          .from('savings_goals')
          .insert({
            user_id: user.id,
            title: next.title,
            target_amount: next.targetAmount,
            saved_amount: next.savedAmount,
            target_date: next.targetDate || null,
          })
          .then(() => {});
      }
    },
    [user]
  );

  const contributeGoal = useCallback(
    (id: string, amount: number) => {
      setGoals((prev) => {
        const updated = prev.map((g) =>
          g.id === id ? { ...g, savedAmount: Math.min(g.targetAmount * 1.5, Math.max(0, g.savedAmount + amount)) } : g
        );
        storage.saveGoals(updated);
        return updated;
      });
      triggerRobotCelebrate();
    },
    [triggerRobotCelebrate]
  );

  const deleteGoal = useCallback((id: string) => {
    setGoals((prev) => {
      const updated = prev.filter((g) => g.id !== id);
      storage.saveGoals(updated);
      return updated;
    });
  }, []);

  const addPlant = useCallback(
    (item: Omit<PlantRecord, 'id'>) => {
      const next: PlantRecord = { ...item, id: generateId('plant') };
      setPlants((prev) => {
        const updated = [next, ...prev];
        storage.savePlants(updated);
        return updated;
      });
      if (user && supabase) {
        supabase
          .from('plant_records')
          .insert({
            user_id: user.id,
            name: next.name,
            species: next.species,
            water_interval_days: next.waterIntervalDays,
            last_watered_at: next.lastWateredAt,
            sunlight: next.sunlight,
            care_notes: next.careNotes,
          })
          .then(() => {});
      }
    },
    [user]
  );

  const markPlantWatered = useCallback(
    (id: string) => {
      setPlants((prev) => {
        const updated = prev.map((p) => (p.id === id ? { ...p, lastWateredAt: new Date().toISOString() } : p));
        storage.savePlants(updated);
        return updated;
      });
      triggerRobotCelebrate();
    },
    [triggerRobotCelebrate]
  );

  const deletePlant = useCallback((id: string) => {
    setPlants((prev) => {
      const updated = prev.filter((p) => p.id !== id);
      storage.savePlants(updated);
      return updated;
    });
  }, []);

  const addLibraryItem = useCallback(
    (item: Omit<LibraryItem, 'id' | 'createdAt'>): LibraryItem => {
      const next: LibraryItem = {
        ...item,
        id: generateId('lib'),
        createdAt: new Date().toISOString(),
      };
      setLibrary((prev) => {
        const updated = [next, ...prev];
        storage.saveLibrary(updated);
        return updated;
      });
      if (user) {
        syncLibraryToCloud(user.id, next).catch(() => {});
      }
      triggerRobotCelebrate();
      return next;
    },
    [user, triggerRobotCelebrate]
  );

  const deleteLibraryItem = useCallback((id: string) => {
    setLibrary((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      storage.saveLibrary(updated);
      return updated;
    });
  }, []);

  const updateWellness = useCallback((updater: (prev: WellnessState) => WellnessState) => {
    setWellness((prev) => {
      const next = updater(prev);
      storage.saveWellness(next);
      return next;
    });
  }, []);

  // Keyboard navigation between hubs when not in modal/input
  useEffect(() => {
    const order: HubId[] = ['scan', 'home', 'today', 'plan'];
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeTool) closeTool();
        else if (assistantOpen) setAssistantOpen(false);
        else if (authModalOpen) setAuthModalOpen(false);
        return;
      }
      if (showIntro || activeTool || assistantOpen || authModalOpen) return;
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowRight') {
        const idx = order.indexOf(activeHub);
        setActiveHub(order[(idx + 1) % order.length]);
      } else if (e.key === 'ArrowLeft') {
        const idx = order.indexOf(activeHub);
        setActiveHub(order[(idx - 1 + order.length) % order.length]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showIntro, activeHub, activeTool, assistantOpen, authModalOpen, setActiveHub, closeTool]);

  const value: AppContextValue = {
    showIntro,
    setShowIntro,
    replayIntro,
    activeHub,
    setActiveHub,
    activeTool,
    openTool,
    closeTool,
    routeContext,
    clearRouteContext,
    robotMood,
    setRobotMood,
    triggerRobotCelebrate,
    assistantOpen,
    setAssistantOpen,
    assistantVoiceAutoStart,
    openAssistantWithVoice,
    clearVoiceAutoStart,
    language,
    setLanguage,
    t,
    accessibility,
    updateAccessibility,
    user,
    authModalOpen,
    setAuthModalOpen,
    isSupabaseConfigured,
    signOut,
    tasks,
    addTask,
    updateTask,
    deleteTask,
    expenses,
    addExpense,
    deleteExpense,
    goals,
    addGoal,
    contributeGoal,
    deleteGoal,
    plants,
    addPlant,
    markPlantWatered,
    deletePlant,
    library,
    addLibraryItem,
    deleteLibraryItem,
    wellness,
    updateWellness,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

export { HUB_MAP };
