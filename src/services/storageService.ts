import { supabase } from '../lib/supabase';
import type {
  ExpenseRecord,
  LibraryItem,
  PlannerTask,
  PlantRecord,
  SavingsGoal,
  WellnessState,
} from '../types';

const KEYS = {
  tasks: 'lifewise_tasks_v1',
  expenses: 'lifewise_expenses_v1',
  goals: 'lifewise_goals_v1',
  plants: 'lifewise_plants_v1',
  library: 'lifewise_library_v1',
  wellness: 'lifewise_wellness_v1',
  chat: 'lifewise_chat_v1',
  prefs: 'lifewise_prefs_v1',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors silently
  }
}

const todayISO = () => new Date().toISOString().slice(0, 10);

export const DEFAULT_TASKS: PlannerTask[] = [
  {
    id: 'task-1',
    title: 'Review monthly electricity bill',
    notes: 'Use Document AI or Scam Check if SMS arrives.',
    dueDate: todayISO(),
    priority: 'high',
    category: 'Bills',
    completed: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'task-2',
    title: 'Water balcony basil & money plant',
    notes: 'Check soil moisture first.',
    dueDate: todayISO(),
    priority: 'medium',
    category: 'Home',
    completed: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'task-3',
    title: 'Plan weekend healthy lunch menu',
    dueDate: todayISO(),
    priority: 'low',
    category: 'Personal',
    completed: true,
    createdAt: new Date().toISOString(),
  },
];

export const DEFAULT_EXPENSES: ExpenseRecord[] = [
  { id: 'exp-1', title: 'Monthly Salary', amount: 65000, type: 'income', category: 'Salary', date: todayISO() },
  { id: 'exp-2', title: 'Fresh Groceries', amount: 4200, type: 'expense', category: 'Groceries', date: todayISO() },
  { id: 'exp-3', title: 'Electricity & Fiber', amount: 2650, type: 'expense', category: 'Utilities', date: todayISO() },
  { id: 'exp-4', title: 'Metro & Fuel', amount: 1850, type: 'expense', category: 'Transport', date: todayISO() },
];

export const DEFAULT_GOALS: SavingsGoal[] = [
  { id: 'goal-1', title: 'Emergency Fund', targetAmount: 100000, savedAmount: 62000, targetDate: '2027-06-01' },
  { id: 'goal-2', title: 'Family Weekend Trip', targetAmount: 25000, savedAmount: 14500, targetDate: '2027-03-15' },
];

export const DEFAULT_PLANTS: PlantRecord[] = [
  {
    id: 'plant-1',
    name: 'Holy Basil (Tulsi)',
    species: 'Ocimum tenuiflorum',
    waterIntervalDays: 2,
    lastWateredAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    sunlight: 'Bright direct sun (4–6 hrs)',
    careNotes: 'Keep soil evenly moist, pinch flower tops for bushier growth.',
  },
  {
    id: 'plant-2',
    name: 'Money Plant (Pothos)',
    species: 'Epipremnum aureum',
    waterIntervalDays: 5,
    lastWateredAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    sunlight: 'Indirect bright light',
    careNotes: 'Allow top 1 inch of soil to dry before watering again.',
  },
];

export const DEFAULT_WELLNESS: WellnessState = {
  hydrationGlasses: 4,
  hydrationGoal: 8,
  sleepBedtime: '22:30',
  sleepWakeTime: '06:30',
  habits: [
    { id: 'hab-1', label: '20-min morning walk', completed: true, streak: 6 },
    { id: 'hab-2', label: '5-min mindful breathing', completed: false, streak: 3 },
    { id: 'hab-3', label: 'Screen-free 30 min before bed', completed: false, streak: 2 },
    { id: 'hab-4', label: 'Fruit or leafy greens meal', completed: true, streak: 4 },
  ],
  lastResetDate: todayISO(),
};

export const DEFAULT_LIBRARY: LibraryItem[] = [
  {
    id: 'lib-1',
    contentType: 'note',
    title: 'Welcome to Your LIFEWISE Vault',
    summary: 'Save documents, recipes, travel plans, scam checks, and learning notes in one searchable workspace.',
    body: 'Connect your Supabase project in .env to automatically sync every item privately across devices using Row Level Security.',
    tags: ['welcome', 'cloud-ready'],
    createdAt: new Date().toISOString(),
  },
];

export const storage = {
  getTasks: (): PlannerTask[] => safeRead(KEYS.tasks, DEFAULT_TASKS),
  saveTasks: (tasks: PlannerTask[]) => safeWrite(KEYS.tasks, tasks),

  getExpenses: (): ExpenseRecord[] => safeRead(KEYS.expenses, DEFAULT_EXPENSES),
  saveExpenses: (items: ExpenseRecord[]) => safeWrite(KEYS.expenses, items),

  getGoals: (): SavingsGoal[] => safeRead(KEYS.goals, DEFAULT_GOALS),
  saveGoals: (items: SavingsGoal[]) => safeWrite(KEYS.goals, items),

  getPlants: (): PlantRecord[] => safeRead(KEYS.plants, DEFAULT_PLANTS),
  savePlants: (items: PlantRecord[]) => safeWrite(KEYS.plants, items),

  getLibrary: (): LibraryItem[] => safeRead(KEYS.library, DEFAULT_LIBRARY),
  saveLibrary: (items: LibraryItem[]) => safeWrite(KEYS.library, items),

  getWellness: (): WellnessState => {
    const w = safeRead<WellnessState>(KEYS.wellness, DEFAULT_WELLNESS);
    if (w.lastResetDate !== todayISO()) {
      return {
        ...w,
        hydrationGlasses: 0,
        habits: w.habits.map((h) => ({ ...h, completed: false })),
        lastResetDate: todayISO(),
      };
    }
    return w;
  },
  saveWellness: (state: WellnessState) => safeWrite(KEYS.wellness, state),
};

// Optional Supabase cloud sync helpers when user is authenticated
export async function syncTaskToCloud(userId: string, task: PlannerTask): Promise<void> {
  if (!supabase) return;
  await supabase.from('planner_tasks').upsert({
    id: isUuid(task.id) ? task.id : undefined,
    user_id: userId,
    title: task.title,
    notes: task.notes || null,
    due_date: task.dueDate,
    priority: task.priority,
    category: task.category,
    completed: task.completed,
  });
}

export async function syncLibraryToCloud(userId: string, item: LibraryItem): Promise<void> {
  if (!supabase) return;
  await supabase.from('saved_content').insert({
    user_id: userId,
    content_type: item.contentType,
    title: item.title,
    summary: item.summary,
    body: item.body || null,
    tags: item.tags,
    storage_path: item.storagePath || null,
  });
}

export async function uploadUserFileToStorage(
  userId: string,
  file: File
): Promise<{ path?: string; error?: string }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${userId}/${Date.now()}_${safeName}`;
  const { error } = await supabase.storage.from('user-files').upload(path, file, {
    cacheControl: '3600',
    upsert: true,
  });
  if (error) return { error: error.message };
  return { path };
}

function isUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
