import type { HubId, ToolId } from '../types';

export interface RouteMatch {
  hubId: HubId;
  toolId: ToolId;
  label: string;
  reason: string;
  score: number;
}

const ROUTE_RULES: Array<{
  hubId: HubId;
  toolId: ToolId;
  label: string;
  reason: string;
  keywords: string[];
}> = [
  {
    hubId: 'scan',
    toolId: 'scam-check',
    label: 'Scam Check',
    reason: 'Detected suspicious message, link, OTP, or safety-check intent.',
    keywords: ['scam', 'fraud', 'spam', 'phishing', 'otp', 'upi', 'suspicious', 'sms', 'fake link', 'verify link', 'blocked'],
  },
  {
    hubId: 'scan',
    toolId: 'translator',
    label: 'AI Translator',
    reason: 'Detected language translation intent.',
    keywords: ['translate', 'translation', 'telugu', 'hindi', 'english', 'meaning in', 'convert text', 'language'],
  },
  {
    hubId: 'scan',
    toolId: 'document-ai',
    label: 'Document AI',
    reason: 'Detected document, PDF, bill, or summary request.',
    keywords: ['pdf', 'document', 'bill', 'invoice', 'summarize', 'summary', 'contract', 'receipt', 'form'],
  },
  {
    hubId: 'scan',
    toolId: 'smart-camera',
    label: 'Smart Camera',
    reason: 'Detected camera, photo scan, or sign reading request.',
    keywords: ['camera', 'scan', 'photo', 'picture', 'sign', 'ocr', 'identify object', 'point at'],
  },
  {
    hubId: 'home',
    toolId: 'cooking',
    label: 'AI Cooking',
    reason: 'Detected recipe, fridge ingredient, or meal planning intent.',
    keywords: ['cook', 'recipe', 'fridge', 'ingredient', 'meal', 'dinner', 'lunch', 'breakfast', 'food', 'tomato', 'dish'],
  },
  {
    hubId: 'home',
    toolId: 'gardening',
    label: 'Gardening Assistant',
    reason: 'Detected plant care, watering, or gardening intent.',
    keywords: ['plant', 'garden', 'watering', 'leaf', 'soil', 'sunlight', 'flower', 'pot', 'tulsi', 'herb'],
  },
  {
    hubId: 'home',
    toolId: 'money',
    label: 'Money Management',
    reason: 'Detected expense, budget, income, or savings intent.',
    keywords: ['money', 'expense', 'budget', 'spend', 'income', 'salary', 'savings', 'goal', 'rupee', 'track spending', 'finance'],
  },
  {
    hubId: 'home',
    toolId: 'wellness',
    label: 'Wellness Assistant',
    reason: 'Detected habit, hydration, sleep, or wellness routine intent.',
    keywords: ['water', 'hydrate', 'hydration', 'sleep', 'habit', 'wellness', 'stretch', 'routine', 'healthy'],
  },
  {
    hubId: 'today',
    toolId: 'daily-info',
    label: 'Daily Information Center',
    reason: 'Detected weather, daily facts, or today overview intent.',
    keywords: ['weather', 'temperature', 'rain', 'forecast', 'fact', 'today', 'climate'],
  },
  {
    hubId: 'today',
    toolId: 'live-news',
    label: 'Live News Center',
    reason: 'Detected news or headline request.',
    keywords: ['news', 'headline', 'breaking', 'latest', 'world news', 'tech news', 'current events'],
  },
  {
    hubId: 'today',
    toolId: 'travel',
    label: 'AI Travel Assistant',
    reason: 'Detected trip planning, itinerary, or destination intent.',
    keywords: ['travel', 'trip', 'itinerary', 'vacation', 'flight', 'hotel', 'destination', 'tour', 'goa', 'jaipur', 'visit'],
  },
  {
    hubId: 'today',
    toolId: 'learning',
    label: 'AI Learning Assistant',
    reason: 'Detected study, explanation, or learning request.',
    keywords: ['learn', 'study', 'explain', 'quiz', 'flashcard', 'topic', 'teach', 'lesson', 'how does', 'concept'],
  },
  {
    hubId: 'plan',
    toolId: 'planner',
    label: 'Daily Planner',
    reason: 'Detected task, reminder, schedule, or deadline intent.',
    keywords: ['task', 'todo', 'to-do', 'remind', 'deadline', 'calendar', 'schedule', 'plan my day', 'meeting'],
  },
  {
    hubId: 'plan',
    toolId: 'library',
    label: 'My Library',
    reason: 'Detected saved items, vault, or file organization intent.',
    keywords: ['library', 'vault', 'saved', 'bookmark', 'archive', 'upload file', 'my notes'],
  },
];

export function detectSmartRoute(text: string): RouteMatch | null {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return null;

  let best: RouteMatch | null = null;

  for (const rule of ROUTE_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (normalized.includes(kw)) {
        score += kw.includes(' ') ? 3 : 2;
      }
    }
    if (score > 0 && (!best || score > best.score)) {
      best = {
        hubId: rule.hubId,
        toolId: rule.toolId,
        label: rule.label,
        reason: rule.reason,
        score,
      };
    }
  }

  return best;
}
