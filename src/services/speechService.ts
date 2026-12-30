import type { LanguageCode } from '../types';

export const SPEECH_LOCALES: Record<string, string> = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  kn: 'kn-IN',
  ml: 'ml-IN',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  ja: 'ja-JP',
};

export const LANGUAGE_NAMES: Record<LanguageCode, string> = {
  en: 'English',
  te: 'Telugu',
  hi: 'Hindi',
};

/**
 * Detects real script inside any string so Telugu/Hindi typed or spoken text
 * is NEVER accidentally spoken aloud with an English voice.
 */
export function detectTextLanguage(text: string, fallback: LanguageCode = 'en'): LanguageCode {
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te'; // Telugu Unicode block
  if (/[\u0900-\u097F]/.test(text)) return 'hi'; // Devanagari / Hindi Unicode block
  return fallback;
}

export function getSpeechLocale(langCode: string): string {
  return SPEECH_LOCALES[langCode] || 'en-IN';
}

function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices() || [];
}

/**
 * Finds the best matching OS/browser voice for the target language.
 * Strictly avoids silently substituting an English voice for Telugu or Hindi.
 */
export function findBestSpeechVoice(langCode: string): {
  voice: SpeechSynthesisVoice | null;
  available: boolean;
  localeUsed: string;
} {
  const targetLocale = getSpeechLocale(langCode).toLowerCase();
  const shortCode = langCode.toLowerCase().slice(0, 2);
  const voices = getAvailableVoices();

  if (voices.length === 0) {
    // Voices list may still be populating asynchronously on first render
    return { voice: null, available: true, localeUsed: targetLocale };
  }

  const exact = voices.find((v) => v.lang.toLowerCase() === targetLocale);
  if (exact) return { voice: exact, available: true, localeUsed: exact.lang };

  const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(shortCode));
  if (prefix) return { voice: prefix, available: true, localeUsed: prefix.lang };

  const byName = voices.find((v) => {
    const n = v.name.toLowerCase();
    if (shortCode === 'te') return n.includes('telugu');
    if (shortCode === 'hi') return n.includes('hindi');
    if (shortCode === 'ta') return n.includes('tamil');
    if (shortCode === 'kn') return n.includes('kannada');
    if (shortCode === 'ml') return n.includes('malayalam');
    return false;
  });
  if (byName) return { voice: byName, available: true, localeUsed: byName.lang };

  return { voice: null, available: false, localeUsed: targetLocale };
}

export interface SpeakResult {
  spoken: boolean;
  warning?: string;
  resolvedLang: string;
  voiceName?: string;
}

/**
 * Speaks text strictly in the matching language (detecting Telugu/Hindi script first).
 * Never silently reads Telugu/Hindi aloud with an English voice.
 */
export function speakInLanguage(
  text: string,
  preferredLang: string,
  options?: {
    rate?: number;
    onDone?: () => void;
    autoDetectScript?: boolean;
  }
): SpeakResult {
  const clean = text.trim();
  if (!clean) {
    options?.onDone?.();
    return { spoken: false, resolvedLang: preferredLang };
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onDone?.();
    return {
      spoken: false,
      warning: 'Text-to-speech is not supported in this browser.',
      resolvedLang: preferredLang,
    };
  }

  const resolvedLang =
    options?.autoDetectScript !== false
      ? detectTextLanguage(clean, (preferredLang as LanguageCode) || 'en')
      : preferredLang;

  const targetLocale = getSpeechLocale(resolvedLang);
  const { voice, available } = findBestSpeechVoice(resolvedLang);

  // Refuse to read Telugu or Hindi aloud with an unrelated English voice
  if (!available && (resolvedLang === 'te' || resolvedLang === 'hi')) {
    const langLabel = resolvedLang === 'te' ? 'Telugu (te-IN)' : 'Hindi (hi-IN)';
    options?.onDone?.();
    return {
      spoken: false,
      warning: `${langLabel} voice is not installed in this browser/device. Install the ${langLabel} speech pack in device settings or read the text on screen.`,
      resolvedLang,
    };
  }

  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = voice?.lang || targetLocale;
  if (voice) utter.voice = voice;
  utter.rate = options?.rate ?? (resolvedLang === 'te' || resolvedLang === 'hi' ? 0.96 : 1.02);

  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    options?.onDone?.();
  };

  utter.onend = finish;
  utter.onerror = finish;

  // Watchdog timer so dropped Chrome `onend` events never freeze listening state
  const maxMs = Math.min(20000, Math.max(2800, clean.length * 95));
  window.setTimeout(finish, maxMs);

  try {
    window.speechSynthesis.speak(utter);
    return { spoken: true, resolvedLang, voiceName: voice?.name };
  } catch {
    finish();
    return {
      spoken: false,
      warning: 'Could not start speech playback.',
      resolvedLang,
    };
  }
}

export function getLocalizedVoicePhrases(lang: LanguageCode) {
  if (lang === 'te') {
    return {
      ready: 'మైక్రోఫోన్ నొక్కి తెలుగులో మాట్లాడండి లేదా టైప్ చేయండి.',
      listening: 'వింటున్నాను... తెలుగులో మాట్లాడండి.',
      opening: (name: string) => `${name} తెరుస్తున్నాను.`,
      home: 'హోమ్ పేజీకి వెళ్తున్నాను.',
      stopped: 'వాయిస్ అసిస్టెంట్ ఆపివేయబడింది.',
      notSupported: 'ఈ బ్రౌజర్‌లో తెలుగు వాయిస్ గుర్తింపు అందుబాటులో లేదు. Chrome/Edge వాడండి లేదా తెలుగులో టైప్ చేయండి.',
      micDenied: 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. దయచేసి బ్రౌజర్‌లో అనుమతించండి.',
      noMatch: 'క్షమించండి, ఆ అభ్యర్థనను అర్థం చేసుకోలేకపోయాను. దయచేసి మళ్ళీ ప్రయత్నించండి.',
      askingAI: 'LIFEWISE AI సమాధానం సిద్ధం చేస్తోంది...',
      cookingReady: (dish: string) => `${dish} వంటకం సిద్ధం చేస్తున్నాను.`,
      travelReady: (dest: string) => `${dest} ప్రయాణ ప్రణాళిక తెరుస్తున్నాను.`,
      translatorReady: 'అనువాదకుడు తెరుస్తున్నాను.',
      status: {
        ready: 'సిద్ధం',
        listening: 'వింటోంది',
        processing: 'ప్రాసెస్ చేస్తోంది',
        opening: 'తెరుస్తోంది',
        completed: 'పూర్తయింది',
        error: 'లోపం',
      },
      examples: [
        'నాకు కూరగాయల బిర్యానీ ఎలా తయారు చేయాలో చెప్పండి',
        'హైదరాబాద్‌కు ప్రయాణం ప్లాన్ చేయండి',
        'ఈరోజు వార్తలు చూపించండి',
        'నా లైబ్రరీ తెరవండి',
      ],
    };
  }

  if (lang === 'hi') {
    return {
      ready: 'माइक्रोफ़ोन दबाएँ और हिन्दी में बोलें या टाइप करें।',
      listening: 'सुन रहा हूँ... हिन्दी में बोलिए।',
      opening: (name: string) => `${name} खोल रहा हूँ।`,
      home: 'होम पेज पर जा रहा हूँ।',
      stopped: 'वॉइस असिस्टेंट बंद कर दिया गया है।',
      notSupported: 'इस ब्राउज़र में हिन्दी वॉइस पहचान उपलब्ध नहीं है। Chrome/Edge आज़माएँ या टाइप करें।',
      micDenied: 'माइक्रोफ़ोन अनुमति अस्वीकार कर दी गई। कृपया ब्राउज़र में अनुमति दें।',
      noMatch: 'माफ़ कीजिए, मैं यह समझ नहीं पाया। कृपया फिर से बोलें।',
      askingAI: 'LIFEWISE AI उत्तर तैयार कर रहा है...',
      cookingReady: (dish: string) => `${dish} की रेसिपी तैयार कर रहा हूँ।`,
      travelReady: (dest: string) => `${dest} यात्रा योजना खोल रहा हूँ।`,
      translatorReady: 'अनुवादक खोल रहा हूँ।',
      status: {
        ready: 'तैयार',
        listening: 'सुन रहा है',
        processing: 'प्रोसेस हो रहा है',
        opening: 'खोल रहा है',
        completed: 'पूरा हुआ',
        error: 'त्रुटि',
      },
      examples: [
        'वेज बिरयानी कैसे बनाएं',
        'हैदराबाद की यात्रा की योजना बनाएँ',
        'आज की ताज़ा खबरें दिखाएँ',
        'मेरी लाइब्रेरी खोलें',
      ],
    };
  }

  return {
    ready: 'Tap the microphone and speak naturally — no wake word needed.',
    listening: 'Listening... Say what you want to do.',
    opening: (name: string) => `Opening ${name}.`,
    home: 'Going to Home.',
    stopped: 'Voice assistant stopped. Tap the microphone anytime.',
    notSupported: 'Voice input is not supported in this browser. Try Chrome or Edge, or type below.',
    micDenied: 'Microphone permission denied. Please allow microphone access in your browser.',
    noMatch: "Sorry, I didn't understand that. Try saying \"Prepare biryani\" or \"Plan a trip to Hyderabad\".",
    askingAI: 'Asking LIFEWISE AI...',
    cookingReady: (dish: string) => `Here is your ${dish} recipe.`,
    travelReady: (dest: string) => `Opening AI Travel Assistant for ${dest}.`,
    translatorReady: 'Opening AI Translator.',
    status: {
      ready: 'Ready',
      listening: 'Listening',
      processing: 'Processing',
      opening: 'Opening feature',
      completed: 'Completed',
      error: 'Error',
    },
    examples: [
      'Prepare biryani',
      'How to prepare veg biryani?',
      'Make chicken curry',
      'Plan a trip to Hyderabad',
      'Show my saved files',
      "Show today's news",
      'Translate hello into Telugu',
    ],
  };
}
