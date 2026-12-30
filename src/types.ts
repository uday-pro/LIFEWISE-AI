export type HubId = 'scan' | 'home' | 'today' | 'plan';

export type LanguageCode = 'en' | 'te' | 'hi';

export type ToolId =
  | 'smart-camera'
  | 'translator'
  | 'document-ai'
  | 'scam-check'
  | 'cooking'
  | 'gardening'
  | 'money'
  | 'wellness'
  | 'daily-info'
  | 'live-news'
  | 'travel'
  | 'learning'
  | 'planner'
  | 'library'
  | 'price-finder';

export type RobotMood =
  | 'idle'
  | 'waving'
  | 'jumping'
  | 'thinking'
  | 'celebrating'
  | 'scanning'
  | 'pointing';

export interface AccessibilitySettings {
  highContrast: boolean;
  largeText: boolean;
  reducedMotion: boolean;
}

export interface ToolDefinition {
  id: ToolId;
  hubId: HubId;
  number: number;
  titleKey: string;
  shortTitleKey: string;
  descKey: string;
  iconName: string;
  badge: 'AI + Local' | 'Interactive' | 'Live API' | 'Cloud Sync' | 'AI Powered';
  samplePrompts?: string[];
}

export interface HubDefinition {
  id: HubId;
  index: number;
  numberLabel: string;
  watermark: string;
  navKey: string;
  eyebrowKey: string;
  titleKey: string;
  taglineKey: string;
  descKey: string;
  panelTitleKey: string;
  ctaKey: string;
  statValue: string;
  statLabelKey: string;
  pillKeys: string[];
  accentHex: string;
  accentSoft: string;
  accentGlow: string;
  bgGradient: string;
  orbGradient: string;
  buttonGradient: string;
  buttonTextClass: string;
  borderGlow: string;
  tools: ToolId[];
}

export interface PlannerTask {
  id: string;
  title: string;
  notes?: string;
  dueDate: string;
  priority: 'low' | 'medium' | 'high';
  category: string;
  completed: boolean;
  createdAt: string;
}

export interface ExpenseRecord {
  id: string;
  title: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  date: string;
  notes?: string;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetAmount: number;
  savedAmount: number;
  targetDate?: string;
}

export interface PlantRecord {
  id: string;
  name: string;
  species: string;
  waterIntervalDays: number;
  lastWateredAt: string;
  sunlight: string;
  careNotes: string;
}

export interface LibraryItem {
  id: string;
  contentType: 'document' | 'recipe' | 'travel' | 'scam-check' | 'note' | 'scan' | 'learning';
  title: string;
  summary: string;
  body?: string;
  tags: string[];
  language?: LanguageCode;
  fileName?: string;
  fileSize?: number;
  storagePath?: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  imagePreview?: string;
  isError?: boolean;
  isConfigNotice?: boolean;
  routeSuggestion?: {
    hubId: HubId;
    toolId: ToolId;
    reason: string;
    contextText: string;
  };
}

export interface WellnessState {
  hydrationGlasses: number;
  hydrationGoal: number;
  sleepBedtime: string;
  sleepWakeTime: string;
  habits: Array<{
    id: string;
    label: string;
    completed: boolean;
    streak: number;
  }>;
  lastResetDate: string;
}

export interface RouteContextPayload {
  toolId: ToolId;
  initialText?: string;
  autoSubmit?: boolean;
  targetLang?: string;
  timestamp: number;
}
