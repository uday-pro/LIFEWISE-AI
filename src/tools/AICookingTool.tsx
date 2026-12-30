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
  ShieldAlert,
  Sparkles,
  Users,
  Utensils,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { supabase } from '../lib/supabase';
import { callLifewiseAI, isAIConfigured } from '../services/aiService';
import type { LanguageCode } from '../types';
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
  language: LanguageCode;
  dishName: string;
  cuisine: string;
  diet: 'Vegetarian' | 'Non-Vegetarian';
  dietLabel?: string;
  description: string;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  totalTimeMinutes: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  difficultyLabel?: string;
  baseServings: number;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  tips: string[];
  servingSuggestions?: string;
  storageInstructions?: string;
  foodSafetyNote?: string;
  nutritionPerServing: RecipeNutrition;
}

interface FollowUpMessage {
  role: 'user' | 'assistant';
  content: string;
  isError?: boolean;
}

/* ---------------- MULTILINGUAL UI STRINGS ---------------- */
interface CookingStrings {
  langName: string;
  chefBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  inputPlaceholder: string;
  generate: string;
  generating: string;
  cuisinePrefix: string;
  dietAll: string;
  dietVeg: string;
  dietNonVeg: string;
  servingsLabel: string;
  servingOne: string;
  servingMany: string;
  popularTitle: string;
  loadingTitle: (dish: string, count: number) => string;
  loadingSub: string;
  preparedBy: string;
  prep: string;
  cook: string;
  total: string;
  minShort: string;
  saveBtn: string;
  savedBtn: string;
  regenerate: string;
  copyList: string;
  copied: string;
  ingredientsTitle: string;
  ingredientsSub: (count: number, ready: number, total: number) => string;
  toTaste: string;
  altLabel: string;
  stepsTitle: string;
  tipsTitle: string;
  servingTitle: string;
  storageTitle: string;
  safetyTitle: string;
  nutritionTitle: string;
  nutritionNote: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
  askTitle: (dish: string) => string;
  askPlaceholder: string;
  followUpChips: string[];
  errEmptyDish: string;
  errGeneric: string;
  errInvalidJson: string;
  errLanguageMismatch: string;
  retryBtn: string;
  notConfiguredTitle: string;
  notConfiguredMsg: string;
  vegTag: string;
  nonVegTag: string;
  difficultyLabels: Record<'Easy' | 'Medium' | 'Hard', string>;
  cuisines: Record<string, string>;
  dishNames: Record<string, string>;
  dishTags: Record<string, string>;
  savedSectionIngredients: string;
  savedSectionSteps: string;
  savedSectionTips: string;
  savedSectionServing: string;
  savedSectionStorage: string;
  savedSectionSafety: string;
}

const COOKING_UI: Record<LanguageCode, CookingStrings> = {
  en: {
    langName: 'English',
    chefBadge: 'LIFEWISE AI Chef',
    heroTitle: 'What would you like to cook today?',
    heroSubtitle: 'Just name any dish — I’ll automatically generate exact ingredients, quantities, steps, tips & nutrition.',
    inputPlaceholder: 'What would you like to cook today? (e.g., Chicken Biryani, Paneer Butter Masala...)',
    generate: 'Generate Recipe',
    generating: 'Generating...',
    cuisinePrefix: 'Cuisine',
    dietAll: 'Any',
    dietVeg: 'Veg',
    dietNonVeg: 'Non-Veg',
    servingsLabel: 'Servings',
    servingOne: 'serving',
    servingMany: 'servings',
    popularTitle: 'Popular Dishes — Tap to Cook Instantly',
    loadingTitle: (dish, count) => `Crafting your ${dish} recipe for ${count} ${count === 1 ? 'person' : 'people'}...`,
    loadingSub: 'Calculating exact ingredient quantities, substitutions, cooking steps & nutrition via Gemini.',
    preparedBy: 'Prepared by LIFEWISE AI Chef',
    prep: 'Prep',
    cook: 'Cook',
    total: 'Total',
    minShort: 'min',
    saveBtn: 'Save & Add to My Library',
    savedBtn: 'Saved to Library',
    regenerate: 'Regenerate',
    copyList: 'Copy List',
    copied: 'Copied!',
    ingredientsTitle: 'Ingredients Checklist',
    ingredientsSub: (count, ready, total) => `Auto-scaled for ${count} ${count === 1 ? 'serving' : 'servings'} · ${ready}/${total} ready`,
    toTaste: 'To taste',
    altLabel: 'Alt',
    stepsTitle: 'Step-by-Step Instructions',
    tipsTitle: 'Chef Tips',
    servingTitle: 'Serving Suggestions',
    storageTitle: 'Storage Instructions',
    safetyTitle: 'Food Safety Note',
    nutritionTitle: 'Estimated Nutrition / Serving',
    nutritionNote: 'Estimates vary depending on exact brands and oil/spice quantities.',
    calories: 'Calories',
    protein: 'Protein',
    carbs: 'Carbs',
    fat: 'Fat',
    fiber: 'Fiber',
    askTitle: (dish) => `Ask AI Cooking Assistant about ${dish}`,
    askPlaceholder: 'Ask a question about steps, spice levels, or substitutions...',
    followUpChips: [
      'Can I make this less spicy?',
      'What can I substitute if I miss an ingredient?',
      'How can I make this faster in a pressure cooker?',
    ],
    errEmptyDish: 'Please enter a dish name or pick one of the suggested dishes below.',
    errGeneric: 'Could not generate recipe right now. Please try again.',
    errInvalidJson: 'The AI response was incomplete or not in recipe format. Please tap Regenerate to try again.',
    errLanguageMismatch: 'Could not generate the recipe fully in English. Please tap Retry.',
    retryBtn: 'Retry',
    notConfiguredTitle: 'AI Cooking Backend Not Configured',
    notConfiguredMsg: 'Set VITE_AI_ENDPOINT in .env pointing to your deployed lifewise-ai Supabase Edge Function to generate live Gemini recipes.',
    vegTag: 'Vegetarian',
    nonVegTag: 'Non-Vegetarian',
    difficultyLabels: { Easy: 'Easy', Medium: 'Medium', Hard: 'Hard' },
    cuisines: {
      Any: 'Any',
      Indian: 'Indian',
      'South Indian': 'South Indian',
      'North Indian': 'North Indian',
      'Indo-Chinese': 'Indo-Chinese',
      Italian: 'Italian',
      Continental: 'Continental',
      Mexican: 'Mexican',
    },
    dishNames: {
      'Chicken Biryani': 'Chicken Biryani',
      'Vegetable Biryani': 'Vegetable Biryani',
      'Paneer Butter Masala': 'Paneer Butter Masala',
      'Masala Dosa': 'Masala Dosa',
      'Fried Rice': 'Fried Rice',
      'Chicken Curry': 'Chicken Curry',
      Pizza: 'Pizza',
      Pasta: 'Pasta',
      'Idli and Sambar': 'Idli and Sambar',
      'Vegetable Pulao': 'Vegetable Pulao',
    },
    dishTags: {
      'Saffron & Spiced': 'Saffron & Spiced',
      'Fragrant Rice': 'Fragrant Rice',
      'Rich & Creamy': 'Rich & Creamy',
      'Crispy Classic': 'Crispy Classic',
      'Smoky Wok': 'Smoky Wok',
      'Home Comfort': 'Home Comfort',
      'Wood-Fired': 'Wood-Fired',
      'Creamy Herb': 'Creamy Herb',
      'Light & Steamed': 'Light & Steamed',
      'One-Pot Meal': 'One-Pot Meal',
    },
    savedSectionIngredients: 'Ingredients',
    savedSectionSteps: 'Instructions',
    savedSectionTips: 'Tips',
    savedSectionServing: 'Serving Suggestions',
    savedSectionStorage: 'Storage',
    savedSectionSafety: 'Food Safety',
  },
  te: {
    langName: 'Telugu',
    chefBadge: 'LIFEWISE AI చెఫ్',
    heroTitle: 'ఈరోజు మీరు ఏ వంటకం చేయాలనుకుంటున్నారు?',
    heroSubtitle: 'ఏ వంటకం పేరైనా చెప్పండి — ఖచ్చితమైన పదార్థాలు, కొలతలు, తయారీ విధానం, చిట్కాలు మరియు పోషక విలువలు తెలుగులో అందిస్తాను.',
    inputPlaceholder: 'ఈరోజు ఏం వండాలి? (ఉదా: వెజిటబుల్ బిర్యానీ, పనీర్ బటర్ మసాలా...)',
    generate: 'రెసిపీ తయారు చేయండి',
    generating: 'తయారవుతోంది...',
    cuisinePrefix: 'వంట శైలి',
    dietAll: 'ఏదైనా',
    dietVeg: 'శాకాహారం',
    dietNonVeg: 'మాంసాహారం',
    servingsLabel: 'మందికి',
    servingOne: 'మనిషికి',
    servingMany: 'మందికి',
    popularTitle: 'ప్రముఖ వంటకాలు — వెంటనే వండటానికి నొక్కండి',
    loadingTitle: (dish, count) => `${count} మందికి సరిపడా ${dish} రెసిపీ తయారు చేస్తున్నాను...`,
    loadingSub: 'Gemini ద్వారా ఖచ్చితమైన పదార్థాలు, కొలతలు, తయారీ దశలు & పోషక విలువలు తెలుగులో సిద్ధమవుతున్నాయి.',
    preparedBy: 'LIFEWISE AI చెఫ్ ద్వారా సిద్ధం చేయబడింది',
    prep: 'తయారీ సమయం',
    cook: 'వంట సమయం',
    total: 'మొత్తం సమయం',
    minShort: 'నిమి.',
    saveBtn: 'లైబ్రరీలో సేవ్ చేయండి',
    savedBtn: 'లైబ్రరీలో సేవ్ అయింది',
    regenerate: 'మళ్లీ తయారు చేయండి',
    copyList: 'జాబితా కాపీ చేయండి',
    copied: 'కాపీ అయింది!',
    ingredientsTitle: 'పదార్థాల జాబితా',
    ingredientsSub: (count, ready, total) => `${count} మందికి సరిపడా · ${ready}/${total} సిద్ధం`,
    toTaste: 'రుచికి సరిపడా',
    altLabel: 'ప్రత్యామ్నాయం',
    stepsTitle: 'దశలవారీగా తయారీ విధానం',
    tipsTitle: 'చెఫ్ చిట్కాలు',
    servingTitle: 'వడ్డించే సూచనలు',
    storageTitle: 'నిల్వ చేసే విధానం',
    safetyTitle: 'ఆహార భద్రతా సూచన',
    nutritionTitle: 'అంచనా పోషక విలువలు (ఒక సర్వింగ్‌కు)',
    nutritionNote: 'బ్రాండ్లు, నూనె మరియు మసాలా పరిమాణాలను బట్టి అంచనా విలువలు మారవచ్చు.',
    calories: 'క్యాలరీలు',
    protein: 'ప్రోటీన్',
    carbs: 'కార్బోహైడ్రేట్లు',
    fat: 'కొవ్వు',
    fiber: 'ఫైబర్',
    askTitle: (dish) => `${dish} గురించి AI చెఫ్‌ను అడగండి`,
    askPlaceholder: 'తయారీ దశలు, కారం, లేదా ప్రత్యామ్నాయ పదార్థాల గురించి అడగండి...',
    followUpChips: [
      'దీనిని కొంచెం తక్కువ కారంతో ఎలా చేయాలి?',
      'ఏదైనా పదార్థం లేకపోతే ప్రత్యామ్నాయం ఏంటి?',
      'ప్రెషర్ కుక్కర్‌లో త్వరగా ఎలా చేయాలి?',
    ],
    errEmptyDish: 'దయచేసి వంటకం పేరు నమోదు చేయండి లేదా క్రింది సూచించిన వంటకాలలో ఒకదానిని ఎంచుకోండి.',
    errGeneric: 'ప్రస్తుతం రెసిపీ తయారు చేయలేకపోయాను. దయచేసి మళ్లీ ప్రయత్నించండి.',
    errInvalidJson: 'AI నుండి పూర్తి రెసిపీ సమాధానం రాలేదు. దయచేసి "మళ్లీ తయారు చేయండి" నొక్కండి.',
    errLanguageMismatch: 'రెసిపీ పూర్తిగా తెలుగులో రాలేదు. దయచేసి మళ్లీ ప్రయత్నించండి నొక్కండి.',
    retryBtn: 'మళ్లీ ప్రయత్నించండి',
    notConfiguredTitle: 'AI కుకింగ్ బ్యాకెండ్ సెటప్ కాలేదు',
    notConfiguredMsg: 'లైవ్ Gemini రెసిపీల కోసం .env లో మీ lifewise-ai Supabase Edge Function URL (VITE_AI_ENDPOINT) ను సెట్ చేయండి.',
    vegTag: 'శాకాహారం',
    nonVegTag: 'మాంసాహారం',
    difficultyLabels: { Easy: 'సులభం', Medium: 'మధ్యస్థం', Hard: 'కష్టం' },
    cuisines: {
      Any: 'ఏదైనా',
      Indian: 'భారతీయ',
      'South Indian': 'దక్షిణ భారతీయ',
      'North Indian': 'ఉత్తర భారతీయ',
      'Indo-Chinese': 'ఇండో-చైనీస్',
      Italian: 'ఇటాలియన్',
      Continental: 'కాంటినెంటల్',
      Mexican: 'మెక్సికన్',
    },
    dishNames: {
      'Chicken Biryani': 'చికెన్ బిర్యానీ',
      'Vegetable Biryani': 'వెజిటబుల్ బిర్యానీ',
      'Paneer Butter Masala': 'పనీర్ బటర్ మసాలా',
      'Masala Dosa': 'మసాలా దోస',
      'Fried Rice': 'ఫ్రైడ్ రైస్',
      'Chicken Curry': 'చికెన్ కూర',
      Pizza: 'పిజ్జా',
      Pasta: 'పాస్తా',
      'Idli and Sambar': 'ఇడ్లీ మరియు సాంబార్',
      'Vegetable Pulao': 'వెజిటబుల్ పులావ్',
    },
    dishTags: {
      'Saffron & Spiced': 'కుంకుమపువ్వు & మసాలాలు',
      'Fragrant Rice': 'సువాసనగల అన్నం',
      'Rich & Creamy': 'క్రీమీ రుచి',
      'Crispy Classic': 'కరకరలాడే దోస',
      'Smoky Wok': 'స్మోకీ వోక్',
      'Home Comfort': 'ఇంటి రుచి',
      'Wood-Fired': 'చీజ్ పిజ్జా',
      'Creamy Herb': 'క్రీమీ హెర్బ్',
      'Light & Steamed': 'తేలికపాటి అల్పాహారం',
      'One-Pot Meal': 'వన్-పాట్ భోజనం',
    },
    savedSectionIngredients: 'పదార్థాలు',
    savedSectionSteps: 'తయారీ విధానం',
    savedSectionTips: 'చిట్కాలు',
    savedSectionServing: 'వడ్డించే సూచనలు',
    savedSectionStorage: 'నిల్వ విధానం',
    savedSectionSafety: 'ఆహార భద్రత',
  },
  hi: {
    langName: 'Hindi',
    chefBadge: 'LIFEWISE AI शेफ़',
    heroTitle: 'आज आप क्या बनाना चाहते हैं?',
    heroSubtitle: 'बस किसी भी डिश का नाम बताएं — मैं सटीक सामग्री, माप, विधि, टिप्स और पोषण जानकारी हिन्दी में तैयार करूँगा।',
    inputPlaceholder: 'आज क्या पकाना चाहेंगे? (जैसे: वेजिटेबल बिरयानी, पनीर बटर मसाला...)',
    generate: 'रेसिपी बनाएं',
    generating: 'तैयार हो रहा है...',
    cuisinePrefix: 'व्यंजन शैली',
    dietAll: 'कोई भी',
    dietVeg: 'शाकाहारी',
    dietNonVeg: 'मांसाहारी',
    servingsLabel: 'लोगों के लिए',
    servingOne: 'व्यक्ति',
    servingMany: 'लोग',
    popularTitle: 'लोकप्रिय व्यंजन — तुरंत बनाने के लिए टैप करें',
    loadingTitle: (dish, count) => `${count} लोगों के लिए ${dish} की रेसिपी तैयार की जा रही है...`,
    loadingSub: 'Gemini द्वारा सटीक सामग्री, माप, बनाने की विधि और पोषण जानकारी हिन्दी में बनाई जा रही है।',
    preparedBy: 'LIFEWISE AI शेफ़ द्वारा तैयार',
    prep: 'तैयारी समय',
    cook: 'पकाने का समय',
    total: 'कुल समय',
    minShort: 'मिनट',
    saveBtn: 'मेरी लाइब्रेरी में सेव करें',
    savedBtn: 'लाइब्रेरी में सेव हो गया',
    regenerate: 'दोबारा बनाएं',
    copyList: 'सूची कॉपी करें',
    copied: 'कॉपी हो गया!',
    ingredientsTitle: 'सामग्री की सूची',
    ingredientsSub: (count, ready, total) => `${count} लोगों के लिए · ${ready}/${total} तैयार`,
    toTaste: 'स्वादानुसार',
    altLabel: 'विकल्प',
    stepsTitle: 'बनाने की विधि (चरण-दर-चरण)',
    tipsTitle: 'शेफ़ टिप्स',
    servingTitle: 'परोसने के सुझाव',
    storageTitle: 'भंडारण के निर्देश',
    safetyTitle: 'खाद्य सुरक्षा नोट',
    nutritionTitle: 'अनुमानित पोषण (प्रति सर्विंग)',
    nutritionNote: 'ब्रांड, तेल और मसालों की मात्रा के अनुसार अनुमानित मान बदल सकते हैं।',
    calories: 'कैलोरी',
    protein: 'प्रोटीन',
    carbs: 'कार्बोहाइड्रेट',
    fat: 'वसा',
    fiber: 'फाइबर',
    askTitle: (dish) => `${dish} के बारे में AI शेफ़ से पूछें`,
    askPlaceholder: 'विधि, मसालों या सामग्री के विकल्प के बारे में प्रश्न पूछें...',
    followUpChips: [
      'क्या इसे कम तीखा बनाया जा सकता है?',
      'अगर कोई सामग्री न हो तो विकल्प क्या है?',
      'प्रेशर कुकर में जल्दी कैसे बनाएं?',
    ],
    errEmptyDish: 'कृपया किसी व्यंजन का नाम लिखें या नीचे दिए गए सुझावों में से चुनें।',
    errGeneric: 'अभी रेसिपी तैयार नहीं हो सकी। कृपया दोबारा प्रयास करें।',
    errInvalidJson: 'AI का उत्तर अधूरा था। कृपया "दोबारा बनाएं" पर टैप करें।',
    errLanguageMismatch: 'रेसिपी पूरी तरह हिन्दी में तैयार नहीं हो सकी। कृपया फिर से प्रयास करें।',
    retryBtn: 'पुनः प्रयास करें',
    notConfiguredTitle: 'AI कुकिंग बैकएंड कॉन्फ़िगर नहीं है',
    notConfiguredMsg: 'लाइव Gemini रेसिपी के लिए .env में lifewise-ai Supabase Edge Function URL (VITE_AI_ENDPOINT) सेट करें।',
    vegTag: 'शाकाहारी',
    nonVegTag: 'मांसाहारी',
    difficultyLabels: { Easy: 'आसान', Medium: 'मध्यम', Hard: 'कठिन' },
    cuisines: {
      Any: 'कोई भी',
      Indian: 'भारतीय',
      'South Indian': 'दक्षिण भारतीय',
      'North Indian': 'उत्तर भारतीय',
      'Indo-Chinese': 'इंडो-चाइनीज',
      Italian: 'इतालवी',
      Continental: 'कॉन्टिनेंटल',
      Mexican: 'मैक्सिकन',
    },
    dishNames: {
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
    dishTags: {
      'Saffron & Spiced': 'केसरिया & मसालेदार',
      'Fragrant Rice': 'खुशबूदार चावल',
      'Rich & Creamy': 'क्रीमी स्वाद',
      'Crispy Classic': 'कुरकुरा क्लासिक',
      'Smoky Wok': 'स्मोकी वोक',
      'Home Comfort': 'घर जैसा स्वाद',
      'Wood-Fired': 'चीज़ पिज़्ज़ा',
      'Creamy Herb': 'क्रीमी हर्ब',
      'Light & Steamed': 'हल्का नाश्ता',
      'One-Pot Meal': 'वन-पॉट भोजन',
    },
    savedSectionIngredients: 'सामग्री',
    savedSectionSteps: 'बनाने की विधि',
    savedSectionTips: 'टिप्स',
    savedSectionServing: 'परोसने के सुझाव',
    savedSectionStorage: 'भंडारण',
    savedSectionSafety: 'खाद्य सुरक्षा',
  },
};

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
  if (n.includes('dosa') || n.includes('idli') || n.includes('south') || n.includes('దోస') || n.includes('ఇడ్లీ') || n.includes('डोसा') || n.includes('इडली')) {
    return { gradient: 'from-[#284737] via-[#3b2205] to-[#140f06]', accent: '#6ee7b7' };
  }
  if (n.includes('pizza') || n.includes('pasta') || n.includes('italian') || n.includes('పిజ్జా') || n.includes('పాస్తా') || n.includes('पिज़्ज़ा') || n.includes('पास्ता')) {
    return { gradient: 'from-[#632412] via-[#3d1709] to-[#180a05]', accent: '#fb923c' };
  }
  return { gradient: 'from-[#5a2a0a] via-[#3a1906] to-[#1a0c04]', accent: '#fbbf24' };
}

function formatQuantity(qty: number | null, scale: number, toTasteLabel: string): string {
  if (qty === null || !Number.isFinite(qty) || qty <= 0) return toTasteLabel;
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

/** Strict language-instruction builder sent in BOTH systemInstruction and prompt. */
function buildCookingLanguageRules(lang: LanguageCode, stronger = false): string {
  if (lang === 'te') {
    return stronger
      ? 'CRITICAL CORRECTION: Your previous answer contained English text! Regenerate EVERYTHING strictly in natural everyday Telugu using Telugu script (తెలుగు). Every dishName, cuisine, dietLabel, difficultyLabel, description, ingredient name, unit (e.g., కప్పులు, టీస్పూన్, టేబుల్‌స్పూన్, గ్రాములు, మి.లీ., చిటికెడు, రుచికి సరిపడా), notes, substitute, step title, step instruction, tip, servingSuggestions, storageInstructions, foodSafetyNote, and nutrition text MUST be written in Telugu script. Keep ONLY the JSON property keys and the enum keys "diet" ("Vegetarian"|"Non-Vegetarian") and "difficulty" ("Easy"|"Medium"|"Hard") in English. Zero English sentences or words inside values.'
      : 'Generate the complete recipe entirely in natural everyday Telugu language using Telugu script (తెలుగు). All human-readable fields—dishName, cuisine, dietLabel, difficultyLabel, description, every ingredient name (e.g. బియ్యం, ఉల్లిపాయ, టమాటా, పచ్చిమిర్చి, అల్లం వెల్లుల్లి పేస్ట్, కొత్తిమీర, పసుపు, ఉప్పు, నీరు), unit labels (e.g. కప్పులు, టీస్పూన్, టేబుల్‌స్పూన్, గ్రాములు, రుచికి సరిపడా), notes, substitutions, preparation and cooking step titles and instructions, chef tips, serving suggestions, storage instructions, food safety note, and nutrition notes—MUST be in Telugu script. Do not switch to English. Keep ONLY JSON keys and the internal enum values for "diet" and "difficulty" in English.';
  }
  if (lang === 'hi') {
    return stronger
      ? 'CRITICAL CORRECTION: Your previous answer contained English text! Regenerate EVERYTHING strictly in natural everyday Hindi using Devanagari script (हिन्दी). Every dishName, cuisine, dietLabel, difficultyLabel, description, ingredient name, unit (e.g., कप, छोटे चम्मच, बड़े चम्मच, ग्राम, मि.ली., चुटकी भर, स्वादानुसार), notes, substitute, step title, step instruction, tip, servingSuggestions, storageInstructions, foodSafetyNote, and nutrition text MUST be written in Devanagari script. Keep ONLY the JSON property keys and the enum keys "diet" ("Vegetarian"|"Non-Vegetarian") and "difficulty" ("Easy"|"Medium"|"Hard") in English. Zero English sentences or words inside values.'
      : 'Generate the complete recipe entirely in natural everyday Hindi language using Devanagari script (हिन्दी). All human-readable fields—dishName, cuisine, dietLabel, difficultyLabel, description, every ingredient name (e.g. चावल, प्याज, टमाटर, हरी मिर्च, अदरक-लहसुन का पेस्ट, धनिया पत्ती, हल्दी, नमक, पानी), unit labels (e.g. कप, छोटा चम्मच, बड़ा चम्मच, ग्राम, स्वादानुसार), notes, substitutions, preparation and cooking step titles and instructions, chef tips, serving suggestions, storage instructions, food safety note, and nutrition notes—MUST be in Devanagari script. Do not switch to English. Keep ONLY JSON keys and the internal enum values for "diet" and "difficulty" in English.';
  }
  return 'Generate the complete recipe in clear, natural English. All headings, descriptions, ingredients, measurements, instructions, tips, substitutions, serving suggestions, storage, safety notes, and nutrition values must be in English.';
}

/** Checks that generated recipe values actually use the selected script (prevents silent English fallback). */
function matchesRecipeLanguage(recipe: GeneratedRecipe, lang: LanguageCode): boolean {
  const sample = [
    recipe.dishName,
    recipe.description,
    ...recipe.ingredients.map((i) => `${i.name} ${i.notes || ''} ${i.substitute || ''}`),
    ...recipe.steps.map((s) => `${s.title} ${s.instruction}`),
    ...recipe.tips,
  ].join(' ');

  const latinCount = (sample.match(/[A-Za-z]/g) || []).length;
  if (lang === 'te') {
    const teluguCount = (sample.match(/[\u0C00-\u0C7F]/g) || []).length;
    if (teluguCount < 25) return false;
    return teluguCount / Math.max(1, teluguCount + latinCount) >= 0.48;
  }
  if (lang === 'hi') {
    const hindiCount = (sample.match(/[\u0900-\u097F]/g) || []).length;
    if (hindiCount < 25) return false;
    return hindiCount / Math.max(1, hindiCount + latinCount) >= 0.48;
  }
  return latinCount >= 25;
}

function parseRecipeJson(
  rawText: string,
  fallbackDish: string,
  fallbackServings: number,
  fallbackDiet: string,
  targetLang: LanguageCode
): GeneratedRecipe | null {
  try {
    let cleaned = rawText.trim();
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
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
    const dietVal: 'Vegetarian' | 'Non-Vegetarian' =
      data.diet === 'Non-Vegetarian' || fallbackDiet === 'Non-Vegetarian' ? 'Non-Vegetarian' : 'Vegetarian';
    const diffVal: 'Easy' | 'Medium' | 'Hard' =
      data.difficulty === 'Hard' || data.difficulty === 'Easy' ? data.difficulty : 'Medium';
    const ui = COOKING_UI[targetLang];

    return {
      language: targetLang,
      dishName: String(data.dishName || fallbackDish),
      cuisine: String(data.cuisine || ui.cuisines.Indian),
      diet: dietVal,
      dietLabel: data.dietLabel ? String(data.dietLabel) : dietVal === 'Vegetarian' ? ui.vegTag : ui.nonVegTag,
      description: String(data.description || ''),
      prepTimeMinutes: prep,
      cookTimeMinutes: cook,
      totalTimeMinutes: Number(data.totalTimeMinutes) || prep + cook,
      difficulty: diffVal,
      difficultyLabel: data.difficultyLabel ? String(data.difficultyLabel) : ui.difficultyLabels[diffVal],
      baseServings,
      ingredients: data.ingredients
        .map((ing) => ({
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
        }))
        .filter((i) => Boolean(i.name)),
      steps: data.steps
        .map((st, idx) => ({
          stepNumber: Number(st.stepNumber) || idx + 1,
          title: String(st.title || `${idx + 1}`),
          instruction: String(st.instruction || ''),
          durationMinutes: typeof st.durationMinutes === 'number' ? st.durationMinutes : null,
        }))
        .filter((s) => Boolean(s.instruction)),
      tips: Array.isArray(data.tips) ? data.tips.map((t) => String(t)).filter(Boolean) : [],
      servingSuggestions: data.servingSuggestions ? String(data.servingSuggestions) : undefined,
      storageInstructions: data.storageInstructions ? String(data.storageInstructions) : undefined,
      foodSafetyNote: data.foodSafetyNote ? String(data.foodSafetyNote) : undefined,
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
  const ui = COOKING_UI[language];

  const [dishQuery, setDishQuery] = useState('');
  const [cuisine, setCuisine] = useState('Any');
  const [dietPref, setDietPref] = useState<'All' | 'Vegetarian' | 'Non-Vegetarian'>('All');
  const [servings, setServings] = useState(2);

  const [recipe, setRecipe] = useState<GeneratedRecipe | null>(null);
  const [displayServings, setDisplayServings] = useState(2);
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [doneSteps, setDoneSteps] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedToLibrary, setSavedToLibrary] = useState(false);
  const [copiedList, setCopiedList] = useState(false);
  const [lastAttemptParams, setLastAttemptParams] = useState<{
    dish: string;
    cuisine: string;
    diet: 'All' | 'Vegetarian' | 'Non-Vegetarian';
    servings: number;
  } | null>(null);

  const [qaInput, setQaInput] = useState('');
  const [qaMessages, setQaMessages] = useState<FollowUpMessage[]>([]);
  const [qaLoading, setQaLoading] = useState(false);

  const handledRouteTsRef = useRef<number | null>(null);

  // Pre-fill dish from voice command — auto-generates recipe strictly once per command using CURRENT global language!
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

  const scaleFactor = useMemo(() => {
    if (!recipe) return 1;
    return displayServings / Math.max(1, recipe.baseServings);
  }, [recipe, displayServings]);

  const checkedCount = useMemo(
    () => Object.values(checkedIngredients).filter(Boolean).length,
    [checkedIngredients]
  );

  // Display UI labels matching the generated recipe's own language (so a saved/rendered recipe keeps consistent labels)
  const recipeUi = recipe ? COOKING_UI[recipe.language] : ui;

  const generateRecipe = async (overrides?: {
    dish?: string;
    cuisine?: string;
    diet?: 'All' | 'Vegetarian' | 'Non-Vegetarian';
    servings?: number;
  }) => {
    const targetLang: LanguageCode = language;
    const langUi = COOKING_UI[targetLang];
    const targetDish = (overrides?.dish ?? dishQuery).trim();

    if (!targetDish) {
      setError(langUi.errEmptyDish);
      return;
    }

    const targetCuisine = overrides?.cuisine ?? cuisine;
    const targetDiet = overrides?.diet ?? dietPref;
    const targetServings = overrides?.servings ?? servings;

    setLastAttemptParams({ dish: targetDish, cuisine: targetCuisine, diet: targetDiet, servings: targetServings });
    setDishQuery(targetDish);
    setLoading(true);
    setError(null);
    setSavedToLibrary(false);
    setCheckedIngredients({});
    setDoneSteps({});
    setQaMessages([]);

    const runAttempt = async (strongerRetry: boolean): Promise<{ recipe: GeneratedRecipe | null; apiError?: string }> => {
      const langRule = buildCookingLanguageRules(targetLang, strongerRetry);

      const prompt = `${langRule}

Task details:
- User's original input: "${targetDish}"
- Preferred output language code: "${targetLang}" (${langUi.langName})
- Exact servings: ${targetServings}
- Cuisine preference: ${targetCuisine === 'Any' ? 'Most authentic cuisine for this dish' : targetCuisine}
- Dietary preference: ${targetDiet === 'All' ? 'Match the dish naturally (Vegetarian or Non-Vegetarian)' : targetDiet}

Even if the user's input is written in a DIFFERENT language, you MUST understand the dish and write EVERY human-readable JSON value ONLY in ${langUi.langName}.

Return ONLY valid JSON (no markdown fences, no extra prose) matching this exact schema:
{
  "dishName": "string in ${langUi.langName}",
  "cuisine": "string in ${langUi.langName}",
  "diet": "Vegetarian" or "Non-Vegetarian",
  "dietLabel": "string in ${langUi.langName}",
  "description": "1-2 appetizing sentences in ${langUi.langName}",
  "prepTimeMinutes": number,
  "cookTimeMinutes": number,
  "totalTimeMinutes": number,
  "difficulty": "Easy" or "Medium" or "Hard",
  "difficultyLabel": "string in ${langUi.langName}",
  "baseServings": ${targetServings},
  "ingredients": [
    {
      "name": "ingredient name in ${langUi.langName}",
      "quantity": number or null (use null only for to-taste items),
      "unit": "measurement unit label in ${langUi.langName}",
      "notes": "optional prep note in ${langUi.langName}",
      "substitute": "optional substitution in ${langUi.langName}"
    }
  ],
  "steps": [
    {
      "stepNumber": 1,
      "title": "short step title in ${langUi.langName}",
      "instruction": "clear beginner-friendly cooking instruction in ${langUi.langName}",
      "durationMinutes": number or null
    }
  ],
  "tips": ["3-4 useful chef tips in ${langUi.langName}"],
  "servingSuggestions": "how to serve it in ${langUi.langName}",
  "storageInstructions": "how to store leftovers in ${langUi.langName}",
  "foodSafetyNote": "practical food safety note in ${langUi.langName}",
  "nutritionPerServing": {
    "calories": "e.g. ~450 kcal",
    "protein": "e.g. ~18 g",
    "carbs": "e.g. ~52 g",
    "fat": "e.g. ~14 g",
    "fiber": "e.g. ~5 g"
  }
}`;

      const res = await callLifewiseAI({
        task: 'cooking',
        language: targetLang,
        systemInstruction: `You are the LIFEWISE AI Master Chef. Always provide accurate, authentic recipes scaled to exact serving sizes. Return strictly valid JSON with no markdown wrappers. ${langRule}`,
        prompt,
      });

      if (!res.ok || !res.text) {
        return { recipe: null, apiError: res.error || langUi.errGeneric };
      }

      const parsed = parseRecipeJson(res.text, targetDish, targetServings, targetDiet, targetLang);
      return { recipe: parsed };
    };

    // Attempt 1
    let attempt = await runAttempt(false);
    if (attempt.apiError) {
      setLoading(false);
      setError(attempt.apiError);
      return;
    }

    // Validate script compliance; retry ONCE with stronger language enforcement if mismatched
    if (!attempt.recipe || !matchesRecipeLanguage(attempt.recipe, targetLang)) {
      attempt = await runAttempt(true);
      if (attempt.apiError) {
        setLoading(false);
        setError(attempt.apiError);
        return;
      }
    }

    setLoading(false);

    if (!attempt.recipe) {
      setError(langUi.errInvalidJson);
      return;
    }

    if (!matchesRecipeLanguage(attempt.recipe, targetLang)) {
      setError(langUi.errLanguageMismatch);
      return;
    }

    setRecipe(attempt.recipe);
    setDisplayServings(attempt.recipe.baseServings);
    triggerRobotCelebrate();
  };

  const handleSaveRecipe = async () => {
    if (!recipe) return;
    const sUi = COOKING_UI[recipe.language];

    const scaledIngredients = recipe.ingredients.map((i) => ({
      name: i.name,
      quantity: formatQuantity(i.quantity, scaleFactor, sUi.toTaste),
      unit: i.unit,
      substitute: i.substitute || null,
    }));

    const summaryText = `${recipe.cuisine} · ${recipe.dietLabel || recipe.diet} · ${displayServings} ${
      displayServings === 1 ? sUi.servingOne : sUi.servingMany
    } · ${recipe.totalTimeMinutes} ${sUi.minShort}`;

    const bodyText = [
      recipe.description,
      '',
      `${sUi.servingsLabel}: ${displayServings} | ${sUi.prep}: ${recipe.prepTimeMinutes} ${sUi.minShort} | ${sUi.cook}: ${recipe.cookTimeMinutes} ${sUi.minShort} | ${recipe.difficultyLabel || recipe.difficulty}`,
      '',
      `${sUi.savedSectionIngredients}:`,
      ...scaledIngredients.map(
        (i) =>
          `- ${i.quantity}${i.unit && i.quantity !== sUi.toTaste ? ` ${i.unit}` : ''} ${i.name}${
            i.substitute ? ` (${sUi.altLabel}: ${i.substitute})` : ''
          }`
      ),
      '',
      `${sUi.savedSectionSteps}:`,
      ...recipe.steps.map((s) => `${s.stepNumber}. ${s.title}: ${s.instruction}`),
      '',
      ...(recipe.tips.length ? [`${sUi.savedSectionTips}:`, ...recipe.tips.map((tip) => `• ${tip}`), ''] : []),
      ...(recipe.servingSuggestions ? [`${sUi.savedSectionServing}: ${recipe.servingSuggestions}`] : []),
      ...(recipe.storageInstructions ? [`${sUi.savedSectionStorage}: ${recipe.storageInstructions}`] : []),
      ...(recipe.foodSafetyNote ? [`${sUi.savedSectionSafety}: ${recipe.foodSafetyNote}`] : []),
    ].join('\n');

    addLibraryItem({
      contentType: 'recipe',
      title: recipe.dishName,
      summary: summaryText,
      body: bodyText,
      language: recipe.language,
      tags: ['recipe', `lang:${recipe.language}`, recipe.diet.toLowerCase(), recipe.cuisine.toLowerCase()],
    });

    // Persist directly into Supabase saved_recipes when authenticated
    if (supabase && user) {
      await supabase
        .from('saved_recipes')
        .insert({
          user_id: user.id,
          title: recipe.dishName,
          description: recipe.description,
          prep_minutes: recipe.totalTimeMinutes,
          dietary_tags: [recipe.diet, recipe.cuisine, recipe.difficulty, `lang:${recipe.language}`],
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
    const sUi = COOKING_UI[recipe.language];
    const text = recipe.ingredients
      .map(
        (i, idx) =>
          `${checkedIngredients[idx] ? '[x]' : '[ ]'} ${formatQuantity(i.quantity, scaleFactor, sUi.toTaste)}${
            i.unit && i.quantity !== null ? ` ${i.unit}` : ''
          } ${i.name}`
      )
      .join('\n');
    navigator.clipboard?.writeText(`${recipe.dishName} (${displayServings} ${sUi.servingMany})\n\n${text}`);
    setCopiedList(true);
    window.setTimeout(() => setCopiedList(false), 1800);
  };

  const askChefFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipe || !qaInput.trim() || qaLoading) return;
    const question = qaInput.trim();
    const targetLang = language;
    const langUi = COOKING_UI[targetLang];
    setQaInput('');
    setQaMessages((prev) => [...prev, { role: 'user', content: question }]);
    setQaLoading(true);

    const langDirective =
      targetLang === 'te'
        ? 'Answer strictly in natural Telugu script (తెలుగు). Do not switch to English.'
        : targetLang === 'hi'
        ? 'Answer strictly in natural Hindi Devanagari script (हिन्दी). Do not switch to English.'
        : 'Answer clearly in natural English.';

    const res = await callLifewiseAI({
      task: 'cooking',
      language: targetLang,
      systemInstruction: `You are the LIFEWISE AI Master Chef. ${langDirective}`,
      context: `Recipe: ${recipe.dishName} (${recipe.cuisine}, ${recipe.diet}, ${displayServings} servings)\nIngredients: ${recipe.ingredients
        .map((i) => `${formatQuantity(i.quantity, scaleFactor, COOKING_UI[recipe.language].toTaste)} ${i.unit} ${i.name}`)
        .join(', ')}\nSteps: ${recipe.steps.map((s) => `${s.stepNumber}. ${s.instruction}`).join(' ')}`,
      prompt: `${langDirective}\n\nUser question: ${question}`,
    });

    setQaLoading(false);
    if (res.ok && res.text) {
      setQaMessages((prev) => [...prev, { role: 'assistant', content: res.text || '' }]);
    } else {
      setQaMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.error || langUi.errGeneric, isError: true },
      ]);
    }
  };

  const heroTheme = recipe
    ? getHeroThemeForDish(recipe.dishName, recipe.cuisine)
    : { gradient: 'from-[#5a2a0a] via-[#3a1906] to-[#1a0c04]', accent: '#fbbf24' };

  return (
    <div className="space-y-6">
      {!isAIConfigured && (
        <ConfigNoticeBanner title={ui.notConfiguredTitle} message={ui.notConfiguredMsg} />
      )}

      {/* Dish-First Hero Composer */}
      <div className="relative overflow-hidden rounded-3xl border border-amber-300/25 bg-gradient-to-br from-[#2d1804]/90 via-[#1f1206]/90 to-[#140d07]/95 p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-12 w-56 h-56 rounded-full bg-amber-400/15 blur-3xl" aria-hidden="true" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300 flex items-center gap-1.5">
              <ChefHat className="w-3.5 h-3.5" /> {ui.chefBadge}
            </p>
            <h3 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-extrabold text-white break-words">
              {ui.heroTitle}
            </h3>
            <p className="text-xs sm:text-sm text-white/65 leading-relaxed">{ui.heroSubtitle}</p>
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
                placeholder={ui.inputPlaceholder}
                className="w-full rounded-2xl bg-black/35 border border-amber-200/25 pl-10 pr-4 py-3 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300/70"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !dishQuery.trim()}
              className="lw-btn-sheen inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3 bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 text-[#2b1702] font-bold text-sm shadow-[0_12px_28px_rgba(245,158,11,0.3)] cursor-pointer disabled:opacity-45 shrink-0"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{loading ? ui.generating : ui.generate}</span>
            </button>
          </div>

          {/* Options Row: Cuisine · Veg / Non-Veg · Servings */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              aria-label={ui.cuisinePrefix}
              className="rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-xs font-medium text-white focus:outline-none focus:border-amber-300/60"
            >
              {CUISINES.map((c) => (
                <option key={c} value={c} className="bg-slate-900">
                  {ui.cuisinePrefix}: {ui.cuisines[c] || c}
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
                  <span>{opt === 'Non-Vegetarian' ? ui.dietNonVeg : opt === 'Vegetarian' ? ui.dietVeg : ui.dietAll}</span>
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-2 rounded-xl bg-white/8 border border-white/12 px-3 py-1.5 text-xs text-white">
              <Users className="w-3.5 h-3.5 text-amber-300" />
              <span className="text-white/70">{ui.servingsLabel}:</span>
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

      {/* Error Notice with localized Retry */}
      {error && (
        <div className="rounded-2xl bg-rose-500/12 border border-rose-400/35 p-4 text-xs sm:text-sm text-rose-100 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 flex-1 min-w-[200px]">
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
            <span className="break-words">{error}</span>
          </div>
          {lastAttemptParams && (
            <button
              type="button"
              onClick={() => generateRecipe(lastAttemptParams)}
              className="rounded-xl bg-rose-400/20 hover:bg-rose-400/30 border border-rose-300/35 px-3 py-1.5 text-xs font-bold text-rose-50 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{ui.retryBtn}</span>
            </button>
          )}
        </div>
      )}

      {/* Attractive Dish Suggestions Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-200/80">
            {ui.popularTitle}
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {SUGGESTED_DISHES.map((dish) => {
            const localizedName = ui.dishNames[dish.name] || dish.name;
            const localizedTag = ui.dishTags[dish.tag] || dish.tag;
            const isSelected =
              dishQuery.toLowerCase() === dish.name.toLowerCase() ||
              dishQuery.toLowerCase() === localizedName.toLowerCase();
            return (
              <motion.button
                key={dish.name}
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                disabled={loading}
                onClick={() => {
                  setDishQuery(localizedName);
                  setCuisine(dish.cuisine);
                  setDietPref(dish.diet);
                  generateRecipe({ dish: localizedName, cuisine: dish.cuisine, diet: dish.diet });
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
                      {dish.diet === 'Vegetarian' ? ui.dietVeg : ui.dietNonVeg}
                    </span>
                    <Utensils className="w-3.5 h-3.5 opacity-70" style={{ color: dish.accent }} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white leading-tight break-words">{localizedName}</p>
                    <p className="text-[10px] text-white/60 break-words mt-0.5">{localizedTag}</p>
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
          <p className="text-sm font-semibold text-white break-words">
            {ui.loadingTitle(dishQuery, servings)}
          </p>
          <p className="text-xs text-white/55">{ui.loadingSub}</p>
        </div>
      )}

      {/* Generated Recipe Experience */}
      <AnimatePresence mode="wait">
        {recipe && !loading && (
          <motion.div
            key={`${recipe.dishName}-${recipe.language}-${recipe.baseServings}`}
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
                  {`${recipe.dishName} ${recipe.cuisine}`.toLowerCase().match(/dosa|idli|sambar|south|దోస|ఇడ్లీ|సాంబార్|डोसा|इडली|सांभर/) && (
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
                      {recipeUi.preparedBy}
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
                        {recipe.dietLabel || (recipe.diet === 'Vegetarian' ? recipeUi.vegTag : recipeUi.nonVegTag)}
                      </span>
                      <span className="rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                        {recipe.cuisine}
                      </span>
                      <span className="rounded-full bg-white/10 text-white/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                        {recipe.difficultyLabel || recipeUi.difficultyLabels[recipe.difficulty]}
                      </span>
                    </div>
                    <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold text-white break-words">
                      {recipe.dishName}
                    </h2>
                    <p className="text-xs sm:text-sm text-white/75 leading-relaxed break-words">{recipe.description}</p>
                  </div>

                  {/* Time & Dynamic Servings Bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                    <div className="rounded-xl bg-white/6 border border-white/10 p-2.5">
                      <p className="text-[10px] text-white/55 uppercase font-semibold">{recipeUi.prep}</p>
                      <p className="text-sm font-bold text-white flex items-center gap-1 mt-0.5">
                        <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" /> {recipe.prepTimeMinutes} {recipeUi.minShort}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/6 border border-white/10 p-2.5">
                      <p className="text-[10px] text-white/55 uppercase font-semibold">{recipeUi.cook}</p>
                      <p className="text-sm font-bold text-white flex items-center gap-1 mt-0.5">
                        <Flame className="w-3.5 h-3.5 text-orange-300 shrink-0" /> {recipe.cookTimeMinutes} {recipeUi.minShort}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/6 border border-white/10 p-2.5">
                      <p className="text-[10px] text-white/55 uppercase font-semibold">{recipeUi.total}</p>
                      <p className="text-sm font-bold text-white mt-0.5">{recipe.totalTimeMinutes} {recipeUi.minShort}</p>
                    </div>
                    <div className="rounded-xl bg-amber-400/12 border border-amber-300/30 p-2.5 flex flex-col justify-between">
                      <p className="text-[10px] text-amber-200 uppercase font-semibold">{recipeUi.servingsLabel}</p>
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
                      <span>{savedToLibrary ? ui.savedBtn : ui.saveBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => generateRecipe({ dish: recipe.dishName, servings: displayServings })}
                      className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 bg-white/10 hover:bg-white/18 border border-white/15 text-white text-xs font-semibold cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{ui.regenerate}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyIngredients}
                      className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 bg-white/8 hover:bg-white/15 border border-white/12 text-white/85 text-xs font-semibold cursor-pointer"
                    >
                      {copiedList ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedList ? ui.copied : ui.copyList}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Ingredients Checklist + Cooking Steps Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Interactive Ingredient Checklist */}
              <div className="lg:col-span-5 rounded-3xl bg-white/6 border border-white/12 p-5 space-y-4">
                <div>
                  <h3 className="font-bold text-white text-base">{recipeUi.ingredientsTitle}</h3>
                  <p className="text-[11px] text-amber-200/80">
                    {recipeUi.ingredientsSub(displayServings, checkedCount, recipe.ingredients.length)}
                  </p>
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
                    const qtyText = formatQuantity(ing.quantity, scaleFactor, recipeUi.toTaste);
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
                              <span className={`text-sm font-semibold break-words ${checked ? 'line-through text-white/60' : 'text-white'}`}>
                                {ing.name}
                              </span>
                              <span className="text-xs font-bold text-amber-200 shrink-0">
                                {qtyText}
                                {ing.quantity !== null && ing.unit ? ` ${ing.unit}` : ''}
                              </span>
                            </div>
                            {ing.notes && (
                              <p className="text-[11px] text-white/55 mt-0.5 break-words">{ing.notes}</p>
                            )}
                            {ing.substitute && (
                              <p className="text-[11px] text-cyan-200/80 mt-0.5 break-words">
                                {recipeUi.altLabel}: {ing.substitute}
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
                  <h3 className="font-bold text-white text-base">{recipeUi.stepsTitle}</h3>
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
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h4 className={`text-sm font-bold break-words ${done ? 'line-through text-white/65' : 'text-white'}`}>
                                {step.title}
                              </h4>
                              {step.durationMinutes && (
                                <span className="text-[11px] font-semibold text-amber-200 bg-amber-400/15 px-2 py-0.5 rounded-full shrink-0">
                                  ~{step.durationMinutes} {recipeUi.minShort}
                                </span>
                              )}
                            </div>
                            <p className="text-xs sm:text-sm text-white/78 leading-relaxed break-words">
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
                        <Lightbulb className="w-4 h-4 shrink-0" /> {recipeUi.tipsTitle}
                      </h4>
                      <ul className="space-y-1.5 text-xs text-amber-50/90 leading-relaxed break-words">
                        {recipe.tips.map((tip, i) => (
                          <li key={i}>• {tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="rounded-2xl bg-white/6 border border-white/12 p-4 space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-white/70">
                      {recipeUi.nutritionTitle}
                    </h4>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {[
                        [recipeUi.calories, recipe.nutritionPerServing.calories],
                        [recipeUi.protein, recipe.nutritionPerServing.protein],
                        [recipeUi.carbs, recipe.nutritionPerServing.carbs],
                        [recipeUi.fat, recipe.nutritionPerServing.fat],
                        [recipeUi.fiber, recipe.nutritionPerServing.fiber],
                      ].map(([k, v]) => (
                        <div key={k} className="rounded-lg bg-black/25 px-2.5 py-1.5 flex justify-between gap-2">
                          <span className="text-white/55 truncate">{k}</span>
                          <span className="font-bold text-white shrink-0">{v}</span>
                        </div>
                      ))}
                    </div>
                    <p className="text-[10px] text-white/45 break-words">{recipeUi.nutritionNote}</p>
                  </div>
                </div>

                {/* Serving, Storage & Food Safety Notes */}
                {(recipe.servingSuggestions || recipe.storageInstructions || recipe.foodSafetyNote) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {recipe.servingSuggestions && (
                      <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200">{recipeUi.servingTitle}</p>
                        <p className="text-xs text-white/80 leading-relaxed break-words">{recipe.servingSuggestions}</p>
                      </div>
                    )}
                    {recipe.storageInstructions && (
                      <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">{recipeUi.storageTitle}</p>
                        <p className="text-xs text-white/80 leading-relaxed break-words">{recipe.storageInstructions}</p>
                      </div>
                    )}
                    {recipe.foodSafetyNote && (
                      <div className="rounded-2xl bg-emerald-500/8 border border-emerald-400/20 p-3.5 space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-1">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" /> {recipeUi.safetyTitle}
                        </p>
                        <p className="text-xs text-emerald-50/85 leading-relaxed break-words">{recipe.foodSafetyNote}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Inline AI Cooking Assistant Follow-Up Q&A */}
            <div className="rounded-3xl bg-white/6 border border-amber-200/20 p-5 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2 break-words">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{ui.askTitle(recipe.dishName)}</span>
              </h3>

              <div className="flex flex-wrap gap-1.5">
                {ui.followUpChips.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQaInput(q)}
                    className="rounded-full bg-white/8 hover:bg-white/15 px-3 py-1 text-[11px] text-white/80 cursor-pointer text-left"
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
                      className={`rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words ${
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
                  placeholder={ui.askPlaceholder}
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
