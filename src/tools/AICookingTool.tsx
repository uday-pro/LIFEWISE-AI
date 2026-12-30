import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChefHat,
  Circle,
  Clock,
  Copy,
  Flame,
  Leaf,
  Lightbulb,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Users,
  Utensils,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { supabase } from '../lib/supabase';
import { callLifewiseAI, isAIConfigured } from '../services/aiService';
import { LifewiseRobot } from '../components/LifewiseRobot';
import { ConfigNoticeBanner } from '../components/ConfigNoticeBanner';

/* ---------------- TYPES ---------------- */
interface RecipeIngredient {
  name: string;
  quantity: number | null;
  unit: string;
  notes?: string;
  substitute?: string;
}

interface RecipeStep {
  stepNumber: number;
  title: string;
  instruction: string;
  durationMinutes?: number | null;
}

interface RecipeNutrition {
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
}

interface GeneratedRecipe {
  dishName: string;
  cuisine: string;
  diet: 'Vegetarian' | 'Non-Vegetarian';
  description: string;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  totalTimeMinutes: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  baseServings: number;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  tips: string[];
  nutritionPerServing: RecipeNutrition;
}

interface FollowUpMessage {
  role: 'user' | 'assistant';
  content: string;
  isError?: boolean;
}

/* ---------------- CURATED DISH SUGGESTIONS ---------------- */
const SUGGESTED_DISHES: Array<{
  name: string;
  cuisine: string;
  diet: 'Vegetarian' | 'Non-Vegetarian';
  gradient: string;
  accent: string;
  tag: string;
}> = [
  { name: 'Chicken Biryani', cuisine: 'Indian', diet: 'Non-Vegetarian', gradient: 'from-[#5a2a0a] via-[#3a1906] to-[#1a0c04]', accent: '#fbbf24', tag: 'Saffron & Spiced' },
  { name: 'Vegetable Biryani', cuisine: 'Indian', diet: 'Vegetarian', gradient: 'from-[#1f4224] via-[#2c2f0c] to-[#141706]', accent: '#86efac', tag: 'Fragrant Rice' },
  { name: 'Paneer Butter Masala', cuisine: 'North Indian', diet: 'Vegetarian', gradient: 'from-[#6b2d0c] via-[#4a1a08] to-[#1d0b05]', accent: '#fdba74', tag: 'Rich & Creamy' },
  { name: 'Masala Dosa', cuisine: 'South Indian', diet: 'Vegetarian', gradient: 'from-[#5e3b09] via-[#3b2205] to-[#180f04]', accent: '#fde047', tag: 'Crispy Classic' },
  { name: 'Fried Rice', cuisine: 'Indo-Chinese', diet: 'Vegetarian', gradient: 'from-[#4d3311] via-[#2f1d0b] to-[#160f06]', accent: '#fcd34d', tag: 'Smoky Wok' },
  { name: 'Chicken Curry', cuisine: 'Indian', diet: 'Non-Vegetarian', gradient: 'from-[#612113] via-[#3f140a] to-[#1a0906]', accent: '#fca5a5', tag: 'Home Comfort' },
  { name: 'Pizza', cuisine: 'Italian', diet: 'Vegetarian', gradient: 'from-[#632412] via-[#3d1709] to-[#180a05]', accent: '#fb923c', tag: 'Wood-Fired' },
  { name: 'Pasta', cuisine: 'Italian', diet: 'Vegetarian', gradient: 'from-[#593a12] via-[#36220a] to-[#170f05]', accent: '#fde68a', tag: 'Creamy Herb' },
  { name: 'Idli and Sambar', cuisine: 'South Indian', diet: 'Vegetarian', gradient: 'from-[#284737] via-[#1b3124] to-[#0f1a14]', accent: '#6ee7b7', tag: 'Light & Steamed' },
  { name: 'Vegetable Pulao', cuisine: 'Indian', diet: 'Vegetarian', gradient: 'from-[#3c4614] via-[#252b0c] to-[#121606]', accent: '#bef264', tag: 'One-Pot Meal' },
];

const CUISINES = [
  'Any',
  'Indian',
  'South Indian',
  'North Indian',
  'Indo-Chinese',
  'Italian',
  'Continental',
  'Mexican',
];

function getHeroThemeForDish(dishName: string, cuisine: string): { gradient: string; accent: string } {
  const n = `${dishName} ${cuisine}`.toLowerCase();
  const match = SUGGESTED_DISHES.find((d) => n.includes(d.name.toLowerCase()));
  if (match) return { gradient: match.gradient, accent: match.accent };
  if (n.includes('dosa') || n.includes('idli') || n.includes('south')) {
    return { gradient: 'from-[#284737] via-[#3b2205] to-[#140f06]', accent: '#6ee7b7' };
  }
  if (n.includes('pizza') || n.includes('pasta') || n.includes('italian')) {
    return { gradient: 'from-[#632412] via-[#3d1709] to-[#180a05]', accent: '#fb923c' };
  }
  return { gradient: 'from-[#5a2a0a] via-[#3a1906] to-[#1a0c04]', accent: '#fbbf24' };
}

function formatQuantity(qty: number | null, scale: number): string {
  if (qty === null || !Number.isFinite(qty) || qty <= 0) return 'To taste';
  const scaled = qty * scale;
  if (scaled >= 10) return String(Math.round(scaled));
  const rounded = Math.round(scaled * 4) / 4;
  const whole = Math.floor(rounded);
  const frac = rounded - whole;
  const fracMap: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' };
  const fStr = fracMap[String(frac)] || '';
  if (whole === 0 && fStr) return fStr;
  if (fStr) return `${whole} ${fStr}`;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace(/\.0$/, '');
}

function parseRecipeJson(rawText: string, fallbackDish: string, fallbackServings: number, fallbackDiet: string): GeneratedRecipe | null {
  try {
    let cleaned = rawText.trim();
    // Strip markdown code fences if present
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    // Extract outer JSON object if wrapped in commentary
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      cleaned = cleaned.slice(firstBrace, lastBrace + 1);
    }

    const data = JSON.parse(cleaned) as Partial<GeneratedRecipe> & { servings?: number };
    if (!data || !Array.isArray(data.ingredients) || !Array.isArray(data.steps) || data.ingredients.length === 0) {
      return null;
    }

    const baseServings = Number(data.servings || data.baseServings || fallbackServings) || fallbackServings;
    const prep = Math.max(1, Number(data.prepTimeMinutes) || 15);
    const cook = Math.max(1, Number(data.cookTimeMinutes) || 25);

    return {
      dishName: String(data.dishName || fallbackDish),
      cuisine: String(data.cuisine || 'Homestyle'),
      diet:
        data.diet === 'Non-Vegetarian' || fallbackDiet === 'Non-Vegetarian'
          ? 'Non-Vegetarian'
          : 'Vegetarian',
      description: String(data.description || `Fresh homemade ${fallbackDish} tailored for ${baseServings} servings.`),
      prepTimeMinutes: prep,
      cookTimeMinutes: cook,
      totalTimeMinutes: Number(data.totalTimeMinutes) || prep + cook,
      difficulty:
        data.difficulty === 'Hard' || data.difficulty === 'Easy' ? data.difficulty : 'Medium',
      baseServings,
      ingredients: data.ingredients.map((ing) => ({
        name: String(ing.name || '').trim(),
        quantity:
          typeof ing.quantity === 'number' && Number.isFinite(ing.quantity)
            ? ing.quantity
            : typeof ing.quantity === 'string' && Number.isFinite(parseFloat(ing.quantity))
            ? parseFloat(ing.quantity)
            : null,
        unit: String(ing.unit || '').trim(),
        notes: ing.notes ? String(ing.notes) : undefined,
        substitute: ing.substitute ? String(ing.substitute) : undefined,
      })).filter((i) => Boolean(i.name)),
      steps: data.steps.map((st, idx) => ({
        stepNumber: Number(st.stepNumber) || idx + 1,
        title: String(st.title || `Step ${idx + 1}`),
        instruction: String(st.instruction || ''),
        durationMinutes: typeof st.durationMinutes === 'number' ? st.durationMinutes : null,
      })).filter((s) => Boolean(s.instruction)),
      tips: Array.isArray(data.tips) ? data.tips.map((t) => String(t)).filter(Boolean) : [],
      nutritionPerServing: {
        calories: String(data.nutritionPerServing?.calories || '~380 kcal'),
        protein: String(data.nutritionPerServing?.protein || '~14 g'),
        carbs: String(data.nutritionPerServing?.carbs || '~48 g'),
        fat: String(data.nutritionPerServing?.fat || '~12 g'),
        fiber: String(data.nutritionPerServing?.fiber || '~5 g'),
      },
    };
  } catch {
    return null;
  }
}

export const AICookingTool: React.FC = () => {
  const { language, addLibraryItem, user, triggerRobotCelebrate, routeContext, clearRouteContext } = useApp();

  // Dish-first inputs
  const [dishQuery, setDishQuery] = useState('');
  const handledRouteTsRef = useRef<number | null>(null);

  // Pre-fill dish from voice command — auto-generates recipe strictly once per command!
  useEffect(() => {
    if (
      routeContext?.toolId === 'cooking' &&
      routeContext.initialText &&
      handledRouteTsRef.current !== routeContext.timestamp
    ) {
      handledRouteTsRef.current = routeContext.timestamp;
      const dish = routeContext.initialText.slice(0, 80);
      const shouldSubmit = Boolean(routeContext.autoSubmit);
      setDishQuery(dish);
      clearRouteContext();
      if (shouldSubmit) {
        window.setTimeout(() => {
          generateRecipe({ dish });
        }, 60);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeContext, clearRouteContext]);
  const [cuisine, setCuisine] = useState('Any');
  const [dietPref, setDietPref] = useState<'All' | 'Vegetarian' | 'Non-Vegetarian'>('All');
  const [servings, setServings] = useState(2);

  // Generated recipe state
  const [recipe, setRecipe] = useState<GeneratedRecipe | null>(null);
  const [displayServings, setDisplayServings] = useState(2);
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [doneSteps, setDoneSteps] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedToLibrary, setSavedToLibrary] = useState(false);
  const [copiedList, setCopiedList] = useState(false);

  // Follow-up AI Cooking Assistant Q&A
  const [qaInput, setQaInput] = useState('');
  const [qaMessages, setQaMessages] = useState<FollowUpMessage[]>([]);
  const [qaLoading, setQaLoading] = useState(false);

  const scaleFactor = useMemo(() => {
    if (!recipe) return 1;
    return displayServings / Math.max(1, recipe.baseServings);
  }, [recipe, displayServings]);

  const checkedCount = useMemo(
    () => Object.values(checkedIngredients).filter(Boolean).length,
    [checkedIngredients]
  );

  const generateRecipe = async (overrides?: {
    dish?: string;
    cuisine?: string;
    diet?: 'All' | 'Vegetarian' | 'Non-Vegetarian';
    servings?: number;
  }) => {
    const targetDish = (overrides?.dish ?? dishQuery).trim();
    if (!targetDish) {
      setError('Please enter a dish name or pick one of the suggested dishes below.');
      return;
    }

    const targetCuisine = overrides?.cuisine ?? cuisine;
    const targetDiet = overrides?.diet ?? dietPref;
    const targetServings = overrides?.servings ?? servings;

    setDishQuery(targetDish);
    setLoading(true);
    setError(null);
    setSavedToLibrary(false);
    setCheckedIngredients({});
    setDoneSteps({});
    setQaMessages([]);

    const prompt = `Create a complete, authentic, beginner-friendly recipe for "${targetDish}" for exactly ${targetServings} servings.
Cuisine preference: ${targetCuisine === 'Any' ? 'Most authentic cuisine for this dish' : targetCuisine}.
Dietary preference: ${targetDiet === 'All' ? 'Match the dish naturally (Vegetarian or Non-Vegetarian)' : targetDiet}.

Return ONLY valid JSON (no markdown fences, no extra prose) matching this exact schema:
{
  "dishName": "string",
  "cuisine": "string",
  "diet": "Vegetarian" or "Non-Vegetarian",
  "description": "1-2 appetizing sentences",
  "prepTimeMinutes": number,
  "cookTimeMinutes": number,
  "totalTimeMinutes": number,
  "difficulty": "Easy" or "Medium" or "Hard",
  "baseServings": ${targetServings},
  "ingredients": [
    {
      "name": "string",
      "quantity": number or null (use null only for 'to taste'),
      "unit": "cups|tbsp|tsp|g|kg|ml|pieces|cloves|inches|pinch|sprigs|to taste",
      "notes": "optional prep note like finely sliced",
      "substitute": "optional substitution if unavailable"
    }
  ],
  "steps": [
    {
      "stepNumber": 1,
      "title": "Short step title",
      "instruction": "Clear beginner-friendly cooking instruction",
      "durationMinutes": number or null
    }
  ],
  "tips": ["3-4 useful chef tips"],
  "nutritionPerServing": {
    "calories": "~450 kcal",
    "protein": "~28 g",
    "carbs": "~52 g",
    "fat": "~14 g",
    "fiber": "~4 g"
  }
}`;

    const res = await callLifewiseAI({
      task: 'cooking',
      language,
      systemInstruction:
        'You are the LIFEWISE AI Master Chef. Always return complete, realistic, accurate ingredient quantities scaled for the requested serving size. Return strictly valid JSON with no markdown wrappers.',
      prompt,
    });

    setLoading(false);

    if (!res.ok || !res.text) {
      setError(res.error || 'Could not generate recipe right now. Please try again.');
      return;
    }

    const parsed = parseRecipeJson(res.text, targetDish, targetServings, targetDiet);
    if (!parsed) {
      setError('The AI response was incomplete or not in recipe format. Please tap Regenerate Recipe to try again.');
      return;
    }

    setRecipe(parsed);
    setDisplayServings(parsed.baseServings);
    triggerRobotCelebrate();
  };

  const handleSaveRecipe = async () => {
    if (!recipe) return;

    const scaledIngredients = recipe.ingredients.map((i) => ({
      name: i.name,
      quantity: formatQuantity(i.quantity, scaleFactor),
      unit: i.unit,
      substitute: i.substitute || null,
    }));

    const summaryText = `${recipe.cuisine} · ${recipe.diet} · ${displayServings} servings · ${recipe.totalTimeMinutes} min`;
    const bodyText = [
      recipe.description,
      '',
      `Servings: ${displayServings} | Prep: ${recipe.prepTimeMinutes}m | Cook: ${recipe.cookTimeMinutes}m | Difficulty: ${recipe.difficulty}`,
      '',
      'Ingredients:',
      ...scaledIngredients.map(
        (i) => `- ${i.quantity}${i.unit && i.quantity !== 'To taste' ? ` ${i.unit}` : ''} ${i.name}${i.substitute ? ` (Sub: ${i.substitute})` : ''}`
      ),
      '',
      'Instructions:',
      ...recipe.steps.map((s) => `${s.stepNumber}. ${s.title}: ${s.instruction}`),
      '',
      ...(recipe.tips.length ? ['Tips:', ...recipe.tips.map((tip) => `• ${tip}`)] : []),
    ].join('\n');

    addLibraryItem({
      contentType: 'recipe',
      title: recipe.dishName,
      summary: summaryText,
      body: bodyText,
      tags: ['recipe', recipe.diet.toLowerCase(), recipe.cuisine.toLowerCase()],
    });

    // Also persist directly into Supabase saved_recipes when authenticated
    if (supabase && user) {
      await supabase
        .from('saved_recipes')
        .insert({
          user_id: user.id,
          title: recipe.dishName,
          description: recipe.description,
          prep_minutes: recipe.totalTimeMinutes,
          dietary_tags: [recipe.diet, recipe.cuisine, recipe.difficulty],
          ingredients: scaledIngredients,
          instructions: recipe.steps,
        })
        .then(() => {});
    }

    setSavedToLibrary(true);
    triggerRobotCelebrate();
  };

  const handleCopyIngredients = () => {
    if (!recipe) return;
    const text = recipe.ingredients
      .map(
        (i) =>
          `${checkedIngredients[recipe.ingredients.indexOf(i)] ? '[x]' : '[ ]'} ${formatQuantity(i.quantity, scaleFactor)}${i.unit && i.quantity !== null ? ` ${i.unit}` : ''} ${i.name}`
      )
      .join('\n');
    navigator.clipboard?.writeText(`${recipe.dishName} (${displayServings} servings)\n\n${text}`);
    setCopiedList(true);
    window.setTimeout(() => setCopiedList(false), 1800);
  };

  const askChefFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipe || !qaInput.trim() || qaLoading) return;
    const question = qaInput.trim();
    setQaInput('');
    setQaMessages((prev) => [...prev, { role: 'user', content: question }]);
    setQaLoading(true);

    const res = await callLifewiseAI({
      task: 'cooking',
      language,
      context: `Recipe: ${recipe.dishName} (${recipe.cuisine}, ${recipe.diet}, ${displayServings} servings)\nIngredients: ${recipe.ingredients
        .map((i) => `${formatQuantity(i.quantity, scaleFactor)} ${i.unit} ${i.name}`)
        .join(', ')}\nSteps: ${recipe.steps.map((s) => `${s.stepNumber}. ${s.instruction}`).join(' ')}`,
      prompt: `Answer this follow-up cooking question clearly and briefly: ${question}`,
    });

    setQaLoading(false);
    if (res.ok && res.text) {
      setQaMessages((prev) => [...prev, { role: 'assistant', content: res.text || '' }]);
    } else {
      setQaMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.error || 'Could not answer right now.', isError: true },
      ]);
    }
  };

  const heroTheme = recipe
    ? getHeroThemeForDish(recipe.dishName, recipe.cuisine)
    : { gradient: 'from-[#5a2a0a] via-[#3a1906] to-[#1a0c04]', accent: '#fbbf24' };

  return (
    <div className="space-y-6">
      {!isAIConfigured && (
        <ConfigNoticeBanner
          title="AI Cooking Backend Not Configured"
          message="Set VITE_AI_ENDPOINT in .env pointing to your deployed lifewise-ai Supabase Edge Function to generate live Gemini recipes."
        />
      )}

      {/* Dish-First Hero Composer */}
      <div className="relative overflow-hidden rounded-3xl border border-amber-300/25 bg-gradient-to-br from-[#2d1804]/90 via-[#1f1206]/90 to-[#140d07]/95 p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-12 w-56 h-56 rounded-full bg-amber-400/15 blur-3xl" aria-hidden="true" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300 flex items-center gap-1.5">
              <ChefHat className="w-3.5 h-3.5" /> LIFEWISE AI Chef
            </p>
            <h3 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-extrabold text-white">
              What would you like to cook today?
            </h3>
            <p className="text-xs sm:text-sm text-white/65">
              Just name any dish — I’ll automatically generate exact ingredients, quantities, steps, tips &amp; nutrition.
            </p>
          </div>
          <div className="hidden sm:block shrink-0">
            <LifewiseRobot mood={loading ? 'thinking' : recipe ? 'celebrating' : 'waving'} size={86} accentColor="#fbbf24" />
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            generateRecipe();
          }}
          className="relative z-10 space-y-3.5"
        >
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Utensils className="w-4 h-4 text-amber-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={dishQuery}
                onChange={(e) => setDishQuery(e.target.value)}
                placeholder="What would you like to cook today? (e.g., Chicken Biryani, Paneer Butter Masala...)"
                className="w-full rounded-2xl bg-black/35 border border-amber-200/25 pl-10 pr-4 py-3 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300/70"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !dishQuery.trim()}
              className="lw-btn-sheen inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3 bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 text-[#2b1702] font-bold text-sm shadow-[0_12px_28px_rgba(245,158,11,0.3)] cursor-pointer disabled:opacity-45 shrink-0"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{loading ? 'Generating...' : 'Generate Recipe'}</span>
            </button>
          </div>

          {/* Options Row: Cuisine · Veg / Non-Veg · Servings */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              aria-label="Select cuisine"
              className="rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-xs font-medium text-white focus:outline-none focus:border-amber-300/60"
            >
              {CUISINES.map((c) => (
                <option key={c} value={c} className="bg-slate-900">
                  Cuisine: {c}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-xl bg-white/8 border border-white/12 p-0.5">
              {(['All', 'Vegetarian', 'Non-Vegetarian'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setDietPref(opt)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer flex items-center gap-1 ${
                    dietPref === opt
                      ? opt === 'Vegetarian'
                        ? 'bg-emerald-400/25 text-emerald-100'
                        : opt === 'Non-Vegetarian'
                        ? 'bg-rose-400/25 text-rose-100'
                        : 'bg-amber-400/25 text-amber-100'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  {opt === 'Vegetarian' && <Leaf className="w-3 h-3" />}
                  <span>{opt === 'Non-Vegetarian' ? 'Non-Veg' : opt === 'Vegetarian' ? 'Veg' : 'Any'}</span>
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-2 rounded-xl bg-white/8 border border-white/12 px-3 py-1.5 text-xs text-white">
              <Users className="w-3.5 h-3.5 text-amber-300" />
              <span className="text-white/70">Servings:</span>
              <button
                type="button"
                onClick={() => setServings((s) => Math.max(1, s - 1))}
                aria-label="Decrease servings"
                className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="font-bold min-w-[16px] text-center">{servings}</span>
              <button
                type="button"
                onClick={() => setServings((s) => Math.min(12, s + 1))}
                aria-label="Increase servings"
                className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Error Notice */}
      {error && (
        <div className="rounded-2xl bg-rose-500/12 border border-rose-400/35 p-4 text-xs sm:text-sm text-rose-100 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Attractive Dish Suggestions Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-200/80">
            Popular Dishes — Tap to Cook Instantly
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {SUGGESTED_DISHES.map((dish) => {
            const isSelected = dishQuery.toLowerCase() === dish.name.toLowerCase();
            return (
              <motion.button
                key={dish.name}
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                disabled={loading}
                onClick={() => {
                  setDishQuery(dish.name);
                  setCuisine(dish.cuisine);
                  setDietPref(dish.diet);
                  generateRecipe({ dish: dish.name, cuisine: dish.cuisine, diet: dish.diet });
                }}
                className={`group relative overflow-hidden rounded-2xl border p-3.5 text-left transition cursor-pointer disabled:opacity-60 bg-gradient-to-br ${dish.gradient} ${
                  isSelected
                    ? 'border-amber-300/80 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
                    : 'border-white/12 hover:border-amber-200/45'
                }`}
              >
                <div
                  className="pointer-events-none absolute -right-4 -top-4 w-16 h-16 rounded-full blur-xl opacity-35 transition-opacity group-hover:opacity-60"
                  style={{ backgroundColor: dish.accent }}
                  aria-hidden="true"
                />
                <div className="relative z-10 flex flex-col justify-between gap-3 min-h-[78px]">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`inline-block rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                        dish.diet === 'Vegetarian'
                          ? 'bg-emerald-500/30 text-emerald-100 border border-emerald-300/30'
                          : 'bg-rose-500/30 text-rose-100 border border-rose-300/30'
                      }`}
                    >
                      {dish.diet === 'Vegetarian' ? 'Veg' : 'Non-Veg'}
                    </span>
                    <Utensils className="w-3.5 h-3.5 opacity-70" style={{ color: dish.accent }} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white leading-tight truncate">{dish.name}</p>
                    <p className="text-[10px] text-white/60 truncate mt-0.5">{dish.tag}</p>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="rounded-3xl border border-amber-300/20 bg-white/5 p-10 text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-amber-300 mx-auto" />
          <p className="text-sm font-semibold text-white">
            Crafting your {dishQuery} recipe for {servings} {servings === 1 ? 'person' : 'people'}...
          </p>
          <p className="text-xs text-white/55">
            Calculating exact ingredient quantities, substitutions, cooking steps &amp; nutrition via Gemini 3.5 Flash-Lite.
          </p>
        </div>
      )}

      {/* Generated Recipe Experience */}
      <AnimatePresence mode="wait">
        {recipe && !loading && (
          <motion.div
            key={`${recipe.dishName}-${recipe.baseServings}`}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.4 }}
            className="space-y-5"
          >
            {/* Recipe Hero Banner */}
            <div className={`relative overflow-hidden rounded-3xl border border-amber-200/25 bg-gradient-to-br ${heroTheme.gradient}`}>
              <div
                className="pointer-events-none absolute -left-16 -top-16 w-72 h-72 rounded-full blur-3xl opacity-25"
                style={{ backgroundColor: heroTheme.accent }}
                aria-hidden="true"
              />
              <div className="grid grid-cols-1 md:grid-cols-12 relative z-10">
                <div className="md:col-span-4 relative p-6 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-white/10 bg-black/15 overflow-hidden">
                  {`${recipe.dishName} ${recipe.cuisine}`.toLowerCase().match(/dosa|idli|sambar|south/) && (
                    <>
                      <img
                        src="/assets/food-dosa.jpg"
                        alt={recipe.dishName}
                        className="absolute inset-0 w-full h-full object-cover opacity-55"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/25" />
                    </>
                  )}
                  <div className="relative z-10 flex flex-col items-center">
                    <LifewiseRobot mood="celebrating" size={140} accentColor={heroTheme.accent} />
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-200/95 mt-2 text-center drop-shadow">
                      Prepared by LIFEWISE AI Chef
                    </p>
                  </div>
                </div>

                <div className="md:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          recipe.diet === 'Vegetarian'
                            ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/35'
                            : 'bg-rose-500/25 text-rose-200 border border-rose-400/35'
                        }`}
                      >
                        {recipe.diet}
                      </span>
                      <span className="rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                        {recipe.cuisine}
                      </span>
                      <span className="rounded-full bg-white/10 text-white/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                        {recipe.difficulty}
                      </span>
                    </div>
                    <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold text-white">
                      {recipe.dishName}
                    </h2>
                    <p className="text-xs sm:text-sm text-white/75 leading-relaxed">{recipe.description}</p>
                  </div>

                  {/* Time & Dynamic Servings Bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                    <div className="rounded-xl bg-white/6 border border-white/10 p-2.5">
                      <p className="text-[10px] text-white/55 uppercase font-semibold">Prep</p>
                      <p className="text-sm font-bold text-white flex items-center gap-1 mt-0.5">
                        <Clock className="w-3.5 h-3.5 text-amber-300" /> {recipe.prepTimeMinutes}m
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/6 border border-white/10 p-2.5">
                      <p className="text-[10px] text-white/55 uppercase font-semibold">Cook</p>
                      <p className="text-sm font-bold text-white flex items-center gap-1 mt-0.5">
                        <Flame className="w-3.5 h-3.5 text-orange-300" /> {recipe.cookTimeMinutes}m
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/6 border border-white/10 p-2.5">
                      <p className="text-[10px] text-white/55 uppercase font-semibold">Total</p>
                      <p className="text-sm font-bold text-white mt-0.5">{recipe.totalTimeMinutes} min</p>
                    </div>
                    <div className="rounded-xl bg-amber-400/12 border border-amber-300/30 p-2.5 flex flex-col justify-between">
                      <p className="text-[10px] text-amber-200 uppercase font-semibold">Servings</p>
                      <div className="flex items-center justify-between mt-0.5">
                        <button
                          type="button"
                          onClick={() => setDisplayServings((s) => Math.max(1, s - 1))}
                          className="w-5 h-5 rounded bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                          aria-label="Scale down servings"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-sm font-extrabold text-white">{displayServings}</span>
                        <button
                          type="button"
                          onClick={() => setDisplayServings((s) => Math.min(16, s + 1))}
                          className="w-5 h-5 rounded bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                          aria-label="Scale up servings"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleSaveRecipe}
                      className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 bg-gradient-to-r from-amber-300 to-yellow-500 text-[#2b1702] text-xs font-bold cursor-pointer"
                    >
                      {savedToLibrary ? <BookmarkCheck className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                      <span>{savedToLibrary ? 'Saved to Library' : 'Save & Add to My Library'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => generateRecipe({ dish: recipe.dishName, servings: displayServings })}
                      className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 bg-white/10 hover:bg-white/18 border border-white/15 text-white text-xs font-semibold cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Regenerate</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyIngredients}
                      className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 bg-white/8 hover:bg-white/15 border border-white/12 text-white/85 text-xs font-semibold cursor-pointer"
                    >
                      {copiedList ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedList ? 'Copied!' : 'Copy List'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Ingredients Checklist + Cooking Steps Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Interactive Ingredient Checklist */}
              <div className="lg:col-span-5 rounded-3xl bg-white/6 border border-white/12 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-white text-base">Ingredients Checklist</h3>
                    <p className="text-[11px] text-amber-200/80">
                      Auto-scaled for {displayServings} {displayServings === 1 ? 'serving' : 'servings'} · {checkedCount}/{recipe.ingredients.length} ready
                    </p>
                  </div>
                </div>

                <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-300 to-emerald-400 transition-all duration-300"
                    style={{ width: `${(checkedCount / Math.max(1, recipe.ingredients.length)) * 100}%` }}
                  />
                </div>

                <ul className="space-y-2">
                  {recipe.ingredients.map((ing, idx) => {
                    const checked = Boolean(checkedIngredients[idx]);
                    const qtyText = formatQuantity(ing.quantity, scaleFactor);
                    return (
                      <li key={`${ing.name}-${idx}`}>
                        <button
                          type="button"
                          onClick={() =>
                            setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          className={`w-full text-left rounded-xl p-3 border flex items-start gap-2.5 transition cursor-pointer ${
                            checked
                              ? 'bg-emerald-500/12 border-emerald-400/30 opacity-75'
                              : 'bg-black/20 border-white/10 hover:bg-white/8'
                          }`}
                        >
                          {checked ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-amber-300/80 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className={`text-sm font-semibold ${checked ? 'line-through text-white/60' : 'text-white'}`}>
                                {ing.name}
                              </span>
                              <span className="text-xs font-bold text-amber-200 shrink-0">
                                {qtyText}
                                {ing.quantity !== null && ing.unit ? ` ${ing.unit}` : ''}
                              </span>
                            </div>
                            {ing.notes && (
                              <p className="text-[11px] text-white/55 mt-0.5">{ing.notes}</p>
                            )}
                            {ing.substitute && (
                              <p className="text-[11px] text-cyan-200/80 mt-0.5">
                                Alt: {ing.substitute}
                              </p>
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Right: Step-by-Step Cooking Instructions */}
              <div className="lg:col-span-7 space-y-4">
                <div className="rounded-3xl bg-white/6 border border-white/12 p-5 space-y-3.5">
                  <h3 className="font-bold text-white text-base">Step-by-Step Instructions</h3>
                  <div className="space-y-3">
                    {recipe.steps.map((step) => {
                      const done = Boolean(doneSteps[step.stepNumber]);
                      return (
                        <button
                          key={step.stepNumber}
                          type="button"
                          onClick={() =>
                            setDoneSteps((prev) => ({ ...prev, [step.stepNumber]: !prev[step.stepNumber] }))
                          }
                          className={`w-full text-left rounded-2xl p-4 border flex items-start gap-3.5 transition cursor-pointer ${
                            done
                              ? 'bg-emerald-500/12 border-emerald-400/30 opacity-75'
                              : 'bg-black/20 border-white/10 hover:bg-white/8'
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5 ${
                              done ? 'bg-emerald-400 text-[#04211b]' : 'bg-amber-400 text-[#2b1702]'
                            }`}
                          >
                            {done ? <Check className="w-4 h-4" /> : step.stepNumber}
                          </span>
                          <div className="space-y-1 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h4 className={`text-sm font-bold ${done ? 'line-through text-white/65' : 'text-white'}`}>
                                {step.title}
                              </h4>
                              {step.durationMinutes && (
                                <span className="text-[11px] font-semibold text-amber-200 bg-amber-400/15 px-2 py-0.5 rounded-full">
                                  ~{step.durationMinutes} min
                                </span>
                              )}
                            </div>
                            <p className="text-xs sm:text-sm text-white/78 leading-relaxed">
                              {step.instruction}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tips + Estimated Nutrition */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {recipe.tips.length > 0 && (
                    <div className="rounded-2xl bg-amber-500/10 border border-amber-300/25 p-4 space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                        <Lightbulb className="w-4 h-4" /> Chef Tips
                      </h4>
                      <ul className="space-y-1.5 text-xs text-amber-50/90 leading-relaxed">
                        {recipe.tips.map((tip) => (
                          <li key={tip}>• {tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="rounded-2xl bg-white/6 border border-white/12 p-4 space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-white/70">
                      Estimated Nutrition / Serving
                    </h4>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {[
                        ['Calories', recipe.nutritionPerServing.calories],
                        ['Protein', recipe.nutritionPerServing.protein],
                        ['Carbs', recipe.nutritionPerServing.carbs],
                        ['Fat', recipe.nutritionPerServing.fat],
                        ['Fiber', recipe.nutritionPerServing.fiber],
                      ].map(([k, v]) => (
                        <div key={k} className="rounded-lg bg-black/25 px-2.5 py-1.5 flex justify-between gap-2">
                          <span className="text-white/55">{k}</span>
                          <span className="font-bold text-white">{v}</span>
                        </div>
                      ))}
                    </div>
                    <p className="text-[10px] text-white/45">
                      Estimates vary depending on exact brands and oil/spice quantities.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Inline AI Cooking Assistant Follow-Up Q&A */}
            <div className="rounded-3xl bg-white/6 border border-amber-200/20 p-5 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-300" />
                Ask AI Cooking Assistant about {recipe.dishName}
              </h3>

              <div className="flex flex-wrap gap-1.5">
                {[
                  'Can I make this less spicy?',
                  'What can I substitute if I miss an ingredient?',
                  'How can I make this faster in a pressure cooker?',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQaInput(q)}
                    className="rounded-full bg-white/8 hover:bg-white/15 px-3 py-1 text-[11px] text-white/80 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {qaMessages.length > 0 && (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {qaMessages.map((m, i) => (
                    <div
                      key={i}
                      className={`rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-amber-400/20 border border-amber-300/30 text-amber-50 ml-8'
                          : m.isError
                          ? 'bg-rose-500/15 border border-rose-400/30 text-rose-100 mr-8'
                          : 'bg-black/30 border border-white/12 text-white/90 mr-8'
                      }`}
                    >
                      {m.content}
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={askChefFollowUp} className="flex gap-2">
                <input
                  type="text"
                  value={qaInput}
                  onChange={(e) => setQaInput(e.target.value)}
                  placeholder="Ask a question about steps, spice levels, or substitutions..."
                  className="flex-1 rounded-xl bg-black/30 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-amber-300/60"
                />
                <button
                  type="submit"
                  disabled={qaLoading || !qaInput.trim()}
                  className="inline-flex items-center justify-center rounded-xl px-4 py-2.5 bg-amber-400 text-[#2b1702] font-bold text-sm cursor-pointer disabled:opacity-40"
                >
                  {qaLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
