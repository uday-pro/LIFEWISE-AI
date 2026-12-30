import React, { useMemo, useState } from 'react';
import {
  Droplets,
  HeartPulse,
  Loader2,
  Moon,
  Plus,
  Sprout,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { callLifewiseAI, fileToBase64 } from '../services/aiService';

/* ---------------- 5. AI COOKING (Upgraded Dish-First Experience) ---------------- */
export { AICookingTool as CookingTool } from './AICookingTool';

/* ---------------- 6. GARDENING ASSISTANT ---------------- */
const PLANT_LIBRARY = [
  { name: 'Holy Basil (Tulsi)', sun: 'Bright direct sun', waterDays: 2, tip: 'Water when top soil feels slightly dry; pinch buds for leafy growth.' },
  { name: 'Snake Plant', sun: 'Low to bright indirect', waterDays: 14, tip: 'Thrives on neglect — avoid overwatering to prevent root rot.' },
  { name: 'Aloe Vera', sun: 'Bright sunny window', waterDays: 10, tip: 'Use sandy fast-draining soil and deep soak infrequently.' },
  { name: 'Mint (Pudina)', sun: 'Partial sun', waterDays: 2, tip: 'Keep soil consistently moist; grow in its own pot as it spreads fast.' },
];

export const GardeningTool: React.FC = () => {
  const { plants, addPlant, markPlantWatered, deletePlant, language } = useApp();
  const [name, setName] = useState('');
  const [species, setSpecies] = useState('');
  const [days, setDays] = useState(3);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handlePlantID = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setAiError(null);
    const conv = await fileToBase64(file);
    const res = await callLifewiseAI({
      task: 'plant-id',
      prompt: 'Identify this plant if possible and give practical care tips: sunlight, watering schedule, soil, and common warning signs.',
      language,
      imageBase64: conv.base64,
      imageMimeType: conv.mimeType,
    });
    setLoading(false);
    if (res.ok && res.text) setAiResult(res.text);
    else setAiError(res.error || 'AI Plant ID requires backend configuration.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-white/75">Track your home plants, watering schedules, and browse quick care guides.</p>
        <label className="inline-flex items-center gap-2 rounded-xl px-4 py-2 bg-gradient-to-r from-emerald-400 to-amber-300 text-[#122607] font-bold text-xs cursor-pointer">
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          <span>Identify Plant Photo (AI)</span>
          <input type="file" accept="image/*" onChange={handlePlantID} className="hidden" />
        </label>
      </div>

      {aiError && <p className="rounded-xl bg-amber-500/12 border border-amber-300/35 p-3 text-xs text-amber-100">{aiError}</p>}
      {aiResult && <div className="rounded-2xl bg-emerald-500/10 border border-emerald-300/30 p-4 text-sm text-white/90 whitespace-pre-wrap">{aiResult}</div>}

      {/* Add Plant Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          addPlant({
            name: name.trim(),
            species: species.trim() || 'Home Plant',
            waterIntervalDays: Math.max(1, Number(days) || 3),
            lastWateredAt: new Date().toISOString(),
            sunlight: 'Indirect bright light',
            careNotes: 'Check topsoil before watering.',
          });
          setName('');
          setSpecies('');
        }}
        className="grid grid-cols-1 sm:grid-cols-4 gap-2.5"
      >
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Plant name (e.g., Curry Leaf)"
          className="sm:col-span-2 rounded-xl bg-white/8 border border-white/15 px-3.5 py-2 text-sm text-white focus:outline-none"
        />
        <input
          type="number"
          min={1}
          max={60}
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          aria-label="Water every N days"
          placeholder="Days"
          className="rounded-xl bg-white/8 border border-white/15 px-3.5 py-2 text-sm text-white focus:outline-none"
        />
        <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 text-[#311b02] font-bold text-sm cursor-pointer">
          <Plus className="w-4 h-4" /> Add Plant
        </button>
      </form>

      {/* Watering Tracker List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {plants.map((p) => {
          const daysSince = Math.floor((Date.now() - new Date(p.lastWateredAt).getTime()) / 86400000);
          const dueIn = p.waterIntervalDays - daysSince;
          const isDue = dueIn <= 0;
          return (
            <div key={p.id} className="rounded-2xl bg-white/6 border border-white/12 p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="font-bold text-white flex items-center gap-2">
                    <Sprout className="w-4 h-4 text-emerald-300" />
                    {p.name}
                  </h4>
                  <p className="text-xs text-white/55">{p.species} · {p.sunlight}</p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                    isDue ? 'bg-amber-400/25 text-amber-200 border border-amber-300/40' : 'bg-emerald-500/20 text-emerald-200'
                  }`}
                >
                  {isDue ? 'Water Today' : `In ${dueIn}d`}
                </span>
              </div>
              <p className="text-xs text-white/70">{p.careNotes}</p>
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => markPlantWatered(p.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 bg-cyan-400/20 hover:bg-cyan-400/30 text-cyan-200 text-xs font-semibold cursor-pointer"
                >
                  <Droplets className="w-3.5 h-3.5" /> Mark Watered
                </button>
                <button
                  type="button"
                  onClick={() => deletePlant(p.id)}
                  aria-label="Delete plant"
                  className="p-1.5 text-white/45 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Reference Plant Library */}
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-white/60">Quick Plant Care Library</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PLANT_LIBRARY.map((item) => (
            <div key={item.name} className="rounded-xl bg-white/4 border border-white/10 p-3 text-xs space-y-1">
              <p className="font-bold text-white">{item.name}</p>
              <p className="text-amber-200/85 flex items-center gap-1"><Sun className="w-3 h-3" /> {item.sun}</p>
              <p className="text-cyan-200/85 flex items-center gap-1"><Droplets className="w-3 h-3" /> Every {item.waterDays} days</p>
              <p className="text-white/60">{item.tip}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ---------------- 7. MONEY MANAGEMENT ---------------- */
const EXPENSE_CATEGORIES = ['Groceries', 'Utilities', 'Transport', 'Dining', 'Health', 'Shopping', 'Salary', 'Other'];
const CAT_COLORS = ['#fbbf24', '#34d399', '#60a5fa', '#fb923c', '#c084fc', '#f472b6', '#2dd4bf', '#94a3b8'];

export const MoneyTool: React.FC = () => {
  const { expenses, addExpense, deleteExpense, goals, addGoal, contributeGoal, deleteGoal } = useApp();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [category, setCategory] = useState('Groceries');
  const [monthlyBudget, setMonthlyBudget] = useState(35000);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');

  const totals = useMemo(() => {
    const income = expenses.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0);
    const spent = expenses.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
    const byCat: Record<string, number> = {};
    expenses
      .filter((e) => e.type === 'expense')
      .forEach((e) => {
        byCat[e.category] = (byCat[e.category] || 0) + e.amount;
      });
    return { income, spent, balance: income - spent, byCat };
  }, [expenses]);

  const catEntries = Object.entries(totals.byCat).sort((a, b) => b[1] - a[1]);
  const budgetPct = Math.min(100, Math.round((totals.spent / Math.max(1, monthlyBudget)) * 100));

  // Build SVG donut slices
  const donutSlices = useMemo(() => {
    const total = totals.spent || 1;
    let accum = 0;
    const circumference = 2 * Math.PI * 42;
    return catEntries.map(([cat, val], idx) => {
      const frac = val / total;
      const dash = frac * circumference;
      const offset = -accum * circumference;
      accum += frac;
      return { cat, val, dash, offset, color: CAT_COLORS[idx % CAT_COLORS.length] };
    });
  }, [catEntries, totals.spent]);

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl bg-emerald-500/12 border border-emerald-400/30 p-4">
          <p className="text-xs text-emerald-200/80 uppercase font-bold tracking-wider">Income</p>
          <p className="text-2xl font-extrabold text-white mt-1">₹{totals.income.toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-2xl bg-rose-500/12 border border-rose-400/30 p-4">
          <p className="text-xs text-rose-200/80 uppercase font-bold tracking-wider">Expenses</p>
          <p className="text-2xl font-extrabold text-white mt-1">₹{totals.spent.toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-2xl bg-amber-500/12 border border-amber-300/30 p-4">
          <p className="text-xs text-amber-200/80 uppercase font-bold tracking-wider">Net Balance</p>
          <p className="text-2xl font-extrabold text-white mt-1">₹{totals.balance.toLocaleString('en-IN')}</p>
        </div>
      </div>

      {/* Add Transaction */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const num = Number(amount);
          if (!title.trim() || !Number.isFinite(num) || num <= 0) return;
          addExpense({
            title: title.trim(),
            amount: num,
            type,
            category,
            date: new Date().toISOString().slice(0, 10),
          });
          setTitle('');
          setAmount('');
        }}
        className="grid grid-cols-2 sm:grid-cols-6 gap-2.5"
      >
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Description"
          className="col-span-2 rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white focus:outline-none"
        />
        <input
          type="number"
          required
          min={1}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="₹ Amount"
          className="rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white focus:outline-none"
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as 'expense' | 'income')}
          className="rounded-xl bg-white/8 border border-white/15 px-2.5 py-2 text-sm text-white"
        >
          <option value="expense" className="bg-slate-900">Expense</option>
          <option value="income" className="bg-slate-900">Income</option>
        </select>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl bg-white/8 border border-white/15 px-2.5 py-2 text-sm text-white"
        >
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c} className="bg-slate-900">{c}</option>
          ))}
        </select>
        <button type="submit" className="rounded-xl bg-amber-400 text-[#311b02] font-bold text-sm cursor-pointer">
          + Log
        </button>
      </form>

      {/* Chart + Budget */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white/6 border border-white/12 p-4 flex items-center gap-5">
          <svg viewBox="0 0 110 110" className="w-28 h-28 shrink-0 -rotate-90">
            <circle cx="55" cy="55" r="42" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="14" />
            {donutSlices.map((s) => (
              <circle
                key={s.cat}
                cx="55"
                cy="55"
                r="42"
                fill="none"
                stroke={s.color}
                strokeWidth="14"
                strokeDasharray={`${s.dash} ${2 * Math.PI * 42}`}
                strokeDashoffset={s.offset}
              />
            ))}
          </svg>
          <div className="space-y-1.5 flex-1 min-w-0 text-xs">
            <p className="font-bold uppercase tracking-wider text-white/60 mb-2">Spending by Category</p>
            {catEntries.length === 0 ? (
              <p className="text-white/45">Add an expense to see breakdown.</p>
            ) : (
              catEntries.slice(0, 5).map(([cat, val], i) => (
                <div key={cat} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 truncate text-white/85">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: CAT_COLORS[i % CAT_COLORS.length] }} />
                    {cat}
                  </span>
                  <span className="font-semibold text-white">₹{val.toLocaleString('en-IN')}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white/6 border border-white/12 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-white/65">Monthly Budget</p>
            <input
              type="number"
              min={1000}
              value={monthlyBudget}
              onChange={(e) => setMonthlyBudget(Number(e.target.value) || 1000)}
              aria-label="Monthly budget amount"
              className="w-28 rounded-lg bg-white/10 px-2.5 py-1 text-right text-xs text-white font-semibold"
            />
          </div>
          <div className="w-full h-3.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${budgetPct > 90 ? 'bg-rose-400' : 'bg-amber-400'}`}
              style={{ width: `${budgetPct}%` }}
            />
          </div>
          <p className="text-xs text-white/70">
            Used <strong>{budgetPct}%</strong> (₹{totals.spent.toLocaleString('en-IN')} of ₹{monthlyBudget.toLocaleString('en-IN')})
          </p>
        </div>
      </div>

      {/* Savings Goals */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-white/65">Savings Goals</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!goalTitle.trim() || !Number(goalTarget)) return;
              addGoal({ title: goalTitle.trim(), targetAmount: Number(goalTarget), savedAmount: 0 });
              setGoalTitle('');
              setGoalTarget('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="New goal"
              className="w-32 rounded-lg bg-white/8 border border-white/15 px-2.5 py-1 text-xs text-white"
            />
            <input
              type="number"
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              placeholder="Target ₹"
              className="w-24 rounded-lg bg-white/8 border border-white/15 px-2.5 py-1 text-xs text-white"
            />
            <button type="submit" className="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1 text-xs font-semibold text-white cursor-pointer">
              Add
            </button>
          </form>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {goals.map((g) => {
            const pct = Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100));
            return (
              <div key={g.id} className="rounded-2xl bg-white/6 border border-white/12 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-white">{g.title}</span>
                  <button type="button" onClick={() => deleteGoal(g.id)} className="text-white/40 hover:text-rose-300 cursor-pointer" aria-label="Delete goal">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-emerald-400" style={{ width: `${pct}%` }} />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-white/75">₹{g.savedAmount.toLocaleString('en-IN')} / ₹{g.targetAmount.toLocaleString('en-IN')} ({pct}%)</span>
                  <button
                    type="button"
                    onClick={() => contributeGoal(g.id, 1000)}
                    className="rounded-lg bg-amber-400/20 hover:bg-amber-400/35 px-2.5 py-1 text-amber-200 font-semibold cursor-pointer"
                  >
                    + ₹1,000
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="rounded-2xl bg-white/5 border border-white/10 overflow-hidden">
        <div className="px-4 py-2.5 border-b border-white/10 text-xs font-bold uppercase tracking-wider text-white/60">
          Recent Entries
        </div>
        <div className="divide-y divide-white/8 max-h-56 overflow-y-auto">
          {expenses.map((item) => (
            <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm">
              <div className="min-w-0">
                <p className="text-white font-medium truncate">{item.title}</p>
                <p className="text-xs text-white/50">{item.category} · {item.date}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className={`font-bold ${item.type === 'income' ? 'text-emerald-300' : 'text-rose-200'}`}>
                  {item.type === 'income' ? '+' : '-'}₹{item.amount.toLocaleString('en-IN')}
                </span>
                <button type="button" onClick={() => deleteExpense(item.id)} className="text-white/40 hover:text-rose-300 cursor-pointer" aria-label="Delete entry">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ---------------- 8. WELLNESS ASSISTANT ---------------- */
export const WellnessTool: React.FC = () => {
  const { wellness, updateWellness, triggerRobotCelebrate } = useApp();
  const [newHabit, setNewHabit] = useState('');

  const pct = Math.min(100, Math.round((wellness.hydrationGlasses / Math.max(1, wellness.hydrationGoal)) * 100));

  const sleepHours = useMemo(() => {
    const [bh, bm] = wellness.sleepBedtime.split(':').map(Number);
    const [wh, wm] = wellness.sleepWakeTime.split(':').map(Number);
    if ([bh, bm, wh, wm].some(Number.isNaN)) return 8;
    let diff = wh * 60 + wm - (bh * 60 + bm);
    if (diff <= 0) diff += 24 * 60;
    return Math.round((diff / 60) * 10) / 10;
  }, [wellness.sleepBedtime, wellness.sleepWakeTime]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-amber-300/30 bg-amber-500/10 p-3.5 text-xs text-amber-100 flex items-center gap-2.5">
        <HeartPulse className="w-4 h-4 text-amber-300 shrink-0" />
        <span>General wellness &amp; habit tracking only — LIFEWISE AI does not provide medical advice or diagnose conditions.</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Hydration Tracker */}
        <div className="rounded-2xl bg-white/6 border border-white/12 p-5 flex items-center gap-5">
          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="10" />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="#22d3ee"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${(pct / 100) * 2 * Math.PI * 42} ${2 * Math.PI * 42}`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-extrabold text-white">{wellness.hydrationGlasses}/{wellness.hydrationGoal}</span>
              <span className="text-[10px] text-cyan-200 uppercase">cups</span>
            </div>
          </div>
          <div className="space-y-2.5">
            <h4 className="font-bold text-white flex items-center gap-2">
              <Droplets className="w-4 h-4 text-cyan-300" /> Hydration Goal
            </h4>
            <p className="text-xs text-white/65">Approx. {wellness.hydrationGlasses * 250} ml logged today.</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  updateWellness((prev) => ({
                    ...prev,
                    hydrationGlasses: Math.max(0, prev.hydrationGlasses - 1),
                  }));
                }}
                className="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                -1
              </button>
              <button
                type="button"
                onClick={() => {
                  updateWellness((prev) => ({
                    ...prev,
                    hydrationGlasses: prev.hydrationGlasses + 1,
                  }));
                  if (wellness.hydrationGlasses + 1 === wellness.hydrationGoal) triggerRobotCelebrate();
                }}
                className="rounded-lg bg-cyan-400 text-[#05242e] px-3.5 py-1.5 text-xs font-bold cursor-pointer"
              >
                +1 Glass
              </button>
            </div>
          </div>
        </div>

        {/* Sleep Routine */}
        <div className="rounded-2xl bg-white/6 border border-white/12 p-5 space-y-3">
          <h4 className="font-bold text-white flex items-center gap-2">
            <Moon className="w-4 h-4 text-purple-300" /> Sleep Routine Planner
          </h4>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-white/65 space-y-1">
              <span>Bedtime</span>
              <input
                type="time"
                value={wellness.sleepBedtime}
                onChange={(e) => updateWellness((p) => ({ ...p, sleepBedtime: e.target.value }))}
                className="w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="text-xs text-white/65 space-y-1">
              <span>Wake Up</span>
              <input
                type="time"
                value={wellness.sleepWakeTime}
                onChange={(e) => updateWellness((p) => ({ ...p, sleepWakeTime: e.target.value }))}
                className="w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-sm text-white"
              />
            </label>
          </div>
          <p className="text-xs text-amber-100/90">
            Planned rest window: <strong>{sleepHours} hours</strong> {sleepHours >= 7 && sleepHours <= 9 ? '— right inside a balanced adult range!' : '— consider aiming for 7–9 hours when possible.'}
          </p>
        </div>
      </div>

      {/* Daily Habits */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-white/65">Daily Wellness Habits</h4>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newHabit.trim()) return;
              updateWellness((prev) => ({
                ...prev,
                habits: [
                  ...prev.habits,
                  { id: `hab-${Date.now()}`, label: newHabit.trim(), completed: false, streak: 0 },
                ],
              }));
              setNewHabit('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={newHabit}
              onChange={(e) => setNewHabit(e.target.value)}
              placeholder="Add habit..."
              className="rounded-lg bg-white/8 border border-white/15 px-3 py-1.5 text-xs text-white"
            />
            <button type="submit" className="rounded-lg bg-amber-400 text-[#311b02] font-bold text-xs px-3 cursor-pointer">
              Add
            </button>
          </form>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {wellness.habits.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => {
                updateWellness((prev) => ({
                  ...prev,
                  habits: prev.habits.map((item) =>
                    item.id === h.id
                      ? { ...item, completed: !item.completed, streak: !item.completed ? item.streak + 1 : Math.max(0, item.streak - 1) }
                      : item
                  ),
                }));
                if (!h.completed) triggerRobotCelebrate();
              }}
              className={`rounded-xl px-4 py-3 border text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                h.completed
                  ? 'bg-emerald-500/18 border-emerald-300/45 text-white'
                  : 'bg-white/6 border-white/12 text-white/85 hover:bg-white/10'
              }`}
            >
              <span className="text-sm font-medium">{h.label}</span>
              <span className="text-xs font-bold text-amber-200">{h.streak}d streak</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
