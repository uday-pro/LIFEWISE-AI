import { HUB_MAP, TOOLS } from '../data/hubs';
import type { HubId, ToolId } from '../types';

export type VoiceIntentCategory =
  | 'COOKING_INTENT'
  | 'TRAVEL_INTENT'
  | 'NEWS_INTENT'
  | 'TRANSLATOR_INTENT'
  | 'DOCUMENT_INTENT'
  | 'PLANNER_INTENT'
  | 'MONEY_MANAGEMENT_INTENT'
  | 'LIBRARY_INTENT'
  | 'GENERAL_AI_QUESTION'
  | 'WEBSITE_NAVIGATION_INTENT'
  | 'SESSION_CONTROL'
  | 'SENSITIVE_ACTION'
  | 'WAKE_ONLY'
  | 'UNKNOWN';

export interface DetectedVoiceIntent {
  category: VoiceIntentCategory;
  rawTranscript: string;
  normalizedTranscript: string;
  commandText: string;
  hasWakeWord: boolean;
  confidence: 'high' | 'medium' | 'low';
  extractedDish?: string;
  extractedOrigin?: string;
  extractedDestination?: string;
  extractedText?: string;
  extractedTargetLang?: string;
  extractedTargetLangName?: string;
  extractedTaskTitle?: string;
  toolId?: ToolId;
  hubId?: HubId;
  autoSubmit?: boolean;
  label?: string;
  clarification?: string;
}

export type VoiceExecStatus = 'success' | 'error' | 'blocked' | 'ignored';

export interface VoiceCommandHandlers {
  openTool: (
    toolId: ToolId,
    initialText?: string,
    options?: { autoSubmit?: boolean; targetLang?: string }
  ) => void;
  closeTool: () => void;
  setActiveHub: (hub: HubId) => void;
  openAssistant: (question?: string) => void;
  getActiveTool: () => ToolId | null;
  stopVoiceMode: (message: string) => void;
  stopSpeaking: () => void;
  repeatLast: () => void;
  speakSlower: () => void;
  cancelCurrent: () => void;
  readPage: () => void;
  scrollPage: (direction: 'up' | 'down') => void;
  requestConfirmation: (summary: string, action: () => void) => void;
  celebrate: () => void;
}

export interface VoiceCommandResult {
  rawTranscript: string;
  normalizedTranscript: string;
  commandText: string;
  hasWakeWord: boolean;
  intent: VoiceIntentCategory;
  destination: string;
  route: string;
  navigationFn: string;
  status: VoiceExecStatus;
  confirmation: string;
  extractedPayload?: string;
  error?: string;
  didNavigate: boolean;
  keepAwake: boolean;
  handledSessionControl?: boolean;
  expectedToolId?: ToolId | null;
  expectedHubId?: HubId | null;
  timestamp: string;
}

// Natural ASR wake-word matcher: "Hey Jarvis", "Hey, Jarvis", "Hi Jarvis", "Ok Jarvis", "Jarvis", "Hey Javis", "Hay Jarvis"
const WAKE_PREFIX_REGEX =
  /^(?:(?:hey|hi|ok|okay|he|hay|a|oi)[,\s]+)?(?:jarvis|javis|jarvish|jervis|jarves)\b[,\s.!?-]*/i;
const WAKE_ANYWHERE_REGEX =
  /\b(?:hey|hi|ok|okay|hay)[,\s]+(?:jarvis|javis|jarvish|jervis|jarves)\b[,\s.!?-]*/i;

const TARGET_LANG_CODES: Record<string, string> = {
  english: 'en',
  telugu: 'te',
  hindi: 'hi',
  tamil: 'ta',
  kannada: 'kn',
  malayalam: 'ml',
  spanish: 'es',
  french: 'fr',
  german: 'de',
  japanese: 'ja',
};

const NON_FOOD_WORDS =
  /\b(trip|travel|task|tasks|news|weather|summary|update|translation|plan|budget|expense|expenses|reminder|list|explanation|quote|tip|fact|library|planner|camera|scanner|document|pdf|money|finance|assistant|home|page|hub|website|app|account)\b/i;

function titleCase(str: string): string {
  return str
    .trim()
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

export function normalizeSpeechText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^\p{L}\p{M}\p{N}\s'&,\u200C\u200D-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[,\s-]+|[,\s-]+$/g, '')
    .trim();
}

export function extractWakeWord(raw: string): { hasWakeWord: boolean; commandText: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { hasWakeWord: false, commandText: '' };

  const startMatch = trimmed.match(WAKE_PREFIX_REGEX);
  if (startMatch) {
    const after = trimmed
      .slice(startMatch[0].length)
      .replace(/^[,\s.!?-]+/, '')
      .trim();
    return { hasWakeWord: true, commandText: after };
  }

  const anyMatch = trimmed.match(WAKE_ANYWHERE_REGEX);
  if (anyMatch && typeof anyMatch.index === 'number') {
    const after = trimmed
      .slice(anyMatch.index + anyMatch[0].length)
      .replace(/^[,\s.!?-]+/, '')
      .trim();
    return { hasWakeWord: true, commandText: after };
  }

  return { hasWakeWord: false, commandText: trimmed };
}

function stripTrailingPolite(s: string): string {
  return s
    .replace(/\s+(?:please|for me|right now|now|today|quickly|at home|step by step|easily)$/i, '')
    .replace(/\s+recipe$/i, '')
    .trim();
}

function stripActionVerbPrefix(text: string): string {
  return text
    .replace(
      /^(?:please\s+|can you\s+|could you\s+)?(?:open|go to|go|take me to|navigate to|switch to|launch|start|show me|show|bring up|pull up|view|visit|head to|move to)\s+(?:the\s+|my\s+)?/i,
      ''
    )
    .replace(/\s+(?:page|screen|section|tab|feature|module|tool|please)$/i, '')
    .trim();
}

function matchPhraseScore(haystack: string, needle: string): number {
  if (haystack === needle) return 100 + needle.length;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordRegex = new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`, 'i');
  if (wordRegex.test(haystack)) return 50 + needle.length;
  return 0;
}

const TOOL_DESTINATIONS: Array<{
  id: ToolId;
  label: string;
  category: VoiceIntentCategory;
  phrases: string[];
}> = [
  {
    id: 'cooking',
    label: 'AI Cooking',
    category: 'COOKING_INTENT',
    phrases: ['ai cooking', 'cooking assistant', 'cooking page', 'cooking tool', 'cooking', 'recipe assistant', 'recipes', 'recipe', 'kitchen'],
  },
  {
    id: 'travel',
    label: 'AI Travel Assistant',
    category: 'TRAVEL_INTENT',
    phrases: ['ai travel assistant', 'travel assistant', 'ai travel', 'travel planner', 'trip planner', 'plan a trip', 'plan trip', 'travel budget', 'travel', 'itinerary'],
  },
  {
    id: 'library',
    label: 'My Library',
    category: 'LIBRARY_INTENT',
    phrases: ['my library', 'library', 'saved files', 'my saved files', 'saved documents', 'my saved documents', 'saved content', 'saved items', 'my vault', 'cloud vault', 'vault', 'bookmarks', 'my files'],
  },
  {
    id: 'price-finder',
    label: 'Smart Price Finder',
    category: 'WEBSITE_NAVIGATION_INTENT',
    phrases: ['smart price finder', 'price finder', 'compare prices', 'price comparison', 'check price'],
  },
  {
    id: 'live-news',
    label: 'Live News Center',
    category: 'NEWS_INTENT',
    phrases: ['live news center', 'live news', 'latest news', "today's news", 'todays news', 'daily news', 'breaking news', 'news center', 'news', 'headlines'],
  },
  {
    id: 'planner',
    label: 'Daily Planner',
    category: 'PLANNER_INTENT',
    phrases: ['daily planner', 'planner', 'my planner', 'my tasks', 'today tasks', 'todays tasks', 'tasks', 'to do list', 'todo list', 'calendar', 'schedule'],
  },
  {
    id: 'translator',
    label: 'AI Translator',
    category: 'TRANSLATOR_INTENT',
    phrases: ['ai translator', 'translator', 'translation', 'translate tool', 'language translator'],
  },
  {
    id: 'document-ai',
    label: 'Document AI',
    category: 'DOCUMENT_INTENT',
    phrases: ['document ai', 'document assistant', 'document reader', 'uploaded document', 'documents', 'document', 'pdf reader', 'pdf'],
  },
  {
    id: 'scam-check',
    label: 'Scam Check',
    category: 'WEBSITE_NAVIGATION_INTENT',
    phrases: ['scam check', 'scam detector', 'scam checker', 'check scam', 'fraud check', 'spam check', 'scam'],
  },
  {
    id: 'smart-camera',
    label: 'Smart Camera',
    category: 'WEBSITE_NAVIGATION_INTENT',
    phrases: ['smart camera', 'camera scanner', 'camera', 'scanner', 'scan tool'],
  },
  {
    id: 'money',
    label: 'Money Management',
    category: 'MONEY_MANAGEMENT_INTENT',
    phrases: ['money management', 'money tracker', 'expense tracker', 'expenses', 'budget tracker', 'savings goals', 'savings', 'finance', 'money'],
  },
  {
    id: 'gardening',
    label: 'Gardening Assistant',
    category: 'WEBSITE_NAVIGATION_INTENT',
    phrases: ['gardening assistant', 'garden assistant', 'gardening', 'garden', 'plant assistant', 'plant care', 'plants', 'plant'],
  },
  {
    id: 'wellness',
    label: 'Wellness Assistant',
    category: 'WEBSITE_NAVIGATION_INTENT',
    phrases: ['wellness assistant', 'wellness tips', 'wellness', 'hydration tracker', 'hydration', 'sleep routine', 'daily habits', 'habits'],
  },
  {
    id: 'learning',
    label: 'AI Learning Assistant',
    category: 'WEBSITE_NAVIGATION_INTENT',
    phrases: ['ai learning assistant', 'learning assistant', 'learning hub', 'ai learning', 'study assistant', 'learning', 'study'],
  },
  {
    id: 'daily-info',
    label: 'Daily Information Center',
    category: 'WEBSITE_NAVIGATION_INTENT',
    phrases: ['daily information center', 'daily information', 'daily info', 'daily weather', 'weather', 'forecast', 'today info'],
  },
];

const HUB_DESTINATIONS: Array<{ id: HubId; label: string; phrases: string[] }> = [
  { id: 'scan', label: 'Scan & Safety', phrases: ['scan and safety', 'scan & safety', 'scan hub', 'safety hub'] },
  { id: 'home', label: 'Home & Life', phrases: ['home and life', 'home & life', 'home hub', 'life hub'] },
  { id: 'today', label: 'Today & Learn', phrases: ['today and learn', 'today & learn', 'today hub', 'learn hub'] },
  { id: 'plan', label: 'Plan & Save', phrases: ['plan and save', 'plan & save', 'plan hub', 'save hub'] },
];

/**
 * Intelligent Natural-Language Voice Intent Classifier.
 * Understands user GOALS (e.g., "How to make veg biryani?", "Remind me to study tomorrow")
 * BEFORE falling back to GENERAL_AI_QUESTION.
 */
export function detectVoiceIntent(rawTranscript: string): DetectedVoiceIntent {
  const wake = extractWakeWord(rawTranscript);
  const commandRaw = wake.hasWakeWord ? wake.commandText : rawTranscript.trim();
  const normalized = normalizeSpeechText(commandRaw);

  const base = {
    rawTranscript,
    normalizedTranscript: normalized,
    commandText: commandRaw,
    hasWakeWord: wake.hasWakeWord,
  };

  if (wake.hasWakeWord && !normalized) {
    return { ...base, category: 'WAKE_ONLY', confidence: 'high' };
  }
  if (!normalized) {
    return { ...base, category: 'UNKNOWN', confidence: 'low' };
  }

  // 1) Session controls
  if (
    /\b(?:stop listening|turn off voice|voice mode off|exit voice mode|disable voice|stop speaking|be quiet|mute voice|repeat that|speak slower|slow down|cancel that)\b/i.test(
      normalized
    ) ||
    normalized === 'repeat' ||
    normalized === 'cancel'
  ) {
    return { ...base, category: 'SESSION_CONTROL', confidence: 'high' };
  }

  // 2) Sensitive / irreversible actions
  if (/\b(?:delete all|clear all|wipe all|remove all|pay now|make payment|submit payment)\b/i.test(normalized)) {
    return { ...base, category: 'SENSITIVE_ACTION', confidence: 'high' };
  }

  // 3) UI actions (scroll / read page)
  if (/\b(?:scroll down|scroll up|read this page|read aloud|read page)\b/i.test(normalized)) {
    return { ...base, category: 'WEBSITE_NAVIGATION_INTENT', confidence: 'high', label: 'Page Action' };
  }

  // 4) Home navigation
  if (
    /^(?:go home|go to home|go to the home|go to home page|open home|open home page|return home|return to home|back to home|take me home|home page|home|go back|back)$/i.test(
      normalized
    ) ||
    /(?:హోమ్|హోం|వెనక్కి|होम|वापस)/u.test(commandRaw)
  ) {
    return {
      ...base,
      category: 'WEBSITE_NAVIGATION_INTENT',
      confidence: 'high',
      hubId: 'scan',
      label: 'Home',
    };
  }

  // 4b) Native TELUGU natural-language intent recognition (preserves Telugu script!)
  if (/[\u0C00-\u0C7F]/.test(commandRaw)) {
    const cleanIndic = (s: string) =>
      s
        .replace(/[.,!?।;:"'()[\]{}]+/gu, ' ')
        .replace(/\u200C|\u200D/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    // Check explicit navigation intents like Library / News / Planner FIRST so words like "తెరవండి" never trigger cooking!
    // Telugu Library
    if (/(?:లైబ్రరీ|సేవ్\s*చేసిన|ఫైల్స్|ఫైళ్లు|డాక్యుమెంట్స్)/u.test(commandRaw)) {
      return { ...base, category: 'LIBRARY_INTENT', confidence: 'high', toolId: 'library', hubId: 'plan', label: 'My Library' };
    }
    // Telugu News
    if (/(?:వార్తలు|న్యూస్|తాజా\s*వార్తలు)/u.test(commandRaw)) {
      return { ...base, category: 'NEWS_INTENT', confidence: 'high', toolId: 'live-news', hubId: 'today', label: 'Live News Center' };
    }
    // Telugu Cooking: e.g. "నాకు కూరగాయల బిర్యానీ ఎలా తయారు చేయాలో చెప్పండి"
    // Note: Do NOT match bare "వండ" because "తెరవండి" ("open") contains the substring "వండ"!
    if (/(?:బిర్యానీ|వంటకం|వంటలు|వంట\s|వంట$|వండండి|వండాలి|వండడం|వండే|తయారు\s*చేయ|రెసిపీ|కూర\s|కూర$|దోస|ఇడ్లీ|పులావ్|ఫ్రైడ్\s*రైస్|పాస్తా|పిజ్జా|పనీర్|సాంబార్)/u.test(commandRaw)) {
      const cleanedDish = cleanIndic(
        commandRaw.replace(
          /(?:నాకు|దయచేసి|ఎలా\s*తయారు\s*చేయాలో\s*చెప్పండి|ఎలా\s*తయారు\s*చేయాలో|ఎలా\s*చేయాలి|చేయండి|చెప్పండి|తయారు\s*చేయండి|వండండి|వండాలి|రెసిపీ|ఇవ్వండి|చూపించండి)/gu,
          ' '
        )
      );
      return {
        ...base,
        category: 'COOKING_INTENT',
        confidence: 'high',
        toolId: 'cooking',
        hubId: 'home',
        extractedDish: cleanedDish.length >= 2 ? cleanedDish : cleanIndic(commandRaw),
        autoSubmit: true,
        label: 'AI Cooking',
      };
    }
    // Telugu Travel: e.g. "హైదరాబాద్‌కు ప్రయాణం ప్లాన్ చేయండి"
    if (/(?:ప్రయాణ|ట్రిప్|యాత్ర|విహార)/u.test(commandRaw)) {
      const destRaw = cleanIndic(
        commandRaw.replace(
          /(?:నాకు|దయచేసి|ప్రయాణం|ప్రయాణాన్ని|ట్రిప్|యాత్ర|ప్లాన్\s*చేయండి|ప్లాన్|చేయండి|చూపించండి|చెప్పండి|వెళ్లాలి)/gu,
          ' '
        )
      ).replace(/(?:కు|కి)$/u, '').trim();
      return {
        ...base,
        category: 'TRAVEL_INTENT',
        confidence: 'high',
        toolId: 'travel',
        hubId: 'today',
        extractedDestination: destRaw || cleanIndic(commandRaw),
        extractedText: destRaw || cleanIndic(commandRaw),
        autoSubmit: true,
        label: 'AI Travel Assistant',
      };
    }
    // Telugu Planner / Reminders
    if (/(?:గుర్తు\s*చేయ|టాస్క్|ప్లానర్|పని|షెడ్యూల్)/u.test(commandRaw)) {
      const taskText = cleanIndic(commandRaw.replace(/(?:నాకు|గుర్తు\s*చేయండి|గుర్తు\s*చేయి|ప్లానర్‌లో\s*జోడించు|టాస్క్\s*జోడించు)/gu, ' '));
      return { ...base, category: 'PLANNER_INTENT', confidence: 'high', toolId: 'planner', hubId: 'plan', extractedTaskTitle: taskText || cleanIndic(commandRaw), label: 'Daily Planner' };
    }
    // Telugu Money
    if (/(?:ఖర్చు|డబ్బు|బడ్జెట్|ఆదాయం|సేవింగ్స్)/u.test(commandRaw)) {
      return { ...base, category: 'MONEY_MANAGEMENT_INTENT', confidence: 'high', toolId: 'money', hubId: 'home', label: 'Money Management' };
    }
    // Telugu Translator
    if (/(?:అనువదించ|అనువాదం|ట్రాన్స్‌లేట్|ట్రాన్స్లేట్)/u.test(commandRaw)) {
      return { ...base, category: 'TRANSLATOR_INTENT', confidence: 'high', toolId: 'translator', hubId: 'scan', extractedText: cleanIndic(commandRaw), label: 'AI Translator' };
    }
    // Telugu Document / Scam / Camera / Weather / Gardening / Wellness / Learning
    if (/(?:స్కామ్|మోసం|అనుమానాస్పద)/u.test(commandRaw)) {
      return { ...base, category: 'WEBSITE_NAVIGATION_INTENT', confidence: 'high', toolId: 'scam-check', hubId: 'scan', label: 'Scam Check' };
    }
    if (/(?:వాతావరణం|వెదర్)/u.test(commandRaw)) {
      return { ...base, category: 'WEBSITE_NAVIGATION_INTENT', confidence: 'high', toolId: 'daily-info', hubId: 'today', label: 'Daily Information Center' };
    }
    if (/(?:మొక్క|గార్డెన్|తోట)/u.test(commandRaw)) {
      return { ...base, category: 'WEBSITE_NAVIGATION_INTENT', confidence: 'high', toolId: 'gardening', hubId: 'home', label: 'Gardening Assistant' };
    }
    if (/(?:ఆరోగ్య|వెల్‌నెస్|నీరు|నిద్ర)/u.test(commandRaw)) {
      return { ...base, category: 'WEBSITE_NAVIGATION_INTENT', confidence: 'high', toolId: 'wellness', hubId: 'home', label: 'Wellness Assistant' };
    }
    if (/(?:ధర|ప్రైస్|కొనాలి)/u.test(commandRaw)) {
      return { ...base, category: 'WEBSITE_NAVIGATION_INTENT', confidence: 'high', toolId: 'price-finder', hubId: 'plan', label: 'Smart Price Finder' };
    }
    // Any other natural Telugu question → send directly to Global AI Assistant in Telugu!
    return {
      ...base,
      category: 'GENERAL_AI_QUESTION',
      confidence: 'high',
      extractedText: commandRaw,
      label: 'Global AI Assistant',
    };
  }

  // 4c) Native HINDI natural-language intent recognition (preserves Devanagari script!)
  if (/[\u0900-\u097F]/.test(commandRaw)) {
    const cleanHindi = (s: string) =>
      s
        .replace(/[.,!?।;:"'()[\]{}]+/gu, ' ')
        .replace(/\u200C|\u200D/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    if (/(?:लाइब्रेरी|सहेजी|फ़ाइल|फाइल|दस्तावेज़)/u.test(commandRaw)) {
      return { ...base, category: 'LIBRARY_INTENT', confidence: 'high', toolId: 'library', hubId: 'plan', label: 'My Library' };
    }
    if (/(?:समाचार|खबर|खबरें|न्यूज़|ताज़ा)/u.test(commandRaw)) {
      return { ...base, category: 'NEWS_INTENT', confidence: 'high', toolId: 'live-news', hubId: 'today', label: 'Live News Center' };
    }
    if (/(?:बिरयानी|रेसिपी|खाना\s*बना|पका|सब्जी|डोसा|इडली|पनीर|पुलाव|पास्ता|पिज़्ज़ा|कैसे\s*बना)/u.test(commandRaw)) {
      const cleanedDish = cleanHindi(
        commandRaw.replace(
          /(?:मुझे|कृपया|कैसे\s*बनाएं|कैसे\s*बनाएँ|कैसे\s*बनाते\s*हैं|बनाने\s*की\s*रेसिपी|बनाओ|बताओ|बताएँ|रेसिपी|दिखाएँ|की|का)/gu,
          ' '
        )
      );
      return {
        ...base,
        category: 'COOKING_INTENT',
        confidence: 'high',
        toolId: 'cooking',
        hubId: 'home',
        extractedDish: cleanedDish.length >= 2 ? cleanedDish : cleanHindi(commandRaw),
        autoSubmit: true,
        label: 'AI Cooking',
      };
    }
    if (/(?:यात्रा|ट्रिप|घूमने|टूर|प्लान)/u.test(commandRaw)) {
      const destRaw = cleanHindi(
        commandRaw.replace(
          /(?:मुझे|कृपया|यात्रा|ट्रिप|टूर|की\s*योजना\s*बनाएँ|प्लान\s*करें|प्लान|योजना|बनाएँ|बनाओ|दिखाएँ)/gu,
          ' '
        )
      ).replace(/(?:\s+(?:की|का|के|को|में))+$/u, '').trim();
      return {
        ...base,
        category: 'TRAVEL_INTENT',
        confidence: 'high',
        toolId: 'travel',
        hubId: 'today',
        extractedDestination: destRaw || cleanHindi(commandRaw),
        extractedText: destRaw || cleanHindi(commandRaw),
        autoSubmit: true,
        label: 'AI Travel Assistant',
      };
    }
    if (/(?:याद\s*दिला|टास्क|प्लानर|शेड्यूल)/u.test(commandRaw)) {
      const taskText = cleanHindi(commandRaw.replace(/(?:मुझे|याद\s*दिलाना|याद\s*दिलाएँ|प्लानर\s*में\s*जोड़ें)/gu, ' '));
      return { ...base, category: 'PLANNER_INTENT', confidence: 'high', toolId: 'planner', hubId: 'plan', extractedTaskTitle: taskText || cleanHindi(commandRaw), label: 'Daily Planner' };
    }
    if (/(?:खर्च|पैसे|बजट|बचत)/u.test(commandRaw)) {
      return { ...base, category: 'MONEY_MANAGEMENT_INTENT', confidence: 'high', toolId: 'money', hubId: 'home', label: 'Money Management' };
    }
    if (/(?:अनुवाद|ट्रांसलेट)/u.test(commandRaw)) {
      return { ...base, category: 'TRANSLATOR_INTENT', confidence: 'high', toolId: 'translator', hubId: 'scan', extractedText: cleanHindi(commandRaw), label: 'AI Translator' };
    }
    if (/(?:कीमत|दाम|प्राइस)/u.test(commandRaw)) {
      return { ...base, category: 'WEBSITE_NAVIGATION_INTENT', confidence: 'high', toolId: 'price-finder', hubId: 'plan', label: 'Smart Price Finder' };
    }
    return {
      ...base,
      category: 'GENERAL_AI_QUESTION',
      confidence: 'high',
      extractedText: commandRaw,
      label: 'Global AI Assistant',
    };
  }

  // 5) COOKING_INTENT — checked BEFORE GENERAL_AI_QUESTION so "How to make veg biryani?" opens AI Cooking!
  const cookDishPatterns: RegExp[] = [
    /(?:how\s+(?:to|do\s+i|can\s+i|should\s+i))\s+(?:make|cook|prepare|bake|fry|boil)\s+(?:a\s+|an\s+|some\s+)?(.+)$/i,
    /(?:i\s+want\s+to|want\s+to|i\s+would\s+like\s+to|i'd\s+like\s+to|let's|lets)\s+(?:make|cook|prepare|bake)\s+(?:a\s+|an\s+|some\s+)?(.+)$/i,
    /(?:give\s+me|show\s+me|tell\s+me|i\s+need|find\s+me)\s+(?:a\s+|the\s+)?recipe\s+(?:for|of|to\s+make)\s+(.+)$/i,
    /(?:give\s+me|show\s+me|i\s+need|make\s+me)\s+(?:a\s+|an\s+|some\s+)?(.+?)\s+recipe$/i,
    /^recipe\s+(?:for|of)\s+(.+)$/i,
    /^(?:prepare|cook|bake)\s+(?:a\s+|an\s+|some\s+)?(.+)$/i,
    /^make\s+(?:me\s+)?(?:a\s+|an\s+|some\s+)?(.+)$/i,
  ];

  for (const rx of cookDishPatterns) {
    const m = normalized.match(rx);
    if (m?.[1]) {
      const candidate = stripTrailingPolite(m[1]);
      if (
        candidate &&
        candidate.length >= 2 &&
        candidate.length <= 70 &&
        !NON_FOOD_WORDS.test(candidate) &&
        !/^(?:dinner|lunch|breakfast|food|something|a meal|meal)$/i.test(candidate)
      ) {
        return {
          ...base,
          category: 'COOKING_INTENT',
          confidence: 'high',
          toolId: 'cooking',
          hubId: 'home',
          extractedDish: titleCase(candidate),
          autoSubmit: true,
          label: 'AI Cooking',
        };
      }
    }
  }

  // Open-ended cooking questions ("What can I cook for dinner?", "Suggest something to cook")
  if (
    /\b(?:what\s+can\s+i\s+cook|what\s+should\s+i\s+cook|what\s+to\s+cook|suggest\s+(?:a\s+)?recipe|cooking\s+ideas|dinner\s+ideas|lunch\s+ideas|breakfast\s+ideas|show\s+me\s+the\s+ingredients|cooking\s+steps)\b/i.test(
      normalized
    )
  ) {
    return {
      ...base,
      category: 'COOKING_INTENT',
      confidence: 'high',
      toolId: 'cooking',
      hubId: 'home',
      autoSubmit: false,
      label: 'AI Cooking',
    };
  }

  // 6) TRANSLATOR_INTENT — "Translate hello into Telugu"
  const translateMatch = normalized.match(
    /(?:translate|say|convert)\s+(.+?)\s+(?:into|to|in)\s+([a-z]+)$/i
  );
  if (translateMatch?.[1] && translateMatch?.[2]) {
    const langWord = translateMatch[2].toLowerCase();
    const targetCode = TARGET_LANG_CODES[langWord];
    if (targetCode) {
      const phrase = translateMatch[1].replace(/^["']|["']$/g, '').trim();
      return {
        ...base,
        category: 'TRANSLATOR_INTENT',
        confidence: 'high',
        toolId: 'translator',
        hubId: 'scan',
        extractedText: phrase,
        extractedTargetLang: targetCode,
        extractedTargetLangName: titleCase(langWord),
        autoSubmit: true,
        label: 'AI Translator',
      };
    }
  }

  const translateOnly = normalized.match(/^translate\s+(.+)$/i);
  if (translateOnly?.[1] && !/\b(?:translator|tool|page)\b/i.test(translateOnly[1])) {
    return {
      ...base,
      category: 'TRANSLATOR_INTENT',
      confidence: 'high',
      toolId: 'translator',
      hubId: 'scan',
      extractedText: translateOnly[1].trim(),
      autoSubmit: true,
      label: 'AI Translator',
    };
  }

  // 7) TRAVEL_INTENT — "Plan a trip to Hyderabad", "I want to travel from Vizag to Hyderabad"
  const fromToMatch = normalized.match(
    /(?:plan\s+(?:a\s+)?trip|trip|travel|go|journey|tour|visit)\s+from\s+(.+?)\s+to\s+([^,.!?]+)/i
  );
  if (fromToMatch?.[1] && fromToMatch?.[2]) {
    const origin = titleCase(stripTrailingPolite(fromToMatch[1]));
    const dest = titleCase(stripTrailingPolite(fromToMatch[2]));
    return {
      ...base,
      category: 'TRAVEL_INTENT',
      confidence: 'high',
      toolId: 'travel',
      hubId: 'today',
      extractedOrigin: origin,
      extractedDestination: dest,
      extractedText: `from ${origin} to ${dest}`,
      autoSubmit: true,
      label: 'AI Travel Assistant',
    };
  }

  const toOnlyMatch = normalized.match(
    /(?:plan\s+(?:a\s+)?trip|want\s+to\s+plan\s+(?:a\s+)?trip|want\s+to\s+travel|trip|travel|tour|vacation)\s+to\s+([^,.!?]+)/i
  );
  if (toOnlyMatch?.[1]) {
    const dest = titleCase(stripTrailingPolite(toOnlyMatch[1]));
    if (!/\b(?:home|library|cooking|planner|news|translator|money|document)\b/i.test(dest)) {
      return {
        ...base,
        category: 'TRAVEL_INTENT',
        confidence: 'high',
        toolId: 'travel',
        hubId: 'today',
        extractedDestination: dest,
        extractedText: `trip to ${dest}`,
        autoSubmit: true,
        label: 'AI Travel Assistant',
      };
    }
  }

  // 8) PLANNER_INTENT — "Remind me to study tomorrow", "Add a task to buy milk"
  const remindMatch = normalized.match(
    /(?:remind\s+me\s+to|add\s+(?:a\s+)?task\s+(?:to\s+)?|create\s+(?:a\s+)?task\s+(?:to\s+)?|schedule\s+(?:to\s+)?|note\s+down\s+)(.+)$/i
  );
  if (remindMatch?.[1]) {
    const rawTask = remindMatch[1].replace(/\s+in\s+(?:my\s+)?(?:daily\s+)?planner$/i, '').trim();
    if (rawTask.length >= 2) {
      return {
        ...base,
        category: 'PLANNER_INTENT',
        confidence: 'high',
        toolId: 'planner',
        hubId: 'plan',
        extractedTaskTitle: rawTask[0].toUpperCase() + rawTask.slice(1),
        autoSubmit: false,
        label: 'Daily Planner',
      };
    }
  }

  // 9) MONEY_MANAGEMENT_INTENT — "Help me manage my expenses"
  if (
    /\b(?:manage\s+(?:my\s+)?(?:money|expenses?|budget|finances?)|track\s+(?:my\s+)?(?:expenses?|spending|money|budget)|expense\s+tracker|add\s+(?:an\s+)?expense|savings\s+goal|check\s+my\s+budget)\b/i.test(
      normalized
    )
  ) {
    return {
      ...base,
      category: 'MONEY_MANAGEMENT_INTENT',
      confidence: 'high',
      toolId: 'money',
      hubId: 'home',
      label: 'Money Management',
    };
  }

  // 10) DOCUMENT_INTENT — "Save this document", "Summarize my document"
  if (/\b(?:save\s+(?:this|my)\s+(?:document|file|pdf)|store\s+(?:this|my)\s+document)\b/i.test(normalized)) {
    return {
      ...base,
      category: 'LIBRARY_INTENT',
      confidence: 'high',
      toolId: 'library',
      hubId: 'plan',
      label: 'My Library',
    };
  }
  if (/\b(?:summarize\s+(?:my\s+|this\s+)?(?:document|pdf|bill)|analyze\s+(?:my\s+|this\s+)?(?:document|pdf|bill)|read\s+(?:my\s+|this\s+)?pdf)\b/i.test(normalized)) {
    return {
      ...base,
      category: 'DOCUMENT_INTENT',
      confidence: 'high',
      toolId: 'document-ai',
      hubId: 'scan',
      label: 'Document AI',
    };
  }

  // 11) NEWS_INTENT — "Show today's news", "What's in the news?"
  if (/\b(?:today'?s?\s+news|latest\s+news|live\s+news|breaking\s+news|what'?s?\s+in\s+the\s+news|show\s+(?:me\s+)?(?:the\s+)?news|world\s+news|tech\s+news)\b/i.test(normalized)) {
    return {
      ...base,
      category: 'NEWS_INTENT',
      confidence: 'high',
      toolId: 'live-news',
      hubId: 'today',
      label: 'Live News Center',
    };
  }

  // 12) Explicit Global AI Assistant request
  if (/\b(?:global ai|ai assistant|open assistant|open chat|ask assistant)\b/i.test(normalized)) {
    return {
      ...base,
      category: 'GENERAL_AI_QUESTION',
      confidence: 'high',
      label: 'Global AI Assistant',
    };
  }

  // 13) Hub / Tool keyword matching (for "Open X", "Take me to Y", "Show my library")
  const stripped = stripActionVerbPrefix(normalized);
  let bestHub: { id: HubId; label: string; score: number } | null = null;
  for (const h of HUB_DESTINATIONS) {
    for (const p of h.phrases) {
      const score = Math.max(matchPhraseScore(stripped, p), matchPhraseScore(normalized, p));
      if (score > 0 && (!bestHub || score > bestHub.score)) {
        bestHub = { id: h.id, label: h.label, score };
      }
    }
  }

  let bestTool: { id: ToolId; label: string; category: VoiceIntentCategory; score: number } | null = null;
  for (const d of TOOL_DESTINATIONS) {
    for (const p of d.phrases) {
      const score = Math.max(matchPhraseScore(stripped, p), matchPhraseScore(normalized, p));
      if (score > 0 && (!bestTool || score > bestTool.score)) {
        bestTool = { id: d.id, label: d.label, category: d.category, score };
      }
    }
  }

  if (bestHub && (!bestTool || bestHub.score > bestTool.score)) {
    return {
      ...base,
      category: 'WEBSITE_NAVIGATION_INTENT',
      confidence: 'high',
      hubId: bestHub.id,
      label: bestHub.label,
    };
  }

  if (bestTool) {
    return {
      ...base,
      category: bestTool.category,
      confidence: 'high',
      toolId: bestTool.id,
      hubId: TOOLS[bestTool.id].hubId,
      label: bestTool.label,
    };
  }

  // 14) Genuinely general AI question (checked AFTER all feature intents!)
  if (
    /^(?:what|who|why|how|when|where|which|explain|summarize|define|tell me about|can you explain|help me understand|write|calculate|compare)\b/i.test(
      normalized
    )
  ) {
    return {
      ...base,
      category: 'GENERAL_AI_QUESTION',
      confidence: 'medium',
      extractedText: commandRaw,
      label: 'Global AI Assistant',
    };
  }

  return {
    ...base,
    category: 'UNKNOWN',
    confidence: 'low',
    clarification: "Sorry, I didn't understand that command. Please try again.",
  };
}

/**
 * Centralized Voice Command Execution Engine.
 * Pipeline: detectVoiceIntent → match real route → execute real navigation + pass extracted data → confirm.
 */
export function executeVoiceCommand(
  rawTranscript: string,
  handlers: VoiceCommandHandlers,
  options?: {
    bypassWakeWord?: boolean;
    lastExecuted?: { text: string; at: number };
    dedupeWindowMs?: number;
  }
): VoiceCommandResult {
  const timestamp = new Date().toLocaleTimeString();
  const detected = detectVoiceIntent(rawTranscript);

  const makeResult = (
    partial: Omit<
      VoiceCommandResult,
      'rawTranscript' | 'normalizedTranscript' | 'commandText' | 'hasWakeWord' | 'timestamp' | 'intent'
    >
  ): VoiceCommandResult => ({
    rawTranscript: detected.rawTranscript,
    normalizedTranscript: detected.normalizedTranscript,
    commandText: detected.commandText,
    hasWakeWord: detected.hasWakeWord,
    intent: detected.category,
    timestamp,
    ...partial,
  });

  if (detected.category === 'WAKE_ONLY') {
    return makeResult({
      destination: 'JARVIS Wake',
      route: 'state:COMMAND_CAPTURE',
      navigationFn: 'none',
      status: 'success',
      confirmation: "Yes, I'm listening.",
      didNavigate: false,
      keepAwake: true,
    });
  }

  if (!detected.normalizedTranscript) {
    return makeResult({
      destination: 'None',
      route: 'none',
      navigationFn: 'none',
      status: 'ignored',
      confirmation: '',
      didNavigate: false,
      keepAwake: false,
    });
  }

  const n = detected.normalizedTranscript;

  // Emergency session controls work even in standby
  if (/\b(?:stop listening|turn off voice|voice mode off|exit voice mode|disable voice)\b/i.test(n)) {
    const msg = 'Voice Mode stopped. Tap Enable Voice Mode anytime.';
    handlers.stopVoiceMode(msg);
    return makeResult({
      destination: 'Voice Mode OFF',
      route: 'action:stopVoiceMode',
      navigationFn: 'stopVoiceMode()',
      status: 'success',
      confirmation: msg,
      didNavigate: false,
      keepAwake: false,
      handledSessionControl: true,
    });
  }
  if (/\b(?:stop speaking|be quiet|mute voice|shut up)\b/i.test(n)) {
    handlers.stopSpeaking();
    return makeResult({
      destination: 'Stop TTS',
      route: 'action:stopSpeaking',
      navigationFn: 'stopSpeaking()',
      status: 'success',
      confirmation: 'Stopped speaking.',
      didNavigate: false,
      keepAwake: false,
      handledSessionControl: true,
    });
  }

  // Require wake word if still in standby
  if (!options?.bypassWakeWord && !detected.hasWakeWord) {
    return makeResult({
      destination: 'Standby (no wake phrase)',
      route: 'state:LISTENING',
      navigationFn: 'none',
      status: 'ignored',
      confirmation: '',
      didNavigate: false,
      keepAwake: false,
    });
  }

  // Duplicate suppression
  const dedupeMs = options?.dedupeWindowMs ?? 2400;
  if (
    options?.lastExecuted &&
    options.lastExecuted.text === n &&
    Date.now() - options.lastExecuted.at < dedupeMs
  ) {
    return makeResult({
      destination: 'Duplicate skipped',
      route: 'none',
      navigationFn: 'none',
      status: 'ignored',
      confirmation: '',
      didNavigate: false,
      keepAwake: false,
    });
  }

  // Other session controls
  if (detected.category === 'SESSION_CONTROL') {
    if (n === 'repeat that' || n === 'repeat') {
      handlers.repeatLast();
      return makeResult({ destination: 'Repeat', route: 'action:repeatLast', navigationFn: 'repeatLast()', status: 'success', confirmation: '', didNavigate: false, keepAwake: false, handledSessionControl: true });
    }
    if (n.includes('speak slower') || n === 'slow down') {
      handlers.speakSlower();
      return makeResult({ destination: 'Slow Speech', route: 'action:speakSlower', navigationFn: 'speakSlower()', status: 'success', confirmation: 'Sure, speaking slower now.', didNavigate: false, keepAwake: false, handledSessionControl: true });
    }
    handlers.cancelCurrent();
    return makeResult({ destination: 'Cancel', route: 'action:cancelCurrent', navigationFn: 'cancelCurrent()', status: 'success', confirmation: 'Cancelled.', didNavigate: false, keepAwake: false, handledSessionControl: true });
  }

  if (detected.category === 'SENSITIVE_ACTION') {
    handlers.requestConfirmation(`Confirm sensitive action: "${detected.commandText}"?`, () => {});
    return makeResult({
      destination: 'Safety Confirmation',
      route: 'guard:sensitive',
      navigationFn: 'requestConfirmation()',
      status: 'blocked',
      confirmation: 'Please confirm that sensitive action on screen.',
      didNavigate: false,
      keepAwake: false,
    });
  }

  // UI page actions
  if (detected.label === 'Page Action') {
    if (n.includes('read')) {
      handlers.readPage();
      return makeResult({ destination: 'Read Page', route: 'action:readPage', navigationFn: 'readPage()', status: 'success', confirmation: '', didNavigate: false, keepAwake: false, handledSessionControl: true });
    }
    const dir = n.includes('up') ? 'up' : 'down';
    handlers.scrollPage(dir);
    return makeResult({ destination: `Scroll ${dir}`, route: `action:scroll${dir}`, navigationFn: `scrollPage("${dir}")`, status: 'success', confirmation: `Scrolling ${dir}.`, didNavigate: false, keepAwake: false });
  }

  // Home navigation
  if (detected.label === 'Home' && !detected.toolId) {
    try {
      if (handlers.getActiveTool()) handlers.closeTool();
      handlers.setActiveHub('scan');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return makeResult({
        destination: 'Home',
        route: 'hub:scan (home)',
        navigationFn: 'closeTool(); setActiveHub("scan")',
        status: 'success',
        confirmation: 'Going to Home.',
        didNavigate: true,
        keepAwake: false,
        expectedToolId: null,
        expectedHubId: 'scan',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to navigate home.';
      return makeResult({ destination: 'Home', route: 'hub:scan (home)', navigationFn: 'closeTool(); setActiveHub("scan")', status: 'error', confirmation: 'Could not open Home.', error: msg, didNavigate: false, keepAwake: false });
    }
  }

  // Hub navigation (no specific toolId)
  if (!detected.toolId && detected.hubId && HUB_MAP[detected.hubId]) {
    const label = detected.label || HUB_MAP[detected.hubId].watermark;
    try {
      if (handlers.getActiveTool()) handlers.closeTool();
      handlers.setActiveHub(detected.hubId);
      return makeResult({
        destination: label,
        route: `hub:${detected.hubId}`,
        navigationFn: `closeTool(); setActiveHub("${detected.hubId}")`,
        status: 'success',
        confirmation: `Opening ${label}.`,
        didNavigate: true,
        keepAwake: false,
        expectedToolId: null,
        expectedHubId: detected.hubId,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Failed to open ${label}.`;
      return makeResult({ destination: label, route: `hub:${detected.hubId}`, navigationFn: `setActiveHub("${detected.hubId}")`, status: 'error', confirmation: `Could not open ${label}.`, error: msg, didNavigate: false, keepAwake: false });
    }
  }

  // Tool navigation + rich data handoff via AppContext.openTool(toolId, initialText, options)
  if (detected.toolId && TOOLS[detected.toolId]) {
    const toolId = detected.toolId;
    const label = detected.label || toolId;
    const initialText =
      detected.extractedDish ||
      detected.extractedTaskTitle ||
      detected.extractedText ||
      undefined;
    const options =
      detected.autoSubmit || detected.extractedTargetLang
        ? {
            autoSubmit: Boolean(detected.autoSubmit),
            targetLang: detected.extractedTargetLang,
          }
        : undefined;

    let confirmation = `Opening ${label}.`;
    if (detected.category === 'COOKING_INTENT' && detected.extractedDish) {
      confirmation = `Here is your ${detected.extractedDish} recipe.`;
    } else if (detected.category === 'TRAVEL_INTENT' && detected.extractedDestination) {
      confirmation = detected.extractedOrigin
        ? `Opening AI Travel Assistant from ${detected.extractedOrigin} to ${detected.extractedDestination}.`
        : `Opening AI Travel Assistant for ${detected.extractedDestination}.`;
    } else if (detected.category === 'TRANSLATOR_INTENT' && detected.extractedText) {
      confirmation = detected.extractedTargetLangName
        ? `Translating ${detected.extractedText} into ${detected.extractedTargetLangName}.`
        : `Translating ${detected.extractedText}.`;
    } else if (detected.category === 'PLANNER_INTENT' && detected.extractedTaskTitle) {
      confirmation = `Opening Daily Planner with "${detected.extractedTaskTitle}".`;
    } else if (detected.category === 'LIBRARY_INTENT' && /\bdocument\b/i.test(n)) {
      confirmation = 'Opening My Library to save your document.';
    }

    try {
      handlers.openTool(toolId, initialText, options);
      if (detected.autoSubmit) handlers.celebrate();
      return makeResult({
        destination: label,
        route: `tool:${toolId}`,
        navigationFn: initialText
          ? `openTool("${toolId}", "${initialText}", ${JSON.stringify(options || {})})`
          : `openTool("${toolId}")`,
        extractedPayload: initialText,
        status: 'success',
        confirmation,
        didNavigate: true,
        keepAwake: false,
        expectedToolId: toolId,
        expectedHubId: TOOLS[toolId].hubId,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Failed to open ${label}.`;
      return makeResult({
        destination: label,
        route: `tool:${toolId}`,
        navigationFn: `openTool("${toolId}")`,
        status: 'error',
        confirmation: `Could not open ${label}.`,
        error: msg,
        didNavigate: false,
        keepAwake: false,
      });
    }
  }

  // General AI question → forward to existing Global AI Assistant
  if (detected.category === 'GENERAL_AI_QUESTION') {
    try {
      handlers.openAssistant(detected.extractedText);
      return makeResult({
        destination: 'Global AI Assistant',
        route: 'modal:GlobalAssistant',
        navigationFn: detected.extractedText
          ? `openAssistant("${detected.extractedText}")`
          : 'openAssistant()',
        extractedPayload: detected.extractedText,
        status: 'success',
        confirmation: detected.extractedText
          ? 'Asking LIFEWISE AI Assistant.'
          : 'Opening Global AI Assistant.',
        didNavigate: true,
        keepAwake: false,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to open Global AI Assistant.';
      return makeResult({
        destination: 'Global AI Assistant',
        route: 'modal:GlobalAssistant',
        navigationFn: 'openAssistant()',
        status: 'error',
        confirmation: 'Could not open Global AI Assistant.',
        error: msg,
        didNavigate: false,
        keepAwake: false,
      });
    }
  }

  return makeResult({
    destination: 'Unmatched',
    route: 'none',
    navigationFn: 'none',
    status: 'error',
    confirmation: "Sorry, I didn't understand that command. Please try again.",
    error: `No matching feature or intent for "${detected.commandText}".`,
    didNavigate: false,
    keepAwake: false,
  });
}
