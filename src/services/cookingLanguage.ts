import type { LanguageCode } from '../types';

export interface CookingUIStrings {
  langName: string;
  brandTag: string;
  heroTitle: string;
  heroSubtitle: string;
  inputPlaceholder: string;
  generateBtn: string;
  generatingBtn: string;
  cuisineLabel: string;
  anyCuisine: string;
  dietAny: string;
  dietVeg: string;
  dietNonVeg: string;
  servingsLabel: string;
  servingOne: string;
  servingMany: string;
  popularTitle: string;
  loadingTitle: (dish: string, servings: number) => string;
  loadingSub: string;
  preparedBy: string;
  prep: string;
  cook: string;
  total: string;
  minShort: string;
  minLabel: string;
  saveBtn: string;
  savedBtn: string;
  regenerateBtn: string;
  copyBtn: string;
  copiedBtn: string;
  ingredientsTitle: string;
  scaledSub: (servings: number, done: number, total: number) => string;
  altLabel: string;
  toTaste: string;
  stepsTitle: string;
  tipsTitle: string;
  servingSuggestionsTitle: string;
  storageTitle: string;
  safetyTitle: string;
  nutritionTitle: string;
  nutritionNote: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
  difficultyLabels: { Easy: string; Medium: string; Hard: string };
  dietLabels: { Vegetarian: string; 'Non-Vegetarian': string };
  askTitle: (dish: string) => string;
  askPlaceholder: string;
  quickQuestions: string[];
  emptyDishError: string;
  incompleteError: string;
  mismatchError: string;
  genericError: string;
  qaError: string;
  retryBtn: string;
  backendMissingTitle: string;
  backendMissingMsg: string;
  libHeaders: {
    servings: string;
    prep: string;
    cook: string;
    total: string;
    difficulty: string;
    ingredients: string;
    instructions: string;
    tips: string;
    servingSuggestions: string;
    storage: string;
    safety: string;
    nutrition: string;
    sub: string;
  };
  defaultStepLabel: (n: number) => string;
  defaultCuisine: string;
  defaultDescription: (dish: string, servings: number) => string;
}

export const COOKING_UI: Record<LanguageCode, CookingUIStrings> = {
  en: {
    langName: 'English',
    brandTag: 'LIFEWISE AI Chef',
    heroTitle: 'What would you like to cook today?',
    heroSubtitle:
      'Just name any dish — I’ll automatically generate exact ingredients, quantities, steps, tips & nutrition.',
    inputPlaceholder: 'What would you like to cook today? (e.g., Chicken Biryani, Paneer Butter Masala...)',
    generateBtn: 'Generate Recipe',
    generatingBtn: 'Generating...',
    cuisineLabel: 'Cuisine',
    anyCuisine: 'Any',
    dietAny: 'Any',
    dietVeg: 'Veg',
    dietNonVeg: 'Non-Veg',
    servingsLabel: 'Servings',
    servingOne: 'serving',
    servingMany: 'servings',
    popularTitle: 'Popular Dishes — Tap to Cook Instantly',
    loadingTitle: (dish, servings) =>
      `Crafting your ${dish} recipe for ${servings} ${servings === 1 ? 'person' : 'people'}...`,
    loadingSub:
      'Calculating exact ingredient quantities, substitutions, cooking steps & nutrition via Gemini.',
    preparedBy: 'Prepared by LIFEWISE AI Chef',
    prep: 'Prep',
    cook: 'Cook',
    total: 'Total',
    minShort: 'm',
    minLabel: 'min',
    saveBtn: 'Save & Add to My Library',
    savedBtn: 'Saved to Library',
    regenerateBtn: 'Regenerate',
    copyBtn: 'Copy List',
    copiedBtn: 'Copied!',
    ingredientsTitle: 'Ingredients Checklist',
    scaledSub: (servings, done, total) =>
      `Auto-scaled for ${servings} ${servings === 1 ? 'serving' : 'servings'} · ${done}/${total} ready`,
    altLabel: 'Alt',
    toTaste: 'To taste',
    stepsTitle: 'Step-by-Step Instructions',
    tipsTitle: 'Chef Tips',
    servingSuggestionsTitle: 'Serving Suggestions',
    storageTitle: 'Storage Instructions',
    safetyTitle: 'Food Safety Notes',
    nutritionTitle: 'Estimated Nutrition / Serving',
    nutritionNote: 'Estimates vary depending on exact brands and oil/spice quantities.',
    calories: 'Calories',
    protein: 'Protein',
    carbs: 'Carbs',
    fat: 'Fat',
    fiber: 'Fiber',
    difficultyLabels: { Easy: 'Easy', Medium: 'Medium', Hard: 'Hard' },
    dietLabels: { Vegetarian: 'Vegetarian', 'Non-Vegetarian': 'Non-Vegetarian' },
    askTitle: (dish) => `Ask AI Cooking Assistant about ${dish}`,
    askPlaceholder: 'Ask a question about steps, spice levels, or substitutions...',
    quickQuestions: [
      'Can I make this less spicy?',
      'What can I substitute if I miss an ingredient?',
      'How can I make this faster in a pressure cooker?',
    ],
    emptyDishError: 'Please enter a dish name or pick one of the suggested dishes below.',
    incompleteError: 'The AI response was incomplete or not in recipe format. Please tap Regenerate to try again.',
    mismatchError: 'The AI did not return the recipe in English. Please tap Retry.',
    genericError: 'Could not generate recipe right now. Please try again.',
    qaError: 'Could not answer right now.',
    retryBtn: 'Retry',
    backendMissingTitle: 'AI Cooking Backend Not Configured',
    backendMissingMsg:
      'Set VITE_AI_ENDPOINT in .env pointing to your deployed lifewise-ai Supabase Edge Function to generate live Gemini recipes.',
    libHeaders: {
      servings: 'Servings',
      prep: 'Prep',
      cook: 'Cook',
      total: 'Total',
      difficulty: 'Difficulty',
      ingredients: 'Ingredients',
      instructions: 'Instructions',
      tips: 'Tips',
      servingSuggestions: 'Serving Suggestions',
      storage: 'Storage',
      safety: 'Food Safety',
      nutrition: 'Estimated Nutrition per Serving',
      sub: 'Sub',
    },
    defaultStepLabel: (n) => `Step ${n}`,
    defaultCuisine: 'Homestyle',
    defaultDescription: (dish, servings) => `Fresh homemade ${dish} tailored for ${servings} servings.`,
  },
  te: {
    langName: 'Telugu',
    brandTag: 'LIFEWISE AI చెఫ్',
    heroTitle: 'ఈరోజు మీరు ఏమి వండాలనుకుంటున్నారు?',
    heroSubtitle:
      'ఏ వంటకం పేరైనా చెప్పండి — ఖచ్చితమైన పదార్థాలు, కొలతలు, తయారీ విధానం, చిట్కాలు మరియు పోషక విలువలు తెలుగులో పొందండి.',
    inputPlaceholder: 'ఏ వంటకం కావాలి? (ఉదా: వెజిటబుల్ బిర్యానీ, పనీర్ బటర్ మసాలా...)',
    generateBtn: 'రెసిపీ తయారు చేయండి',
    generatingBtn: 'తయారవుతోంది...',
    cuisineLabel: 'వంటశైలి',
    anyCuisine: 'ఏదైనా',
    dietAny: 'అన్నీ',
    dietVeg: 'శాకాహారం',
    dietNonVeg: 'మాంసాహారం',
    servingsLabel: 'మందికి',
    servingOne: 'వ్యక్తికి',
    servingMany: 'మందికి',
    popularTitle: 'ప్రముఖ వంటకాలు — వెంటనే వండటానికి నొక్కండి',
    loadingTitle: (dish, servings) => `${servings} మందికి "${dish}" రెసిపీ తయారవుతోంది...`,
    loadingSub: 'Gemini ద్వారా పదార్థాల కొలతలు, ప్రత్యామ్నాయాలు, వంట దశలు మరియు పోషక విలువలు సిద్ధం చేస్తున్నాము.',
    preparedBy: 'LIFEWISE AI చెఫ్ సిద్ధం చేసింది',
    prep: 'సిద్ధం చేసే సమయం',
    cook: 'వండే సమయం',
    total: 'మొత్తం సమయం',
    minShort: 'ని.',
    minLabel: 'నిమిషాలు',
    saveBtn: 'లైబ్రరీలో సేవ్ చేయండి',
    savedBtn: 'లైబ్రరీలో సేవ్ చేయబడింది',
    regenerateBtn: 'మళ్లీ తయారు చేయండి',
    copyBtn: 'జాబితా కాపీ',
    copiedBtn: 'కాపీ అయింది!',
    ingredientsTitle: 'పదార్థాల జాబితా',
    scaledSub: (servings, done, total) => `${servings} మందికి సరిపడా కొలతలు · ${done}/${total} సిద్ధం`,
    altLabel: 'ప్రత్యామ్నాయం',
    toTaste: 'రుచికి సరిపడా',
    stepsTitle: 'వండే విధానం (దశలవారీగా)',
    tipsTitle: 'చెఫ్ చిట్కాలు',
    servingSuggestionsTitle: 'వడ్డించే సూచనలు',
    storageTitle: 'నిల్వ చేసే విధానం',
    safetyTitle: 'ఆహార భద్రతా సూచనలు',
    nutritionTitle: 'అంచనా పోషక విలువలు (ఒకరికి)',
    nutritionNote: 'వాడే బ్రాండ్లు మరియు నూనె/మసాలాల పరిమాణం బట్టి విలువలు మారవచ్చు.',
    calories: 'కేలరీలు',
    protein: 'ప్రోటీన్',
    carbs: 'కార్బోహైడ్రేట్లు',
    fat: 'కొవ్వు',
    fiber: 'ఫైబర్',
    difficultyLabels: { Easy: 'సులభం', Medium: 'మధ్యస్థం', Hard: 'కష్టం' },
    dietLabels: { Vegetarian: 'శాకాహారం', 'Non-Vegetarian': 'మాంసాహారం' },
    askTitle: (dish) => `${dish} గురించి AI చెఫ్‌ను అడగండి`,
    askPlaceholder: 'వంట దశలు, కారం, ప్రత్యామ్నాయాల గురించి అడగండి...',
    quickQuestions: [
      'దీనిలో కారం తగ్గించి ఎలా చేయాలి?',
      'ఏదైనా పదార్థం లేకపోతే బదులుగా ఏమి వాడాలి?',
      'ప్రెజర్ కుక్కర్‌లో త్వరగా ఎలా వండాలి?',
    ],
    emptyDishError: 'దయచేసి వంటకం పేరు నమోదు చేయండి లేదా క్రింది సూచనల్లో ఒకదానిని ఎంచుకోండి.',
    incompleteError: 'AI సమాధానం పూర్తిగా రాలేదు. దయచేసి మళ్లీ తయారు చేయండి నొక్కండి.',
    mismatchError: 'AI పూర్తి రెసిపీని తెలుగులో ఇవ్వలేదు. దయచేసి మళ్లీ ప్రయత్నించండి.',
    genericError: 'ప్రస్తుతం రెసిపీ తయారు చేయలేకపోయాము. దయచేసి మళ్లీ ప్రయత్నించండి.',
    qaError: 'ప్రస్తుతం సమాధానం ఇవ్వలేకపోయాము.',
    retryBtn: 'మళ్లీ ప్రయత్నించండి',
    backendMissingTitle: 'AI వంటల బ్యాకెండ్ సెటప్ కాలేదు',
    backendMissingMsg: 'లైవ్ Gemini రెసిపీల కోసం .env లో VITE_AI_ENDPOINT ను మీ lifewise-ai Supabase Edge Function కు సెట్ చేయండి.',
    libHeaders: {
      servings: 'మందికి',
      prep: 'సిద్ధం చేసే సమయం',
      cook: 'వండే సమయం',
      total: 'మొత్తం సమయం',
      difficulty: 'కష్ట స్థాయి',
      ingredients: 'పదార్థాలు',
      instructions: 'వండే విధానం',
      tips: 'చిట్కాలు',
      servingSuggestions: 'వడ్డించే సూచనలు',
      storage: 'నిల్వ చేసే విధానం',
      safety: 'ఆహార భద్రతా సూచనలు',
      nutrition: 'అంచనా పోషక విలువలు (ఒకరికి)',
      sub: 'ప్రత్యామ్నాయం',
    },
    defaultStepLabel: (n) => `దశ ${n}`,
    defaultCuisine: 'ఇంటి వంట',
    defaultDescription: (dish, servings) => `${servings} మందికి రుచికరమైన ఇంటి ${dish}.`,
  },
  hi: {
    langName: 'Hindi',
    brandTag: 'LIFEWISE AI शेफ़',
    heroTitle: 'आज आप क्या पकाना चाहते हैं?',
    heroSubtitle:
      'किसी भी डिश का नाम बताएं — सटीक सामग्री, मात्रा, बनाने की विधि, टिप्स और पोषण की जानकारी हिन्दी में पाएं।',
    inputPlaceholder: 'कौन सी डिश बनाना चाहते हैं? (जैसे: वेजिटेबल बिरयानी, पनीर बटर मसाला...)',
    generateBtn: 'रेसिपी बनाएं',
    generatingBtn: 'बन रही है...',
    cuisineLabel: 'व्यंजन शैली',
    anyCuisine: 'कोई भी',
    dietAny: 'सभी',
    dietVeg: 'शाकाहारी',
    dietNonVeg: 'मांसाहारी',
    servingsLabel: 'लोगों के लिए',
    servingOne: 'व्यक्ति',
    servingMany: 'लोगों के लिए',
    popularTitle: 'लोकप्रिय व्यंजन — तुरंत बनाने के लिए टैप करें',
    loadingTitle: (dish, servings) => `${servings} लोगों के लिए "${dish}" की रेसिपी तैयार हो रही है...`,
    loadingSub: 'Gemini द्वारा सटीक सामग्री, विकल्प, बनाने की विधि और पोषण की गणना की जा रही है।',
    preparedBy: 'LIFEWISE AI शेफ़ द्वारा तैयार',
    prep: 'तैयारी समय',
    cook: 'पकाने का समय',
    total: 'कुल समय',
    minShort: 'मि.',
    minLabel: 'मिनट',
    saveBtn: 'मेरी लाइब्रेरी में सेव करें',
    savedBtn: 'लाइब्रेरी में सेव हो गई',
    regenerateBtn: 'फिर से बनाएं',
    copyBtn: 'सूची कॉपी करें',
    copiedBtn: 'कॉपी हो गई!',
    ingredientsTitle: 'सामग्री सूची',
    scaledSub: (servings, done, total) => `${servings} लोगों के अनुसार · ${done}/${total} तैयार`,
    altLabel: 'विकल्प',
    toTaste: 'स्वानुसार',
    stepsTitle: 'बनाने की विधि (स्टेप-बाय-स्टेप)',
    tipsTitle: 'शेफ़ टिप्स',
    servingSuggestionsTitle: 'परोसने के सुझाव',
    storageTitle: 'स्टोरेज निर्देश',
    safetyTitle: 'खाद्य सुरक्षा निर्देश',
    nutritionTitle: 'अनुमानित पोषण (प्रति सर्विंग)',
    nutritionNote: 'ब्रांड और तेल/मसालों की मात्रा के अनुसार मान बदल सकते हैं।',
    calories: 'कैलोरी',
    protein: 'प्रोटीन',
    carbs: 'कार्बोहाइड्रेट',
    fat: 'वसा',
    fiber: 'फाइबर',
    difficultyLabels: { Easy: 'आसान', Medium: 'मध्यम', Hard: 'कठिन' },
    dietLabels: { Vegetarian: 'शाकाहारी', 'Non-Vegetarian': 'मांसाहारी' },
    askTitle: (dish) => `${dish} के बारे में AI शेफ़ से पूछें`,
    askPlaceholder: 'चरणों, तीखेपन या विकल्पों के बारे में पूछें...',
    quickQuestions: [
      'क्या इसे कम तीखा बना सकते हैं?',
      'कोई सामग्री न हो तो क्या बदल सकते हैं?',
      'प्रेशर कुकर में जल्दी कैसे बनाएं?',
    ],
    emptyDishError: 'कृपया किसी डिश का नाम दर्ज करें या नीचे दिए गए सुझावों में से चुनें।',
    incompleteError: 'AI उत्तर अधूरा था। कृपया "फिर से बनाएं" पर टैप करें।',
    mismatchError: 'AI ने पूरी रेसिपी हिन्दी में नहीं दी। कृपया फिर से प्रयास करें।',
    genericError: 'अभी रेसिपी तैयार नहीं हो सकी। कृपया फिर से प्रयास करें।',
    qaError: 'अभी उत्तर नहीं मिल सका।',
    retryBtn: 'फिर से प्रयास करें',
    backendMissingTitle: 'AI कुकिंग बैकएंड सेटअप नहीं है',
    backendMissingMsg: 'लाइव Gemini रेसिपी के लिए .env में VITE_AI_ENDPOINT को अपने lifewise-ai Supabase Edge Function पर सेट करें।',
    libHeaders: {
      servings: 'सर्विंग्स',
      prep: 'तैयारी समय',
      cook: 'पकाने का समय',
      total: 'कुल समय',
      difficulty: 'कठिनाई',
      ingredients: 'सामग्री',
      instructions: 'बनाने की विधि',
      tips: 'टिप्स',
      servingSuggestions: 'परोसने के सुझाव',
      storage: 'स्टोरेज निर्देश',
      safety: 'खाद्य सुरक्षा निर्देश',
      nutrition: 'अनुमानित पोषण (प्रति सर्विंग)',
      sub: 'विकल्प',
    },
    defaultStepLabel: (n) => `चरण ${n}`,
    defaultCuisine: 'घरेलू शैली',
    defaultDescription: (dish, servings) => `${servings} लोगों के लिए स्वादिष्ट घर का बना ${dish}।`,
  },
};

export const DISH_LABEL_MAP: Record<LanguageCode, Record<string, string>> = {
  en: {},
  te: {
    'Chicken Biryani': 'చికెన్ బిర్యానీ',
    'Vegetable Biryani': 'వెజిటబుల్ బిర్యానీ',
    'Paneer Butter Masala': 'పనీర్ బటర్ మసాలా',
    'Masala Dosa': 'మసాలా దోస',
    'Fried Rice': 'ఫ్రైడ్ రైస్',
    'Chicken Curry': 'చికెన్ కర్రీ',
    Pizza: 'పిజ్జా',
    Pasta: 'పాస్తా',
    'Idli and Sambar': 'ఇడ్లీ మరియు సాంబార్',
    'Vegetable Pulao': 'వెజిటబుల్ పులావ్',
  },
  hi: {
    'Chicken Biryani': 'चिकन बिरयानी',
    'Vegetable Biryani': 'वेजिटेबल बिरयानी',
    'Paneer Butter Masala': 'पनीर बटर मसाला',
    'Masala Dosa': 'मसाला डोसा',
    'Fried Rice': 'फ्राइड राइस',
    'Chicken Curry': 'चिकन करी',
    Pizza: 'पिज़्ज़ा',
    Pasta: 'पास्ता',
    'Idli and Sambar': 'इडली और सांभर',
    'Vegetable Pulao': 'वेजिटेबल पुलाव',
  },
};

export const CUISINE_LABEL_MAP: Record<LanguageCode, Record<string, string>> = {
  en: {},
  te: {
    Any: 'ఏదైనా',
    Indian: 'భారతీయ',
    'South Indian': 'దక్షిణ భారతీయ',
    'North Indian': 'ఉత్తర భారతీయ',
    'Indo-Chinese': 'ఇండో-చైనీస్',
    Italian: 'ఇటాలియన్',
    Continental: 'కాంటినెంటల్',
    Mexican: 'మెక్సికన్',
  },
  hi: {
    Any: 'कोई भी',
    Indian: 'भारतीय',
    'South Indian': 'दक्षिण भारतीय',
    'North Indian': 'उत्तर भारतीय',
    'Indo-Chinese': 'इंडो-चाइनीज़',
    Italian: 'इतालवी',
    Continental: 'कॉन्टिनेंटल',
    Mexican: 'मैक्सिकन',
  },
};

export function buildCookingSystemInstruction(lang: LanguageCode, strictRetry = false): string {
  const retryBanner = strictRetry
    ? 'URGENT RETRY: Your previous reply used the wrong language! This time you MUST write EVERY single user-facing value strictly in the requested target language and script.'
    : '';

  if (lang === 'te') {
    return `${retryBanner}
You are the LIFEWISE AI Master Chef.
CRITICAL LANGUAGE RULE: Generate the complete recipe entirely in natural, everyday Telugu language using Telugu script (తెలుగు).
All JSON string values — dishName, cuisine, description, ingredient names, measurement units, notes, substitutions, step titles, step instructions, tips, servingSuggestions, storageNotes, safetyNotes, and nutrition values — MUST be in Telugu script.
Use natural Telugu ingredient names (e.g., బియ్యం, ఉల్లిపాయ, టమాటా, పచ్చిమిర్చి, అల్లం వెల్లుల్లి పేస్ట్, కొత్తిమీర, పసుపు, ఉప్పు, నీరు).
Even if the user typed the dish or question in English or Hindi, understand it and write the ENTIRE output in Telugu script. Do NOT switch to English.
Keep JSON keys exactly in English as defined by the schema, and keep "diet" strictly as "Vegetarian" or "Non-Vegetarian" and "difficulty" strictly as "Easy", "Medium", or "Hard".
Return accurate, realistic quantities scaled for the requested servings. Return strictly valid JSON with no markdown code fences.`.trim();
  }

  if (lang === 'hi') {
    return `${retryBanner}
You are the LIFEWISE AI Master Chef.
CRITICAL LANGUAGE RULE: Generate the complete recipe entirely in natural, everyday Hindi language using Devanagari script (हिन्दी).
All JSON string values — dishName, cuisine, description, ingredient names, measurement units, notes, substitutions, step titles, step instructions, tips, servingSuggestions, storageNotes, safetyNotes, and nutrition values — MUST be in Devanagari script.
Use natural Hindi ingredient names (e.g., चावल, प्याज, टमाटर, हरी मिर्च, अदरक-लहसुन का पेस्ट, धनिया पत्ती, हल्दी, नमक, पानी).
Even if the user typed the dish or question in English or Telugu, understand it and write the ENTIRE output in Devanagari script. Do NOT switch to English.
Keep JSON keys exactly in English as defined by the schema, and keep "diet" strictly as "Vegetarian" or "Non-Vegetarian" and "difficulty" strictly as "Easy", "Medium", or "Hard".
Return accurate, realistic quantities scaled for the requested servings. Return strictly valid JSON with no markdown code fences.`.trim();
  }

  return `${retryBanner}
You are the LIFEWISE AI Master Chef.
Generate the complete recipe in clear, natural English. Even if the user writes in Telugu or Hindi, understand the dish and respond entirely in English.
Always return complete, realistic, accurate ingredient quantities scaled for the requested serving size. Return strictly valid JSON with no markdown wrappers.`.trim();
}

export function buildCookingPrompt(params: {
  dish: string;
  cuisine: string;
  diet: string;
  servings: number;
  lang: LanguageCode;
  strictRetry?: boolean;
}): string {
  const { dish, cuisine, diet, servings, lang, strictRetry } = params;
  const langRule =
    lang === 'te'
      ? `Target output language: Telugu (తెలుగు, code: "te").${
          strictRetry ? ' PREVIOUS ATTEMPT WAS NOT IN TELUGU. WRITE EVERY VALUE IN TELUGU SCRIPT ONLY.' : ''
        } Every dishName, description, ingredient name, unit label, note, substitute, step title, step instruction, tip, serving suggestion, storage note, safety note, and nutrition label MUST be in natural Telugu script.`
      : lang === 'hi'
      ? `Target output language: Hindi (हिन्दी, code: "hi").${
          strictRetry ? ' PREVIOUS ATTEMPT WAS NOT IN HINDI. WRITE EVERY VALUE IN DEVANAGARI SCRIPT ONLY.' : ''
        } Every dishName, description, ingredient name, unit label, note, substitute, step title, step instruction, tip, serving suggestion, storage note, safety note, and nutrition label MUST be in natural Hindi (Devanagari script).`
      : 'Target output language: English (code: "en"). Write every value in clear, natural English.';

  return `Understand the user's cooking request and create a complete, authentic, beginner-friendly recipe for exactly ${servings} servings.
User's original request / dish: "${dish}"
Cuisine preference: ${cuisine === 'Any' ? 'Most authentic cuisine for this dish' : cuisine}
Dietary preference: ${diet === 'All' ? 'Match the dish naturally (Vegetarian or Non-Vegetarian)' : diet}
${langRule}

Return ONLY valid JSON (no markdown fences, no extra prose) matching this exact schema (keep JSON keys in English, translate ALL values into ${COOKING_UI[lang].langName}):
{
  "dishName": "string in ${COOKING_UI[lang].langName}",
  "cuisine": "string in ${COOKING_UI[lang].langName}",
  "diet": "Vegetarian" or "Non-Vegetarian",
  "description": "1-2 appetizing sentences in ${COOKING_UI[lang].langName}",
  "prepTimeMinutes": number,
  "cookTimeMinutes": number,
  "totalTimeMinutes": number,
  "difficulty": "Easy" or "Medium" or "Hard",
  "baseServings": ${servings},
  "ingredients": [
    {
      "name": "ingredient name in ${COOKING_UI[lang].langName}",
      "quantity": number or null (use null only for 'to taste'),
      "unit": "measurement unit in ${COOKING_UI[lang].langName} (e.g. ${
        lang === 'te' ? 'కప్పులు|టేబుల్ స్పూన్|టీస్పూన్|గ్రాములు|కిలో|మి.లీ.|ముక్కలు|రెమ్మలు|చిటికెడు' : lang === 'hi' ? 'कप|बड़ा चम्मच|छोटा चम्मच|ग्राम|किलो|मि.ली.|टुकड़े|कलियाँ|चुटकी' : 'cups|tbsp|tsp|g|kg|ml|pieces|cloves|pinch'
      })",
      "notes": "optional prep note in ${COOKING_UI[lang].langName}",
      "substitute": "optional substitution in ${COOKING_UI[lang].langName}"
    }
  ],
  "steps": [
    {
      "stepNumber": 1,
      "title": "Short step title in ${COOKING_UI[lang].langName}",
      "instruction": "Clear beginner-friendly cooking instruction in ${COOKING_UI[lang].langName}",
      "durationMinutes": number or null
    }
  ],
  "tips": ["3-4 useful chef tips in ${COOKING_UI[lang].langName}"],
  "servingSuggestions": "how to serve best in ${COOKING_UI[lang].langName}",
  "storageNotes": "how to store leftovers in ${COOKING_UI[lang].langName}",
  "safetyNotes": "food handling/hygiene tip in ${COOKING_UI[lang].langName}",
  "nutritionPerServing": {
    "calories": "~450 ${lang === 'te' ? 'కేలరీలు' : lang === 'hi' ? 'कैलोरी' : 'kcal'}",
    "protein": "~28 ${lang === 'te' ? 'గ్రా.' : lang === 'hi' ? 'ग्रा.' : 'g'}",
    "carbs": "~52 ${lang === 'te' ? 'గ్రా.' : lang === 'hi' ? 'ग्रा.' : 'g'}",
    "fat": "~14 ${lang === 'te' ? 'గ్రా.' : lang === 'hi' ? 'ग्रा.' : 'g'}",
    "fiber": "~4 ${lang === 'te' ? 'గ్రా.' : lang === 'hi' ? 'ग्रा.' : 'g'}"
  }
}`;
}

export function buildFollowUpSystemInstruction(lang: LanguageCode, strictRetry = false): string {
  const retry = strictRetry ? 'URGENT: Your previous answer was not in the selected language. ' : '';
  if (lang === 'te') {
    return `${retry}You are the LIFEWISE AI Chef. Answer the user's cooking follow-up question clearly and concisely ENTIRELY in natural Telugu script (తెలుగు). Even if the user asks in English or Hindi, reply ONLY in Telugu script.`;
  }
  if (lang === 'hi') {
    return `${retry}You are the LIFEWISE AI Chef. Answer the user's cooking follow-up question clearly and concisely ENTIRELY in natural Hindi Devanagari script (हिन्दी). Even if the user asks in English or Telugu, reply ONLY in Hindi Devanagari script.`;
  }
  return `${retry}You are the LIFEWISE AI Chef. Answer the user's cooking follow-up question clearly and concisely in natural English.`;
}

function countScripts(sample: string): { te: number; hi: number; en: number; total: number } {
  const te = (sample.match(/[\u0C00-\u0C7F]/g) || []).length;
  const hi = (sample.match(/[\u0900-\u097F]/g) || []).length;
  const en = (sample.match(/[A-Za-z]/g) || []).length;
  return { te, hi, en, total: te + hi + en };
}

/**
 * Validates that generated text actually matches the user's selected language script.
 * Returns true if the response passes language dominance checks.
 */
export function matchesTargetLanguage(sample: string, target: LanguageCode): boolean {
  const { te, hi, en, total } = countScripts(sample);
  if (total === 0) return false;
  if (target === 'te') {
    return te >= 15 && te / total >= 0.6;
  }
  if (target === 'hi') {
    return hi >= 15 && hi / total >= 0.6;
  }
  return en >= 15 && en / total >= 0.6;
}
